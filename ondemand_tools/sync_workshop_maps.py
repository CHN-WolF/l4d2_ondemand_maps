#!/usr/bin/env python3
"""
L4D2 On-Demand Map Library & Offline Steam Workshop Auto-Updater
- Checks & downloads Steam Workshop map updates/new items WITHOUT launching L4D2
  (Steam Web API direct CDN + automatic SteamCMD anonymous fallback).
- Reads maps from the user-selected client game directory (addons/ and addons/workshop/)
  and offline _workshop_cache (writes downloaded client maps when client reuse is active).
- Groups single-part & multi-part third-party campaigns accurately using 5 signals:
  mission name, BSP-in-mission match, Steam creator + normalized title, addoninfo,
  and optional custom_groups.json overrides.
- Uses 0-byte same-drive NTFS hardlinks inside <library_root>\\<campaign_key>\\
  so the server can load any campaign without increasing disk usage.
- Generates <server_left4dead2_dir>\\addons\\sourcemod\\configs\\ondemand_maps.cfg.
- Supports 1-click reversible on-demand mode (--enable-cold-mode / --disable-cold-mode).
"""

import argparse
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import ctypes
import json
import os
import queue
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
try:
    import winreg
except ImportError:
    winreg = None
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

from common_io import (
    L4D2_APPID,
    MAX_VPK_TREE_BYTES,
    STEAMID64_BASE,
    VPK_MAGIC,
    VPK_MAGIC_BYTES,
    atomic_write_json,
    atomic_write_text,
    decode_text_bytes,
    is_reparse_point,
    safe_load_json,
    validate_http_url,
)

OFFICIAL_MISSIONS = {
    "l4d2c1", "l4d2c2", "l4d2c3", "l4d2c4", "l4d2c5", "l4d2c6", "l4d2c7",
    "l4d2c8", "l4d2c9", "l4d2c10", "l4d2c11", "l4d2c12", "l4d2c13", "l4d2c14",
    "hospital", "garage", "smalltown", "airport", "farm", "river", "lighthouse",
    "credits", "campaign1", "campaign2", "campaign3", "campaign4", "campaign5",
    "campaign6", "campaign7", "campaign8", "campaign9", "campaign10", "campaign11",
    "campaign12", "campaign13", "campaign14",
}

WEAPON_ONLY_TAGS = {
    "pistol", "rifle", "shotgun", "smg", "sniper", "melee", "magnum",
    "ak47", "m16", "awp", "grenade launcher", "weapons", "survivors",
    "bill", "zoey", "louis", "francis", "nick", "rochelle", "coach", "ellis",
    "ui", "hud", "items",
}

CAMPAIGN_TAGS = {"campaigns", "co-op", "versus", "survival", "scavenge", "realism"}

FILE_ATTRIBUTE_REPARSE_POINT = 0x0400

API_FILE_DETAILS = "https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/"
API_COLLECTION_DETAILS = "https://api.steampowered.com/ISteamRemoteStorage/GetCollectionDetails/v1/"

DEFAULT_DOWNLOAD_MODE = "http"   # "http" | "steamcmd"
DEFAULT_DOWNLOAD_THREADS = 16
MIN_DOWNLOAD_THREADS = 1
MAX_DOWNLOAD_THREADS = 16
PROGRESS_PREFIX = "@@PROGRESS@@"
_STDOUT_LOCK = threading.Lock()


def clamp_download_threads(val) -> int:
    try:
        n = int(round(float(val)))
    except (TypeError, ValueError):
        return DEFAULT_DOWNLOAD_THREADS
    return max(MIN_DOWNLOAD_THREADS, min(MAX_DOWNLOAD_THREADS, n))


def normalize_download_mode(val) -> str:
    return "steamcmd" if str(val or "").strip().lower() == "steamcmd" else "http"


def is_gui_progress_mode() -> bool:
    return os.environ.get("ONDEMAND_GUI_PROGRESS") == "1"


def log(msg: str) -> None:
    with _STDOUT_LOCK:
        print(msg, flush=True)


def load_config() -> dict:
    cfg_path = Path(__file__).resolve().parent / "config.json"
    return safe_load_json(cfg_path, {})


def resolve_steamcmd_exe(cfg: dict) -> Path | None:
    """Resolve steamcmd.exe from either a file path or a directory path."""
    raw = str(cfg.get("steamcmd_exe") or cfg.get("steamcmd_dir") or "").strip()
    if not raw:
        return None
    p = Path(raw)
    if p.is_dir():
        return p / "steamcmd.exe"
    return p


def resolve_client_l4d2_dir(cfg: dict) -> Path | None:
    """Resolve the client's left4dead2 directory without modifying it, or None if disabled/unset."""
    if cfg.get("_no_client_reuse"):
        return None
    raw = str(cfg.get("client_left4dead2_dir") or "").strip()
    if raw:
        p = Path(raw)
        if (p / "left4dead2" / "addons").is_dir():
            return p / "left4dead2"
        return p
    raw_root = str(cfg.get("client_root") or "").strip()
    if raw_root:
        p = Path(raw_root)
        return p / "left4dead2" if (p / "left4dead2").is_dir() else p
    legacy_ws = str(cfg.get("steam_workshop_dir") or "").strip()
    if legacy_ws:
        p = Path(legacy_ws)
        if p.name.lower() == "workshop" and p.parent.name.lower() == "addons":
            return p.parent.parent
    return None


# =========================================================================
# Valve KeyValues Tokenizer & Parser
# =========================================================================

def tokenize_kv(text: str) -> list[str]:
    tokens: list[str] = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch in " \t\r\n":
            i += 1
            continue
        if ch == "/" and i + 1 < n and text[i + 1] == "/":
            nl = text.find("\n", i)
            i = n if nl == -1 else nl + 1
            continue
        if ch in "{}":
            tokens.append(ch)
            i += 1
            continue
        if ch == '"':
            i += 1
            buf = []
            while i < n:
                c = text[i]
                if c == "\\" and i + 1 < n and text[i + 1] in ('"', "\\", "n", "t"):
                    nxt = text[i + 1]
                    buf.append("\n" if nxt == "n" else ("\t" if nxt == "t" else nxt))
                    i += 2
                    continue
                if c == '"':
                    i += 1
                    break
                buf.append(c)
                i += 1
            tokens.append("".join(buf))
            continue
        # Unquoted token
        start = i
        while i < n and text[i] not in ' \t\r\n{}"':
            if text[i] == "/" and i + 1 < n and text[i + 1] == "/":
                break
            i += 1
        tokens.append(text[start:i])
    return tokens


def parse_kv(text: str) -> list[tuple[str, object]]:
    """Parse Valve KeyValues into ordered list of (key, value_or_sublist) with bounded depth."""
    tokens = tokenize_kv(text)
    pos = 0
    n = len(tokens)

    def parse_block(depth: int = 0) -> list[tuple[str, object]]:
        nonlocal pos
        items: list[tuple[str, object]] = []
        if depth > 64:
            return items
        while pos < n:
            tok = tokens[pos]
            if tok == "}":
                pos += 1
                break
            if tok == "{":
                pos += 1
                parse_block(depth + 1)
                continue
            key = tok
            pos += 1
            if pos >= n:
                break
            if tokens[pos] == "{":
                pos += 1
                sub = parse_block(depth + 1)
                items.append((key, sub))
            elif tokens[pos] == "}":
                continue
            else:
                val = tokens[pos]
                pos += 1
                items.append((key, val))
        return items

    return parse_block(0)


def kv_get_first(items: list[tuple[str, object]], key_lower: str):
    for k, v in items:
        if k.lower() == key_lower:
            return v
    return None


# =========================================================================
# VPK Reader (Fast Pure-Python Header + Targeted File Extraction)
# =========================================================================

@dataclass
class MissionParsed:
    name: str
    display_title: str
    chapters: list[tuple[str, str]]  # (map_bsp_stem, display_name)
    all_maps: set[str]
    modes: list[str]
    source_mission_file: str


@dataclass
class VpkInfo:
    path: Path
    source_kind: str  # "steam", "cache", "manual_cache", "manual_addons"
    workshop_id: str = ""
    size: int = 0
    bsps: set[str] = field(default_factory=set)
    missions: list[MissionParsed] = field(default_factory=list)
    addon_title: str = ""
    addon_author: str = ""
    addon_is_campaign: bool = False
    ws_title: str = ""
    ws_creator: str = ""
    ws_filename: str = ""
    ws_tags: list[str] = field(default_factory=list)


def parse_mission_text(text: str, mission_filename: str) -> MissionParsed | None:
    root = parse_kv(text)
    if not root:
        return None
    # Root section is usually "mission"
    body = None
    for k, v in root:
        if isinstance(v, list):
            body = v
            break
    if not isinstance(body, list):
        return None

    name_val = kv_get_first(body, "name")
    title_val = kv_get_first(body, "displaytitle")
    modes_val = kv_get_first(body, "modes")

    name = str(name_val).strip() if (isinstance(name_val, str) and name_val.strip()) else mission_filename
    display_title = str(title_val).strip() if (isinstance(title_val, str) and title_val.strip()) else name

    if not isinstance(modes_val, list):
        return None

    mode_chapters: dict[str, list[tuple[int, str, str]]] = {}
    all_maps: set[str] = set()
    modes_found: list[str] = []

    for mode_key, mode_body in modes_val:
        if not isinstance(mode_body, list):
            continue
        ml = mode_key.lower()
        chaps: list[tuple[int, str, str]] = []
        for idx_key, chap_body in mode_body:
            if not isinstance(chap_body, list):
                continue
            m = kv_get_first(chap_body, "map")
            if not isinstance(m, str) or not m.strip():
                continue
            map_stem = m.strip()
            if map_stem.lower().endswith(".bsp"):
                map_stem = map_stem[:-4]
            # Normalize path prefixes if any
            if "/" in map_stem or "\\" in map_stem:
                map_stem = map_stem.replace("\\", "/").split("/")[-1]
            disp = kv_get_first(chap_body, "displayname")
            disp_str = str(disp).strip() if isinstance(disp, str) and disp.strip() else map_stem
            try:
                order = int(idx_key)
            except ValueError:
                order = 999
            chaps.append((order, map_stem, disp_str))
            all_maps.add(map_stem.lower())
        if chaps:
            chaps.sort(key=lambda x: x[0])
            mode_chapters[ml] = chaps
            modes_found.append(ml)

    if not mode_chapters:
        return None

    preferred_order = ("coop", "realism", "versus", "survival", "scavenge")
    chosen = None
    for pref in preferred_order:
        if pref in mode_chapters:
            chosen = mode_chapters[pref]
            break
    if chosen is None:
        chosen = next(iter(mode_chapters.values()))

    chapters = [(m, d) for _, m, d in chosen]
    return MissionParsed(
        name=name,
        display_title=display_title,
        chapters=chapters,
        all_maps=all_maps,
        modes=modes_found,
        source_mission_file=mission_filename,
    )


def inspect_vpk(path: Path, source_kind: str, workshop_id: str = "") -> VpkInfo:
    info = VpkInfo(path=path, source_kind=source_kind, workshop_id=workshop_id)
    try:
        info.size = path.stat().st_size
    except OSError:
        return info

    try:
        with path.open("rb") as f:
            file_size = os.fstat(f.fileno()).st_size
            info.size = file_size
            hdr = f.read(12)
            if len(hdr) < 12:
                return info
            sig, ver, tree_size = struct.unpack("<III", hdr)
            if sig != VPK_MAGIC or ver not in (1, 2):
                return info
            if ver == 2:
                if len(f.read(16)) < 16:
                    return info
                header_size = 28
            else:
                header_size = 12
            if tree_size > MAX_VPK_TREE_BYTES or header_size + tree_size > file_size:
                return info
            data_base = header_size + tree_size
            tree = f.read(tree_size)
            if len(tree) < tree_size:
                return info

            pos = 0
            tlen = len(tree)

            def read_cstr() -> str:
                nonlocal pos
                end = tree.find(b"\x00", pos)
                if end == -1:
                    pos = tlen
                    return ""
                s = tree[pos:end].decode("utf-8", errors="replace")
                pos = end + 1
                return s

            mission_entries: list[tuple[str, bytes, int, int, int]] = []
            addoninfo_entry = None
            corrupt = False

            while pos < tlen and not corrupt:
                ext = read_cstr()
                if not ext:
                    break
                ext_l = ext.lower()
                while pos < tlen and not corrupt:
                    directory = read_cstr()
                    if not directory:
                        break
                    dir_l = directory.strip().lower()
                    while pos < tlen:
                        fname = read_cstr()
                        if not fname:
                            break
                        if pos + 18 > tlen:
                            corrupt = True
                            break
                        crc, pb, arch, off, ln, term = struct.unpack_from("<IHHIIH", tree, pos)
                        pos += 18
                        if pb > 0:
                            if pos + pb > tlen:
                                corrupt = True
                                break
                            preload = tree[pos:pos + pb]
                            pos += pb
                        else:
                            preload = b""
                        if term != 0xFFFF:
                            corrupt = True
                            break

                        if ext_l == "bsp" and dir_l == "maps":
                            info.bsps.add(fname.lower())
                        elif ext_l == "txt" and dir_l == "missions":
                            mission_entries.append((fname, preload, arch, off, ln))
                        elif ext_l == "txt" and dir_l == "" and fname.lower() == "addoninfo":
                            addoninfo_entry = (preload, arch, off, ln)

            def extract_bytes(preload: bytes, arch: int, off: int, ln: int) -> bytes:
                if ln <= 0:
                    return preload
                max_ln = min(ln, 4 * 1024 * 1024)
                if arch == 0x7FFF:
                    abs_off = data_base + off
                    if abs_off >= file_size:
                        return preload
                    read_ln = min(max_ln, file_size - abs_off)
                    f.seek(abs_off)
                    return preload + f.read(read_ln)
                stem = path.stem
                if stem.lower().endswith("_dir"):
                    part_p = path.with_name(f"{stem[:-4]}_{arch:03d}{path.suffix}")
                    if part_p.is_file():
                        try:
                            with part_p.open("rb") as pf:
                                pf.seek(off)
                                return preload + pf.read(max_ln)
                        except OSError:
                            pass
                return preload

            for m_fname, preload, arch, off, ln in mission_entries:
                raw = extract_bytes(preload, arch, off, ln)
                if raw:
                    parsed = parse_mission_text(decode_text_bytes(raw), m_fname)
                    if parsed and parsed.name.lower() not in OFFICIAL_MISSIONS:
                        info.missions.append(parsed)

            if addoninfo_entry is not None:
                raw = extract_bytes(*addoninfo_entry)
                if raw:
                    kv = parse_kv(decode_text_bytes(raw))
                    for _, v in kv:
                        if isinstance(v, list):
                            t = kv_get_first(v, "addontitle")
                            a = kv_get_first(v, "addonauthor")
                            c = kv_get_first(v, "addoncontent_campaign")
                            if isinstance(t, str):
                                info.addon_title = t.strip()
                            if isinstance(a, str):
                                info.addon_author = a.strip()
                            if isinstance(c, str) and c.strip().lower() in ("1", "true", "yes"):
                                info.addon_is_campaign = True
                            break
    except Exception as exc:
        log(f"  [WARN] Failed to parse VPK {path.name}: {exc}")

    return info


# =========================================================================
# SourceMod Translation Loader (Preserves Chinese Campaign/Chapter Names)
# =========================================================================

def load_sm_phrases(phrases_path: Path) -> dict[str, str]:
    result: dict[str, str] = {}
    if not phrases_path.is_file():
        return result
    try:
        text = decode_text_bytes(phrases_path.read_bytes())
        root = parse_kv(text)
        for _, v in root:
            if isinstance(v, list):
                for phrase_key, lang_body in v:
                    if not isinstance(lang_body, list):
                        continue
                    chi = kv_get_first(lang_body, "chi")
                    zho = kv_get_first(lang_body, "zho")
                    en = kv_get_first(lang_body, "en")
                    chosen = chi or zho or en
                    if isinstance(chosen, str) and chosen.strip():
                        result[phrase_key.strip().lower()] = chosen.strip()
                break
    except Exception:
        pass
    return result


# =========================================================================
# Steam Workshop API & Offline Downloader
# =========================================================================

