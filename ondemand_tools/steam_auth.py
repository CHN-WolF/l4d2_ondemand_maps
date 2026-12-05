# -*- coding: utf-8 -*-
"""
Steam Authentication (QR Login), Session Management, Workshop Search,
and Manual Workshop List Helpers (Zero third-party dependencies).
"""

from __future__ import annotations

import base64
from collections import OrderedDict
import gzip
import html as html_lib
import http.cookiejar
import json
import re
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from common_io import (
    L4D2_APPID,
    STEAMID64_BASE,
    atomic_write_json,
    atomic_write_text,
    decode_text_bytes,
    dpapi_protect_b64,
    dpapi_unprotect_b64,
    interprocess_file_lock,
    validate_http_url,
)
from qr_encoder import make_qr_matrix  # noqa: F401

TOOLS_DIR = Path(__file__).resolve().parent
SESSIONS_PATH = TOOLS_DIR / ".steam_sessions.json"
SESSIONS_LOCK_PATH = TOOLS_DIR / ".steam_sessions.lock"
SOURCES_PATH = TOOLS_DIR / "workshop_sources.txt"
SOURCES_LOCK_PATH = TOOLS_DIR / ".workshop_sources.lock"

API_BEGIN_QR = "https://api.steampowered.com/IAuthenticationService/BeginAuthSessionViaQR/v1/"
API_POLL_QR = "https://api.steampowered.com/IAuthenticationService/PollAuthSessionStatus/v1/"
API_REFRESH_TOKEN = "https://api.steampowered.com/IAuthenticationService/GenerateAccessTokenForApp/v1/"
API_FINALIZE_LOGIN = "https://login.steampowered.com/jwt/finalizelogin"
API_FILE_DETAILS = "https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/"
WORKSHOP_BROWSE_URL = "https://steamcommunity.com/workshop/browse/"
WORKSHOP_SUBSCRIBE_URL = "https://steamcommunity.com/sharedfiles/subscribe"
WORKSHOP_UNSUBSCRIBE_URL = "https://steamcommunity.com/sharedfiles/unsubscribe"

_CHROME_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


# =========================================================================
# Steam QR Authentication & Session Storage
# =========================================================================