def post_form_json(url: str, data: dict, timeout: int = 25) -> dict:
    safe_url = validate_http_url(url)
    encoded = urllib.parse.urlencode(data).encode("utf-8")
    last_exc: Exception | None = None
    for attempt in range(3):
        req = urllib.request.Request(
            safe_url,
            data=encoded,
            headers={"User-Agent": "L4D2OnDemandSync/1.0"},
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8", errors="replace"))
        except urllib.error.HTTPError as exc:
            last_exc = exc
            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(0.6 * (attempt + 1))
                continue
            raise
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_exc = exc
            if attempt < 2:
                time.sleep(0.6 * (attempt + 1))
                continue
            raise
    raise last_exc or RuntimeError("post_form_json failed")


def parse_workshop_sources(sources_file: Path) -> list[str]:
    ids: list[str] = []
    if not sources_file.is_file():
        return ids
    seen: set[str] = set()
    for raw_line in sources_file.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or line.startswith("//"):
            continue
        m = re.search(r"[?&]id=(\d+)", line)
        if m:
            wid = m.group(1)
        elif re.fullmatch(r"\d{5,15}", line):
            wid = line
        else:
            continue
        if wid not in seen:
            seen.add(wid)
            ids.append(wid)
    return ids


def expand_collections(raw_ids: list[str]) -> tuple[list[str], int]:
    """Expand any Steam Workshop Collection IDs into their child item IDs."""
    if not raw_ids:
        return [], 0

    expanded: list[str] = []
    seen: set[str] = set()
    collections_expanded = 0

    for i in range(0, len(raw_ids), 50):
        batch = raw_ids[i:i + 50]
        post = {"collectioncount": len(batch)}
        for idx, cid in enumerate(batch):
            post[f"publishedfileids[{idx}]"] = cid
        try:
            resp = post_form_json(API_COLLECTION_DETAILS, post)
            details = resp.get("response", {}).get("collectiondetails", [])
        except Exception as exc:
            log(f"  [WARN] GetCollectionDetails failed: {exc}")
            details = []

        detail_by_id = {str(d.get("publishedfileid", "")): d for d in details}
        for cid in batch:
            d = detail_by_id.get(cid)
            children = d.get("children", []) if d and d.get("result") == 1 else []
            if children:
                collections_expanded += 1
                for child in children:
                    child_id = str(child.get("publishedfileid", ""))
                    if child_id and child_id not in seen:
                        seen.add(child_id)
                        expanded.append(child_id)
            else:
                if cid not in seen:
                    seen.add(cid)
                    expanded.append(cid)

    return expanded, collections_expanded


def query_workshop_details(ids: list[str]) -> dict[str, dict]:
    details: dict[str, dict] = {}
    unique_ids = sorted(set(i for i in ids if i.isdigit()))
    if not unique_ids:
        return details

    for i in range(0, len(unique_ids), 50):
        batch = unique_ids[i:i + 50]
        post = {"itemcount": len(batch)}
        for idx, wid in enumerate(batch):
            post[f"publishedfileids[{idx}]"] = wid
        try:
            resp = post_form_json(API_FILE_DETAILS, post, timeout=30)
            for item in resp.get("response", {}).get("publishedfiledetails", []):
                wid = str(item.get("publishedfileid", ""))
                if wid and item.get("result") == 1:
                    details[wid] = item
        except Exception as exc:
            log(f"  [WARN] Steam API batch {i}-{i + len(batch)} failed: {exc}")
    return details


def _is_valid_image_bytes(data: bytes) -> bool:
    if len(data) < 64:
        return False
    if data.startswith(b"\xff\xd8\xff"):  # JPEG
        return True
    if data.startswith(b"\x89PNG\r\n\x1a\n"):  # PNG
        return True
    if data.startswith(b"GIF87a") or data.startswith(b"GIF89a"):  # GIF
        return True
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":  # WebP
        return True
    return False


def download_preview_image(preview_url: str, vpk_dest: Path, force: bool = False) -> bool:
    """
    Download Steam Workshop preview thumbnail as <wid>.jpg next to <wid>.vpk
    so L4D2's in-game Add-ons menu renders the cover image for addons/workshop/<wid>.vpk.
    """
    url = str(preview_url or "").strip()
    if not url:
        return False
    try:
        url = validate_http_url(url)
    except ValueError:
        return False
    img_path = vpk_dest.with_suffix(".jpg")
    if not force and img_path.is_file():
        try:
            if img_path.stat().st_size > 0:
                return True
        except OSError:
            pass

    parsed_u = urllib.parse.urlparse(url)
    host_l = (parsed_u.hostname or "").lower()
    candidates: list[str] = []
    if not parsed_u.query and any(
        host_l == h or host_l.endswith("." + h)
        for h in ("steamusercontent.com", "steamuserimages-a.akamaihd.net", "akamaihd.net")
    ):
        candidates.append(f"{url}?imw=512&imh=512&ima=fit&impolicy=Letterbox&imcolor=%23000000&letterbox=false")
    candidates.append(url)

    max_img_bytes = 10 * 1024 * 1024
    tmp_path = img_path.with_name(f".{img_path.name}.{os.getpid()}.part")
    for cand in candidates:
        try:
            req = urllib.request.Request(validate_http_url(cand), headers={"User-Agent": "L4D2OnDemandSync/1.0"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read(max_img_bytes + 1)
            if len(data) > max_img_bytes or not _is_valid_image_bytes(data):
                continue
            if not data.startswith(b"\xff\xd8\xff") and cand != candidates[-1]:
                continue
            tmp_path.write_bytes(data)
            os.replace(tmp_path, img_path)
            return True
        except Exception:
            tmp_path.unlink(missing_ok=True)
    return False


class ProgressReporter:
    """
    Thread-safe per-map progress reporter.
    - When ONDEMAND_GUI_PROGRESS=1, emits single-line structured `@@PROGRESS@@<json>`
      events consumed by gui.py -> frontend in-place horizontal progress bar (1 bar per map).
    - In plain CLI terminals, renders an in-place `\r` Unicode horizontal bar.
    """

    def __init__(
        self,
        wid: str,
        title: str = "",
        total: int = 0,
        *,
        idx: int = 0,
        total_items: int = 0,
        target: str = "",
        engine: str = "http",
        threads: int = 1,
        resumed: bool = False,
    ) -> None:
        self.wid = str(wid or "")
        self.title = str(title or wid or "").replace("\r", " ").replace("\n", " ").strip()
        self.total = max(0, int(total or 0))
        self.done = 0
        self.idx = int(idx or 0)
        self.total_items = int(total_items or 0)
        self.target = str(target or "")
        self.engine = str(engine or "http")
        self.threads = max(1, int(threads or 1))
        self.resumed = bool(resumed)
        self.state = "connecting"
        self.note = ""
        self.started_at = time.monotonic()
        self._last_emit = 0.0
        self._speed_win: deque[tuple[float, int]] = deque()
        self._lock = threading.Lock()
        self._cli_newline_done = False

    def configure(
        self,
        *,
        total: int | None = None,
        done: int | None = None,
        engine: str | None = None,
        threads: int | None = None,
        resumed: bool | None = None,
        state: str | None = None,
        note: str | None = None,
        reset_speed: bool = False,
        emit_now: bool = False,
    ) -> None:
        with self._lock:
            if total is not None:
                self.total = max(0, int(total))
            if done is not None:
                self.done = max(0, int(done))
            if engine is not None:
                self.engine = str(engine)
            if threads is not None:
                self.threads = max(1, int(threads))
            if resumed is not None:
                self.resumed = bool(resumed)
            if state is not None:
                self.state = str(state)
            if note is not None:
                self.note = str(note)
            if reset_speed:
                self._speed_win.clear()
                self.started_at = time.monotonic()
            if emit_now:
                self._emit_locked(force=True)

    def add_bytes(self, delta: int, count_speed: bool = True) -> None:
        now = time.monotonic()
        with self._lock:
            self.done = max(0, self.done + int(delta))
            if self.total > 0 and self.done > self.total:
                self.done = self.total
            if self.state == "connecting" and delta > 0:
                self.state = "downloading"
            if count_speed and delta > 0:
                self._speed_win.append((now, int(delta)))
                cutoff = now - 2.5
                while self._speed_win and self._speed_win[0][0] < cutoff:
                    self._speed_win.popleft()
            self._emit_locked(force=False)

    def set_absolute(self, done_bytes: int, total_bytes: int = 0) -> None:
        now = time.monotonic()
        with self._lock:
            if total_bytes > 0 and total_bytes > self.total:
                self.total = int(total_bytes)
            new_done = max(self.done, max(0, int(done_bytes)))
            if self.total > 0 and new_done > self.total:
                new_done = self.total
            delta = new_done - self.done
            self.done = new_done
            if delta > 0:
                if self.state == "connecting":
                    self.state = "downloading"
                self._speed_win.append((now, delta))
                cutoff = now - 2.5
                while self._speed_win and self._speed_win[0][0] < cutoff:
                    self._speed_win.popleft()
            self._emit_locked(force=False)

    def finish(self, state: str = "done", note: str = "", final_size: int | None = None) -> None:
        with self._lock:
            if final_size is not None and final_size > 0:
                self.done = int(final_size)
                if self.total <= 0 or state == "done":
                    self.total = int(final_size)
            elif state == "done" and self.total > 0:
                self.done = self.total
            self.state = state
            self.note = note
            self._emit_locked(force=True)

    def update_gui_note(self, note: str, final_size: int | None = None) -> None:
        """Emit an updated note (e.g. '含封面') in GUI mode without printing duplicate CLI completion lines."""
        if not is_gui_progress_mode():
            return
        with self._lock:
            if final_size is not None and final_size > 0:
                self.done = int(final_size)
                self.total = int(final_size)
            self.note = note
            self._emit_locked(force=True)

    def _compute_speed_locked(self, now: float) -> float:
        cutoff = now - 2.5
        while self._speed_win and self._speed_win[0][0] < cutoff:
            self._speed_win.popleft()
        if not self._speed_win:
            return 0.0
        total_delta = sum(b for _, b in self._speed_win)
        span = max(0.35, now - self._speed_win[0][0])
        return total_delta / span

    def _emit_locked(self, force: bool = False) -> None:
        now = time.monotonic()
        if not force and (now - self._last_emit) < 0.12:
            return
        self._last_emit = now

        speed_bps = 0.0 if self.state in ("done", "error") else self._compute_speed_locked(now)
        pct = 0.0
        if self.state == "done":
            pct = 100.0
        elif self.total > 0:
            pct = min(99.9, max(0.0, self.done * 100.0 / self.total))

        eta_sec = -1
        if self.state == "downloading" and speed_bps > 1024 and self.total > self.done:
            eta_sec = max(1, int((self.total - self.done) / speed_bps))

        elapsed = max(0.1, now - self.started_at)

        if is_gui_progress_mode():
            payload = {
                "wid": self.wid,
                "title": self.title,
                "idx": self.idx,
                "total_items": self.total_items,
                "target": self.target,
                "done": self.done,
                "total": self.total,
                "pct": round(pct, 1),
                "speed_bps": round(speed_bps, 1),
                "eta_sec": eta_sec,
                "elapsed_sec": round(elapsed, 1),
                "engine": self.engine,
                "threads": self.threads,
                "resumed": self.resumed,
                "state": self.state,
                "note": self.note,
            }
            with _STDOUT_LOCK:
                print(PROGRESS_PREFIX + json.dumps(payload, ensure_ascii=False, separators=(",", ":")), flush=True)
            return

        # Plain CLI terminal single-line progress bar (fallback to ASCII if stdout encoding lacks ━/░)
        bar_w = 24
        filled = int(round(bar_w * pct / 100.0)) if self.total > 0 or self.state == "done" else 0
        enc = (getattr(sys.stdout, "encoding", None) or "").lower()
        try:
            "━░".encode(enc or "utf-8")
            fill_ch, empty_ch = "━", "░"
        except (LookupError, UnicodeEncodeError):
            fill_ch, empty_ch = "#", "-"
        bar = fill_ch * filled + empty_ch * (bar_w - filled)
        done_mb = self.done / 1048576.0
        total_mb = self.total / 1048576.0
        spd_mb = speed_bps / 1048576.0
        eng = f"HTTP-{self.threads}T" if self.engine == "http" else "SteamCMD"
        if self.resumed and self.engine == "http":
            eng += "-续传"

        if self.state == "done":
            extra = f" ({self.note})" if self.note else ""
            line = f"\r    [{bar}] 100.0% | {done_mb:.1f} MB | 用时 {elapsed:.1f}s | {eng} 已完成{extra}"
            with _STDOUT_LOCK:
                print(line + " " * 10, flush=True)
            self._cli_newline_done = True
        elif self.state == "error":
            extra = f" ({self.note})" if self.note else ""
            line = f"\r    [{bar}] {pct:5.1f}% | {done_mb:.1f}/{total_mb:.1f} MB | {eng} 失败{extra}"
            with _STDOUT_LOCK:
                print(line + " " * 10, flush=True)
            self._cli_newline_done = True
        elif self.total > 0:
            eta_s = f" 剩{eta_sec}s" if eta_sec >= 0 else ""
            line = f"\r    [{bar}] {pct:5.1f}% | {done_mb:.1f}/{total_mb:.1f} MB | {spd_mb:.2f} MB/s{eta_s} | {eng}"
            with _STDOUT_LOCK:
                print(line + " " * 6, end="", flush=True)
            self._cli_newline_done = False
        else:
            note_s = f" {self.note}" if self.note else ""
            line = f"\r    [{bar}] {done_mb:.1f} MB | {spd_mb:.2f} MB/s | {eng}{note_s}"
            with _STDOUT_LOCK:
                print(line + " " * 6, end="", flush=True)
            self._cli_newline_done = False


def _parse_int_header(val: str | None) -> int:
    s = str(val or "").split(",")[0].strip()
    return int(s) if s.isdigit() else 0


def _verify_vpk_magic_file(path: Path) -> bool:
    try:
        with path.open("rb") as f:
            return f.read(4) == VPK_MAGIC_BYTES
    except OSError:
        return False


def _atomic_replace_with_retry(src_path: Path, dest_path: Path, retries: int = 5) -> None:
    for attempt in range(retries):
        try:
            os.replace(src_path, dest_path)
            return
        except PermissionError:
            if attempt == retries - 1:
                raise
            time.sleep(0.15 * (attempt + 1))


def _probe_http_range_ex(url: str, expected_size: int = 0) -> tuple[bool, int, str]:
    """
    Probe whether the remote CDN URL honors HTTP byte Range requests,
    resolve exact total bytes, and capture ETag/Last-Modified validator.
    """
    safe_url = validate_http_url(url)
    last_exc: Exception | None = None
    for attempt in range(3):
        req = urllib.request.Request(
            safe_url,
            headers={
                "Range": "bytes=0-0",
                "User-Agent": "L4D2OnDemandSync/1.0",
                "Connection": "close",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                status = getattr(resp, "status", resp.getcode())
                cr = resp.headers.get("Content-Range", "") or ""
                cl = _parse_int_header(resp.headers.get("Content-Length"))
                validator = (resp.headers.get("ETag") or resp.headers.get("Last-Modified") or "").strip()
                if status == 206:
                    m = re.match(r"^bytes\s+0-0/(\d+)\s*$", cr.strip(), re.I)
                    total = int(m.group(1)) if m else int(expected_size or 0)
                    return (bool(m) and total > 0), total, validator
                # Server returned 200 OK to a Range probe -> does NOT support Range!
                total = cl or int(expected_size or 0)
                return False, total, validator
        except urllib.error.HTTPError as exc:
            if exc.code in (400, 405, 416, 501):
                return False, int(expected_size or 0), ""
            last_exc = exc
            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(0.6 * (attempt + 1))
                continue
            raise
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_exc = exc
            if attempt < 2:
                time.sleep(0.6 * (attempt + 1))
                continue
            raise
    raise last_exc or RuntimeError("HTTP range probe failed")


def _probe_http_range(url: str, expected_size: int = 0) -> tuple[bool, int]:
    supports_range, total, _ = _probe_http_range_ex(url, expected_size=expected_size)
    return supports_range, total


def _load_part_meta(meta_path: Path) -> dict:
    return safe_load_json(meta_path, {})


def _save_part_meta(meta_path: Path, data: dict) -> None:
    atomic_write_text(
        meta_path,
        json.dumps(data, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def _download_http_single_stream(
    url: str,
    dest_path: Path,
    part_path: Path,
    meta_path: Path,
    total: int,
    supports_range: bool,
    reporter: ProgressReporter,
    validator: str = "",
) -> bool:
    """Single-stream HTTP downloader with Range resume, VPK magic check & retry."""
    safe_url = validate_http_url(url)
    meta = _load_part_meta(meta_path)
    resume_pos = 0
    already_complete = False
    if (
        supports_range
        and total > 0
        and part_path.is_file()
        and meta.get("single") is True
        and meta.get("url") == safe_url
        and int(meta.get("total", 0) or 0) == total
        and (not validator or not meta.get("validator") or meta.get("validator") == validator)
    ):
        cur_sz = part_path.stat().st_size
        if cur_sz == total and _verify_vpk_magic_file(part_path):
            resume_pos = cur_sz
            already_complete = True
        elif 0 < cur_sz < total:
            resume_pos = cur_sz

    resumed = resume_pos > 0
    reporter.configure(
        total=total,
        done=resume_pos,
        engine="http",
        threads=1,
        resumed=resumed,
        state="downloading" if resumed else "connecting",
        note="",
        reset_speed=True,
        emit_now=True,
    )

    if already_complete:
        try:
            _atomic_replace_with_retry(part_path, dest_path)
            meta_path.unlink(missing_ok=True)
            reporter.finish(state="done", final_size=dest_path.stat().st_size)
            return True
        except OSError as exc:
            reporter.finish(state="error", note=f"文件被占用: {exc}")
            return False

    if supports_range and total > 0:
        _save_part_meta(meta_path, {"url": safe_url, "total": total, "single": True, "validator": validator})

    downloaded = resume_pos
    download_ok = False
    last_err: Exception | None = None
    for attempt in range(1, 4):
        try:
            headers = {"User-Agent": "L4D2OnDemandSync/1.0"}
            if supports_range and downloaded > 0:
                headers["Range"] = f"bytes={downloaded}-"
                if validator:
                    headers["If-Range"] = validator
            req = urllib.request.Request(safe_url, headers=headers)
            with urllib.request.urlopen(req, timeout=30) as resp:
                status = getattr(resp, "status", resp.getcode())
                if downloaded > 0 and status != 206:
                    downloaded = 0
                    reporter.configure(done=0, resumed=False, reset_speed=True, emit_now=True)
                if total <= 0:
                    cl = _parse_int_header(resp.headers.get("Content-Length"))
                    if cl > 0:
                        total = cl + downloaded
                        reporter.configure(total=total)

                mode = "ab" if downloaded > 0 else "wb"
                with part_path.open(mode) as out:
                    while True:
                        buf = resp.read(65536)
                        if not buf:
                            break
                        out.write(buf)
                        downloaded += len(buf)
                        reporter.add_bytes(len(buf), count_speed=True)
                    out.flush()

            if total > 0 and downloaded != total:
                raise IOError(f"Size mismatch ({downloaded}/{total} bytes)")
            if not _verify_vpk_magic_file(part_path):
                part_path.unlink(missing_ok=True)
                meta_path.unlink(missing_ok=True)
                raise IOError("Downloaded file is not a valid VPK")

            download_ok = True
            break
        except Exception as exc:
            last_err = exc
            if not supports_range:
                downloaded = 0
            elif part_path.is_file():
                downloaded = part_path.stat().st_size
                reporter.configure(done=downloaded)
            if attempt < 3:
                time.sleep(0.8 * attempt)

    if download_ok:
        try:
            _atomic_replace_with_retry(part_path, dest_path)
            meta_path.unlink(missing_ok=True)
            reporter.finish(state="done", final_size=dest_path.stat().st_size)
            return True
        except OSError as exc:
            reporter.finish(state="error", note=f"文件替换失败(已保留断点): {exc}")
            if not is_gui_progress_mode():
                log(f"    [ERR] File replace failed: {exc}")
            return False

    keep_note = "已保留断点，重试可续传" if (supports_range and downloaded > 0) else str(last_err or "下载失败")
    if not (supports_range and downloaded > 0):
        part_path.unlink(missing_ok=True)
        meta_path.unlink(missing_ok=True)
    reporter.finish(state="error", note=keep_note)
    if not is_gui_progress_mode():
        log(f"    [ERR] Direct CDN download failed: {last_err}")
    return False


def download_via_http(
    url: str,
    dest_path: Path,
    expected_size: int = 0,
    *,
    threads: int = DEFAULT_DOWNLOAD_THREADS,
    wid: str = "",
    title: str = "",
    idx: int = 0,
    total_items: int = 0,
    target_label: str = "",
    reporter: ProgressReporter | None = None,
) -> bool:
    """
    High-speed multi-threaded HTTP Range downloader with crash-consistent
    chunk-bitmap resume (.vpk.part + .vpk.part.meta) and dynamic work stealing.
    """
    safe_url = validate_http_url(url)
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    part_path = dest_path.with_suffix(".vpk.part")
    meta_path = dest_path.with_suffix(".vpk.part.meta")
    threads = clamp_download_threads(threads)

    rep = reporter or ProgressReporter(
        wid=wid or dest_path.stem,
        title=title or dest_path.stem,
        total=expected_size,
        idx=idx,
        total_items=total_items,
        target=target_label,
        engine="http",
        threads=threads,
    )
    rep.configure(engine="http", threads=threads, state="connecting", note="", reset_speed=True, emit_now=True)

    try:
        supports_range, probed_total, validator = _probe_http_range_ex(safe_url, expected_size)
    except Exception as exc:
        rep.finish(state="error", note=f"连接失败: {exc}")
        if not is_gui_progress_mode():
            log(f"    [ERR] CDN probe failed: {exc}")
        return False

    total = probed_total or int(expected_size or 0)

    if not supports_range or threads <= 1 or total < 2 * 1024 * 1024:
        return _download_http_single_stream(
            safe_url, dest_path, part_path, meta_path, total, supports_range, rep, validator=validator
        )

    if total >= 64 * 1024 * 1024:
        chunk_size = 4 * 1024 * 1024
    elif total >= 16 * 1024 * 1024:
        chunk_size = 2 * 1024 * 1024
    else:
        chunk_size = 1 * 1024 * 1024

    num_chunks = (total + chunk_size - 1) // chunk_size
    worker_cnt = min(threads, num_chunks)

    meta = _load_part_meta(meta_path)
    done_set: set[int] = set()
    resumed = False
    if (
        part_path.is_file()
        and part_path.stat().st_size == total
        and not meta.get("single")
        and meta.get("url") == safe_url
        and int(meta.get("total", 0) or 0) == total
        and int(meta.get("chunk_size", 0) or 0) == chunk_size
        and int(meta.get("num_chunks", 0) or 0) == num_chunks
        and (not validator or not meta.get("validator") or meta.get("validator") == validator)
    ):
        for c in meta.get("done", []):
            if isinstance(c, int) and 0 <= c < num_chunks:
                done_set.add(c)
        resumed = len(done_set) > 0
    else:
        # Must invalidate stale meta BEFORE creating zero-filled .part file!
        meta_path.unlink(missing_ok=True)
        try:
            with part_path.open("wb") as f:
                if total > 0:
                    f.seek(total - 1)
                    f.write(b"\x00")
            _save_part_meta(
                meta_path,
                {
                    "url": safe_url,
                    "total": total,
                    "chunk_size": chunk_size,
                    "num_chunks": num_chunks,
                    "validator": validator,
                    "done": [],
                },
            )
        except OSError as exc:
            part_path.unlink(missing_ok=True)
            rep.finish(state="error", note=f"磁盘写入失败: {exc}")
            return False

    def _chunk_len(cidx: int) -> int:
        start = cidx * chunk_size
        return min(chunk_size, total - start)

    initial_bytes = sum(_chunk_len(c) for c in done_set)
    rep.configure(
        total=total,
        done=initial_bytes,
        engine="http",
        threads=worker_cnt,
        resumed=resumed,
        state="downloading",
        note="",
        reset_speed=True,
        emit_now=True,
    )

    if len(done_set) == num_chunks and part_path.is_file() and part_path.stat().st_size == total:
        if _verify_vpk_magic_file(part_path):
            try:
                _atomic_replace_with_retry(part_path, dest_path)
                meta_path.unlink(missing_ok=True)
                rep.finish(state="done", final_size=dest_path.stat().st_size)
                return True
            except OSError as exc:
                rep.finish(state="error", note=f"文件替换失败: {exc}")
                return False
        else:
            done_set.clear()
            meta_path.unlink(missing_ok=True)

    pending_q: queue.Queue[int] = queue.Queue()
    for cidx in range(num_chunks):
        if cidx not in done_set:
            pending_q.put(cidx)

    write_lock = threading.Lock()
    meta_lock = threading.Lock()
    abort_event = threading.Event()
    err_box: list[str] = []

    try:
        with part_path.open("r+b") as out_f:
            def _worker() -> None:
                while not abort_event.is_set():
                    try:
                        cidx = pending_q.get_nowait()
                    except queue.Empty:
                        return

                    start = cidx * chunk_size
                    end = min(total - 1, start + chunk_size - 1)
                    expected_len = end - start + 1
                    chunk_ok = False
                    last_exc: Exception | None = None

                    for attempt in range(1, 5):
                        if abort_event.is_set():
                            break
                        attempt_written = 0
                        try:
                            hdrs = {
                                "Range": f"bytes={start}-{end}",
                                "User-Agent": "L4D2OnDemandSync/1.0",
                            }
                            if validator:
                                hdrs["If-Range"] = validator
                            req = urllib.request.Request(safe_url, headers=hdrs)
                            with urllib.request.urlopen(req, timeout=25) as resp:
                                status = getattr(resp, "status", resp.getcode())
                                if status != 206:
                                    raise IOError(f"Expected HTTP 206 for range {start}-{end}, got {status}")
                                cr_hdr = (resp.headers.get("Content-Range") or "").strip()
                                if cr_hdr:
                                    m_cr = re.match(r"^bytes\s+(\d+)-(\d+)/(\d+|\*)\s*$", cr_hdr, re.I)
                                    if (
                                        not m_cr
                                        or int(m_cr.group(1)) != start
                                        or int(m_cr.group(2)) != end
                                        or (m_cr.group(3) != "*" and int(m_cr.group(3)) != total)
                                    ):
                                        raise IOError(f"Content-Range mismatch: {cr_hdr} != {start}-{end}/{total}")
                                pos = start
                                while attempt_written < expected_len:
                                    if abort_event.is_set():
                                        break
                                    to_read = min(65536, expected_len - attempt_written)
                                    buf = resp.read(to_read)
                                    if not buf:
                                        break
                                    with write_lock:
                                        out_f.seek(pos)
                                        out_f.write(buf)
                                    pos += len(buf)
                                    attempt_written += len(buf)
                                    rep.add_bytes(len(buf), count_speed=True)

                            if abort_event.is_set():
                                if attempt_written:
                                    rep.add_bytes(-attempt_written, count_speed=False)
                                break
                            if attempt_written != expected_len:
                                raise IOError(f"Chunk {cidx} truncated ({attempt_written}/{expected_len})")

                            with write_lock:
                                out_f.flush()
                            with meta_lock:
                                new_done = sorted(done_set | {cidx})
                                _save_part_meta(
                                    meta_path,
                                    {
                                        "url": safe_url,
                                        "total": total,
                                        "chunk_size": chunk_size,
                                        "num_chunks": num_chunks,
                                        "validator": validator,
                                        "done": new_done,
                                    },
                                )
                                done_set.add(cidx)
                            chunk_ok = True
                            break
                        except Exception as exc:
                            last_exc = exc
                            if attempt_written > 0:
                                rep.add_bytes(-attempt_written, count_speed=False)
                            if attempt < 4 and not abort_event.is_set():
                                time.sleep(min(3.5, 0.6 * (2 ** (attempt - 1))))

                    if not chunk_ok and not abort_event.is_set():
                        with meta_lock:
                            if not err_box:
                                err_box.append(str(last_exc or f"chunk {cidx} failed"))
                        abort_event.set()

            with ThreadPoolExecutor(max_workers=worker_cnt) as pool:
                futs = [pool.submit(_worker) for _ in range(worker_cnt)]
                try:
                    for fut in futs:
                        fut.result()
                finally:
                    abort_event.set()

            with write_lock:
                out_f.flush()
    except OSError as exc:
        rep.finish(state="error", note=f"磁盘读写异常: {exc}")
        return False

    if len(done_set) == num_chunks and part_path.is_file() and part_path.stat().st_size == total:
        if not _verify_vpk_magic_file(part_path):
            part_path.unlink(missing_ok=True)
            meta_path.unlink(missing_ok=True)
            rep.finish(state="error", note="VPK 魔数校验失败")
            return False
        try:
            _atomic_replace_with_retry(part_path, dest_path)
            meta_path.unlink(missing_ok=True)
            rep.finish(state="done", final_size=dest_path.stat().st_size)
            return True
        except OSError as exc:
            rep.finish(state="error", note=f"文件替换失败(已保留断点): {exc}")
            return False

    with meta_lock:
        try:
            _save_part_meta(
                meta_path,
                {
                    "url": safe_url,
                    "total": total,
                    "chunk_size": chunk_size,
                    "num_chunks": num_chunks,
                    "validator": validator,
                    "done": sorted(done_set),
                },
            )
        except Exception:
            pass

    err_msg = err_box[0] if err_box else "下载中断"
    note = "已保留断点，重试可续传" if done_set else f"失败: {err_msg[:40]}"
    rep.finish(state="error", note=note)
    if not is_gui_progress_mode():
        log(f"    [ERR] Multi-thread CDN download failed ({len(done_set)}/{num_chunks} chunks saved): {err_msg}")
    return False


def _extract_ugc_handle(detail: dict | None, file_url: str = "") -> str:
    """Resolve L4D2 legacy UGC handle (hcontent_file) from Workshop detail or file_url."""
    if isinstance(detail, dict):
        hc = str(detail.get("hcontent_file") or "").strip()
        if hc.isdigit() and hc != "0":
            return hc
    m = re.search(r"/ugc/(\d+)/", str(file_url or ""))
    return m.group(1) if m else ""


def _lookup_ugc_handle_from_log(steamcmd_exe: Path | None, wid: str) -> str:
    """Fallback: read SteamCMD workshop_log.txt tail to find `changed cached item <wid>, new handle <h>`."""
    if steamcmd_exe is None:
        return ""
    log_p = steamcmd_exe.parent / "logs" / "workshop_log.txt"
    if not log_p.is_file():
        return ""
    try:
        sz = log_p.stat().st_size
        with log_p.open("rb") as f:
            f.seek(max(0, sz - 8192))
            tail = f.read().decode("utf-8", errors="replace")
        matches = re.findall(rf"changed cached item\s+{re.escape(wid)},\s+new handle\s+(\d+)", tail)
        return matches[-1] if matches else ""
    except OSError:
        return ""


def _measure_steamcmd_item_bytes(
    stage_dir: Path,
    steamcmd_exe: Path | None,
    wid: str,
    ugc_handle: str = "",
    min_mtime: float = 0.0,
) -> int:
    """
    Measure live downloaded bytes for a SteamCMD workshop item across BOTH:
    1) Modern depot staging (`steamapps/workshop/{downloads,content,temp}/550/<wid>`)
    2) L4D2 Legacy UGC staging (`userdata/anonymous/ugc/download/<hcontent_file>/.../*.download.z`)
    """
    roots = [stage_dir / "steamapps" / "workshop"]
    ugc_dirs: list[Path] = []
    if steamcmd_exe is not None:
        alt = steamcmd_exe.parent / "steamapps" / "workshop"
        if alt not in roots:
            roots.append(alt)

    handle = str(ugc_handle or "").strip()
    if handle:
        if steamcmd_exe is not None:
            ugc_dirs.append(steamcmd_exe.parent / "userdata" / "anonymous" / "ugc" / "download" / handle)
        ugc_dirs.append(stage_dir / "userdata" / "anonymous" / "ugc" / "download" / handle)

    def _dir_bytes(d: Path) -> int:
        if not d.is_dir():
            return 0
        total = 0
        try:
            entries = list(d.rglob("*"))
        except OSError:
            return 0
        for p in entries:
            try:
                if p.is_file():
                    st = p.stat()
                    total += st.st_size
            except OSError:
                continue
        return total

    best = 0
    for root in roots:
        for sub in ("downloads", "content", "temp"):
            best = max(best, _dir_bytes(root / sub / L4D2_APPID / wid))

    for ud in ugc_dirs:
        best = max(best, _dir_bytes(ud))
    return best


def _extract_steamcmd_vpk(stage_dir: Path, steamcmd_exe: Path | None, wid: str, dest_path: Path) -> bool:
    """Locate downloaded raw VPK in SteamCMD content dir, validate magic, and atomically replace dest_path."""
    item_dir = stage_dir / "steamapps" / "workshop" / "content" / L4D2_APPID / wid
    if not item_dir.is_dir():
        alt_dir = (steamcmd_exe.parent / "steamapps" / "workshop" / "content" / L4D2_APPID / wid) if steamcmd_exe is not None else None
        if alt_dir is not None and alt_dir.is_dir():
            item_dir = alt_dir
        else:
            return False

    candidates = list(item_dir.glob("*.vpk")) + list(item_dir.glob("*.bin"))
    if not candidates:
        return False

    try:
        src = max(candidates, key=lambda p: p.stat().st_size)
        if not _verify_vpk_magic_file(src):
            return False

        dest_path.parent.mkdir(parents=True, exist_ok=True)
        # Atomic replacement: if same drive os.replace works directly; if cross-drive, copy to temp in dest dir first
        try:
            os.replace(src, dest_path)
        except OSError:
            fd, tmp_name = tempfile.mkstemp(dir=str(dest_path.parent), prefix=f".{dest_path.name}.", suffix=".tmp")
            os.close(fd)
            tmp_p = Path(tmp_name)
            try:
                shutil.copy2(str(src), str(tmp_p))
                _atomic_replace_with_retry(tmp_p, dest_path)
            finally:
                tmp_p.unlink(missing_ok=True)

        shutil.rmtree(item_dir, ignore_errors=True)
        dest_path.with_suffix(".vpk.part").unlink(missing_ok=True)
        dest_path.with_suffix(".vpk.part.meta").unlink(missing_ok=True)
        return True
    except OSError:
        return False


def download_batch_via_steamcmd(
    steamcmd_exe: Path | None,
    items: list[dict],
    stage_dir: Path,
    reporters: dict[str, ProgressReporter] | None = None,
    on_item_done=None,
) -> dict[str, bool]:
    """
    Download one or more Workshop items in a SINGLE SteamCMD session via +runscript,
    with thread-safe real-time per-map progress monitoring and atomic VPK extraction.
    """
    results: dict[str, bool] = {it["wid"]: False for it in items}
    if not items:
        return results
    if steamcmd_exe is None or not steamcmd_exe.is_file():
        log(f"    [ERR] 未配置有效的 SteamCMD 路径或找不到 steamcmd.exe: {steamcmd_exe or '(未设置)'}")
        return results

    stage_dir.mkdir(parents=True, exist_ok=True)
    # Clean any stale staging VPKs for this batch so failed updates never report false-success
    for it in items:
        w = str(it["wid"])
        if not w.isdigit():
            continue
        for base_root in (stage_dir, steamcmd_exe.parent):
            stale_dir = base_root / "steamapps" / "workshop" / "content" / L4D2_APPID / w
            if stale_dir.is_dir():
                shutil.rmtree(stale_dir, ignore_errors=True)

    reps: dict[str, ProgressReporter] = {}
    for it in items:
        wid = it["wid"]
        rep = (reporters or {}).get(wid) or ProgressReporter(
            wid=wid,
            title=it.get("title", wid),
            total=int(it.get("exp_size", 0) or 0),
            idx=int(it.get("idx", 0) or 0),
            total_items=int(it.get("total_items", 0) or 0),
            target=str(it.get("target_label", "") or ""),
            engine="steamcmd",
            threads=1,
        )
        reps[wid] = rep

    by_wid = {it["wid"]: it for it in items}
    script_lines = [
        f'force_install_dir "{stage_dir}"',
        "login anonymous",
    ]
    for it in items:
        w = str(it["wid"]).strip()
        if w.isdigit():
            script_lines.append(f"workshop_download_item {L4D2_APPID} {w}")
    script_lines.append("quit")
    fd_sc, sc_path_str = tempfile.mkstemp(dir=str(stage_dir), prefix=".steamcmd_batch_", suffix=".txt")
    os.close(fd_sc)
    script_path = Path(sc_path_str)
    atomic_write_text(script_path, "\n".join(script_lines) + "\n", encoding="utf-8", newline="\n")
    cmd = [str(steamcmd_exe), "+runscript", str(script_path)]

    state_lock = threading.Lock()
    active_wid_box = [items[0]["wid"]]
    stop_watch = threading.Event()

    first_rep = reps[items[0]["wid"]]
    first_rep.configure(
        engine="steamcmd",
        threads=1,
        resumed=False,
        state="connecting",
        note="SteamCMD 登录并请求中...",
        reset_speed=True,
        emit_now=True,
    )

    launch_ts = time.time() - 1.0
    console_log_path = steamcmd_exe.parent / "logs" / "console_log.txt"
    console_log_pos = console_log_path.stat().st_size if console_log_path.is_file() else 0
    console_log_buf = ""
    ugc_handles: dict[str, str] = {it["wid"]: str(it.get("ugc_handle") or "") for it in items}

    def _handle_sc_line(line: str) -> None:
        m_dl = re.search(r"Downloading item\s+(\d+)", line, re.I)
        if m_dl:
            w = m_dl.group(1)
            if w in by_wid:
                with state_lock:
                    changed = (active_wid_box[0] != w)
                    active_wid_box[0] = w
                if changed or reps[w].state == "connecting":
                    reps[w].configure(
                        engine="steamcmd",
                        threads=1,
                        resumed=False,
                        state="connecting",
                        note="SteamCMD 拉取 UGC 中...",
                        reset_speed=changed,
                        emit_now=True,
                    )
            return

        m_ok = re.search(r"Success\.\s+Downloaded item\s+(\d+)", line, re.I)
        if m_ok:
            w = m_ok.group(1)
            extracted = False
            with state_lock:
                if w in by_wid and not results[w]:
                    dest = Path(by_wid[w]["dest"])
                    if _extract_steamcmd_vpk(stage_dir, steamcmd_exe, w, dest):
                        results[w] = True
                        extracted = True
                        try:
                            fsz = dest.stat().st_size
                        except OSError:
                            fsz = 0
                        reps[w].finish(state="done", final_size=fsz)
            if extracted and on_item_done is not None:
                on_item_done(by_wid[w], reps[w])
            return

        m_err = re.search(r"ERROR!\s+Download item\s+(\d+)", line, re.I)
        if m_err:
            w = m_err.group(1)
            with state_lock:
                already_ok = bool(results.get(w))
            if w in by_wid and not already_ok:
                if by_wid[w].get("has_http_fallback"):
                    reps[w].configure(state="connecting", note="SteamCMD 未成功，切换 HTTP 多线程", emit_now=True)
                else:
                    reps[w].finish(state="error", note="SteamCMD 下载异常")

    def _watcher() -> None:
        nonlocal console_log_pos, console_log_buf
        while not stop_watch.wait(0.3):
            if console_log_path.is_file():
                try:
                    cur_sz = console_log_path.stat().st_size
                    if cur_sz < console_log_pos:
                        console_log_pos = 0
                        console_log_buf = ""
                    if cur_sz > console_log_pos:
                        with console_log_path.open("rb") as lf:
                            lf.seek(console_log_pos)
                            chunk = lf.read(cur_sz - console_log_pos)
                        console_log_pos = cur_sz
                        text_chunk = console_log_buf + chunk.decode("utf-8", errors="replace")
                        if "\n" in text_chunk:
                            last_nl = text_chunk.rfind("\n")
                            complete, console_log_buf = text_chunk[:last_nl], text_chunk[last_nl + 1 :]
                            for ln in complete.splitlines():
                                s = ln.strip()
                                if s:
                                    _handle_sc_line(s)
                        else:
                            console_log_buf = text_chunk
                except OSError:
                    pass

            with state_lock:
                cur_wid = active_wid_box[0]
                is_done = bool(results.get(cur_wid))
            if not cur_wid or is_done:
                continue
            if not ugc_handles.get(cur_wid):
                found_h = _lookup_ugc_handle_from_log(steamcmd_exe, cur_wid)
                if found_h:
                    ugc_handles[cur_wid] = found_h
            cur_bytes = _measure_steamcmd_item_bytes(
                stage_dir, steamcmd_exe, cur_wid, ugc_handles.get(cur_wid, ""), min_mtime=launch_ts
            )
            if cur_bytes > 0:
                reps[cur_wid].set_absolute(cur_bytes, int(by_wid[cur_wid].get("exp_size", 0) or 0))

    watch_t = threading.Thread(target=_watcher, daemon=True)
    watch_t.start()

    proc: subprocess.Popen | None = None
    try:
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        if proc.stdout is not None:
            for raw_line in proc.stdout:
                line = raw_line.strip()
                if line:
                    _handle_sc_line(line)

        proc.wait()
    except Exception as exc:
        log(f"    [ERR] SteamCMD 进程异常: {exc}")
    finally:
        stop_watch.set()
        watch_t.join(timeout=1.0)
        if proc is not None:
            if proc.stdout is not None:
                try:
                    proc.stdout.close()
                except OSError:
                    pass
            if proc.poll() is None:
                try:
                    proc.terminate()
                    proc.wait(timeout=3)
                except Exception:
                    try:
                        proc.kill()
                        proc.wait(timeout=2)
                    except Exception:
                        pass
        script_path.unlink(missing_ok=True)

    # Final sweep in case SteamCMD downloaded an item without flushing its Success line
    for it in items:
        w = it["wid"]
        extracted = False
        with state_lock:
            if results[w]:
                continue
            dest = Path(it["dest"])
            if _extract_steamcmd_vpk(stage_dir, steamcmd_exe, w, dest):
                results[w] = True
                extracted = True
                try:
                    fsz = dest.stat().st_size
                except OSError:
                    fsz = 0
                reps[w].finish(state="done", final_size=fsz)
            elif not it.get("has_http_fallback"):
                reps[w].finish(state="error", note="SteamCMD 未返回有效 VPK")
        if extracted and on_item_done is not None:
            on_item_done(it, reps[w])

    return results


def download_via_steamcmd(
    steamcmd_exe: Path | None,
    wid: str,
    dest_path: Path,
    stage_dir: Path,
    *,
    title: str = "",
    expected_size: int = 0,
    idx: int = 0,
    total_items: int = 0,
    target_label: str = "",
    ugc_handle: str = "",
    reporter: ProgressReporter | None = None,
) -> bool:
    item = {
        "wid": str(wid),
        "title": title or str(wid),
        "dest": dest_path,
        "exp_size": int(expected_size or 0),
        "idx": idx,
        "total_items": total_items,
        "target_label": target_label,
        "ugc_handle": str(ugc_handle or ""),
        "has_http_fallback": False,
    }
    reps = {str(wid): reporter} if reporter is not None else None
    res = download_batch_via_steamcmd(steamcmd_exe, [item], stage_dir, reporters=reps)
    return bool(res.get(str(wid), False))


def execute_download_queue(
    queue_items: list[dict],
    *,
    download_mode: str,
    download_threads: int,
    steamcmd_exe: Path | None,
    steamcmd_stage: Path,
    on_item_success=None,
) -> tuple[dict[str, bool], dict[str, ProgressReporter]]:
    """
    Execute a download queue honoring `download_mode` ('http' or 'steamcmd') and
    `download_threads` (1..16), with automatic bi-directional fallback while reusing
    exactly ONE ProgressReporter per map `wid`.
    Each dict in `queue_items`:
      {"wid", "title", "file_url", "dest", "exp_size", "idx", "total_items", "target_label", ...}
    If `on_item_success(item, reporter)` is provided, it is invoked right after each item succeeds
    (e.g. to fetch preview thumbnail and persist meta_cache incrementally).
    """
    mode = normalize_download_mode(download_mode)
    threads = clamp_download_threads(download_threads)
    has_steamcmd = bool(steamcmd_exe is not None and steamcmd_exe.is_file())
    results: dict[str, bool] = {it["wid"]: False for it in queue_items}
    reporters: dict[str, ProgressReporter] = {}

    if not queue_items:
        return results, reporters

    if mode == "steamcmd" and not has_steamcmd:
        log("  [提示] 已选择「SteamCMD 优先」但未配置有效的 steamcmd.exe，自动切换为 HTTP 多线程下载。")
        mode = "http"

    if mode == "steamcmd":
        log(f"  下载通道: SteamCMD 优先 (单会话批处理；L4D2 为 Legacy UGC 单线程模式，如不可用自动回退 {threads} 线程 HTTP)")
    else:
        fb_hint = "，如不可用自动回退 SteamCMD" if has_steamcmd else ""
        log(f"  下载通道: HTTP 多线程优先 ({threads} 线程分片 + 断点续传{fb_hint})")

    for it in queue_items:
        w = it["wid"]
        reporters[w] = ProgressReporter(
            wid=w,
            title=it["title"],
            total=int(it.get("exp_size", 0) or 0),
            idx=int(it.get("idx", 0) or 0),
            total_items=int(it.get("total_items", 0) or 0),
            target=str(it.get("target_label", "") or ""),
            engine=mode,
            threads=1 if mode == "steamcmd" else threads,
        )

    if mode == "steamcmd":
        batch_in = []
        queue_by_wid = {it["wid"]: it for it in queue_items}
        for it in queue_items:
            ugc_h = str(it.get("ugc_handle") or _extract_ugc_handle(it.get("detail"), it.get("file_url", "")))
            batch_in.append({
                "wid": it["wid"],
                "title": it["title"],
                "dest": it["dest"],
                "exp_size": it.get("exp_size", 0),
                "idx": it.get("idx", 0),
                "total_items": it.get("total_items", 0),
                "target_label": it.get("target_label", ""),
                "ugc_handle": ugc_h,
                "has_http_fallback": bool(it.get("file_url")),
            })

        def _on_sc_item(b_it: dict, rep: ProgressReporter) -> None:
            orig_it = queue_by_wid.get(b_it["wid"])
            if orig_it is not None and on_item_success:
                on_item_success(orig_it, rep)

        sc_res = download_batch_via_steamcmd(
            steamcmd_exe, batch_in, steamcmd_stage, reporters=reporters, on_item_done=_on_sc_item
        )
        for it in queue_items:
            w = it["wid"]
            if sc_res.get(w):
                results[w] = True
                continue
            if it.get("file_url"):
                if not is_gui_progress_mode():
                    log(f"  ({it['idx']}/{it['total_items']}) [{w}] {it['title']} SteamCMD 未完成，回退 {threads} 线程 HTTP...")
                ok = download_via_http(
                    it["file_url"],
                    Path(it["dest"]),
                    int(it.get("exp_size", 0) or 0),
                    threads=threads,
                    wid=w,
                    title=it["title"],
                    idx=it["idx"],
                    total_items=it["total_items"],
                    target_label=it["target_label"],
                    reporter=reporters[w],
                )
                results[w] = ok
                if ok and on_item_success:
                    on_item_success(it, reporters[w])
        return results, reporters

    # Default mode == "http": HTTP multi-thread + resume first, fallback to SteamCMD per item
    for it in queue_items:
        w = it["wid"]
        rep = reporters[w]
        if not is_gui_progress_mode():
            log(f"  ({it['idx']}/{it['total_items']}) 正在下载/更新 [{w}] {it['title']} -> {it['target_label']} ...")
        ok = False
        if it.get("file_url"):
            ok = download_via_http(
                it["file_url"],
                Path(it["dest"]),
                int(it.get("exp_size", 0) or 0),
                threads=threads,
                wid=w,
                title=it["title"],
                idx=it["idx"],
                total_items=it["total_items"],
                target_label=it["target_label"],
                reporter=rep,
            )
        if not ok and has_steamcmd:
            ugc_h = str(it.get("ugc_handle") or _extract_ugc_handle(it.get("detail"), it.get("file_url", "")))
            rep.configure(engine="steamcmd", threads=1, state="connecting", note="HTTP 异常，回退 SteamCMD...", emit_now=True)
            ok = download_via_steamcmd(
                steamcmd_exe,
                w,
                Path(it["dest"]),
                steamcmd_stage,
                title=it["title"],
                expected_size=int(it.get("exp_size", 0) or 0),
                idx=it["idx"],
                total_items=it["total_items"],
                target_label=it["target_label"],
                ugc_handle=ugc_h,
                reporter=rep,
            )
        elif not ok and not it.get("file_url"):
            rep.finish(state="error", note="无直链且未配置 SteamCMD")
        results[w] = ok
        if ok and on_item_success:
            on_item_success(it, rep)

    return results, reporters


def is_likely_map_workshop_item(item: dict, explicit_ids: set[str], local_vpk: VpkInfo | None) -> bool:
    wid = str(item.get("publishedfileid", ""))
    if wid in explicit_ids:
        return True
    tags = {t.get("tag", "").lower() for t in item.get("tags", [])}
    if "campaigns" in tags:
        return True
    if local_vpk is not None and (local_vpk.bsps or local_vpk.missions or local_vpk.addon_is_campaign):
        return True
    # Pure weapon/survivor skin check
    if tags and (tags & WEAPON_ONLY_TAGS) and not (tags & CAMPAIGN_TAGS):
        return False
    if tags & CAMPAIGN_TAGS:
        return True
    title = item.get("title", "").lower()
    if any(k in title for k in ("part ", "part1", "part2", "part3", "part4", "content", "sfx", "musique", "music replacement", "materials")):
        return True
    # Large un-tagged Workshop items (>= 20MB) without weapon-only tags are usually map/asset packs
    if int(item.get("file_size", 0) or 0) >= 20 * 1024 * 1024 and not (tags & WEAPON_ONLY_TAGS):
        return True
    return False


_WS_WEAPON_TAGS = {
    "weapons", "pistol", "rifle", "shotgun", "smg", "sniper", "melee", "magnum",
    "ak47", "m16", "awp", "grenade launcher", "items", "medkit", "molotov",
    "pipe bomb", "bile bomb", "pills", "adrenaline", "defibrillator", "throwables",
    "chainsaw", "m60", "scar", "sg552", "mp5", "scout", "spas", "chrome", "pump",
    "autoshotgun", "hunting rifle", "military sniper", "dual pistols", "deagle",
}
_WS_SURVIVOR_TAGS = {
    "survivors", "infected", "bill", "zoey", "louis", "francis", "nick", "rochelle",
    "coach", "ellis", "common infected", "special infected", "boomer", "charger",
    "hunter", "jockey", "smoker", "spitter", "tank", "witch",
}
_WS_SOUND_TAGS = {"sounds", "music", "voice", "audio", "soundtrack"}
_WS_UI_TAGS = {"ui", "hud", "scripts", "mutations", "vscript", "menus", "fonts", "crosshairs", "loading screens"}


_MULTIPART_CAMPAIGN_RX = re.compile(
    r"("
    r"\bpart\s*[\divx]+\b"
    r"|\bpack\s*[-_#]?\s*\d+\b"
    r"|\bvol\.?\s*\d+\b"
    r"|第\s*[一二三四五六七八九十百\d]+\s*(?:部分|部|分卷|卷|集|章)"
    r"|(?:分包|分卷)\s*[-_#]?\s*[\d一二三四五六七八九十]+"
    r"|\b\d+\s*(?:of|/)\s*[2-9]\d*\b"
    r"|_\d+_[2-9]\d*(?:\.vpk)?$"
    r"|music\s*replacement|required\s*sfx|musique|【\s*map\s*】"
    r")",
    re.IGNORECASE,
)


def is_multipart_campaign_title(title: str = "", addon_title: str = "", filename: str = "") -> bool:
    """Return True if title/addon_title/filename carries a clear multi-part L4D2 campaign pack marker."""
    for s in (title, addon_title, filename):
        if s and _MULTIPART_CAMPAIGN_RX.search(str(s)):
            return True
    return False


def classify_workshop_item(item: dict) -> str:
    """Classify a Steam Workshop detail dict into: campaign | weapon | survivor | sound | ui | mod."""
    tags = {str(t.get("tag", "")).strip().lower() for t in (item.get("tags") or []) if isinstance(t, dict)}
    if "campaigns" in tags:
        return "campaign"
    if tags & _WS_WEAPON_TAGS:
        return "weapon"
    if tags & _WS_SURVIVOR_TAGS:
        return "survivor"
    title = str(item.get("title", "") or "")
    filename = str(item.get("filename", "") or "")
    if is_multipart_campaign_title(title, "", filename):
        return "campaign"
    if tags & _WS_UI_TAGS:
        return "ui"
    if tags & _WS_SOUND_TAGS:
        return "sound"
    if tags & CAMPAIGN_TAGS:
        return "campaign"
    if is_likely_map_workshop_item(item, set(), None):
        return "campaign"
    return "mod"


def resolve_meta_cache_path(cfg: dict) -> Path:
    lib_str = str(cfg.get("library_root") or "").strip()
    if lib_str:
        return Path(lib_str) / "_meta_cache.json"
    return Path(__file__).resolve().parent / "client_meta_cache.json"


# =========================================================================
# Steam Account & L4D2 (AppID 550) Workshop Subscription Reader
# =========================================================================

def find_steam_path(cfg: dict) -> Path | None:
    if winreg is not None:
        for reg_root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            for subkey in (r"Software\Valve\Steam", r"Software\WOW6432Node\Valve\Steam"):
                try:
                    with winreg.OpenKey(reg_root, subkey) as k:
                        val, _ = winreg.QueryValueEx(k, "SteamPath")
                        p = Path(str(val))
                        if (p / "userdata").is_dir():
                            return p
                except OSError:
                    pass

    client_dir = resolve_client_l4d2_dir(cfg)
    # Typical: <Steam>/steamapps/common/Left 4 Dead 2/left4dead2
    if client_dir is not None:
        for parent in client_dir.parents:
            if (parent / "userdata").is_dir():
                return parent

    default_steam = Path(r"C:\Program Files (x86)\Steam")
    if (default_steam / "userdata").is_dir():
        return default_steam
    return None


def _read_loginusers_map(steam_path: Path | None) -> dict[str, dict]:
    users_meta: dict[str, dict] = {}
    if steam_path is None:
        return users_meta
    loginusers_path = steam_path / "config" / "loginusers.vdf"
    if not loginusers_path.is_file():
        return users_meta
    try:
        kv = parse_kv(decode_text_bytes(loginusers_path.read_bytes()))
        for _, users_body in kv:
            if not isinstance(users_body, list):
                continue
            for steamid64, ubody in users_body:
                if not isinstance(ubody, list) or not str(steamid64).isdigit():
                    continue
                sid64_int = int(steamid64)
                if sid64_int < STEAMID64_BASE:
                    continue
                acc_id = str(sid64_int - STEAMID64_BASE)
                try:
                    ts_val = int(kv_get_first(ubody, "timestamp") or 0)
                except (TypeError, ValueError):
                    ts_val = 0
                users_meta[acc_id] = {
                    "account_id": acc_id,
                    "steamid64": str(steamid64),
                    "account_name": str(kv_get_first(ubody, "accountname") or ""),
                    "persona_name": str(kv_get_first(ubody, "personaname") or ""),
                    "most_recent": str(kv_get_first(ubody, "mostrecent") or "0") == "1",
                    "timestamp": ts_val,
                }
    except Exception:
        pass
    return users_meta


def list_steam_accounts(steam_path: Path | None) -> list[dict]:
    """Return Steam accounts that have userdata/<id>/ugc/550_subscriptions.vdf."""
    if steam_path is None or not (steam_path / "userdata").is_dir():
        return []

    users_meta = _read_loginusers_map(steam_path)

    accounts: list[dict] = []
    for child in (steam_path / "userdata").iterdir():
        if not child.is_dir() or not child.name.isdigit() or child.name == "0":
            continue
        sub_file = child / "ugc" / "550_subscriptions.vdf"
        if not sub_file.is_file():
            continue
        meta = dict(users_meta.get(child.name, {
            "account_id": child.name,
            "steamid64": str(76561197960265728 + int(child.name)),
            "account_name": "",
            "persona_name": f"Account {child.name}",
            "most_recent": False,
            "timestamp": int(sub_file.stat().st_mtime),
        }))
        meta["sub_file"] = str(sub_file)
        accounts.append(meta)

    accounts.sort(key=lambda a: (a.get("most_recent", False), a.get("timestamp", 0)), reverse=True)
    return accounts


def _import_steam_auth():
    try:
        import steam_auth as _sa
        return _sa
    except ImportError:
        from . import steam_auth as _sa
        return _sa


def read_steam_subscriptions(
    steam_path: Path | None,
    account_id: str = "",
    *,
    prefer_cloud: bool = True,
) -> tuple[dict | None, list[str]]:
    accounts = list_steam_accounts(steam_path)
    req_aid = str(account_id or "").strip()

    chosen: dict | None = None
    if req_aid:
        for a in accounts:
            if str(a.get("account_id") or "") == req_aid:
                chosen = dict(a)
                break
        if chosen is None:
            users_meta = _read_loginusers_map(steam_path)
            fallback = users_meta.get(req_aid)
            if fallback:
                chosen = dict(fallback)
            else:
                try:
                    _sa = _import_steam_auth()
                    saved = _sa.get_saved_session(req_aid)
                    if saved:
                        chosen = {
                            "account_id": str(saved.get("account_id") or req_aid),
                            "steamid64": str(saved.get("steamid64") or (STEAMID64_BASE + int(req_aid) if req_aid.isdigit() else "")),
                            "account_name": str(saved.get("account_name") or ""),
                            "persona_name": str(saved.get("persona_name") or saved.get("account_name") or f"Account {req_aid}"),
                        }
                except Exception:
                    pass
            if chosen is None:
                if req_aid.isdigit():
                    chosen = {
                        "account_id": req_aid,
                        "steamid64": str(STEAMID64_BASE + int(req_aid)),
                        "account_name": "",
                        "persona_name": f"Account {req_aid}",
                    }
                else:
                    return None, []
    else:
        if accounts:
            chosen = dict(accounts[0])
        else:
            try:
                _sa = _import_steam_auth()
                all_saved = _sa.load_saved_sessions()
                if all_saved:
                    s0 = all_saved[0]
                    aid0 = str(s0.get("account_id") or "")
                    chosen = {
                        "account_id": aid0,
                        "steamid64": str(s0.get("steamid64") or ""),
                        "account_name": str(s0.get("account_name") or ""),
                        "persona_name": str(s0.get("persona_name") or s0.get("account_name") or aid0),
                    }
            except Exception:
                pass
            if chosen is None:
                return None, []

    effective_aid = str(chosen.get("account_id") or req_aid).strip()
    if prefer_cloud and effective_aid:
        try:
            _sa = _import_steam_auth()
            if _sa.get_saved_session(effective_aid) is not None:
                c_ok, c_ids, c_err = _sa.fetch_cloud_subscriptions(effective_aid)
                if c_ok:
                    chosen["sub_source"] = "cloud"
                    return chosen, c_ids
                if c_err and c_err != "no_saved_session":
                    log(f"  [提示] 拉取 Steam 云端实时订阅失败 ({c_err})，回退至本地 Steam 订阅缓存。")
        except Exception as exc:
            log(f"  [提示] 拉取 Steam 云端实时订阅异常 ({exc})，回退至本地 Steam 订阅缓存。")

    # 2. Fallback: local Steam userdata/<id>/ugc/550_subscriptions.vdf
    sub_file_raw = str(chosen.get("sub_file") or "").strip()
    if not sub_file_raw:
        return chosen, []
    sub_file = Path(sub_file_raw)
    ids: list[str] = []
    seen: set[str] = set()
    try:
        kv = parse_kv(decode_text_bytes(sub_file.read_bytes()))
        for _, root_body in kv:
            if not isinstance(root_body, list):
                continue
            for k, entry in root_body:
                if not isinstance(entry, list):
                    continue
                wid = str(kv_get_first(entry, "publishedfileid") or "").strip()
                if wid.isdigit() and wid not in seen:
                    seen.add(wid)
                    ids.append(wid)
    except Exception as exc:
        log(f"  [WARN] 读取 Steam 订阅文件失败 ({sub_file}): {exc}")

    chosen["sub_source"] = "local_vdf"
    return chosen, ids


def _paths_same_dir(a: Path | None, b: Path | None) -> bool:
    if a is None or b is None:
        return False
    try:
        return os.path.normcase(str(a.resolve())) == os.path.normcase(str(b.resolve()))
    except OSError:
        return os.path.normcase(str(a)) == os.path.normcase(str(b))


def _scan_numeric_vpks(directory: Path | None) -> dict[str, Path]:
    """Return {wid: Path} for numeric Workshop VPKs (<wid>.vpk) in a directory."""
    found: dict[str, Path] = {}
    if directory is not None and directory.is_dir():
        try:
            for p in directory.glob("*.vpk"):
                if p.is_file() and p.stem.isdigit():
                    found[p.stem] = p
        except OSError:
            pass
    return found


def _scan_non_numeric_vpks(directory: Path | None) -> list[Path]:
    """Return sorted non-numeric manual VPK files (*.vpk) in a directory."""
    found: list[Path] = []
    if directory is not None and directory.is_dir():
        try:
            for p in sorted(directory.glob("*.vpk"), key=lambda x: x.name.lower()):
                if p.is_file() and not p.stem.isdigit():
                    found.append(p)
        except OSError:
            pass
    return found


def _local_vpk_title_and_category(info: VpkInfo) -> tuple[str, str]:
    """Derive display title and UI category ('campaign' or 'mod') from a locally inspected VPK."""
    title = ""
    if info.missions:
        cand = (info.missions[0].display_title or info.missions[0].name or "").strip()
        if cand and not cand.startswith("#"):
            title = cand
    if not title:
        title = (info.addon_title or info.path.stem).strip() or info.path.stem
    category = "campaign" if (is_manual_map_vpk(info) or info.addon_is_campaign) else "mod"
    return title, category


def _extract_vpk_maps_list(info: VpkInfo) -> list[str]:
    """Return ordered list of chapter map codes (mission chapter order first, then any remaining .bsp stems)."""
    ordered: list[str] = []
    seen: set[str] = set()
    for m in info.missions:
        for map_stem, _ in m.chapters:
            key = map_stem.lower()
            if map_stem and key not in seen:
                seen.add(key)
                ordered.append(map_stem)
    for bsp in sorted(info.bsps, key=lambda x: x.lower()):
        key = bsp.lower()
        if bsp and key not in seen:
            seen.add(key)
            ordered.append(bsp)
    return ordered


def _should_store_in_addons_root(
    wid: str,
    sub_set: set[str],
    manual_set: set[str],
    addons_path: Path | None,
    ws_path: Path | None,
) -> bool:
    """
    Decide whether a Workshop VPK should be stored directly in left4dead2\\addons\\<wid>.vpk
    instead of left4dead2\\addons\\workshop\\<wid>.vpk.
    L4D2 deletes unsubscribed VPKs from addons\\workshop\\ on startup, so any unsubscribed
    or manually downloaded item MUST live directly in left4dead2\\addons\\.
    """
    ws_exists = bool(ws_path is not None and ws_path.is_file())
    addons_exists = bool(addons_path is not None and addons_path.is_file())
    if wid not in sub_set:
        return True
    if wid in manual_set and not ws_exists:
        return True
    if addons_exists and not ws_exists:
        return True
    return False


# =========================================================================
# Title Normalization & 5-Signal Multi-Part Campaign Grouper
# =========================================================================

PART_STRIP_PATTERNS = [
    r"^【\s*map\s*】\s*",
    r"[（(][^）)]*(?:分包|分卷|冲突)[^）)]*[）)]",
    r"第\s*[一二三四五六七八九十百\d]+\s*(?:部分|部|分卷|卷|集|章)",
    r"(?:分包|分卷)\s*[-_#]?\s*[\d一二三四五六七八九十]+",
    r"\[\s*part\s*[\divx]+(\s*(of|/)\s*[\divx]+)?\s*\]",
    r"\(\s*part\s*[\divx]+(\s*(of|/)\s*[\divx]+)?\s*\)",
    r"\[\s*\d+\s*(of|/)\s*\d+\s*\]",
    r"\(\s*\d+\s*(of|/)\s*\d+\s*\)",
    r"\bpart\s*[-_#]?\s*[\divx]+(\s*(of|/)\s*[\divx]+)?\b",
    r"\b(?:pack|vol\.?|volume)\s*[-_#]?\s*[\divx]+\b",
    r"\b\d+\s*(of|/)\s*\d+\b",
    r"\(\s*required\s*sfx\s*\)",
    r"\(\s*for\s+streamers\s*\)",
    r"\(\s*fixed[^)]*\)",
    r"\(\s*fix\s*\)",
    r"\(\s*official\s*\)",
    r"\(\s*\d{4}\s*\)",
    r"\b(required\s*sfx|music\s*replacement|musique|materials?|textures?|models?|sounds?|content|addons?|assets?\s*&?\s*fixes?|epilogue|remastered|extended|beta|chapter\s*one|campaign|official|fix)\b",
    r"\bv\d+(\.\d+)*\b",
]
PART_STRIP_COMPILED = [re.compile(p, re.IGNORECASE) for p in PART_STRIP_PATTERNS]


def normalize_title_for_match(text: str) -> str:
    s = text or ""
    for rx in PART_STRIP_COMPILED:
        s = rx.sub(" ", s)
    # Keep CJK + ascii alnum
    s = re.sub(r"[^0-9a-zA-Z\u4e00-\u9fff]+", " ", s).strip().lower()
    s = re.sub(r"\s+", " ", s)
    return s


def clean_display_title(raw: str) -> str:
    s = (raw or "").replace("\r", " ").replace("\n", " ").replace('"', "'").strip()
    s = re.sub(r"^【\s*map\s*】\s*", "", s, flags=re.IGNORECASE)
    s = re.sub(r"[（(][^）)]*(?:分包|分卷|冲突)[^）)]*[）)]", "", s)
    s = re.sub(r"\s*第\s*[一二三四五六七八九十百\d]+\s*(?:部分|部|分卷|卷|集|章)\s*", " ", s)
    s = re.sub(r"\s*(?:分包|分卷)\s*[-_#]?\s*[\d一二三四五六七八九十]+\s*", " ", s)
    # Strip trailing part/pack/fraction indicators for clean menu display
    s = re.sub(r"[\s\-:：]*(\(|\[)?\s*(?:part|pack|vol\.?)\s*[-_#]?\s*[\divx]+(\s*(of|/)\s*[\divx]+)?\s*(\)|\])?\s*$", "", s, flags=re.IGNORECASE)
    s = re.sub(r"[\s\-:：]*(\(|\[)?\s*\d+\s*(of|/)\s*\d+\s*(\)|\])?\s*$", "", s, flags=re.IGNORECASE)
    s = re.sub(r"\s*/\s*", " / ", s)
    s = re.sub(r"\s+", " ", s).strip(" -:_/")
    return s[:96] if s else "Unknown Campaign"


def has_cjk(text: str) -> bool:
    return bool(re.search(r"[\u4e00-\u9fff]", text or ""))


_WIN_RESERVED_NAMES = {
    "CON", "PRN", "AUX", "NUL",
    "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
    "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
}


def make_safe_key(raw: str, used: set[str]) -> str:
    base = re.sub(r"[^a-zA-Z0-9_-]+", "_", (raw or "").lower()).strip("_-")
    if not base or not base[0].isalnum():
        base = "camp_" + base
    base = base[:48].rstrip("_-") or "campaign"
    if base.upper() in _WIN_RESERVED_NAMES:
        base = f"camp_{base}"
    key = base
    idx = 2
    while key in used:
        key = f"{base[:42]}_{idx}"
        idx += 1
    used.add(key)
    return key


@dataclass
class CampaignGroup:
    key: str
    mission_name: str
    display_title: str
    chapters: list[tuple[str, str]]
    all_maps: set[str]
    modes: list[str]
    vpks: list[VpkInfo] = field(default_factory=list)
    creators: set[str] = field(default_factory=set)
    norm_titles: set[str] = field(default_factory=set)
    filename_stems: set[str] = field(default_factory=set)
    addon_authors: set[str] = field(default_factory=set)


def build_campaign_groups(
    all_vpks: list[VpkInfo],
    custom_groups: dict[str, str],
    phrases_mission_name: dict[str, str],
    phrases_mission_title: dict[str, str],
    phrases_map_name: dict[str, str],
    phrases_map_display: dict[str, str],
) -> tuple[list[CampaignGroup], list[VpkInfo]]:
    """Group VPKs into CampaignGroup objects + list of skipped non-campaign VPKs."""

    # Step 1: Build campaign anchors from all VPKs carrying a non-official mission file.
    groups_by_mission: dict[str, CampaignGroup] = {}
    used_keys: set[str] = set()
    assigned_paths: set[Path] = set()

    def register_vpk_signals(grp: CampaignGroup, v: VpkInfo) -> None:
        if v not in grp.vpks:
            grp.vpks.append(v)
        assigned_paths.add(v.path)
        if v.ws_creator:
            grp.creators.add(v.ws_creator)
        for t in (v.ws_title, v.addon_title, v.path.stem):
            nt = normalize_title_for_match(t)
            if len(nt) >= 3:
                grp.norm_titles.add(nt)
        if v.ws_filename:
            stem = Path(v.ws_filename).stem.lower()
            stem = re.sub(r"[\d_\-]+$", "", stem)
            if len(stem) >= 4:
                grp.filename_stems.add(stem)
        if v.addon_author:
            grp.addon_authors.add(v.addon_author.strip().lower())

    for v in all_vpks:
        if not v.missions:
            continue
        # Prefer mission with the most chapters (preferring coop over _vs on equal chapter count)
        primary_m = max(
            v.missions,
            key=lambda m: (len(m.chapters), "coop" in m.modes, -len(m.source_mission_file)),
        )
        m_key = primary_m.name.lower()
        if m_key not in groups_by_mission:
            safe_k = make_safe_key(m_key, used_keys)
            grp = CampaignGroup(
                key=safe_k,
                mission_name=primary_m.name,
                display_title=primary_m.display_title,
                chapters=list(primary_m.chapters),
                all_maps=set(primary_m.all_maps),
                modes=list(primary_m.modes),
            )
            nt_m = normalize_title_for_match(primary_m.display_title)
            if len(nt_m) >= 3:
                grp.norm_titles.add(nt_m)
            nt_n = normalize_title_for_match(primary_m.name)
            if len(nt_n) >= 3:
                grp.norm_titles.add(nt_n)
            groups_by_mission[m_key] = grp
        else:
            grp = groups_by_mission[m_key]
            grp.all_maps.update(primary_m.all_maps)
            if len(primary_m.chapters) > len(grp.chapters):
                grp.chapters = list(primary_m.chapters)
            for md in primary_m.modes:
                if md not in grp.modes:
                    grp.modes.append(md)
        for m in v.missions:
            if m is primary_m or (m.all_maps & primary_m.all_maps):
                grp.all_maps.update(m.all_maps)
                for md in m.modes:
                    if md not in grp.modes:
                        grp.modes.append(md)
        register_vpk_signals(grp, v)

    groups = list(groups_by_mission.values())
    groups_by_key = {g.key: g for g in groups}

    # Apply manual overrides first (custom_groups.json: {"<wid_or_filename>": "<mission_or_key>"})
    for v in all_vpks:
        if v.path in assigned_paths:
            continue
        override = custom_groups.get(v.workshop_id) or custom_groups.get(v.path.name)
        if override:
            target = groups_by_key.get(override.lower()) or groups_by_mission.get(override.lower())
            if target:
                register_vpk_signals(target, v)

    # Step 2: Match BSP-holding VPKs without mission files -> 100% exact BSP-in-mission match!
    for v in all_vpks:
        if v.path in assigned_paths or not v.bsps:
            continue
        best_grp = None
        best_overlap = 0
        for g in groups:
            overlap = len(v.bsps & g.all_maps)
            if overlap > best_overlap:
                best_overlap = overlap
                best_grp = g
        if best_grp is not None:
            register_vpk_signals(best_grp, v)

    # Step 3: Match remaining pure-asset companion parts (textures/models/sounds/scripts/Part X)
    unassigned = [v for v in all_vpks if v.path not in assigned_paths]
    skipped: list[VpkInfo] = []

    for v in unassigned:
        tags_l = {t.lower() for t in v.ws_tags}
        is_manual_map_part = v.path.name.startswith("【Map】")
        # Reject obvious weapon/character skin mods with no campaign tags and no BSP
        if not v.bsps and not is_manual_map_part and tags_l and (tags_l & WEAPON_ONLY_TAGS) and "campaigns" not in tags_l:
            skipped.append(v)
            continue

        cand_titles = []
        for raw_t in (v.ws_title, v.addon_title, v.path.stem):
            nt = normalize_title_for_match(raw_t)
            if len(nt) >= 3:
                cand_titles.append(nt)

        cand_stem = ""
        if v.ws_filename:
            cand_stem = re.sub(r"[\d_\-]+$", "", Path(v.ws_filename).stem.lower())

        best_grp = None
        best_score = 0

        for g in groups:
            score = 0
            # Signal A: Normalized title exact / substring / token match
            for ct in cand_titles:
                for gt in g.norm_titles:
                    if ct == gt:
                        score = max(score, 120)
                    elif len(gt) >= 5 and (ct.startswith(gt + " ") or gt.startswith(ct + " ") or (gt in ct and len(gt) >= 6)):
                        score = max(score, 85)
                    elif len(ct) >= 5 and ct in gt:
                        score = max(score, 75)
                    else:
                        ct_toks = {t for t in ct.split() if len(t) >= 3}
                        gt_toks = {t for t in gt.split() if len(t) >= 3}
                        if ct_toks and gt_toks:
                            common = ct_toks & gt_toks
                            if common:
                                ratio = len(common) / min(len(ct_toks), len(gt_toks))
                                if ratio >= 0.65 and (len(common) >= 2 or max(len(x) for x in common) >= 6):
                                    score = max(score, int(70 * ratio))

            # Signal B: Same Steam Workshop creator + shared token or filename prefix
            if v.ws_creator and v.ws_creator in g.creators:
                if cand_stem and len(cand_stem) >= 4 and any(
                    cand_stem.startswith(gs) or gs.startswith(cand_stem) for gs in g.filename_stems
                ):
                    score += 90
                elif score >= 35:
                    score += 40
                else:
                    # Check even short shared token for same creator
                    for ct in cand_titles:
                        for gt in g.norm_titles:
                            if set(ct.split()) & set(gt.split()):
                                score += 60
                                break
                        if score >= 60:
                            break

            # Signal C: Same addoninfo author + title overlap
            if v.addon_author and v.addon_author.strip().lower() in g.addon_authors and score >= 35:
                score += 25

            if score > best_score:
                best_score = score
                best_grp = g

        if best_grp is not None and best_score >= 55:
            register_vpk_signals(best_grp, v)
        else:
            skipped.append(v)

    # Step 4: Resolve clean bilingual campaign display titles & chapter names
    for g in groups:
        # Campaign title priority:
        # 1) SourceMod Chinese translation (missions_name / missions_displaytitle)
        # 2) CJK title from manual filename or Workshop title
        # 3) Mission DisplayTitle (unless it's a Valve #L4D360UI token or ugly)
        # 4) Workshop title
        m_name_l = g.mission_name.lower()
        m_title_l = g.display_title.lower()

        sm_zh = phrases_mission_name.get(m_name_l) or phrases_mission_title.get(m_title_l)
        ws_titles = [clean_display_title(v.ws_title) for v in g.vpks if v.ws_title]
        man_titles = [clean_display_title(v.path.stem) for v in g.vpks if "manual" in v.source_kind]

        cjk_candidate = next((t for t in man_titles if has_cjk(t)), None) or next((t for t in ws_titles if has_cjk(t)), None)
        en_base = clean_display_title(g.display_title)
        if en_base.startswith(("#", "$")) or len(en_base) < 2:
            en_base = ws_titles[0] if ws_titles else clean_display_title(g.mission_name)

        if sm_zh:
            if has_cjk(sm_zh) and not has_cjk(en_base) and en_base.lower() not in sm_zh.lower():
                g.display_title = clean_display_title(f"{sm_zh} ({en_base})")
            else:
                g.display_title = clean_display_title(sm_zh)
        elif cjk_candidate:
            if not has_cjk(en_base) and en_base.lower() not in cjk_candidate.lower() and len(cjk_candidate) < 42:
                g.display_title = clean_display_title(f"{cjk_candidate} ({en_base})")
            else:
                g.display_title = cjk_candidate
        else:
            g.display_title = en_base

        # Chapter display names
        resolved_chapters: list[tuple[str, str]] = []
        for idx, (map_stem, chap_disp) in enumerate(g.chapters, start=1):
            zh_chap = phrases_map_name.get(map_stem.lower()) or phrases_map_display.get(chap_disp.lower())
            if zh_chap:
                final_disp = clean_display_title(zh_chap)
            else:
                cd = clean_display_title(chap_disp)
                if cd.startswith(("#", "$")) or not cd:
                    cd = map_stem
                if not re.match(r"^\d+[\.\:\-\s]", cd):
                    final_disp = f"{idx}: {cd}"
                else:
                    final_disp = cd
            resolved_chapters.append((map_stem, final_disp))
        g.chapters = resolved_chapters

    groups.sort(key=lambda g: g.display_title.lower())
    return groups, skipped


# =========================================================================
# Cold Library Materializer (0-Byte NTFS Hardlinks) & Config Writer
# =========================================================================

class SymlinkPrivilegeError(RuntimeError):
    """Raised when Windows blocks link/junction creation due to insufficient privileges."""


class CrossDriveLinkError(RuntimeError):
    """Raised when cross-drive NTFS hardlink cannot be created without wasting disk space."""


def same_drive(p1: Path, p2: Path) -> bool:
    return os.path.splitdrive(str(p1.resolve()))[0].lower() == os.path.splitdrive(str(p2.resolve()))[0].lower()


def ensure_hardlink(src: Path, dst: Path) -> str:
    """Create 0-byte NTFS hardlink (real file size for srcds.exe, 0 extra disk space); returns 'linked' or 'unchanged'."""
    src_resolved = src.resolve()
    if not same_drive(src_resolved, dst):
        src_drv = os.path.splitdrive(str(src_resolved))[0] or "?"
        dst_drv = os.path.splitdrive(str(dst.resolve()))[0] or "?"
        raise CrossDriveLinkError(
            f"无法跨盘创建零空间硬链接 ({src_drv} -> {dst_drv}): {src_resolved} -> {dst}\n"
            "因为 L4D2 服务端 (srcds.exe) 加载 0 KB 文件软连接 (.symlink) 会闪退，"
            f"请将「按需地图库」设置在与地图源文件相同的盘符（{src_drv} 盘）下，"
            "即可免管理员权限实现零空间占用且服务端稳定加载。"
        )

    if not src_resolved.is_file():
        raise FileNotFoundError(f"硬链接源文件不存在: {src_resolved}")

    if os.path.lexists(dst) and not dst.is_symlink():
        try:
            if os.path.samefile(src_resolved, dst):
                return "unchanged"
        except OSError:
            pass

    # Link to a unique sibling first, then atomically swap it in: the existing dst survives any failure.
    tmp_link = dst.with_name(f".{dst.name}.{os.getpid()}.{uuid.uuid4().hex[:8]}.lnk")
    try:
        os.link(src_resolved, tmp_link)
    except PermissionError as exc:
        raise SymlinkPrivilegeError(f"创建硬链接权限不足 ({src_resolved} -> {dst}): {exc}") from exc
    except OSError as exc:
        if getattr(exc, "winerror", None) in (1, 17, 50):
            raise CrossDriveLinkError(f"当前文件系统或挂载卷不支持硬链接 ({src_resolved} -> {dst}): {exc}") from exc
        raise
    try:
        if dst.is_symlink():
            dst.unlink()
        os.replace(tmp_link, dst)
    except OSError:
        try:
            tmp_link.unlink()
        except OSError:
            pass
        raise
    return "linked"


def kv_escape(s: str) -> str:
    return (s or "").replace("\\", "/").replace('"', "'").replace("\r", " ").replace("\n", " ").strip()


def write_ondemand_cfg(cfg_path: Path, groups: list[CampaignGroup]) -> None:
    lines = [
        "// Auto-generated by sync_workshop_maps.py — DO NOT EDIT MANUALLY",
        f"// Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} | Campaigns: {len(groups)}",
        '"OnDemandMaps"',
        "{",
    ]
    for g in groups:
        lines.append(f'\t"{kv_escape(g.key)}"')
        lines.append("\t{")
        lines.append(f'\t\t"display"\t\t"{kv_escape(g.display_title)}"')
        lines.append(f'\t\t"mission"\t\t"{kv_escape(g.mission_name)}"')
        lines.append(f'\t\t"gamemodes"\t\t"{kv_escape(",".join(g.modes))}"')
        lines.append('\t\t"chapters"')
        lines.append("\t\t{")
        for idx, (map_stem, chap_disp) in enumerate(g.chapters, start=1):
            lines.append(f'\t\t\t"{idx}"')
            lines.append("\t\t\t{")
            lines.append(f'\t\t\t\t"map"\t\t"{kv_escape(map_stem)}"')
            lines.append(f'\t\t\t\t"display"\t"{kv_escape(chap_disp)}"')
            lines.append("\t\t\t}")
        lines.append("\t\t}")
        lines.append("\t}")
    lines.append("}")
    lines.append("")

    cfg_path.parent.mkdir(parents=True, exist_ok=True)
    atomic_write_text(cfg_path, "\n".join(lines), encoding="utf-8", newline="\n")


# =========================================================================
# Cold Mode Enable / Disable (Reversible Junction + Manual Map Migration)
# =========================================================================

def is_process_running(image_name: str = "srcds.exe") -> bool:
    try:
        res = subprocess.run(
            ["tasklist", "/FI", f"IMAGENAME eq {image_name}", "/NH"],
            capture_output=True, timeout=5,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        return image_name.lower().encode("ascii") in (res.stdout or b"").lower()
    except Exception:
        return False


def repoint_junction(junction_path: Path, target_dir: Path) -> None:
    if os.path.lexists(junction_path):
        if not is_reparse_point(junction_path):
            if junction_path.is_dir() and not any(junction_path.iterdir()):
                junction_path.rmdir()
            else:
                raise RuntimeError(f"{junction_path} 不是软链接/联接且非空，为防止误删已中止操作！")
        else:
            try:
                os.rmdir(junction_path)
            except OSError as exc:
                if os.path.lexists(junction_path):
                    raise RuntimeError(f"删除旧联接失败: {exc}") from exc
    try:
        if os.name == "nt":
            import _winapi
            if hasattr(_winapi, "CreateJunction"):
                _winapi.CreateJunction(str(target_dir), str(junction_path))
                return
        os.symlink(str(target_dir), str(junction_path), target_is_directory=True)
    except OSError as exc:
        raise RuntimeError(f"创建新联接失败: {exc}") from exc


def remove_junction_to_empty_dir(junction_path: Path) -> None:
    """Remove workshop junction (if it is a junction) and leave a clean empty directory."""
    if os.path.lexists(junction_path) and is_reparse_point(junction_path):
        try:
            os.rmdir(junction_path)
        except OSError as exc:
            if os.path.lexists(junction_path):
                raise RuntimeError(f"删除旧联接失败: {exc}") from exc
    junction_path.mkdir(parents=True, exist_ok=True)


def is_manual_map_vpk(v: VpkInfo) -> bool:
    if v.bsps or v.missions:
        return True
    if v.path.name.startswith("【Map】"):
        return True
    return False


_ALLOWED_MIGRATION_SUBDIRS = {"_workshop_cache", "_manual_cache", "_workshop_backup"}


def _is_safe_basename(name: str) -> bool:
    return bool(name) and name not in (".", "..") and "/" not in name and "\\" not in name and ":" not in name


def _safe_move_replace(src: Path, dst: Path) -> None:
    """Safely move src -> dst without deleting an existing dst prior to move succeeding."""
    if os.path.normcase(os.path.abspath(str(src))) == os.path.normcase(os.path.abspath(str(dst))):
        return
    try:
        os.replace(src, dst)
        return
    except OSError:
        pass
    tmp_dst = dst.with_name(f".{dst.name}.{os.getpid()}.movetmp")
    try:
        shutil.move(str(src), str(tmp_dst))
        _atomic_replace_with_retry(tmp_dst, dst)
    finally:
        if tmp_dst.exists():
            try:
                tmp_dst.unlink()
            except OSError:
                pass


def migrate_manual_maps(addons_dir: Path, manual_cache_dir: Path, manifest_path: Path) -> int:
    manual_cache_dir.mkdir(parents=True, exist_ok=True)
    loaded = safe_load_json(manifest_path, [])
    migrated: list[str] = [str(x) for x in loaded if isinstance(x, str) and _is_safe_basename(x)]
    migrated_set = set(migrated)

    moved = 0
    try:
        for vpk in sorted(addons_dir.glob("*.vpk")):
            info = inspect_vpk(vpk, "manual_addons")
            if not is_manual_map_vpk(info):
                continue
            dst = manual_cache_dir / vpk.name
            log(f"  移入冷库: {vpk.name} ({info.size / 1048576:.1f} MB) -> {manual_cache_dir}")
            _safe_move_replace(vpk, dst)
            if vpk.name not in migrated_set:
                migrated.append(vpk.name)
                migrated_set.add(vpk.name)
            moved += 1
    finally:
        if moved > 0 or manifest_path.is_file():
            atomic_write_json(manifest_path, migrated, indent=2)
    return moved


def restore_manual_maps(addons_dir: Path, manual_cache_dir: Path, manifest_path: Path) -> int:
    if not manifest_path.is_file():
        return 0
    loaded = safe_load_json(manifest_path, [])
    migrated = [str(x) for x in loaded if isinstance(x, str) and _is_safe_basename(x)]

    restored = 0
    remaining: list[str] = []
    try:
        for idx_i, name in enumerate(migrated):
            src = manual_cache_dir / name
            dst = addons_dir / name
            if src.is_file():
                log(f"  还原回 addons: {name}")
                try:
                    _safe_move_replace(src, dst)
                    restored += 1
                except OSError:
                    remaining.extend(migrated[idx_i:])
                    raise
            else:
                remaining.append(name)
    finally:
        if not remaining:
            manifest_path.unlink(missing_ok=True)
        else:
            atomic_write_json(manifest_path, remaining, indent=2)
    return restored


def migrate_workshop_dir_for_cold_mode(workshop_dir: Path, lib_root: Path, manifest_path: Path) -> int:
    """
    Safely migrate any existing files inside a real (non-junction) server addons\\workshop\\
    folder into <library_root>/_workshop_cache, _manual_cache, or _workshop_backup so that
    repoint_junction() can convert addons\\workshop into an on-demand junction without data loss.
    Fully reversible via restore_workshop_dir_from_cold_mode().
    """
    if not workshop_dir.is_dir() or is_reparse_point(workshop_dir):
        return 0
    entries = sorted(workshop_dir.iterdir(), key=lambda p: p.name.lower())
    if not entries:
        return 0

    loaded = safe_load_json(manifest_path, [])
    records: list[dict] = [r for r in loaded if isinstance(r, dict)]
    existing_pairs = {
        (str(r.get("name", "")).lower(), str(r.get("dst_name", "")).lower(), str(r.get("target", "")))
        for r in records
    }

    moved = 0
    try:
        for entry in entries:
            if entry.is_file() and entry.suffix.lower() in (".vpk", ".jpg", ".png"):
                target_subdir = "_workshop_cache" if entry.stem.isdigit() else "_manual_cache"
            else:
                target_subdir = "_workshop_backup"
            target_dir = lib_root / target_subdir
            target_dir.mkdir(parents=True, exist_ok=True)
            dst = target_dir / entry.name
            log(f"  移入冷库: addons\\workshop\\{entry.name} -> {target_dir}")
            if entry.is_file():
                _safe_move_replace(entry, dst)
            else:
                if dst.exists():
                    dst = target_dir / f"{entry.stem}_{int(time.time())}{entry.suffix}"
                shutil.move(str(entry), str(dst))
            key = (entry.name.lower(), dst.name.lower(), target_subdir)
            if key not in existing_pairs:
                records.append({"name": entry.name, "dst_name": dst.name, "target": target_subdir})
                existing_pairs.add(key)
            moved += 1
    finally:
        if moved > 0 or manifest_path.is_file():
            atomic_write_json(manifest_path, records, indent=2)
    return moved


def restore_workshop_dir_from_cold_mode(workshop_dir: Path, lib_root: Path, manifest_path: Path) -> int:
    """Restore files previously migrated out of server addons\\workshop\\ when disabling cold mode."""
    if not manifest_path.is_file():
        return 0
    loaded = safe_load_json(manifest_path, [])
    records = [r for r in loaded if isinstance(r, dict)]
    if not records:
        return 0

    workshop_dir.mkdir(parents=True, exist_ok=True)
    restored = 0
    remaining: list[dict] = []
    try:
        for idx_i, rec in enumerate(records):
            name = str(rec.get("name") or "").strip()
            dst_name = str(rec.get("dst_name") or name).strip()
            target_subdir = str(rec.get("target") or "").strip()
            if (
                not _is_safe_basename(name)
                or not _is_safe_basename(dst_name)
                or target_subdir not in _ALLOWED_MIGRATION_SUBDIRS
            ):
                continue
            src = lib_root / target_subdir / dst_name
            dst = workshop_dir / name
            if src.exists():
                log(f"  还原回 addons\\workshop: {name}")
                if src.is_file() and (not dst.exists() or dst.is_file()):
                    _safe_move_replace(src, dst)
                    restored += 1
                elif not dst.exists():
                    shutil.move(str(src), str(dst))
                    restored += 1
                else:
                    remaining.append(rec)
            # Source already deleted/moved by user; don't keep stale manifest record forever
    finally:
        if not remaining:
            manifest_path.unlink(missing_ok=True)
        else:
            atomic_write_json(manifest_path, remaining, indent=2)

    backup_dir = lib_root / "_workshop_backup"
    if backup_dir.is_dir():
        try:
            if not any(backup_dir.iterdir()):
                backup_dir.rmdir()
        except OSError:
            pass
    return restored


def _resolve_effective_vpk(
    wid: str,
    *,
    has_client: bool,
    sub_set: set[str],
    steam_p: Path | None,
    addons_p: Path | None,
    cached_p: Path | None,
    mcache_p: Path | None,
    srv_a_p: Path | None,
    srv_w_p: Path | None,
) -> tuple[Path | None, str, str]:
    """
    Single source-of-truth precedence for locating a local Workshop VPK.
    When has_client=True, client locations (addons/ / addons/workshop/) take precedence over
    stale _workshop_cache copies so updates written to client never trigger infinite re-downloads.
    Returns (path_or_none, source_kind, cn_label).
    """
    candidates: list[tuple[Path | None, str, str]] = []
    if has_client:
        if wid in sub_set and steam_p is not None:
            candidates.append((steam_p, "steam", "客户端工坊"))
        if addons_p is not None and (wid not in sub_set or steam_p is None):
            candidates.append((addons_p, "addons_ws", "客户端 addons"))
        candidates.extend([
            (steam_p, "steam", "客户端工坊"),
            (addons_p, "addons_ws", "客户端 addons"),
            (cached_p, "cache", "离线缓存"),
            (mcache_p, "manual_cache", "手动冷库"),
            (srv_a_p, "server_addons", "服务端 addons"),
            (srv_w_p, "server_workshop", "服务端 workshop"),
        ])
    else:
        candidates.extend([
            (cached_p, "cache", "离线缓存"),
            (mcache_p, "manual_cache", "手动冷库"),
            (srv_a_p, "server_addons", "服务端 addons"),
            (srv_w_p, "server_workshop", "服务端 workshop"),
            (addons_p, "addons_ws", "客户端 addons"),
            (steam_p, "steam", "客户端工坊"),
        ])
    for p, skind, label in candidates:
        if p is not None and p.is_file():
            return p, skind, label
    return None, "", ""


def _safe_fmt_date(ts_val) -> str:
    try:
        ts = int(ts_val or 0)
        if ts <= 0:
            return "-"
        return datetime.fromtimestamp(ts).strftime("%Y-%m-%d")
    except (OSError, OverflowError, ValueError, TypeError):
        return "-"


# =========================================================================
# Main Pipeline
# =========================================================================

def run_sync(cfg: dict, do_download: bool, check_only: bool) -> int:
    tools_dir = Path(__file__).resolve().parent
    l4d2_dir = Path(cfg["left4dead2_dir"])
    client_l4d2_dir = resolve_client_l4d2_dir(cfg)
    has_client = client_l4d2_dir is not None
    client_addons_dir = (client_l4d2_dir / "addons") if has_client else None
    steam_ws_dir = (client_addons_dir / "workshop") if client_addons_dir is not None else None
    lib_root = Path(cfg["library_root"])
    ws_cache_dir = lib_root / "_workshop_cache"
    manual_cache_dir = lib_root / "_manual_cache"
    empty_dir = lib_root / "_empty"
    steamcmd_stage = lib_root / "_steamcmd_stage"
    meta_cache_path = lib_root / "_meta_cache.json"
    custom_groups_path = tools_dir / "custom_groups.json"
    sources_file = tools_dir / "workshop_sources.txt"
    sm_cfg_path = l4d2_dir / "addons" / "sourcemod" / "configs" / "ondemand_maps.cfg"
    sm_trans_dir = l4d2_dir / "addons" / "sourcemod" / "translations"
    steamcmd_exe = resolve_steamcmd_exe(cfg)

    lib_root.mkdir(parents=True, exist_ok=True)
    ws_cache_dir.mkdir(parents=True, exist_ok=True)
    manual_cache_dir.mkdir(parents=True, exist_ok=True)
    empty_dir.mkdir(parents=True, exist_ok=True)

    meta_cache: dict[str, dict] = safe_load_json(meta_cache_path, {})
    raw_cg = safe_load_json(custom_groups_path, {})
    custom_groups: dict[str, str] = {str(k): str(v) for k, v in raw_cg.items() if isinstance(v, str)}

    log("======================================================================")
    log("  L4D2 创意工坊离线更新 & 按需地图硬链接图库同步工具")
    log(f"  客户端目录       : {client_l4d2_dir if has_client else '(未启用 · 独立服务器模式)'}")
    log(f"  服务端目录       : {l4d2_dir}")
    log(f"  按需地图库 (硬链): {lib_root}")
    log("======================================================================")

    # 1. Discover Workshop IDs from Steam workshop + client addons/ + _workshop_cache + _manual_cache + server addons/ + workshop_sources.txt
    srv_distinct = not _paths_same_dir(l4d2_dir, client_l4d2_dir)
    srv_addons_dir = (l4d2_dir / "addons") if srv_distinct else None
    srv_ws_raw = (srv_addons_dir / "workshop") if srv_addons_dir is not None else None
    srv_ws_dir = srv_ws_raw if (srv_ws_raw is not None and srv_ws_raw.is_dir() and not is_reparse_point(srv_ws_raw)) else None

    steam_local_vpks = _scan_numeric_vpks(steam_ws_dir)
    client_addons_ws_vpks = _scan_numeric_vpks(client_addons_dir)
    cached_vpks = _scan_numeric_vpks(ws_cache_dir)
    manual_cache_num_vpks = _scan_numeric_vpks(manual_cache_dir)
    srv_addons_num_vpks = _scan_numeric_vpks(srv_addons_dir)
    srv_ws_num_vpks = _scan_numeric_vpks(srv_ws_dir)

    raw_source_ids = parse_workshop_sources(sources_file)
    explicit_ids_list, coll_count = expand_collections(raw_source_ids)
    explicit_ids = set(explicit_ids_list)

    steam_path = find_steam_path(cfg)
    active_acc_id = str(cfg.get("active_account_id") or "").strip()
    _, active_sub_ids = read_steam_subscriptions(steam_path, account_id=active_acc_id)
    sub_set = set(active_sub_ids)

    all_ws_ids = sorted(
        set(steam_local_vpks.keys())
        | set(client_addons_ws_vpks.keys())
        | set(cached_vpks.keys())
        | set(manual_cache_num_vpks.keys())
        | set(srv_addons_num_vpks.keys())
        | set(srv_ws_num_vpks.keys())
        | explicit_ids
    )
    srv_num_total = len(srv_addons_num_vpks) + len(srv_ws_num_vpks)
    log(
        f"[1/5] 已发现工坊条目: Steam工坊 {len(steam_local_vpks)} | 客户端addons {len(client_addons_ws_vpks)} | "
        f"离线缓存 {len(cached_vpks)} | 手动冷库 {len(manual_cache_num_vpks)} | 服务端addons {srv_num_total} | "
        f"清单新增/合集展开 {len(explicit_ids)} (合集 {coll_count} 个)"
    )

    # 2. Query Valve Steam Web API for latest metadata & update timestamps
    log(f"[2/5] 正在向 Steam Web API 查询 {len(all_ws_ids)} 个工坊条目的最新版本信息...")
    ws_details = query_workshop_details(all_ws_ids)
    log(f"      成功获取 {len(ws_details)} / {len(all_ws_ids)} 条工坊元数据。")

    # 3. Check for new or updated Workshop items
    pending_downloads: list[tuple[str, str, dict]] = []  # (wid, reason, detail)
    for wid in all_ws_ids:
        detail = ws_details.get(wid)
        if not detail:
            continue
        remote_updated = int(detail.get("time_updated", 0) or 0)
        remote_size = int(detail.get("file_size", 0) or 0)
        cached_p = cached_vpks.get(wid)
        mcache_p = manual_cache_num_vpks.get(wid)
        steam_p = steam_local_vpks.get(wid)
        addons_p = client_addons_ws_vpks.get(wid)
        srv_a_p = srv_addons_num_vpks.get(wid)
        srv_w_p = srv_ws_num_vpks.get(wid)

        eff_p, eff_kind, _ = _resolve_effective_vpk(
            wid,
            has_client=has_client,
            sub_set=sub_set,
            steam_p=steam_p,
            addons_p=addons_p,
            cached_p=cached_p,
            mcache_p=mcache_p,
            srv_a_p=srv_a_p,
            srv_w_p=srv_w_p,
        )

        # Quick local VPK check only if needed to skip non-map weapon skins while keeping small untagged maps
        quick_local = None
        if not is_likely_map_workshop_item(detail, explicit_ids, None):
            if eff_p is not None:
                tags = {t.get("tag", "").lower() for t in detail.get("tags", [])}
                if "campaigns" not in tags and (tags & WEAPON_ONLY_TAGS):
                    continue
                quick_local = inspect_vpk(eff_p, eff_kind or "local", workshop_id=wid)
            if not is_likely_map_workshop_item(detail, explicit_ids, quick_local):
                continue

        if eff_p is not None and eff_p.is_file():
            if _is_local_vpk_up_to_date(eff_p, wid, remote_updated, remote_size, meta_cache):
                continue
            if eff_kind == "cache":
                pending_downloads.append((wid, "工坊已更新", detail))
            else:
                st = eff_p.stat()
                reason = "大小变化(已更新)" if (remote_size > 0 and st.st_size != remote_size) else "时间戳较新(已更新)"
                pending_downloads.append((wid, reason, detail))
        else:
            pending_downloads.append((wid, "新订阅/清单新增", detail))

    if pending_downloads:
        log(f"[3/5] 检测到 {len(pending_downloads)} 个工坊三方图需要下载/更新：")
        for wid, reason, d in pending_downloads:
            sz_mb = int(d.get("file_size", 0) or 0) / 1048576
            upd_str = _safe_fmt_date(d.get("time_updated", 0))
            log(f"      - [{wid}] {d.get('title', '?')} ({sz_mb:.1f} MB, 更新于 {upd_str}) [{reason}]")

        if check_only:
            log("      (--check-only 仅检测模式，未执行下载。)")
            return 0

        if do_download:
            if has_client and client_addons_dir is not None and steam_ws_dir is not None:
                client_addons_dir.mkdir(parents=True, exist_ok=True)
                steam_ws_dir.mkdir(parents=True, exist_ok=True)
            else:
                ws_cache_dir.mkdir(parents=True, exist_ok=True)
            dl_mode = normalize_download_mode(cfg.get("download_mode", DEFAULT_DOWNLOAD_MODE))
            dl_threads = clamp_download_threads(cfg.get("download_threads", DEFAULT_DOWNLOAD_THREADS))
            queue_items: list[dict] = []
            for idx, (wid, reason, d) in enumerate(pending_downloads, start=1):
                title = (d.get("title", wid) or wid).replace("\r", " ").replace("\n", " ").strip()
                if has_client and client_addons_dir is not None and steam_ws_dir is not None:
                    use_addons_root = _should_store_in_addons_root(
                        wid,
                        sub_set,
                        explicit_ids,
                        client_addons_dir / f"{wid}.vpk",
                        steam_ws_dir / f"{wid}.vpk",
                    )
                    dest = (client_addons_dir / f"{wid}.vpk") if use_addons_root else (steam_ws_dir / f"{wid}.vpk")
                    t_label = "addons" if use_addons_root else "addons\\workshop"
                else:
                    use_addons_root = False
                    dest = ws_cache_dir / f"{wid}.vpk"
                    t_label = "_workshop_cache"
                queue_items.append({
                    "wid": wid,
                    "title": title,
                    "file_url": d.get("file_url", ""),
                    "preview_url": d.get("preview_url", ""),
                    "dest": dest,
                    "exp_size": int(d.get("file_size", 0) or 0),
                    "idx": idx,
                    "total_items": len(pending_downloads),
                    "target_label": t_label,
                    "use_addons_root": use_addons_root,
                    "detail": d,
                })

            ok_cnt = 0

            def _on_sync_item_ok(it: dict, rep: ProgressReporter) -> None:
                nonlocal ok_cnt
                wid = it["wid"]
                dest = Path(it["dest"])
                d = it["detail"]
                if not has_client:
                    cached_vpks[wid] = dest
                    if download_preview_image(it["preview_url"], dest, force=True):
                        rep.update_gui_note("含封面", final_size=dest.stat().st_size)
                elif it["use_addons_root"]:
                    client_addons_ws_vpks[wid] = dest
                else:
                    steam_local_vpks[wid] = dest
                    if download_preview_image(it["preview_url"], dest, force=True):
                        rep.update_gui_note("含封面", final_size=dest.stat().st_size)
                meta_cache[wid] = {
                    "time_updated": int(d.get("time_updated", 0) or 0),
                    "file_size": dest.stat().st_size,
                    "title": it["title"],
                    "downloaded_at": int(time.time()),
                }
                atomic_write_json(meta_cache_path, meta_cache, indent=2)
                ok_cnt += 1

            execute_download_queue(
                queue_items,
                download_mode=dl_mode,
                download_threads=dl_threads,
                steamcmd_exe=steamcmd_exe,
                steamcmd_stage=steamcmd_stage,
                on_item_success=_on_sync_item_ok,
            )
            atomic_write_json(meta_cache_path, meta_cache, indent=2)
            log(f"      下载/更新完成: {ok_cnt} / {len(pending_downloads)} 成功。")
        else:
            log("      (--no-download 模式：跳过网络下载，直接使用本地现有 VPK 建库。)")
    else:
        log("[3/5] 所有工坊三方图均为最新版本，无需下载。")
        if check_only:
            return 0

    # 4. Inspect VPKs & group multi-part campaigns
    log("[4/5] 正在解析全部 VPK 结构并自动合并多卷三方图...")
    active_vpks: list[VpkInfo] = []
    consumed_addons_names: set[str] = set()

    # Workshop VPKs: consistent precedence via _resolve_effective_vpk
    for wid in all_ws_ids:
        chosen_path, source_kind, _ = _resolve_effective_vpk(
            wid,
            has_client=has_client,
            sub_set=sub_set,
            steam_p=steam_local_vpks.get(wid),
            addons_p=client_addons_ws_vpks.get(wid),
            cached_p=cached_vpks.get(wid),
            mcache_p=manual_cache_num_vpks.get(wid),
            srv_a_p=srv_addons_num_vpks.get(wid),
            srv_w_p=srv_ws_num_vpks.get(wid),
        )
        if chosen_path is None:
            continue
        if source_kind == "addons_ws":
            consumed_addons_names.add(chosen_path.name.lower())

        info = inspect_vpk(chosen_path, source_kind, workshop_id=wid)
        d = ws_details.get(wid)
        if d:
            info.ws_title = (d.get("title", "") or "").replace("\r", " ").replace("\n", " ").strip()
            info.ws_creator = str(d.get("creator", ""))
            info.ws_filename = d.get("filename", "")
            info.ws_tags = [t.get("tag", "") for t in d.get("tags", [])]
        active_vpks.append(info)

    # Non-numeric manual VPKs across _manual_cache, _workshop_cache, server addons/workshop, and client addons
    seen_manual_names: set[str] = set()
    manual_cache_count = 0
    for p in _scan_non_numeric_vpks(manual_cache_dir):
        key = p.name.lower()
        if key in seen_manual_names:
            continue
        info = inspect_vpk(p, "manual_cache")
        if is_manual_map_vpk(info):
            active_vpks.append(info)
            seen_manual_names.add(key)
            manual_cache_count += 1

    ws_cache_manual_count = 0
    for p in _scan_non_numeric_vpks(ws_cache_dir):
        key = p.name.lower()
        if key in seen_manual_names:
            continue
        info = inspect_vpk(p, "cache_manual")
        if is_manual_map_vpk(info):
            active_vpks.append(info)
            seen_manual_names.add(key)
            ws_cache_manual_count += 1

    srv_manual_count = 0
    for src_dir, kind in ((srv_addons_dir, "server_manual"), (srv_ws_dir, "server_ws_manual")):
        for p in _scan_non_numeric_vpks(src_dir):
            key = p.name.lower()
            if key in seen_manual_names:
                continue
            info = inspect_vpk(p, kind)
            if is_manual_map_vpk(info):
                active_vpks.append(info)
                seen_manual_names.add(key)
                srv_manual_count += 1

    # Client addons/*.vpk (non-workshop manual maps; skip numeric workshop VPKs already indexed above)
    client_manual_count = 0
    if client_addons_dir is not None and client_addons_dir.is_dir():
        for p in sorted(client_addons_dir.glob("*.vpk")):
            key = p.name.lower()
            if key in consumed_addons_names or key in seen_manual_names or (p.stem.isdigit() and p.stem in steam_local_vpks):
                continue
            info = inspect_vpk(p, "client_manual")
            if is_manual_map_vpk(info):
                active_vpks.append(info)
                seen_manual_names.add(key)
                client_manual_count += 1
    log(
        f"      已读取手动地图 VPK: 手动冷库 {manual_cache_count} | 离线缓存手动 {ws_cache_manual_count} | "
        f"服务端 addons {srv_manual_count} | 客户端 addons {client_manual_count} (工坊直下 {len(consumed_addons_names)})"
    )

    phrases_mname = load_sm_phrases(sm_trans_dir / "missions_name.phrases.txt")
    phrases_mtitle = load_sm_phrases(sm_trans_dir / "missions_displaytitle.phrases.txt")
    phrases_map = load_sm_phrases(sm_trans_dir / "maps_map.phrases.txt")
    phrases_mdisp = load_sm_phrases(sm_trans_dir / "maps_displayname.phrases.txt")

    groups, skipped = build_campaign_groups(
        active_vpks, custom_groups, phrases_mname, phrases_mtitle, phrases_map, phrases_mdisp
    )

    # 5. Materialize <library_root>\<campaign_key>\ using 0-byte NTFS hardlinks!
    log(f"[5/5] 正在构建按需软连接图库 ({len(groups)} 个战役) 并写入 ondemand_maps.cfg ...")
    expected_dirs: set[str] = set()
    link_stats = {"linked": 0, "unchanged": 0}
    valid_groups: list[CampaignGroup] = []
    srv_cache_dir = lib_root / "_srv_cache"
    active_srv_mirrors: set[str] = set()
    srv_mirror_kinds = {"server_addons", "server_workshop", "server_manual", "server_ws_manual"}

    for g in groups:
        if not g.vpks:
            continue

        camp_dir = lib_root / g.key
        camp_dir.mkdir(parents=True, exist_ok=True)
        expected_dirs.add(g.key)

        wanted_names: set[str] = set()
        for v in g.vpks:
            dst = camp_dir / v.path.name
            wanted_names.add(dst.name.lower())
            link_src = v.path
            # If a manual VPK sits in server addons/workshop on another drive than library_root,
            # mirror it incrementally into <library_root>/_srv_cache so NTFS hardlink works without admin!
            if v.source_kind in srv_mirror_kinds and not same_drive(v.path, dst):
                srv_cache_dir.mkdir(parents=True, exist_ok=True)
                mirror_p = srv_cache_dir / v.path.name
                active_srv_mirrors.add(v.path.name.lower())
                need_copy = True
                if mirror_p.is_file():
                    try:
                        s_st = v.path.stat()
                        m_st = mirror_p.stat()
                        if s_st.st_size == m_st.st_size and int(s_st.st_mtime) == int(m_st.st_mtime):
                            need_copy = False
                    except OSError:
                        need_copy = True
                if need_copy:
                    log(f"      [跨盘缓存] {v.path.name} -> {srv_cache_dir}")
                    tmp_mirror = mirror_p.with_name(f".{mirror_p.name}.{os.getpid()}.tmp")
                    try:
                        shutil.copy2(str(v.path), str(tmp_mirror))
                        _atomic_replace_with_retry(tmp_mirror, mirror_p)
                    finally:
                        tmp_mirror.unlink(missing_ok=True)
                link_src = mirror_p
            st = ensure_hardlink(link_src, dst)
            link_stats[st] += 1

        # Prune stale VPK links inside campaign dir
        for existing in camp_dir.glob("*.vpk"):
            if existing.name.lower() not in wanted_names:
                existing.unlink(missing_ok=True)

        valid_groups.append(g)

    # Prune obsolete cross-drive server mirror files (e.g. after deleting or migrating to _manual_cache)
    if srv_cache_dir.is_dir():
        for existing in list(srv_cache_dir.glob("*.vpk")):
            if existing.name.lower() not in active_srv_mirrors:
                existing.unlink(missing_ok=True)
        try:
            if not any(srv_cache_dir.iterdir()):
                srv_cache_dir.rmdir()
        except OSError:
            pass

    # Clean up obsolete campaign directories (preserve reserved _* folders; case-insensitive on Windows)
    expected_dirs_lower = {k.lower() for k in expected_dirs}
    for child in lib_root.iterdir():
        if child.is_dir() and not child.name.startswith(("_", ".")) and child.name.lower() not in expected_dirs_lower:
            shutil.rmtree(child, ignore_errors=True)

    write_ondemand_cfg(sm_cfg_path, valid_groups)

    # Write detailed report
    report_lines = [
        f"L4D2 On-Demand Map Library Sync Report — {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        f"Client Dir (RO)     : {client_l4d2_dir if has_client else '(Dedicated Server Mode - Disabled)'}",
        f"Server Dir          : {l4d2_dir}",
        f"Library Dir (Symlink): {lib_root}",
        f"Total Campaigns     : {len(valid_groups)}",
        f"Total Chapters      : {sum(len(g.chapters) for g in valid_groups)}",
        f"Total VPKs Symlinked: {sum(len(g.vpks) for g in valid_groups)} (new symlinks: {link_stats['linked']}, unchanged: {link_stats['unchanged']})",
        f"Skipped Non-Campaign VPKs: {len(skipped)}",
        "",
        "=== CAMPAIGNS ===",
    ]
    for idx, g in enumerate(valid_groups, start=1):
        tot_mb = sum(v.size for v in g.vpks) / 1048576
        report_lines.append(
            f"{idx:3d}. [{g.key}] {g.display_title} | {len(g.chapters)} 关 | {len(g.vpks)} 个VPK ({tot_mb:.1f} MB) | 首关={g.chapters[0][0]}"
        )
        if len(g.vpks) > 1:
            for v in g.vpks:
                label = v.ws_title or v.path.name
                report_lines.append(f"       -> {v.path.name} ({v.size / 1048576:.1f} MB) [{label}]")

    report_lines.append("")
    report_lines.append("=== SKIPPED / NON-CAMPAIGN VPKs ===")
    for v in skipped:
        label = v.ws_title or v.path.name
        report_lines.append(f"  - {v.path.name} ({v.size / 1048576:.1f} MB) tags={v.ws_tags[:4]} title={label}")

    report_path = lib_root / "_sync_report.txt"
    report_path.write_text("\n".join(report_lines), encoding="utf-8", newline="\n")

    log("----------------------------------------------------------------------")
    log(f"同步完成！已入库 {len(valid_groups)} 张按需三方图（共 {sum(len(g.chapters) for g in valid_groups)} 个关卡）")
    log(f"  - 零空间硬链接 (同盘): 新建 {link_stats['linked']} | 已有 {link_stats['unchanged']}（不占额外硬盘空间）")
    log(f"  - 跳过非战役/武器皮肤包: {len(skipped)} 个（详见 {report_path}）")
    log(f"  - 配置文件已更新: {sm_cfg_path}")
    log(f"  - 完整分组报告  : {report_path}")
    log("======================================================================")
    return 0


def inspect_subscriptions(
    cfg: dict,
    account_id: str = "",
    out_json: Path | None = None,
    include_all_types: bool = False,
) -> int:
    """Read Steam account L4D2 (550) Workshop subscriptions, check update status, and optionally save JSON."""
    tools_dir = Path(__file__).resolve().parent
    client_only = bool(cfg.get("_client_only"))
    client_l4d2_dir = resolve_client_l4d2_dir(cfg)
    client_addons_dir = (client_l4d2_dir / "addons") if client_l4d2_dir is not None else None
    steam_ws_dir = (client_addons_dir / "workshop") if client_addons_dir is not None else None
    lib_str = str(cfg.get("library_root") or "").strip()
    lib_root = Path(lib_str) if (lib_str and not client_only) else None
    ws_cache_dir = (lib_root / "_workshop_cache") if lib_root is not None else None
    manual_cache_dir = (lib_root / "_manual_cache") if lib_root is not None else None
    srv_str = str(cfg.get("left4dead2_dir") or "").strip()
    srv_l4d2_dir = Path(srv_str) if (srv_str and not client_only) else None
    srv_distinct = srv_l4d2_dir is not None and not _paths_same_dir(srv_l4d2_dir, client_l4d2_dir)
    srv_addons_dir = (srv_l4d2_dir / "addons") if srv_distinct else None
    srv_ws_raw = (srv_addons_dir / "workshop") if srv_addons_dir is not None else None
    srv_ws_dir = srv_ws_raw if (srv_ws_raw is not None and srv_ws_raw.is_dir() and not is_reparse_point(srv_ws_raw)) else None
    meta_cache_path = resolve_meta_cache_path(cfg)
    client_meta_path = tools_dir / "client_meta_cache.json"

    if lib_root is not None and ws_cache_dir is not None:
        lib_root.mkdir(parents=True, exist_ok=True)
        ws_cache_dir.mkdir(parents=True, exist_ok=True)
        if manual_cache_dir is not None:
            manual_cache_dir.mkdir(parents=True, exist_ok=True)

    meta_cache: dict[str, dict] = {}
    for mp in (client_meta_path, meta_cache_path):
        loaded = safe_load_json(mp, {})
        if loaded:
            meta_cache.update(loaded)

    steam_path = find_steam_path(cfg)
    accounts = list_steam_accounts(steam_path)
    chosen_acc, sub_ids = read_steam_subscriptions(steam_path, account_id=account_id)
    sub_set = set(sub_ids)

    sources_file = tools_dir / "workshop_sources.txt"
    raw_manual_ids = parse_workshop_sources(sources_file)
    expanded_manual_ids, _ = expand_collections(raw_manual_ids)
    manual_set = set(expanded_manual_ids)

    steam_local_vpks = _scan_numeric_vpks(steam_ws_dir)
    client_addons_vpks = _scan_numeric_vpks(client_addons_dir)
    cached_vpks = _scan_numeric_vpks(ws_cache_dir)
    manual_cache_num_vpks = _scan_numeric_vpks(manual_cache_dir)
    srv_addons_vpks = _scan_numeric_vpks(srv_addons_dir)
    srv_ws_vpks = _scan_numeric_vpks(srv_ws_dir)

    all_ids = sorted(
        sub_set
        | manual_set
        | set(steam_local_vpks.keys())
        | set(client_addons_vpks.keys())
        | set(cached_vpks.keys())
        | set(manual_cache_num_vpks.keys())
        | set(srv_addons_vpks.keys())
        | set(srv_ws_vpks.keys())
    )
    acc_label = (
        f"{chosen_acc.get('persona_name') or chosen_acc.get('account_name')} ({chosen_acc['account_id']})"
        if chosen_acc else "未检测到本地 Steam 账号"
    )
    scope_label = "全部物品 (地图 + Mod)" if include_all_types else "仅三方战役 / 地图"
    srv_num_cnt = len(srv_addons_vpks) + len(srv_ws_vpks)
    sub_src_tag = " [云端实时]" if (chosen_acc and chosen_acc.get("sub_source") == "cloud") else ""
    log("======================================================================")
    log(f"  Steam 账号: {acc_label}{sub_src_tag} | 扫描范围: {scope_label}")
    log(
        f"  账号订阅条目: {len(sub_ids)} | 客户端工坊: {len(steam_local_vpks)} | "
        f"客户端 addons: {len(client_addons_vpks)} | 离线缓存: {len(cached_vpks)} | "
        f"手动冷库: {len(manual_cache_num_vpks)} | 服务端 addons: {srv_num_cnt}"
    )
    log(f"  正在向 Steam Web API 查询 {len(all_ids)} 个工坊条目的元数据与更新状态...")

    ws_details = query_workshop_details(all_ids)
    items: list[dict] = []
    cnt_missing = 0
    cnt_update = 0
    cnt_ok = 0
    client_meta_dirty = False
    client_meta_store: dict[str, dict] = safe_load_json(client_meta_path, {})
    has_client_dir = client_l4d2_dir is not None

    for wid in all_ids:
        detail = ws_details.get(wid)
        cached_p = cached_vpks.get(wid)
        mcache_p = manual_cache_num_vpks.get(wid)
        srv_a_p = srv_addons_vpks.get(wid)
        srv_w_p = srv_ws_vpks.get(wid)
        steam_p = steam_local_vpks.get(wid)
        addons_p = client_addons_vpks.get(wid)

        if not detail:
            # Offline / unlisted local numeric VPK: inspect locally instead of silently hiding it
            fallback_p = next(
                (p for p in (cached_p, mcache_p, srv_a_p, srv_w_p, addons_p, steam_p) if p is not None and p.is_file()),
                None,
            )
            if fallback_p is None:
                continue
            v_info = inspect_vpk(fallback_p, "local_numeric", workshop_id=wid)
            title, category = _local_vpk_title_and_category(v_info)
            if not include_all_types and category != "campaign":
                continue
            local_source = (
                "离线缓存" if fallback_p == cached_p
                else "手动冷库" if fallback_p == mcache_p
                else "服务端 addons" if fallback_p == srv_a_p
                else "服务端 workshop" if fallback_p == srv_w_p
                else "客户端 addons" if fallback_p == addons_p
                else "客户端工坊"
            )
            preview_uri = ""
            for ext in (".jpg", ".png"):
                img_p = fallback_p.with_suffix(ext)
                if img_p.is_file():
                    try:
                        preview_uri = img_p.resolve().as_uri()
                    except Exception:
                        preview_uri = ""
                    break
            cnt_ok += 1
            items.append({
                "wid": wid,
                "title": title,
                "size": v_info.size,
                "time_updated": int(fallback_p.stat().st_mtime),
                "status": "ok",
                "reason": "本地 VPK",
                "local_source": local_source,
                "local_path": str(fallback_p),
                "filename": fallback_p.name,
                "creator": v_info.addon_author,
                "preview_uri": preview_uri,
                "subscribed": wid in sub_set,
                "manual": True,
                "missing_preview": False,
                "category": category,
                "maps": _extract_vpk_maps_list(v_info),
                "tags": [],
            })
            continue

        title = (detail.get("title", "") or wid).replace("\r", " ").replace("\n", " ").strip()
        tags_list = [str(t.get("tag", "")).strip() for t in (detail.get("tags") or []) if isinstance(t, dict) and t.get("tag")]
        creator = str(detail.get("creator", "") or "")
        filename = str(detail.get("filename", "") or "")

        # Persist friendly metadata (title/creator/tags) for client VPK viewer without overwriting download timestamps
        prev_cm = client_meta_store.get(wid)
        if not isinstance(prev_cm, dict):
            prev_cm = {}
        if (
            prev_cm.get("title") != title
            or prev_cm.get("creator") != creator
            or prev_cm.get("tags") != tags_list
            or prev_cm.get("filename") != filename
        ):
            updated_cm = dict(prev_cm)
            updated_cm["title"] = title
            updated_cm["creator"] = creator
            updated_cm["filename"] = filename
            updated_cm["tags"] = tags_list
            client_meta_store[wid] = updated_cm
            client_meta_dirty = True

        category = classify_workshop_item(detail)
        if not include_all_types and category != "campaign":
            continue
        remote_updated = int(detail.get("time_updated", 0) or 0)
        remote_size = int(detail.get("file_size", 0) or 0)

        status = "ok"
        reason = "已最新"
        local_source = ""
        missing_preview = False
        has_preview_url = bool(str(detail.get("preview_url") or "").strip())
        chosen_local, eff_kind, eff_label = _resolve_effective_vpk(
            wid,
            has_client=has_client_dir,
            sub_set=sub_set,
            steam_p=steam_p,
            addons_p=addons_p,
            cached_p=cached_p,
            mcache_p=mcache_p,
            srv_a_p=srv_a_p,
            srv_w_p=srv_w_p,
        )
        if chosen_local is not None:
            local_source = eff_label
            if eff_kind in ("cache", "server_workshop", "steam"):
                missing_preview = has_preview_url and not chosen_local.with_suffix(".jpg").is_file()
            if not _is_local_vpk_up_to_date(chosen_local, wid, remote_updated, remote_size, meta_cache):
                status = "update"
                if eff_kind == "cache":
                    reason = "工坊已更新"
                else:
                    st = chosen_local.stat()
                    reason = "大小变化(已更新)" if (remote_size > 0 and st.st_size != remote_size) else "时间戳较新(已更新)"
        else:
            local_source = "手动添加" if wid in manual_set else "仅账号订阅"
            status = "missing"
            reason = "未下载"

        preview_uri = ""
        for p_cand in (steam_p, cached_p, mcache_p, srv_a_p, srv_w_p, addons_p):
            if p_cand is None:
                continue
            for ext in (".jpg", ".png"):
                img_p = p_cand.with_suffix(ext)
                if img_p.is_file():
                    try:
                        preview_uri = img_p.resolve().as_uri()
                    except Exception:
                        preview_uri = ""
                    break
            if preview_uri:
                break
        if not preview_uri and has_preview_url:
            preview_uri = str(detail.get("preview_url") or "").strip()

        maps_list: list[str] = []
        if chosen_local is not None and chosen_local.is_file():
            try:
                lst = chosen_local.stat()
                maps_sig = f"{lst.st_size}:{int(lst.st_mtime)}"
            except OSError:
                maps_sig = ""
            cur_cm = client_meta_store.get(wid) if isinstance(client_meta_store.get(wid), dict) else {}
            if maps_sig and cur_cm.get("maps_sig") == maps_sig and isinstance(cur_cm.get("maps"), list):
                maps_list = [str(x) for x in cur_cm["maps"] if x]
            else:
                v_info = inspect_vpk(chosen_local, "scan_maps", workshop_id=wid)
                maps_list = _extract_vpk_maps_list(v_info)
                if maps_sig:
                    upd_cm = dict(cur_cm)
                    upd_cm["maps_sig"] = maps_sig
                    upd_cm["maps"] = maps_list
                    client_meta_store[wid] = upd_cm
                    client_meta_dirty = True

        if status == "missing":
            cnt_missing += 1
        elif status == "update":
            cnt_update += 1
        else:
            cnt_ok += 1

        items.append({
            "wid": wid,
            "title": title,
            "size": remote_size,
            "time_updated": remote_updated,
            "status": status,
            "reason": reason,
            "local_source": local_source,
            "local_path": str(chosen_local) if chosen_local is not None else "",
            "filename": filename,
            "creator": creator,
            "preview_uri": preview_uri,
            "subscribed": wid in sub_set,
            "manual": wid in manual_set,
            "missing_preview": missing_preview,
            "category": category,
            "maps": maps_list,
            "tags": tags_list[:6],
        })

    # Also discover non-numeric manual VPKs in offline cache, manual cache, and server addons/workshop
    seen_local_names: set[str] = set()
    manual_vpk_cnt = 0
    manual_scan_dirs = [
        (ws_cache_dir, "离线缓存"),
        (manual_cache_dir, "手动冷库"),
        (srv_addons_dir, "服务端 addons"),
        (srv_ws_dir, "服务端 workshop"),
    ]
    for scan_dir, src_label in manual_scan_dirs:
        for p in _scan_non_numeric_vpks(scan_dir):
            key = p.name.lower()
            if key in seen_local_names:
                continue
            v_info = inspect_vpk(p, "local_manual")
            title, category = _local_vpk_title_and_category(v_info)
            if not include_all_types and category != "campaign":
                continue
            seen_local_names.add(key)
            preview_uri = ""
            for ext in (".jpg", ".png"):
                img_p = p.with_suffix(ext)
                if img_p.is_file():
                    try:
                        preview_uri = img_p.resolve().as_uri()
                    except Exception:
                        preview_uri = ""
                    break
            cnt_ok += 1
            manual_vpk_cnt += 1
            items.append({
                "wid": f"local:{p.name}",
                "is_local_vpk": True,
                "title": title,
                "size": v_info.size,
                "time_updated": int(p.stat().st_mtime),
                "status": "ok",
                "reason": "本地 VPK",
                "local_source": src_label,
                "local_path": str(p),
                "filename": p.name,
                "creator": v_info.addon_author,
                "preview_uri": preview_uri,
                "subscribed": False,
                "manual": True,
                "missing_preview": False,
                "category": category,
                "maps": _extract_vpk_maps_list(v_info),
                "tags": [],
            })

    if client_meta_dirty:
        try:
            atomic_write_json(client_meta_path, client_meta_store, indent=2)
        except Exception:
            pass

    # Sort pending items first (missing, then update, then ok), then by title
    order_map = {"missing": 0, "update": 1, "ok": 2}
    items.sort(key=lambda x: (order_map.get(x["status"], 9), x["title"].lower()))

    if out_json is not None:
        payload = {
            "account": chosen_acc,
            "accounts": accounts,
            "subscribed_wids": sub_ids,
            "items": items,
        }
        atomic_write_json(out_json, payload, indent=2)

    extra_manual = f" | 本地手动 VPK {manual_vpk_cnt}" if manual_vpk_cnt else ""
    log(f"  扫描完成：共 {len(items)} 个条目 | 未下载 {cnt_missing} | 可更新 {cnt_update} | 已最新 {cnt_ok}{extra_manual}")
    log("======================================================================")
    return 0


def _is_local_vpk_up_to_date(
    local_path: Path | None,
    wid: str,
    remote_updated: int,
    remote_size: int,
    meta_cache: dict[str, dict],
    is_cache_file: bool = False,
) -> bool:
    """Return True if local_path already exists, is non-empty, and matches the latest Workshop revision/size."""
    if local_path is None or not local_path.is_file():
        return False
    rec = meta_cache.get(wid) if isinstance(meta_cache.get(wid), dict) else {}
    rec_updated = int(rec.get("time_updated", 0) or 0)
    try:
        st = local_path.stat()
    except OSError:
        return False
    if st.st_size <= 0:
        return False
    if rec_updated > 0 and remote_updated > 0 and rec_updated >= remote_updated and (remote_size == 0 or st.st_size == remote_size):
        return True
    if remote_size > 0 and st.st_size == remote_size and (remote_updated <= 0 or int(st.st_mtime) >= (remote_updated - 86400)):
        return True
    return False


def download_selected_ids(
    cfg: dict,
    target_ids: list[str],
    force: bool = False,
    account_id: str = "",
    runtime_sub_added: set[str] | None = None,
    runtime_sub_removed: set[str] | None = None,
) -> int:
    """
    Download/update the user-selected Workshop IDs:
    - Subscribed items (for the active Steam account) -> <client_left4dead2>/addons/workshop/<wid>.vpk
    - Unsubscribed / manual items -> <client_left4dead2>/addons/<wid>.vpk
    - If no client directory is configured -> <library_root>/_workshop_cache/<wid>.vpk
    """
    clean_ids = list(dict.fromkeys(w.strip() for w in target_ids if w.strip().isdigit()))
    if not clean_ids:
        log("[提示] 未选择任何需要下载或更新的工坊物品 ID。")
        return 0

    tools_dir = Path(__file__).resolve().parent
    client_only = bool(cfg.get("_client_only"))
    client_l4d2_dir = resolve_client_l4d2_dir(cfg)
    lib_str = str(cfg.get("library_root") or "").strip()
    lib_root = Path(lib_str) if lib_str else None
    ws_cache_dir = (lib_root / "_workshop_cache") if (lib_root is not None and not (client_only and client_l4d2_dir is not None)) else None

    has_client = client_l4d2_dir is not None
    if has_client and client_l4d2_dir is not None:
        client_addons_dir = client_l4d2_dir / "addons"
        client_ws_dir = client_addons_dir / "workshop"
    elif ws_cache_dir is not None:
        client_addons_dir = ws_cache_dir
        client_ws_dir = ws_cache_dir
    else:
        log("[错误] 尚未配置客户端目录或按需地图库路径，无法确定下载目录。")
        return 1

    steamcmd_stage = (lib_root / "_steamcmd_stage") if lib_root is not None else (Path(tempfile.gettempdir()) / "l4d2_steamcmd_stage")
    meta_cache_path = resolve_meta_cache_path(cfg)
    client_meta_path = tools_dir / "client_meta_cache.json"
    steamcmd_exe = resolve_steamcmd_exe(cfg)

    if lib_root is not None:
        lib_root.mkdir(parents=True, exist_ok=True)
    client_addons_dir.mkdir(parents=True, exist_ok=True)
    client_ws_dir.mkdir(parents=True, exist_ok=True)

    # Determine active Steam account subscriptions + manual list to route manual/unsubscribed items into addons\
    effective_aid = str(account_id or cfg.get("active_account_id") or "").strip()
    steam_path = find_steam_path(cfg)
    _, sub_ids = read_steam_subscriptions(steam_path, account_id=effective_aid)
    sub_set = set(sub_ids)
    if runtime_sub_added:
        sub_set.update(str(x).strip() for x in runtime_sub_added if str(x).strip().isdigit())
    if runtime_sub_removed:
        sub_set.difference_update(str(x).strip() for x in runtime_sub_removed if str(x).strip().isdigit())

    sources_file = tools_dir / "workshop_sources.txt"
    raw_manual_ids = parse_workshop_sources(sources_file)
    expanded_manual_ids, _ = expand_collections(raw_manual_ids)
    manual_set = set(expanded_manual_ids)

    meta_cache: dict[str, dict] = safe_load_json(meta_cache_path, {})
    client_meta_cache: dict[str, dict] = safe_load_json(client_meta_path, {})

    merged_meta: dict[str, dict] = {}
    merged_meta.update(client_meta_cache)
    merged_meta.update(meta_cache)

    log("======================================================================")
    if has_client:
        log(f"  已订阅目标目录: {client_ws_dir}")
        log(f"  手动/未订阅目录: {client_addons_dir} (防游戏启动自动删除)")
    else:
        log(f"  下载目标目录 (独立服务器离线缓存): {client_ws_dir}")
    log(f"  正在获取 {len(clean_ids)} 个已勾选工坊物品的版本与下载地址...")
    ws_details = query_workshop_details(clean_ids)

    ok_cnt = 0
    skip_cnt = 0
    moved_cnt = 0
    img_only_cnt = 0
    dl_queue: list[dict] = []
    for idx, wid in enumerate(clean_ids, start=1):
        d = ws_details.get(wid, {})
        title = (d.get("title", wid) or wid).replace("\r", " ").replace("\n", " ").strip()
        file_url = d.get("file_url", "")
        preview_url = str(d.get("preview_url", "") or "").strip()
        remote_updated = int(d.get("time_updated", 0) or 0)
        exp_size = int(d.get("file_size", 0) or 0)
        tags_list = [str(t.get("tag", "")).strip() for t in (d.get("tags") or []) if isinstance(t, dict) and t.get("tag")]

        addons_path = (client_addons_dir / f"{wid}.vpk") if has_client else None
        ws_path = (client_ws_dir / f"{wid}.vpk") if has_client else None
        use_addons_root = (
            _should_store_in_addons_root(wid, sub_set, manual_set, addons_path, ws_path)
            if has_client
            else False
        )
        dest = (addons_path if use_addons_root else ws_path) if has_client else (ws_cache_dir / f"{wid}.vpk")
        alt_cache = (ws_cache_dir / f"{wid}.vpk") if (ws_cache_dir is not None and ws_cache_dir not in (client_ws_dir, client_addons_dir)) else None
        target_label = "addons" if use_addons_root else ("addons\\workshop" if has_client else "_workshop_cache")

        if not force and d:
            dest_up_to_date = _is_local_vpk_up_to_date(dest, wid, remote_updated, exp_size, merged_meta)
            cache_up_to_date = (
                alt_cache is not None
                and _is_local_vpk_up_to_date(alt_cache, wid, remote_updated, exp_size, merged_meta)
            )
            if cache_up_to_date and not dest_up_to_date and has_client and alt_cache is not None:
                # Copy up-to-date VPK from _workshop_cache into client dest instead of falsely skipping
                try:
                    tmp_c = dest.with_name(f".{dest.name}.{os.getpid()}.tmp")
                    shutil.copy2(str(alt_cache), str(tmp_c))
                    _atomic_replace_with_retry(tmp_c, dest)
                    dest_up_to_date = True
                    moved_cnt += 1
                    log(f"  ({idx}/{len(clean_ids)}) [同步] [{wid}] {title} 已从离线缓存同步至客户端 ({target_label})。")
                except OSError:
                    dest_up_to_date = False
            if dest_up_to_date:
                # For subscribed items in addons\workshop\ (or _workshop_cache), backfill missing <wid>.jpg without re-downloading VPK!
                if not use_addons_root and preview_url and not dest.with_suffix(".jpg").is_file():
                    if download_preview_image(preview_url, dest, force=False):
                        log(f"  ({idx}/{len(clean_ids)}) [补图] [{wid}] {title} VPK 已最新，已补下载预览图 ({wid}.jpg)。")
                        img_only_cnt += 1
                        continue
                log(f"  ({idx}/{len(clean_ids)}) [跳过] [{wid}] {title} 本地已最新 ({target_label})，无需重复下载。")
                skip_cnt += 1
                continue
            # If this manual/unsubscribed item already has an up-to-date copy in addons\workshop\, relocate it into addons\ directly!
            if (
                has_client
                and use_addons_root
                and ws_path is not None
                and addons_path is not None
                and _is_local_vpk_up_to_date(ws_path, wid, remote_updated, exp_size, merged_meta, is_cache_file=False)
            ):
                try:
                    os.replace(ws_path, addons_path)
                except OSError:
                    try:
                        shutil.move(str(ws_path), str(addons_path))
                    except OSError:
                        pass
                if addons_path.is_file():
                    # Clean up stale thumbnail in addons\workshop\ if unsubscribed
                    if wid not in sub_set:
                        ws_path.with_suffix(".jpg").unlink(missing_ok=True)
                    log(f"  ({idx}/{len(clean_ids)}) [迁移] [{wid}] {title} 已从 addons\\workshop 移至 addons 根目录（防游戏启动删除）。")
                    rec = {
                        "time_updated": remote_updated,
                        "file_size": addons_path.stat().st_size,
                        "title": title,
                        "creator": str(d.get("creator", "") or ""),
                        "filename": str(d.get("filename", "") or ""),
                        "tags": tags_list,
                        "downloaded_at": int(time.time()),
                    }
                    meta_cache[wid] = rec
                    client_meta_cache[wid] = rec
                    moved_cnt += 1
                    continue

        dl_queue.append({
            "wid": wid,
            "title": title,
            "file_url": file_url,
            "preview_url": preview_url,
            "remote_updated": remote_updated,
            "exp_size": exp_size,
            "tags_list": tags_list,
            "dest": dest,
            "ws_path": ws_path,
            "use_addons_root": use_addons_root,
            "target_label": target_label,
            "detail": d,
            "idx": 0,
            "total_items": 0,
        })

    if dl_queue:
        total_dl = len(dl_queue)
        for q_idx, q_it in enumerate(dl_queue, start=1):
            q_it["idx"] = q_idx
            q_it["total_items"] = total_dl

        dl_mode = normalize_download_mode(cfg.get("download_mode", DEFAULT_DOWNLOAD_MODE))
        dl_threads = clamp_download_threads(cfg.get("download_threads", DEFAULT_DOWNLOAD_THREADS))

        def _persist_meta_now() -> None:
            atomic_write_json(meta_cache_path, meta_cache, indent=2)
            if client_meta_path != meta_cache_path:
                try:
                    atomic_write_json(client_meta_path, client_meta_cache, indent=2)
                except Exception:
                    pass

        def _on_sel_item_ok(it: dict, rep: ProgressReporter) -> None:
            nonlocal ok_cnt
            w = it["wid"]
            dest = Path(it["dest"])
            ws_p = it["ws_path"]
            d = it["detail"]
            got_preview = False
            if not it["use_addons_root"] and it["preview_url"]:
                if download_preview_image(it["preview_url"], dest, force=True):
                    got_preview = True
                    if not is_gui_progress_mode():
                        log(f"    已同步预览图: {dest.with_suffix('.jpg').name}")
            if got_preview:
                rep.update_gui_note("含封面", final_size=dest.stat().st_size)
            # Remove stale unsubscribed duplicate in addons\workshop\ if we saved into addons\ root
            if has_client and it["use_addons_root"] and w not in sub_set and ws_p is not None:
                if ws_p.is_file():
                    try:
                        ws_p.unlink()
                    except OSError:
                        pass
                ws_p.with_suffix(".jpg").unlink(missing_ok=True)
            rec = {
                "time_updated": it["remote_updated"],
                "file_size": dest.stat().st_size,
                "title": it["title"],
                "creator": str(d.get("creator", "") or ""),
                "filename": str(d.get("filename", "") or ""),
                "tags": it["tags_list"],
                "downloaded_at": int(time.time()),
            }
            meta_cache[w] = rec
            client_meta_cache[w] = rec
            _persist_meta_now()
            ok_cnt += 1

        execute_download_queue(
            dl_queue,
            download_mode=dl_mode,
            download_threads=dl_threads,
            steamcmd_exe=steamcmd_exe,
            steamcmd_stage=steamcmd_stage,
            on_item_success=_on_sel_item_ok,
        )

    if ok_cnt > 0 or moved_cnt > 0:
        atomic_write_json(meta_cache_path, meta_cache, indent=2)
        if client_meta_path != meta_cache_path:
            try:
                atomic_write_json(client_meta_path, client_meta_cache, indent=2)
            except Exception:
                pass

    total_done = ok_cnt + moved_cnt + img_only_cnt + skip_cnt
    if ok_cnt == 0 and moved_cnt == 0 and img_only_cnt == 0 and skip_cnt == len(clean_ids):
        log(f"  全部 {skip_cnt} 个条目本地均为最新版本，无需重复下载。")
    else:
        extras = []
        if moved_cnt:
            extras.append(f"迁移至 addons {moved_cnt}")
        if img_only_cnt:
            extras.append(f"补齐预览图 {img_only_cnt}")
        extra_part = (" | " + " | ".join(extras)) if extras else ""
        if not has_client and ws_cache_dir is not None:
            log(f"  下载/更新完成: 成功 {ok_cnt}{extra_part} | 跳过已最新 {skip_cnt} / 共 {len(clean_ids)}。已保存至 {ws_cache_dir}，点击「重建索引」即可同步至服务端按需地图库。")
        elif str(cfg.get("left4dead2_dir") or "").strip() and lib_str:
            log(f"  下载/更新完成: 成功 {ok_cnt}{extra_part} | 跳过已最新 {skip_cnt} / 共 {len(clean_ids)}。可在客户端管理页启用，或点击「重建索引」同步至服务端冷库。")
        else:
            log(f"  下载/更新完成: 成功 {ok_cnt}{extra_part} | 跳过已最新 {skip_cnt} / 共 {len(clean_ids)}。可直接在「客户端管理」页启用。")
    log("======================================================================")
    return 0 if total_done == len(clean_ids) else 1


def main() -> int:
    for _stream in (sys.stdout, sys.stderr):
        if _stream is not None and hasattr(_stream, "reconfigure"):
            try:
                _stream.reconfigure(errors="replace")
            except Exception:
                pass

    parser = argparse.ArgumentParser(description="L4D2 Offline Workshop Updater & On-Demand Hardlink Map Library Builder")
    parser.add_argument("--no-download", action="store_true", help="Skip downloading updates; rebuild index from local VPKs only")
    parser.add_argument("--check-only", action="store_true", help="Only check which Workshop items have updates without downloading")
    parser.add_argument("--list-subscriptions-json", type=str, default="", help="Inspect Steam account subscriptions & write JSON status file")
    parser.add_argument("--include-all-types", action="store_true", help="Include all Workshop types (weapons/survivors/sounds/UI/mods) in subscription scan")
    parser.add_argument("--account-id", type=str, default="", help="Steam 32-bit account ID for reading 550_subscriptions.vdf")
    parser.add_argument("--download-ids", type=str, default="", help="Comma-separated Workshop IDs to download/update")
    parser.add_argument("--download-ids-file", type=str, default="", help="Path to JSON/text file containing Workshop IDs & runtime sub overrides")
    parser.add_argument("--runtime-sub-added", type=str, default="", help="Comma-separated Workshop IDs newly subscribed in current session")
    parser.add_argument("--runtime-sub-removed", type=str, default="", help="Comma-separated Workshop IDs newly unsubscribed in current session")
    parser.add_argument("--force", action="store_true", help="Force re-downloading even if local VPK is already up to date")
    parser.add_argument("--download-mode", type=str, default="", choices=["", "http", "steamcmd"], help="Download engine priority: http (multi-thread + resume) or steamcmd (domestic Steam CDN)")
    parser.add_argument("--threads", type=int, default=0, help="Number of HTTP Range download threads (1-16)")
    parser.add_argument("--enable-cold-mode", action="store_true", help="Build hardlink map library & switch server workshop junction to _empty")
    parser.add_argument("--disable-cold-mode", action="store_true", help="Disable on-demand mode & clear server workshop junction (client addons untouched)")
    parser.add_argument("--no-client-reuse", action="store_true", help="Dedicated server mode: ignore client_left4dead2_dir and store/scan exclusively in library_root/_workshop_cache")
    parser.add_argument("--client-only", action="store_true", help="Client mode: scan/download exclusively against client_left4dead2_dir, ignoring server addons and _workshop_cache")
    args = parser.parse_args()

    cfg = load_config()
    if args.no_client_reuse:
        cfg["_no_client_reuse"] = True
        cfg.pop("client_left4dead2_dir", None)
        cfg.pop("client_root", None)
        cfg.pop("steam_workshop_dir", None)
    if args.client_only:
        cfg["_client_only"] = True
    if args.download_mode:
        cfg["download_mode"] = normalize_download_mode(args.download_mode)
    if args.threads and args.threads > 0:
        cfg["download_threads"] = clamp_download_threads(args.threads)
    srv_str = str(cfg.get("left4dead2_dir") or "").strip()
    lib_str = str(cfg.get("library_root") or "").strip()
    client_dir = resolve_client_l4d2_dir(cfg)

    if args.list_subscriptions_json:
        if not lib_str and client_dir is None:
            log("[错误] 尚未配置客户端目录或按需地图库路径，请先在界面中设置路径。")
            return 1
        return inspect_subscriptions(
            cfg,
            account_id=args.account_id,
            out_json=Path(args.list_subscriptions_json),
            include_all_types=bool(args.include_all_types),
        )

    if args.download_ids or args.download_ids_file:
        if not lib_str and client_dir is None:
            log("[错误] 尚未配置客户端目录或按需地图库路径，请先在界面中设置路径。")
            return 1
        dl_ids = [w.strip() for w in args.download_ids.split(",") if w.strip().isdigit()]
        rt_add = {w.strip() for w in args.runtime_sub_added.split(",") if w.strip().isdigit()}
        rt_rem = {w.strip() for w in args.runtime_sub_removed.split(",") if w.strip().isdigit()}
        if args.download_ids_file:
            f_data = safe_load_json(Path(args.download_ids_file), {})
            dl_ids.extend(str(w).strip() for w in (f_data.get("ids") or []) if str(w).strip().isdigit())
            rt_add.update(str(w).strip() for w in (f_data.get("runtime_sub_added") or []) if str(w).strip().isdigit())
            rt_rem.update(str(w).strip() for w in (f_data.get("runtime_sub_removed") or []) if str(w).strip().isdigit())
        return download_selected_ids(
            cfg,
            dl_ids,
            force=bool(args.force),
            account_id=args.account_id,
            runtime_sub_added=rt_add,
            runtime_sub_removed=rt_rem,
        )

    if not lib_str:
        log("[错误] 尚未配置按需地图库路径 (library_root)，请先在界面中设置路径。")
        return 1
    if not srv_str:
        log("[错误] 尚未配置服务端目录 (left4dead2_dir)，请先在界面中设置路径。")
        return 1

    l4d2_dir = Path(srv_str)
    addons_dir = l4d2_dir / "addons"
    workshop_junction = addons_dir / "workshop"
    lib_root = Path(lib_str)
    empty_dir = lib_root / "_empty"
    manual_cache_dir = lib_root / "_manual_cache"
    manifest_path = lib_root / "_migrated_manual.json"
    ws_manifest_path = lib_root / "_migrated_workshop.json"
    cold_marker = lib_root / ".cold_mode_enabled"

    try:
        if args.disable_cold_mode:
            if is_process_running("srcds.exe"):
                log("[错误] 检测到 srcds.exe 正在运行！请先关闭服务器再执行关闭。")
                return 1
            log("=== 正在关闭按需加载模式 ===")
            cold_marker.unlink(missing_ok=True)
            remove_junction_to_empty_dir(workshop_junction)
            log(f"  已清理服务端 workshop 挂载点 -> {workshop_junction} (空目录，不关联客户端 addons)")
            if manifest_path.is_file():
                restored = restore_manual_maps(addons_dir, manual_cache_dir, manifest_path)
                log(f"  已还原历史迁移的手动地图包数量: {restored}")
            if ws_manifest_path.is_file():
                ws_restored = restore_workshop_dir_from_cold_mode(workshop_junction, lib_root, ws_manifest_path)
                log(f"  已还原服务端 addons\\workshop 历史文件数量: {ws_restored}")
            log("=== 已关闭按需加载模式！客户端 addons 文件夹未作任何改动。===")
            return 0

        if args.enable_cold_mode:
            if _paths_same_dir(l4d2_dir, client_dir):
                log("[错误] 服务端目录与客户端目录相同！为防止误将客户端 addons\\workshop 替换为 _empty 联接点，已中止开启按需模式。")
                return 1
            if is_process_running("srcds.exe"):
                log("[错误] 检测到 srcds.exe 正在运行！请先关闭服务器再切换为按需加载模式。")
                return 1
            log("=== 正在开启按需加载模式 ===")
            lib_root.mkdir(parents=True, exist_ok=True)
            empty_dir.mkdir(parents=True, exist_ok=True)

            migrated_cnt = 0
            ws_migrated = 0
            if addons_dir.is_dir():
                migrated_cnt = migrate_manual_maps(addons_dir, manual_cache_dir, manifest_path)
                if migrated_cnt > 0:
                    log(f"  已将服务端 addons 内 {migrated_cnt} 个手动地图 VPK 移入冷库 _manual_cache（关闭冷加载时可自动还原）。")
                ws_migrated = migrate_workshop_dir_for_cold_mode(workshop_junction, lib_root, ws_manifest_path)
                if ws_migrated > 0:
                    log(f"  已将服务端 addons\\workshop 内 {ws_migrated} 个文件安全迁入地图库冷库（关闭冷加载时可自动还原）。")

            rc = 1
            try:
                rc = run_sync(cfg, do_download=not args.no_download, check_only=False)
            finally:
                if rc != 0:
                    # Rollback server migrations so server is never left half-migrated on error!
                    if migrated_cnt > 0:
                        restore_manual_maps(addons_dir, manual_cache_dir, manifest_path)
                    if ws_migrated > 0:
                        restore_workshop_dir_from_cold_mode(workshop_junction, lib_root, ws_manifest_path)
            if rc != 0:
                return rc

            repoint_junction(workshop_junction, empty_dir)
            atomic_write_text(cold_marker, f"enabled_at={datetime.now().isoformat()}\n", encoding="utf-8")
            log(f"  已切换服务端 workshop 挂载点 -> {empty_dir}")
            log("=== 按需加载模式已开启！客户端 addons 保持原样，服务端将在选图时通过硬链接瞬时读取地图！===")
            return 0

        # Normal sync (safe, non-destructive: does NOT change junction or client addons)
        return run_sync(cfg, do_download=not args.no_download, check_only=args.check_only)
    except CrossDriveLinkError as exc:
        log(f"\n[跨盘限制] {exc}")
        return 3
    except SymlinkPrivilegeError as exc:
        log(f"\n[权限不足] {exc}")
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