def _post_form_json_with_headers(url: str, data: dict, timeout: int = 20) -> tuple[dict, int]:
    body = urllib.parse.urlencode(data).encode("utf-8")
    req = urllib.request.Request(
        validate_http_url(url),
        data=body,
        headers={
            "User-Agent": _CHROME_UA,
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw_eresult = resp.headers.get("X-eresult")
        try:
            eresult = int(raw_eresult) if raw_eresult is not None else 1
        except ValueError:
            eresult = 1
        parsed = json.loads(_read_resp_bytes(resp).decode("utf-8", errors="replace"))
        return parsed, eresult


def _post_form_json(url: str, data: dict, timeout: int = 20) -> dict:
    parsed, _ = _post_form_json_with_headers(url, data, timeout=timeout)
    return parsed


def _fetch_persona_name_xml(steamid64: str) -> str:
    """Resolve public Steam persona name via XML profile (no Web API key required)."""
    if not steamid64 or not steamid64.isdigit():
        return ""
    url = f"https://steamcommunity.com/profiles/{steamid64}/?xml=1"
    req = urllib.request.Request(url, headers={"User-Agent": _CHROME_UA})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            xml_text = _read_resp_bytes(resp).decode("utf-8", errors="replace")
        m = re.search(r"<steamID><!\[CDATA\[(.*?)\]\]></steamID>|<steamID>(.*?)</steamID>", xml_text, re.S)
        if m:
            name = (m.group(1) if m.group(1) is not None else m.group(2) or "").strip()
            return html_lib.unescape(name)
    except Exception:
        pass
    return ""


def _decode_jwt_payload(token: str) -> dict:
    try:
        parts = token.split(".")
        if len(parts) < 2:
            return {}
        b64 = parts[1] + "=" * (-len(parts[1]) % 4)
        return json.loads(base64.urlsafe_b64decode(b64).decode("utf-8", errors="replace"))
    except Exception:
        return {}


def begin_qr_auth(device_name: str = "L4D2 On-Demand Map Manager") -> dict:
    """Start a Steam App QR auth session. Returns client_id, request_id, challenge_url, interval."""
    res = _post_form_json(API_BEGIN_QR, {
        "device_friendly_name": device_name,
        "platform_type": "2",  # k_EAuthTokenPlatformType_WebBrowser
        "website_id": "Community",
    })
    resp = res.get("response", {})
    if not resp.get("challenge_url"):
        raise RuntimeError(f"Steam QR init failed: {res}")
    return {
        "client_id": str(resp.get("client_id", "")),
        "request_id": str(resp.get("request_id", "")),
        "challenge_url": str(resp.get("challenge_url", "")),
        "interval": float(resp.get("interval", 5.0) or 5.0),
    }


def poll_qr_auth(client_id: str, request_id: str) -> dict:
    """Poll Steam QR auth status. Returns status ('pending'|'refresh_qr'|'ok'|'expired') and account info if ok."""
    res, eresult = _post_form_json_with_headers(API_POLL_QR, {
        "client_id": client_id,
        "request_id": request_id,
    })
    resp = res.get("response", {})
    if resp.get("refresh_token"):
        refresh_token = str(resp["refresh_token"])
        access_token = str(resp.get("access_token", ""))
        account_name = str(resp.get("account_name", ""))
        payload = _decode_jwt_payload(refresh_token) or _decode_jwt_payload(access_token)
        steamid64 = str(payload.get("sub", ""))
        account_id = ""
        if steamid64.isdigit() and int(steamid64) > STEAMID64_BASE:
            account_id = str(int(steamid64) - STEAMID64_BASE)
        persona_name = _fetch_persona_name_xml(steamid64) or account_name
        acc_obj = {
            "account_id": account_id,
            "steamid64": steamid64,
            "account_name": account_name,
            "persona_name": persona_name or account_name or steamid64,
            "refresh_token": refresh_token,
            "access_token": access_token,
            "source": "qr",
        }
        try:
            c_sid, c_sls = _exchange_community_cookie(acc_obj)
            if c_sid and c_sls:
                acc_obj["community_sessionid"] = c_sid
                acc_obj["community_login_secure"] = c_sls
        except Exception:
            pass
        return {
            "status": "ok",
            "account": acc_obj,
        }
    if resp.get("new_challenge_url"):
        return {
            "status": "refresh_qr",
            "challenge_url": str(resp["new_challenge_url"]),
            "client_id": str(resp.get("new_client_id") or client_id),
        }
    if eresult != 1:
        return {"status": "expired", "eresult": eresult}
    return {"status": "pending"}


def _read_sessions_unlocked() -> tuple[list[dict], bool]:
    """Read saved sessions (auto-decrypting DPAPI envelope and flagging plaintext migration)."""
    if not SESSIONS_PATH.is_file():
        return [], False
    try:
        raw_text = SESSIONS_PATH.read_text(encoding="utf-8")
        data = json.loads(raw_text)
        if isinstance(data, dict) and data.get("_dpapi") == 1 and isinstance(data.get("data"), str):
            dec_json = dpapi_unprotect_b64(data["data"])
            inner = json.loads(dec_json)
            return (inner if isinstance(inner, list) else []), False
        if isinstance(data, list):
            return data, True
    except Exception:
        try:
            bak = SESSIONS_PATH.with_suffix(".json.corrupt")
            if not bak.exists():
                import shutil
                shutil.copy2(SESSIONS_PATH, bak)
        except OSError:
            pass
    return [], False


def _write_sessions_unlocked(sessions: list[dict]) -> None:
    enc_b64 = dpapi_protect_b64(json.dumps(sessions, ensure_ascii=False))
    atomic_write_json(SESSIONS_PATH, {"_dpapi": 1, "data": enc_b64}, indent=2)


def load_saved_sessions() -> list[dict]:
    with interprocess_file_lock(SESSIONS_LOCK_PATH):
        sessions, needs_migrate = _read_sessions_unlocked()
        if needs_migrate and sessions:
            try:
                _write_sessions_unlocked(sessions)
            except Exception:
                pass
        return sessions


def save_session_account(account: dict) -> None:
    key = str(account.get("steamid64") or account.get("account_id") or "").strip()
    if not key:
        return
    with interprocess_file_lock(SESSIONS_LOCK_PATH):
        sessions, _ = _read_sessions_unlocked()
        sessions = [
            s for s in sessions
            if str(s.get("steamid64") or s.get("account_id") or "").strip() != key
        ]
        sessions.insert(0, account)
        _write_sessions_unlocked(sessions)


def remove_session_account(account_id: str) -> None:
    target = str(account_id or "").strip()
    if not target:
        return
    with interprocess_file_lock(SESSIONS_LOCK_PATH):
        sessions, _ = _read_sessions_unlocked()
        sessions = [
            s for s in sessions
            if str(s.get("account_id") or "") != target and str(s.get("steamid64") or "") != target
        ]
        _write_sessions_unlocked(sessions)


def get_saved_session(account_id: str = "") -> dict | None:
    sessions = load_saved_sessions()
    if not sessions:
        return None
    if account_id:
        for s in sessions:
            if str(s.get("account_id")) == str(account_id) or str(s.get("steamid64")) == str(account_id):
                return s
    return None


def _is_jwt_valid(token: str, margin_sec: int = 90) -> bool:
    if not token:
        return False
    payload = _decode_jwt_payload(token)
    exp = int(payload.get("exp") or 0)
    return exp > int(time.time()) + margin_sec


def _refresh_access_token(steamid64: str, refresh_token: str) -> str:
    res = _post_form_json(API_REFRESH_TOKEN, {
        "refresh_token": refresh_token,
        "steamid": steamid64,
        "renewal_type": "1",
    })
    return str((res.get("response") or {}).get("access_token") or "")


def _exchange_community_cookie(session: dict) -> tuple[str, str]:
    """Exchange QR refresh_token for official steamcommunity.com steamLoginSecure + sessionid."""
    refresh_token = str(session.get("refresh_token") or "")
    steamid64 = str(session.get("steamid64") or "")
    access_token = str(session.get("access_token") or "")
    sid = str(session.get("community_sessionid") or "") or secrets.token_hex(12)

    # 1. Official Steam Web finalize login -> settoken cookie jar flow
    if refresh_token:
        try:
            jar = http.cookiejar.CookieJar()
            opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
            fin_body = urllib.parse.urlencode({
                "nonce": refresh_token,
                "sessionid": sid,
                "redir": "https://steamcommunity.com/",
            }).encode("utf-8")
            fin_req = urllib.request.Request(
                API_FINALIZE_LOGIN,
                data=fin_body,
                headers={
                    "User-Agent": _CHROME_UA,
                    "Origin": "https://steamcommunity.com",
                    "Referer": "https://steamcommunity.com/",
                    "Cookie": f"sessionid={sid}",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                method="POST",
            )
            with opener.open(fin_req, timeout=20) as resp:
                fin_data = json.loads(_read_resp_bytes(resp).decode("utf-8", errors="replace"))
            for info in fin_data.get("transfer_info") or []:
                t_url = str(info.get("url") or "")
                parsed_t = urllib.parse.urlparse(t_url)
                host_t = (parsed_t.hostname or "").lower()
                if parsed_t.scheme.lower() != "https" or not (
                    host_t == "steamcommunity.com" or host_t.endswith(".steamcommunity.com")
                ):
                    continue
                t_params = dict(info.get("params") or {})
                t_params["steamID"] = str(fin_data.get("steamID") or steamid64)
                set_req = urllib.request.Request(
                    t_url,
                    data=urllib.parse.urlencode(t_params).encode("utf-8"),
                    headers={
                        "User-Agent": _CHROME_UA,
                        "Origin": "https://steamcommunity.com",
                        "Referer": "https://steamcommunity.com/",
                        "Cookie": f"sessionid={sid}",
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                    method="POST",
                )
                with opener.open(set_req, timeout=20) as set_resp:
                    _read_resp_bytes(set_resp)
                    for sc_hdr in set_resp.headers.get_all("Set-Cookie") or []:
                        if "max-age=0" in sc_hdr.lower() or "1970" in sc_hdr:
                            continue
                        m_sls = re.search(r"steamLoginSecure=([^;]+)", sc_hdr)
                        if m_sls:
                            val = m_sls.group(1).strip().strip('"')
                            if val and val.lower() != "deleted":
                                return sid, val
                for c in jar:
                    if c.name == "steamLoginSecure" and c.value:
                        val = str(c.value).strip().strip('"')
                        if val and val.lower() != "deleted":
                            return sid, val
        except Exception:
            pass

    # 2. Fallback: refresh JWT access_token and build standard steamLoginSecure cookie
    if not _is_jwt_valid(access_token) and refresh_token and steamid64:
        try:
            new_at = _refresh_access_token(steamid64, refresh_token)
            if new_at:
                access_token = new_at
                session["access_token"] = new_at
        except Exception:
            pass

    if steamid64 and _is_jwt_valid(access_token):
        return sid, f"{steamid64}%7C%7C{access_token}"
    return "", ""


def _read_resp_bytes(resp_or_err) -> bytes:
    raw = resp_or_err.read()
    enc = ""
    try:
        enc = str(resp_or_err.headers.get("Content-Encoding") or "").lower()
    except Exception:
        pass
    if enc == "gzip" or raw[:2] == b"\x1f\x8b":
        try:
            return gzip.decompress(raw)
        except Exception:
            pass
    return raw


def _resolve_session_and_cookies(account_id: str) -> tuple[dict | None, str, str, str]:
    """Lookup QR session and ensure community sessionid + steamLoginSecure cookies exist."""
    aid = str(account_id or "").strip()
    session = get_saved_session(aid)
    if session is None:
        all_sessions = load_saved_sessions()
        if not aid and all_sessions:
            session = all_sessions[0]
        else:
            return None, "", "", "no_saved_session"

    sid = str(session.get("community_sessionid") or "")
    sls = str(session.get("community_login_secure") or "")
    if not sid or not sls:
        sid, sls = _exchange_community_cookie(session)
        if sid and sls:
            session["community_sessionid"] = sid
            session["community_login_secure"] = sls
            save_session_account(session)
    if not sid or not sls:
        return session, "", "", "no_community_cookie"
    return session, sid, sls, ""


def subscribe_workshop_items(account_id: str, wids: list[str], unsubscribe: bool = False) -> dict:
    """
    Subscribe or unsubscribe one or more L4D2 (AppID 550) Steam Workshop items
    using the user's QR-authenticated Steam session.
    """
    clean_ids = list(dict.fromkeys(str(w).strip() for w in (wids or []) if str(w).strip().isdigit()))
    if not clean_ids:
        return {"ok": False, "error": "No valid Workshop IDs"}

    session, sid, sls, err_code = _resolve_session_and_cookies(account_id)
    if session is None or not sid or not sls:
        return {"ok": False, "need_qr_login": True, "wids": clean_ids, "unsubscribe": unsubscribe, "error": err_code}

    endpoint = WORKSHOP_UNSUBSCRIBE_URL if unsubscribe else WORKSHOP_SUBSCRIBE_URL
    succeeded: list[str] = []
    failed: list[dict] = []

    def do_one(wid: str, cur_sid: str, cur_sls: str) -> tuple[bool, bool, str]:
        body = urllib.parse.urlencode({
            "id": wid,
            "appid": L4D2_APPID,
            "sessionid": cur_sid,
        }).encode("utf-8")
        req = urllib.request.Request(
            endpoint,
            data=body,
            headers={
                "User-Agent": _CHROME_UA,
                "Origin": "https://steamcommunity.com",
                "Referer": f"https://steamcommunity.com/sharedfiles/filedetails/?id={wid}",
                "X-Requested-With": "XMLHttpRequest",
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                "Cookie": f"sessionid={cur_sid}; steamLoginSecure={cur_sls}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(_read_resp_bytes(resp).decode("utf-8", errors="replace"))
            sc = int(data.get("success", 0) or 0)
            if sc == 1:
                return True, False, ""
            # Only k_EResultNotLoggedOn (21) is unambiguously auth failure; 2/15 can be deleted/private items
            return False, (sc == 21), f"Steam returned success={sc}"
        except urllib.error.HTTPError as exc:
            if exc.code in (401, 403):
                return False, True, f"HTTP {exc.code}"
            return False, False, f"HTTP {exc.code}"
        except Exception as exc:
            return False, False, str(exc)

    refreshed = False
    for wid in clean_ids:
        ok, auth_err, err_msg = do_one(wid, sid, sls)
        if not ok and auth_err and not refreshed:
            refreshed = True
            new_sid, new_sls = _exchange_community_cookie(session)
            if new_sid and new_sls:
                sid, sls = new_sid, new_sls
                session["community_sessionid"] = sid
                session["community_login_secure"] = sls
                save_session_account(session)
                ok, auth_err, err_msg = do_one(wid, sid, sls)
        if ok:
            succeeded.append(wid)
        else:
            if auth_err:
                return {
                    "ok": False,
                    "need_qr_login": True,
                    "wids": clean_ids,
                    "succeeded": succeeded,
                    "unsubscribe": unsubscribe,
                    "error": err_msg,
                }
            failed.append({"wid": wid, "error": err_msg})

    return {
        "ok": len(succeeded) > 0,
        "unsubscribe": unsubscribe,
        "succeeded": succeeded,
        "failed": failed,
    }


def fetch_cloud_subscriptions(account_id: str, timeout: int = 15) -> tuple[bool, list[str], str]:
    """
    Fetch the live Steam Cloud L4D2 (AppID 550) Workshop subscriptions list for a QR-logged-in
    account via steamcommunity.com/profiles/<steamid64>/myworkshopfiles (parallel paginated fetch).
    Works even before Steam Desktop syncs 550_subscriptions.vdf AND on Dedicated Servers without Steam!
    Returns: (ok, ordered_unique_wids, error_msg)
    """
    from concurrent.futures import ThreadPoolExecutor

    session, sid, sls, err_code = _resolve_session_and_cookies(account_id)
    if session is None or not sid or not sls:
        return False, [], err_code

    steamid64 = str(session.get("steamid64") or "").strip()
    if not steamid64 and str(session.get("account_id") or "").isdigit():
        steamid64 = str(STEAMID64_BASE + int(session["account_id"]))
    if not steamid64:
        return False, [], "missing_steamid64"

    def _fetch_page(page_num: int, cur_sid: str, cur_sls: str) -> tuple[bool, bool, str, str]:
        url = (
            f"https://steamcommunity.com/profiles/{steamid64}/myworkshopfiles/"
            f"?browsesort=mysubscriptions&browsefilter=mysubscriptions&appid={L4D2_APPID}&numperpage=30&p={page_num}"
        )
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": _CHROME_UA,
                "Accept-Language": "en-US,en;q=0.9",
                "Cookie": f"sessionid={cur_sid}; steamLoginSecure={cur_sls}",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                html = _read_resp_bytes(resp).decode("utf-8", errors="replace")
            if 'id="loginForm"' in html or "g_steamID = false" in html:
                return False, True, "", "session_expired"
            return True, False, html, ""
        except urllib.error.HTTPError as exc:
            return False, (exc.code in (401, 403)), "", f"HTTP {exc.code}"
        except Exception as exc:
            return False, False, "", str(exc)

    def _fetch_page_with_retry(page_num: int, cur_sid: str, cur_sls: str) -> tuple[bool, bool, str, str]:
        last_res = (False, False, "", "unknown")
        for attempt in range(3):
            ok_p, auth_p, html_p, err_p = _fetch_page(page_num, cur_sid, cur_sls)
            if ok_p or auth_p:
                return ok_p, auth_p, html_p, err_p
            last_res = (ok_p, auth_p, html_p, err_p)
            if attempt < 2:
                time.sleep(0.4 * (attempt + 1))
        return last_res

    def _parse_page_ids(html: str) -> tuple[list[str], int]:
        ids = re.findall(r'id="Subscription(\d+)"', html)
        max_p = 1
        for m in re.findall(r'(?:pagelink|myworkshopfiles/)[^>]*?[?&]p=(\d+)', html):
            try:
                v = int(m)
                if v > max_p:
                    max_p = v
            except ValueError:
                pass
        m_tot = re.search(r'\bof\s+([\d,]+)\s+entries\b|共\s*([\d,]+)\s*项', html)
        if m_tot:
            raw_n = (m_tot.group(1) or m_tot.group(2) or "").replace(",", "")
            if raw_n.isdigit():
                tot_pages = (int(raw_n) + 29) // 30
                if tot_pages > max_p:
                    max_p = tot_pages
        return ids, min(max_p, 100)  # safety cap at 3000 items

    ok1, auth_err1, html1, err1 = _fetch_page_with_retry(1, sid, sls)
    if not ok1 and auth_err1:
        new_sid, new_sls = _exchange_community_cookie(session)
        if new_sid and new_sls:
            sid, sls = new_sid, new_sls
            session["community_sessionid"] = sid
            session["community_login_secure"] = sls
            save_session_account(session)
            ok1, auth_err1, html1, err1 = _fetch_page_with_retry(1, sid, sls)
    if not ok1:
        return False, [], err1 or "fetch_failed"

    p1_ids, max_page = _parse_page_ids(html1)
    if not p1_ids and "mysubscriptions" not in html1.lower():
        return False, [], "unexpected_html"

    page_results: dict[int, list[str]] = {1: p1_ids}
    if max_page > 1:
        cur_start = 2
        cur_end = max_page
        while cur_start <= cur_end:
            batch_pages = list(range(cur_start, cur_end + 1))
            next_max = cur_end
            with ThreadPoolExecutor(max_workers=min(3, len(batch_pages))) as pool:
                futs = {p: pool.submit(_fetch_page_with_retry, p, sid, sls) for p in batch_pages}
                for p, fut in futs.items():
                    ok_p, _, html_p, err_p = fut.result()
                    if not ok_p:
                        return False, [], f"page_{p}_failed:{err_p}"
                    ids_p, mp = _parse_page_ids(html_p)
                    page_results[p] = ids_p
                    if mp > next_max:
                        next_max = mp
            cur_start = cur_end + 1
            cur_end = min(next_max, 100)

    ordered: list[str] = []
    seen: set[str] = set()
    for p in sorted(page_results.keys()):
        for wid in page_results[p]:
            if wid.isdigit() and wid not in seen:
                seen.add(wid)
                ordered.append(wid)
    return True, ordered, ""


# =========================================================================
# Steam Workshop Browser (SSR JSON), Detail Gallery & Manual List Helpers
# =========================================================================

L4D2_TAG_GROUPS = [
    {
        "key": "game_content",
        "en": "GAME CONTENT",
        "zh": "游戏内容",
        "tags": [
            {"id": "Campaigns", "en": "Campaigns", "zh": "战役 / 地图"},
            {"id": "Weapons", "en": "Weapons", "zh": "武器"},
            {"id": "Items", "en": "Items", "zh": "物品"},
            {"id": "Sounds", "en": "Sounds", "zh": "音效"},
            {"id": "Scripts", "en": "Scripts", "zh": "脚本"},
            {"id": "UI", "en": "UI", "zh": "界面 / HUD"},
            {"id": "Textures", "en": "Textures", "zh": "材质"},
            {"id": "Models", "en": "Models", "zh": "模型"},
            {"id": "Miscellaneous", "en": "Miscellaneous", "zh": "杂项"},
        ],
    },
    {
        "key": "game_modes",
        "en": "GAME MODES",
        "zh": "游戏模式",
        "tags": [
            {"id": "Single Player", "en": "Single Player", "zh": "单人游戏"},
            {"id": "Co-op", "en": "Co-op", "zh": "合作战役"},
            {"id": "Versus", "en": "Versus", "zh": "对抗模式"},
            {"id": "Scavenge", "en": "Scavenge", "zh": "清道夫"},
            {"id": "Survival", "en": "Survival", "zh": "生存模式"},
            {"id": "Realism", "en": "Realism", "zh": "写实模式"},
            {"id": "Mutations", "en": "Mutations", "zh": "突变模式"},
        ],
    },
    {
        "key": "survivors",
        "en": "SURVIVORS",
        "zh": "生还者",
        "tags": [
            {"id": "Survivors", "en": "Survivors", "zh": "全部生还者"},
            {"id": "Bill", "en": "Bill", "zh": "比尔 (Bill)"},
            {"id": "Francis", "en": "Francis", "zh": "弗朗西斯 (Francis)"},
            {"id": "Louis", "en": "Louis", "zh": "路易斯 (Louis)"},
            {"id": "Zoey", "en": "Zoey", "zh": "佐伊 (Zoey)"},
            {"id": "Coach", "en": "Coach", "zh": "教练 (Coach)"},
            {"id": "Ellis", "en": "Ellis", "zh": "艾利斯 (Ellis)"},
            {"id": "Nick", "en": "Nick", "zh": "尼克 (Nick)"},
            {"id": "Rochelle", "en": "Rochelle", "zh": "罗雪儿 (Rochelle)"},
        ],
    },
    {
        "key": "infected",
        "en": "INFECTED",
        "zh": "感染者",
        "tags": [
            {"id": "Common Infected", "en": "Common Infected", "zh": "普通感染者"},
            {"id": "Special Infected", "en": "Special Infected", "zh": "特殊感染者"},
            {"id": "Boomer", "en": "Boomer", "zh": "Boomer (胖子)"},
            {"id": "Charger", "en": "Charger", "zh": "Charger (牛)"},
            {"id": "Hunter", "en": "Hunter", "zh": "Hunter (猎手)"},
            {"id": "Jockey", "en": "Jockey", "zh": "Jockey (猴子)"},
            {"id": "Smoker", "en": "Smoker", "zh": "Smoker (舌头)"},
            {"id": "Spitter", "en": "Spitter", "zh": "Spitter (口水)"},
            {"id": "Tank", "en": "Tank", "zh": "Tank (坦克)"},
            {"id": "Witch", "en": "Witch", "zh": "Witch (女巫)"},
        ],
    },
    {
        "key": "weapons",
        "en": "WEAPONS",
        "zh": "武器分类",
        "tags": [
            {"id": "Grenade Launcher", "en": "Grenade Launcher", "zh": "榴弹发射器"},
            {"id": "M60", "en": "M60", "zh": "M60 机枪"},
            {"id": "Melee", "en": "Melee", "zh": "近战武器"},
            {"id": "Pistol", "en": "Pistol", "zh": "手枪"},
            {"id": "Rifle", "en": "Rifle", "zh": "步枪"},
            {"id": "Shotgun", "en": "Shotgun", "zh": "霰弹枪"},
            {"id": "SMG", "en": "SMG", "zh": "冲锋枪"},
            {"id": "Sniper", "en": "Sniper", "zh": "狙击枪"},
            {"id": "Throwable", "en": "Throwable", "zh": "投掷物"},
        ],
    },
    {
        "key": "items",
        "en": "ITEMS",
        "zh": "医疗与道具",
        "tags": [
            {"id": "Adrenaline", "en": "Adrenaline", "zh": "肾上腺素"},
            {"id": "Defibrillator", "en": "Defibrillator", "zh": "电击器"},
            {"id": "Medkit", "en": "Medkit", "zh": "医疗包"},
            {"id": "Pills", "en": "Pills", "zh": "止痛药"},
            {"id": "Other", "en": "Other", "zh": "其他道具"},
        ],
    },
]

_CACHE_LOCK = threading.Lock()
_BROWSE_CACHE: OrderedDict[tuple, tuple[float, dict]] = OrderedDict()
_DETAIL_CACHE: OrderedDict[str, tuple[float, dict]] = OrderedDict()
_ITEM_SUMMARY_CACHE: OrderedDict[str, dict] = OrderedDict()
_CACHE_TTL_BROWSE = 300.0
_CACHE_TTL_DETAIL = 600.0
_CACHE_MAX_BROWSE = 128
_CACHE_MAX_DETAIL = 256
_CACHE_MAX_SUMMARY = 2000


def _cache_set_summary(wid: str, item: dict) -> None:
    with _CACHE_LOCK:
        _ITEM_SUMMARY_CACHE[wid] = dict(item)
        _ITEM_SUMMARY_CACHE.move_to_end(wid)
        while len(_ITEM_SUMMARY_CACHE) > _CACHE_MAX_SUMMARY:
            _ITEM_SUMMARY_CACHE.popitem(last=False)


def _cache_get_summary(wid: str) -> dict:
    with _CACHE_LOCK:
        val = _ITEM_SUMMARY_CACHE.get(wid)
        return dict(val) if val else {}


def _build_api_summary_item(d: dict, cached: dict | None = None) -> dict:
    c = cached or {}
    wid = str(d.get("publishedfileid", ""))
    creator = str(d.get("creator", ""))
    return {
        "wid": wid,
        "title": str(d.get("title", wid)).replace("\r", " ").replace("\n", " ").strip(),
        "short_description": str(d.get("description", ""))[:220],
        "preview_url": str(d.get("preview_url", "")),
        "creator": creator,
        "author": c.get("author") or creator,
        "author_avatar": c.get("author_avatar") or "",
        "size": int(d.get("file_size", 0) or 0),
        "time_created": int(d.get("time_created", 0) or 0),
        "time_updated": int(d.get("time_updated", 0) or 0),
        "star_rating": int(c.get("star_rating", 0)),
        "total_votes": int(c.get("total_votes", 0)),
        "subscriptions": int(d.get("subscriptions", 0) or 0),
        "favorited": int(d.get("favorited", 0) or 0),
        "views": int(d.get("views", 0) or 0),
        "num_comments": int(c.get("num_comments", 0)),
        "tags": [str(t.get("tag", "")) for t in (d.get("tags") or []) if t.get("tag")],
    }


def _fetch_file_details_batch(wids: list[str]) -> list[dict]:
    out: list[dict] = []
    for start in range(0, len(wids), 100):
        chunk = wids[start:start + 100]
        payload: dict[str, str] = {"itemcount": str(len(chunk))}
        for i, wid in enumerate(chunk):
            payload[f"publishedfileids[{i}]"] = wid
        res = _post_form_json(API_FILE_DETAILS, payload)
        out.extend(res.get("response", {}).get("publishedfiledetails", []))
    return out


def _fetch_html(url: str, timeout: int = 20) -> str:
    req = urllib.request.Request(
        validate_http_url(url),
        headers={
            "User-Agent": _CHROME_UA,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return _read_resp_bytes(resp).decode("utf-8", errors="replace")


def _avatar_from_sha(sha_obj) -> str:
    if isinstance(sha_obj, dict) and isinstance(sha_obj.get("v"), list) and len(sha_obj["v"]) == 20:
        try:
            hex_str = bytes(sha_obj["v"]).hex()
            if hex_str != "0" * 40:
                return f"https://avatars.fastly.steamstatic.com/{hex_str}_medium.jpg"
        except Exception:
            pass
    return ""


def _parse_ssr_browse(html_text: str) -> dict | None:
    """Parse Steam's modern React SSR embedded JSON for /workshop/browse."""
    for script_body in re.findall(r"<script[^>]*>(.*?)</script>", html_text, re.S):
        s = script_body.strip()
        if not s.startswith("{") or '"renderContext"' not in s:
            continue
        try:
            root = json.loads(s)
            rc = root.get("renderContext") or {}
            qd_raw = rc.get("queryData")
            qd = json.loads(qd_raw) if isinstance(qd_raw, str) else qd_raw
            if not isinstance(qd, dict):
                continue
            queries = qd.get("queries") or []
            browse_data = None
            players: dict[str, dict] = {}
            for q in queries:
                qk = q.get("queryKey") or []
                if not isinstance(qk, list) or not qk:
                    continue
                st_data = (q.get("state") or {}).get("data")
                if qk[0] == "workshop_browse" and isinstance(st_data, dict):
                    browse_data = st_data
                elif qk[0] == "PlayerLinkDetails" and len(qk) >= 2 and isinstance(st_data, dict):
                    pub = st_data.get("public_data") or {}
                    players[str(qk[1])] = {
                        "name": str(pub.get("persona_name") or ""),
                        "avatar": _avatar_from_sha(pub.get("sha_digest_avatar")),
                        "profile_url": str(pub.get("profile_url") or ""),
                    }
            if browse_data is None:
                continue

            items: list[dict] = []
            for r in browse_data.get("results") or []:
                wid = str(r.get("publishedfileid") or "").strip()
                if not wid:
                    continue
                creator_id = str(r.get("creator") or "")
                p_info = players.get(creator_id, {})
                tags = []
                for t in r.get("tags") or []:
                    tname = str(t.get("tag") or t.get("display_name") or "").strip()
                    if tname and tname not in tags:
                        tags.append(tname)
                item = {
                    "wid": wid,
                    "title": str(r.get("title") or wid).replace("\r", " ").replace("\n", " ").strip(),
                    "short_description": str(r.get("short_description") or "").strip(),
                    "preview_url": str(r.get("preview_url") or "").strip(),
                    "creator": creator_id,
                    "author": p_info.get("name") or creator_id,
                    "author_avatar": p_info.get("avatar") or "",
                    "size": int(r.get("file_size") or 0),
                    "time_created": int(r.get("time_created") or 0),
                    "time_updated": int(r.get("time_updated") or 0),
                    "star_rating": int(r.get("star_rating") or 0),
                    "total_votes": int(r.get("total_votes") or 0),
                    "subscriptions": int(r.get("subscriptions") or 0),
                    "favorited": int(r.get("favorited") or 0),
                    "views": int(r.get("views") or 0),
                    "num_comments": int(r.get("num_comments_public") or 0),
                    "tags": tags,
                }
                _cache_set_summary(wid, item)
                items.append(item)

            return {
                "items": items,
                "current_page": int(browse_data.get("current_page") or 1),
                "total_pages": int(browse_data.get("total_pages") or 1),
                "total_count": int(browse_data.get("total_count") or len(items)),
            }
        except Exception:
            continue
    return None


def browse_workshop(
    query: str = "",
    sort: str = "trend",
    days: int = 7,
    tags: list[str] | None = None,
    page: int = 1,
    id_mode: bool = False,
) -> dict:
    """
    Full-featured L4D2 (AppID 550) Workshop browser supporting sorting, timeframe,
    official multi-tag filters, keyword/ID search, and pagination.
    """
    q = (query or "").strip()
    clean_tags = sorted({str(t).strip() for t in (tags or []) if str(t).strip()})
    page = max(1, int(page or 1))
    valid_sorts = {"trend", "toprated", "totaluniquesubscribers", "lastupdated", "mostrecent", "textsearch"}
    eff_sort = sort if sort in valid_sorts else "trend"
    if q and not id_mode and eff_sort == "trend":
        eff_sort = "textsearch"

    # Direct ID or URL lookup (or explicit ID search mode)
    direct_ids: list[str] = []
    if q:
        url_ids = re.findall(r"[?&]id=(\d+)", q)
        if url_ids:
            direct_ids = list(dict.fromkeys(url_ids))
        elif q.isdigit():
            direct_ids = [q]
        elif id_mode:
            direct_ids = list(dict.fromkeys(re.findall(r"\b(\d{6,})\b", q)))

    if direct_ids:
        details = _fetch_file_details_batch(direct_ids)
        items: list[dict] = []
        for d in details:
            if int(d.get("result", 0) or 0) != 1:
                continue
            wid = str(d.get("publishedfileid", ""))
            item = _build_api_summary_item(d, _cache_get_summary(wid))
            _cache_set_summary(wid, item)
            items.append(item)
        return {
            "items": items,
            "current_page": 1,
            "total_pages": 1,
            "total_count": len(items),
            "browse_url": f"https://steamcommunity.com/sharedfiles/filedetails/?id={direct_ids[0]}",
        }

    # Build Steam Workshop Browse URL
    qparams: list[tuple[str, str]] = [
        ("appid", L4D2_APPID),
        ("browsesort", eff_sort),
        ("section", "readytouseitems"),
        ("p", str(page)),
    ]
    if eff_sort in ("trend", "toprated"):
        qparams.append(("days", str(days)))
    if q:
        qparams.append(("searchtext", q))
    for t in clean_tags:
        qparams.append(("requiredtags[]", t))

    browse_url = f"{WORKSHOP_BROWSE_URL}?{urllib.parse.urlencode(qparams)}"
    cache_key = (q, eff_sort, days if eff_sort in ("trend", "toprated") else None, tuple(clean_tags), page)
    now = time.monotonic()
    with _CACHE_LOCK:
        cached_entry = _BROWSE_CACHE.get(cache_key)
        if cached_entry and (now - cached_entry[0]) < _CACHE_TTL_BROWSE:
            _BROWSE_CACHE.move_to_end(cache_key)
            return dict(cached_entry[1])

    html_text = _fetch_html(browse_url, timeout=22)
    parsed = _parse_ssr_browse(html_text)
    if parsed is not None:
        parsed["browse_url"] = browse_url
        with _CACHE_LOCK:
            _BROWSE_CACHE[cache_key] = (now, dict(parsed))
            _BROWSE_CACHE.move_to_end(cache_key)
            while len(_BROWSE_CACHE) > _CACHE_MAX_BROWSE:
                _BROWSE_CACHE.popitem(last=False)
        return parsed

    # Fallback: legacy regex + GetPublishedFileDetails
    seen: set[str] = set()
    wids: list[str] = []
    matches = re.findall(r'filedetails/\?id=(\d+)(?:&amp;|&)searchtext=', html_text)
    if not matches:
        matches = re.findall(r'filedetails/\?id=(\d+)', html_text)
    for wid in matches:
        if wid not in seen:
            seen.add(wid)
            wids.append(wid)
        if len(wids) >= 30:
            break

    items = []
    if wids:
        details = _fetch_file_details_batch(wids)
        by_id = {
            str(d.get("publishedfileid", "")): d
            for d in details
            if int(d.get("result", 0) or 0) == 1
        }
        for wid in wids:
            d = by_id.get(wid)
            if not d:
                continue
            item = _build_api_summary_item(d)
            _cache_set_summary(wid, item)
            items.append(item)

    result = {
        "items": items,
        "current_page": page,
        "total_pages": page + (1 if len(items) >= 24 else 0),
        "total_count": len(items),
        "browse_url": browse_url,
    }
    with _CACHE_LOCK:
        _BROWSE_CACHE[cache_key] = (now, dict(result))
        _BROWSE_CACHE.move_to_end(cache_key)
        while len(_BROWSE_CACHE) > _CACHE_MAX_BROWSE:
            _BROWSE_CACHE.popitem(last=False)
    return result


def get_workshop_detail(wid: str) -> dict:
    """
    Fetch full Workshop item details including multi-image gallery, YouTube video previews,
    star rating, creator avatar, required items, stats, and full BBCode description.
    """
    clean_id = str(wid or "").strip()
    if not clean_id.isdigit():
        raise ValueError("Invalid Workshop ID")

    now = time.monotonic()
    with _CACHE_LOCK:
        cached = _DETAIL_CACHE.get(clean_id)
        if cached and (now - cached[0]) < _CACHE_TTL_DETAIL:
            _DETAIL_CACHE.move_to_end(clean_id)
            return dict(cached[1])

    # Step 1: Reliable Steam Web API metadata (never rate-limited like HTML)
    res = _post_form_json(API_FILE_DETAILS, {
        "itemcount": "1",
        "publishedfileids[0]": clean_id,
    })
    details = res.get("response", {}).get("publishedfiledetails", [])
    api_d = details[0] if details and int(details[0].get("result", 0) or 0) == 1 else {}
    summary = _cache_get_summary(clean_id)

    preview_url = str(api_d.get("preview_url") or summary.get("preview_url") or "").strip()
    media: list[dict] = []
    seen_media: set[str] = set()

    def add_image(url: str, thumb: str = "") -> None:
        u = (url or "").strip()
        if not u:
            return
        norm = u.split("?")[0]
        if norm in seen_media:
            return
        seen_media.add(norm)
        media.append({"type": "image", "url": u, "thumb": thumb or u})

    def add_video(yt_id: str) -> None:
        yid = (yt_id or "").strip()
        if not yid or f"yt:{yid}" in seen_media:
            return
        seen_media.add(f"yt:{yid}")
        media.append({
            "type": "video",
            "youtube_id": yid,
            "thumb": f"https://i.ytimg.com/vi/{yid}/hqdefault.jpg",
            "embed_url": f"https://www.youtube.com/embed/{yid}?autoplay=1&rel=0",
            "watch_url": f"https://www.youtube.com/watch?v={yid}",
        })

    star_rating = int(summary.get("star_rating") or 0)
    total_votes = int(summary.get("total_votes") or 0)
    ratings_text = ""
    author = str(summary.get("author") or api_d.get("creator") or "")
    author_avatar = str(summary.get("author_avatar") or "")
    required_items: list[dict] = []

    # Step 2: Enrich gallery (all screenshots, YouTube videos, required items, creator avatar) from filedetails HTML
    detail_url = f"https://steamcommunity.com/sharedfiles/filedetails/?id={clean_id}"
    try:
        dhtml = _fetch_html(detail_url, timeout=18)

        # Videos (YouTube IDs from rgMovieFlashvars / highlight strip / thumbnails)
        yt_matches = re.findall(
            r'YOUTUBE_VIDEO_ID["\']?\s*[:=]\s*["\']([A-Za-z0-9_-]{6,})["\']'
            r'|youtube\.com/embed/([A-Za-z0-9_-]{6,})'
            r'|img\.youtube\.com/vi/([A-Za-z0-9_-]{6,})'
            r'|i\.ytimg\.com/vi/([A-Za-z0-9_-]{6,})',
            dhtml,
        )
        for tup in yt_matches:
            yid = next((x for x in tup if x), "")
            if yid:
                add_video(yid)

        # Full-res screenshots from highlight strip thumbnails, JS arrays & ShowEnlargedImagePreview
        for raw_thumb in re.findall(r'highlight_strip_screenshot[^>]*>\s*<img[^>]+src="([^"]+)"', dhtml, re.S):
            base_url = raw_thumb.split("?")[0]
            thumb_hq = f"{base_url}?imw=268&imh=150&ima=fit&impolicy=Letterbox&imcolor=%23000000&letterbox=true"
            add_image(base_url, thumb=thumb_hq)
        for url in re.findall(r'rgFullScreenshotURLs\s*\[\s*[\'"]?\d+[\'"]?\s*\]\s*=\s*[\'"]([^\'"]+)[\'"]', dhtml):
            add_image(url.replace(r"\/", "/"))
        for url in re.findall(r"ShowEnlargedImagePreview\(\s*'([^']+)'", dhtml):
            add_image(url)
        for url in re.findall(r'rgScreenshotURLs\s*\[\s*[\'"]?\d+[\'"]?\s*\]\s*=\s*[\'"]([^\'"]+)[\'"]', dhtml):
            add_image(url.replace(r"\/", "/"))

        # Star rating & rating count
        star_m = re.search(r'class="fileRatingDetails"[^>]*>.*?/(\d)-star(?:_large)?\.png', dhtml, re.S)
        if star_m:
            star_rating = int(star_m.group(1))
        num_m = re.search(r'class="numRatings"[^>]*>(.*?)</div>', dhtml, re.S)
        if num_m:
            ratings_text = html_lib.unescape(re.sub(r"<[^>]+>", "", num_m.group(1))).strip()
            digits = re.sub(r"[^\d]", "", ratings_text)
            if digits.isdigit():
                total_votes = int(digits)

        # Creator display name & avatar
        creator_m = re.search(r'class="creatorsBlock".*?class="friendBlockContent"[^>]*>(.*?)<br', dhtml, re.S)
        if creator_m:
            cname = html_lib.unescape(re.sub(r"<[^>]+>", "", creator_m.group(1))).strip()
            if cname:
                author = cname
        avatar_m = re.search(r'class="creatorsBlock".*?class="playerAvatar[^"]*"[^>]*>.*?<img[^>]+src="([^"]+)"', dhtml, re.S)
        if avatar_m:
            author_avatar = avatar_m.group(1).strip()

        # Required items (dependencies / multi-part packs)
        req_m = re.search(r'id="RequiredItems"[^>]*>(.*?)</div>\s*</div>', dhtml, re.S)
        if req_m:
            seen_req: set[str] = set()
            for r_wid, r_title in re.findall(
                r'filedetails/\?id=(\d+)[^>]*>.*?class="requiredItem"[^>]*>(.*?)</div>',
                req_m.group(1),
                re.S,
            ):
                if r_wid not in seen_req and r_wid != clean_id:
                    seen_req.add(r_wid)
                    required_items.append({
                        "wid": r_wid,
                        "title": html_lib.unescape(re.sub(r"<[^>]+>", "", r_title)).strip() or r_wid,
                    })
    except Exception:
        pass

    # Always guarantee main preview image exists in gallery
    if preview_url:
        add_image(preview_url)

    tags = [str(t.get("tag", "")) for t in (api_d.get("tags") or []) if t.get("tag")]
    if not tags:
        tags = list(summary.get("tags") or [])

    detail = {
        "wid": clean_id,
        "title": str(api_d.get("title") or summary.get("title") or clean_id).replace("\r", " ").replace("\n", " ").strip(),
        "description": str(api_d.get("description") or summary.get("short_description") or ""),
        "preview_url": preview_url,
        "media": media,
        "creator": str(api_d.get("creator") or summary.get("creator") or ""),
        "author": author or str(api_d.get("creator") or ""),
        "author_avatar": author_avatar,
        "size": int(api_d.get("file_size") or summary.get("size") or 0),
        "time_created": int(api_d.get("time_created") or summary.get("time_created") or 0),
        "time_updated": int(api_d.get("time_updated") or summary.get("time_updated") or 0),
        "star_rating": star_rating,
        "total_votes": total_votes,
        "ratings_text": ratings_text,
        "views": int(api_d.get("views") or summary.get("views") or 0),
        "subscriptions": int(api_d.get("subscriptions") or summary.get("subscriptions") or 0),
        "favorited": int(api_d.get("favorited") or summary.get("favorited") or 0),
        "lifetime_subscriptions": int(api_d.get("lifetime_subscriptions") or 0),
        "lifetime_favorited": int(api_d.get("lifetime_favorited") or 0),
        "tags": tags,
        "required_items": required_items,
        "steam_url": detail_url,
    }
    with _CACHE_LOCK:
        _DETAIL_CACHE[clean_id] = (now, dict(detail))
        _DETAIL_CACHE.move_to_end(clean_id)
        while len(_DETAIL_CACHE) > _CACHE_MAX_DETAIL:
            _DETAIL_CACHE.popitem(last=False)
    return detail


def search_workshop(query: str, page: int = 1) -> list[dict]:
    """Backward-compatible wrapper around browse_workshop."""
    res = browse_workshop(query=query, sort="textsearch", page=page)
    return res.get("items", [])


def _extract_wid_from_line(line: str) -> str:
    s = line.strip()
    if not s or s.startswith("#"):
        return ""
    if s.isdigit():
        return s
    m = re.search(r"[?&]id=(\d+)", s)
    return m.group(1) if m else ""


def get_manual_workshop_ids() -> list[str]:
    if not SOURCES_PATH.is_file():
        return []
    out: list[str] = []
    seen: set[str] = set()
    try:
        text = decode_text_bytes(SOURCES_PATH.read_bytes())
    except OSError:
        return []
    for ln in text.splitlines():
        wid = _extract_wid_from_line(ln)
        if wid and wid not in seen:
            seen.add(wid)
            out.append(wid)
    return out


def add_manual_workshop_ids(wids: list[str], titles: dict[str, str] | None = None) -> int:
    """Append Workshop IDs to workshop_sources.txt if not already present. Returns count added."""
    with interprocess_file_lock(SOURCES_LOCK_PATH):
        existing_lines = decode_text_bytes(SOURCES_PATH.read_bytes()).splitlines() if SOURCES_PATH.is_file() else []
        existing_ids = {_extract_wid_from_line(ln) for ln in existing_lines}
        existing_ids.discard("")

        added = 0
        new_lines = list(existing_lines)
        for wid in wids:
            w = str(wid).strip()
            if not w.isdigit() or w in existing_ids:
                continue
            existing_ids.add(w)
            raw_title = str((titles or {}).get(w, "") or "")
            title = re.sub(r"[\r\n]+", " ", raw_title).strip()
            comment = f"  # {title}" if title else ""
            new_lines.append(f"https://steamcommunity.com/sharedfiles/filedetails/?id={w}{comment}")
            added += 1

        if added > 0:
            atomic_write_text(SOURCES_PATH, "\n".join(new_lines) + "\n", encoding="utf-8", newline="\n")
        return added


def remove_manual_workshop_ids(wids: list[str]) -> int:
    """Remove specified Workshop IDs from workshop_sources.txt. Returns count removed."""
    target = {str(w).strip() for w in wids if str(w).strip().isdigit()}
    if not target:
        return 0

    with interprocess_file_lock(SOURCES_LOCK_PATH):
        if not SOURCES_PATH.is_file():
            return 0
        lines = decode_text_bytes(SOURCES_PATH.read_bytes()).splitlines()
        kept: list[str] = []
        removed = 0
        for ln in lines:
            wid = _extract_wid_from_line(ln)
            if wid and wid in target:
                removed += 1
                continue
            kept.append(ln)

        if removed > 0:
            atomic_write_text(
                SOURCES_PATH,
                "\n".join(kept) + ("\n" if kept else ""),
                encoding="utf-8",
                newline="\n",
            )
        return removed
