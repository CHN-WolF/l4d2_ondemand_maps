# -*- coding: utf-8 -*-
"""
L4D2 Client Addon & VPK Manager Backend (Zero third-party dependencies).
Features:
- Auto-detect Steam Left 4 Dead 2 client directory via Windows Registry & libraryfolders.vdf.
- High-speed cached VPK v1/v2 directory tree scanning (maps, missions, addoninfo, asset categories).
- 5-signal multi-part campaign grouping reused from sync_workshop_maps so multi-part
  campaigns (including pure-asset companion VPKs) toggle together as a single unit.
- Real-time enabled VPK file-level conflict detection (models/materials/sound/scripts/maps/ui).
- Safe addonlist.txt read/write with one-time .bak backup.
- Preset profiles CRUD (save/apply/update/delete named addon loadouts).
- UDP A2S_INFO server query (with S2C_CHALLENGE) and campaign-group auto-matching.
"""

from __future__ import annotations

import ctypes
from ctypes import wintypes
import json
import os
import re
import shutil
import socket
import struct
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

try:
    import winreg
except ImportError:
    winreg = None

import sync_workshop_maps as sync_mod

TOOLS_DIR = Path(__file__).resolve().parent
CLIENT_CONFIG_PATH = TOOLS_DIR / "client_config.json"
CLIENT_VPK_CACHE_PATH = TOOLS_DIR / "client_vpk_cache.json"
CLIENT_PRESETS_PATH = TOOLS_DIR / "client_presets.json"
CLIENT_META_CACHE_PATH = TOOLS_DIR / "client_meta_cache.json"

VPK_CACHE_SCHEMA_VER = 2

DEFAULT_CLIENT_CONFIG: dict = {
    "server_addr": "127.0.0.1:27015",
    "keep_mods": True,
    "auto_listen": False,
    "auto_reconnect": True,
    "poll_interval_sec": 1,
    "group_view": True,
    "sub_scope": "all",  # "all" or "maps"
}

# In-memory cache of VPK conflict-relevant internal paths: {abs_path_lower: (sig, frozenset[str])}
_VPK_TREE_MEM_CACHE: Dict[str, Tuple[str, frozenset[str]]] = {}

# Harmless files that exist in virtually every addon or do not constitute real gameplay conflicts
_IGNORED_ROOT_FILES = {
    "addoninfo.txt",
    "addonimage.jpg",
    "addonimage.jpeg",
    "addonimage.png",
    "addonimage.vtf",
    "addonimage.vmt",
    "addonimage.tga",
    "readme.txt",
    "readme.md",
    "credits.txt",
    "license.txt",
    "changelog.txt",
    "sound.cache",
    "thumbs.db",
    ".ds_store",
}

_IGNORED_EXTS = {"bak", "tmp", "log", "url", "lnk", "db"}

# Steam Workshop tag buckets for category inference
_TAG_CAMPAIGN = {"campaigns", "co-op", "versus", "survival", "scavenge", "realism", "maps"}
_TAG_WEAPON = {
    "weapons", "pistol", "rifle", "shotgun", "smg", "sniper", "melee", "magnum",
    "ak47", "m16", "awp", "grenade launcher", "items", "medkit", "molotov",
    "pipe bomb", "bile bomb", "pills", "adrenaline", "defibrillator", "throwables",
    "chainsaw", "m60", "scar", "sg552", "mp5", "scout", "spas", "chrome", "pump",
    "autoshotgun", "hunting rifle", "military sniper", "dual pistols", "deagle",
}
_TAG_SURVIVOR = {
    "survivors", "infected", "bill", "zoey", "louis", "francis", "nick", "rochelle",
    "coach", "ellis", "common infected", "special infected", "boomer", "charger",
    "hunter", "jockey", "smoker", "spitter", "tank", "witch",
}
_TAG_SOUND = {"sounds", "music", "voice", "audio", "soundtrack"}
_TAG_UI = {"ui", "hud", "scripts", "mutations", "vscript", "menus", "fonts", "crosshairs", "loading screens"}


# =========================================================================
# Steam Client Path Detection & Client Config
# =========================================================================

def detect_client_l4d2_dir() -> str:
    """Auto-detect Steam Left 4 Dead 2 left4dead2 directory via Windows Registry & libraryfolders.vdf."""
    candidates: List[Path] = []
    if winreg is not None:
        for reg_root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            for subkey in (r"Software\Valve\Steam", r"Software\WOW6432Node\Valve\Steam"):
                try:
                    with winreg.OpenKey(reg_root, subkey) as key:
                        val, _ = winreg.QueryValueEx(key, "SteamPath")
                        steam_path = Path(os.path.normpath(str(val)))
                        if steam_path not in candidates:
                            candidates.append(steam_path)
                        lib_vdf = steam_path / "steamapps" / "libraryfolders.vdf"
                        if lib_vdf.is_file():
                            text = lib_vdf.read_text(encoding="utf-8", errors="ignore")
                            for m in re.finditer(r'"path"\s+"([^"]+)"', text):
                                raw_p = m.group(1).replace("\\\\", "\\")
                                lp = Path(os.path.normpath(raw_p))
                                if lp not in candidates:
                                    candidates.append(lp)
                except OSError:
                    pass

    default_steam = Path(r"C:\Program Files (x86)\Steam")
    if default_steam not in candidates:
        candidates.append(default_steam)

    for lib in candidates:
        p = lib / "steamapps" / "common" / "Left 4 Dead 2" / "left4dead2"
        if (p / "addons").is_dir():
            try:
                return str(p.resolve())
            except OSError:
                return str(p)
    return ""


def _clamp_poll_interval(val) -> int:
    try:
        iv = int(val)
    except (TypeError, ValueError):
        return 1
    return max(1, min(60, iv))


def load_client_config() -> dict:
    cfg = dict(DEFAULT_CLIENT_CONFIG)
    if CLIENT_CONFIG_PATH.is_file():
        try:
            data = json.loads(CLIENT_CONFIG_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                # Migrate legacy default (5s before auto_reconnect existed) to the new 1s default
                if "auto_reconnect" not in data and data.get("poll_interval_sec") == 5:
                    data["poll_interval_sec"] = 1
                cfg.update(data)
        except Exception:
            pass
    cfg["poll_interval_sec"] = _clamp_poll_interval(cfg.get("poll_interval_sec", 1))
    cfg["auto_reconnect"] = bool(cfg.get("auto_reconnect", True))
    return cfg


def save_client_config(updates: dict) -> dict:
    cfg = load_client_config()
    if isinstance(updates, dict):
        for k in DEFAULT_CLIENT_CONFIG:
            if k in updates:
                cfg[k] = updates[k]
    cfg["poll_interval_sec"] = _clamp_poll_interval(cfg.get("poll_interval_sec", 1))
    cfg["auto_reconnect"] = bool(cfg.get("auto_reconnect", True))
    CLIENT_CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    return cfg


# =========================================================================
# addonlist.txt Read / Write
# =========================================================================

def parse_addonlist(addonlist_path: Path) -> Dict[str, str]:
    """Read left4dead2/addonlist.txt into {normalized_rel_key_lower: '0'|'1'}."""
    result: Dict[str, str] = {}
    if not addonlist_path.is_file():
        return result
    text = sync_mod.decode_text_bytes(addonlist_path.read_bytes())
    for line in text.splitlines():
        m = re.match(r'^\s*"([^"]+\.vpk)"\s+"([01])"', line, re.IGNORECASE)
        if m:
            key = m.group(1).replace("/", "\\").lower()
            result[key] = m.group(2)
    return result


def write_addonlist(left4dead2_dir: Path, entries: List[Tuple[str, bool]]) -> Path:
    """
    Safely write left4dead2/addonlist.txt with CRLF line endings.
    Creates a one-time addonlist.txt.bak backup if none exists yet.
    """
    addonlist_path = left4dead2_dir / "addonlist.txt"
    bak_path = left4dead2_dir / "addonlist.txt.bak"
    if addonlist_path.is_file() and not bak_path.is_file():
        try:
            shutil.copy2(addonlist_path, bak_path)
        except OSError:
            pass

    lines = ['"AddonList"', "{"]
    for rel_key, enabled in entries:
        val = "1" if enabled else "0"
        lines.append(f'\t"{rel_key}"\t\t"{val}"')
    lines.append("}")

    tmp_path = left4dead2_dir / "addonlist.txt.tmp"
    content = "\n".join(lines) + "\n"
    with open(tmp_path, "w", encoding="utf-8", newline="\r\n") as f:
        f.write(content)
    os.replace(tmp_path, addonlist_path)
    return addonlist_path


# =========================================================================
# Lightweight VPK Directory Parser + Category Classifier + Conflict Scanner
# =========================================================================

def _read_cstring(buf: bytes, offset: int) -> Tuple[str, int]:
    end = buf.find(b"\x00", offset)
    if end == -1:
        return "", len(buf)
    return buf[offset:end].decode("utf-8", errors="replace"), end + 1


def _is_conflict_relevant_file(path_lower: str, name_lower: str, ext_lower: str) -> bool:
    if ext_lower in _IGNORED_EXTS or not ext_lower or not name_lower:
        return False
    fname = f"{name_lower}.{ext_lower}"
    if path_lower in ("", " "):
        if fname in _IGNORED_ROOT_FILES:
            return False
        # Root txt/jpg/png files are metadata/previews rather than engine overrides
        if ext_lower in ("txt", "jpg", "jpeg", "png", "md", "vtf", "vmt"):
            return False
    if path_lower.startswith("maps/soundcache") or fname == "sound.cache":
        return False
    if name_lower in ("thumbs", ".ds_store"):
        return False
    return True


def _extract_vpk_tree_and_meta(vpk_path: Path, need_conflict_paths: bool = False) -> dict:
    """
    Single-pass pure-Python VPK v1/v2 parser extracting:
    - bsps, missions (parsed dicts), addon_title, addon_author, addon_is_campaign
    - bucket counts for category inference
    - optionally conflict-relevant internal file paths frozenset
    """
    bsps: set[str] = set()
    mission_entries: list[tuple[str, int, int, int, bytes]] = []
    addoninfo_loc = None
    conflict_paths: set[str] = set()

    bucket_counts = {
        "weapon": 0,
        "survivor": 0,
        "sound": 0,
        "ui": 0,
        "other": 0,
    }
    total_files = 0

    try:
        with open(vpk_path, "rb") as f:
            sig = f.read(4)
            if sig != b"\x34\x12\xaa\x55":
                return {
                    "bsps": [],
                    "missions": [],
                    "addon_title": "",
                    "addon_author": "",
                    "addon_is_campaign": False,
                    "buckets": bucket_counts,
                    "total_files": 0,
                    "conflict_paths": frozenset(),
                }
            version, tree_size = struct.unpack("<II", f.read(8))
            if version == 2:
                f.read(16)
            header_end = f.tell()
            tree_data = f.read(tree_size)
    except OSError:
        return {
            "bsps": [],
            "missions": [],
            "addon_title": "",
            "addon_author": "",
            "addon_is_campaign": False,
            "buckets": bucket_counts,
            "total_files": 0,
            "conflict_paths": frozenset(),
        }

    data_base = header_end + tree_size
    pos = 0
    tlen = len(tree_data)

    while pos < tlen:
        ext, pos = _read_cstring(tree_data, pos)
        if not ext:
            break
        ext_l = ext.strip().lower()
        while pos < tlen:
            path, pos = _read_cstring(tree_data, pos)
            if not path:
                break
            path_l = path.strip().replace("\\", "/").strip("/").lower()
            while pos < tlen:
                name, pos = _read_cstring(tree_data, pos)
                if not name:
                    break
                if pos + 18 > tlen:
                    pos = tlen
                    break
                _crc, preload_bytes, archive_idx, entry_off, entry_len, term = struct.unpack_from(
                    "<IHHIIH", tree_data, pos
                )
                pos += 18
                preload_data = b""
                if preload_bytes > 0 and pos + preload_bytes <= tlen:
                    preload_data = tree_data[pos : pos + preload_bytes]
                    pos += preload_bytes
                if term != 0xFFFF:
                    continue

                name_l = name.strip().lower()
                total_files += 1

                if ext_l == "bsp" and path_l == "maps":
                    bsps.add(name_l)
                elif ext_l == "txt" and path_l == "missions":
                    mission_entries.append((f"{name_l}.txt", archive_idx, data_base + entry_off, entry_len, preload_data))
                elif ext_l == "txt" and path_l in ("", " ") and name_l == "addoninfo":
                    addoninfo_loc = (archive_idx, data_base + entry_off, entry_len, preload_data)

                # Category signals from internal path
                if (
                    path_l.startswith(("models/weapons", "models/v_models", "models/w_models/weapons", "materials/models/weapons", "materials/models/v_models"))
                    or (path_l == "scripts" and name_l.startswith("weapon_"))
                ):
                    bucket_counts["weapon"] += 1
                elif path_l.startswith(("models/survivors", "models/infected", "materials/models/survivors", "materials/models/infected")):
                    bucket_counts["survivor"] += 1
                elif path_l.startswith("sound") or ext_l in ("wav", "mp3"):
                    bucket_counts["sound"] += 1
                elif path_l.startswith(("resource/ui", "materials/vgui", "scripts/vscripts", "materials/hud", "scripts/talker")) or (
                    path_l == "scripts" and (name_l.startswith("hud") or name_l.startswith("radialmenu"))
                ):
                    bucket_counts["ui"] += 1
                elif path_l not in ("", " "):
                    bucket_counts["other"] += 1

                if need_conflict_paths and _is_conflict_relevant_file(path_l, name_l, ext_l):
                    rel_internal = f"{path_l}/{name_l}.{ext_l}" if path_l not in ("", " ") else f"{name_l}.{ext_l}"
                    conflict_paths.add(rel_internal)

    def _read_entry(loc) -> bytes:
        archive_idx, abs_off, entry_len, preload_data = loc
        if archive_idx != 0x7FFF:
            return preload_data
        if entry_len <= 0:
            return preload_data
        try:
            with open(vpk_path, "rb") as f:
                f.seek(abs_off)
                return preload_data + f.read(min(entry_len, 262144))
        except OSError:
            return preload_data

    addon_title = ""
    addon_author = ""
    addon_is_campaign = False
    if addoninfo_loc is not None:
        raw_ai = _read_entry(addoninfo_loc)
        if raw_ai:
            ai_text = sync_mod.decode_text_bytes(raw_ai)
            kv = sync_mod.parse_kv(ai_text)
            body = None
            for _, v in kv:
                if isinstance(v, list):
                    body = v
                    break
            if body is not None:
                addon_title = str(sync_mod.kv_get_first(body, "addontitle") or "").strip()
                addon_author = str(sync_mod.kv_get_first(body, "addonauthor") or "").strip()
                camp_flag = str(sync_mod.kv_get_first(body, "addoncontent_campaign") or "0").strip()
                addon_is_campaign = camp_flag not in ("", "0", "false", "False")

    parsed_missions: list[dict] = []
    for m_fname, arch_idx, abs_off, entry_len, preload_data in mission_entries:
        raw_m = _read_entry((arch_idx, abs_off, entry_len, preload_data))
        if not raw_m:
            continue
        m_obj = sync_mod.parse_mission_text(sync_mod.decode_text_bytes(raw_m), m_fname)
        if m_obj is not None:
            parsed_missions.append({
                "name": m_obj.name,
                "display_title": m_obj.display_title,
                "chapters": [[c[0], c[1]] for c in m_obj.chapters],
                "all_maps": sorted(m_obj.all_maps),
                "modes": list(m_obj.modes),
                "source_mission_file": m_obj.source_mission_file,
            })

    return {
        "bsps": sorted(bsps),
        "missions": parsed_missions,
        "addon_title": addon_title,
        "addon_author": addon_author,
        "addon_is_campaign": addon_is_campaign,
        "buckets": bucket_counts,
        "total_files": total_files,
        "conflict_paths": frozenset(conflict_paths),
    }


def get_vpk_conflict_paths(vpk_path: Path, sig: str) -> frozenset[str]:
    """Return cached conflict-relevant internal paths for a single VPK (in-memory by mtime:size)."""
    key = str(vpk_path).lower()
    hit = _VPK_TREE_MEM_CACHE.get(key)
    if hit is not None and hit[0] == sig:
        return hit[1]

    paths: set[str] = set()
    try:
        with open(vpk_path, "rb") as f:
            if f.read(4) != b"\x34\x12\xaa\x55":
                res = frozenset()
                _VPK_TREE_MEM_CACHE[key] = (sig, res)
                return res
            version, tree_size = struct.unpack("<II", f.read(8))
            if version == 2:
                f.read(16)
            tree_data = f.read(tree_size)
    except OSError:
        return frozenset()

    pos = 0
    tlen = len(tree_data)
    while pos < tlen:
        ext, pos = _read_cstring(tree_data, pos)
        if not ext:
            break
        ext_l = ext.strip().lower()
        while pos < tlen:
            path, pos = _read_cstring(tree_data, pos)
            if not path:
                break
            path_l = path.strip().replace("\\", "/").strip("/").lower()
            while pos < tlen:
                name, pos = _read_cstring(tree_data, pos)
                if not name:
                    break
                if pos + 18 > tlen:
                    pos = tlen
                    break
                _crc, preload_bytes, _arch, _off, _len, term = struct.unpack_from("<IHHIIH", tree_data, pos)
                pos += 18 + (preload_bytes if preload_bytes > 0 and pos + 18 + preload_bytes <= tlen else 0)
                if term != 0xFFFF:
                    continue
                name_l = name.strip().lower()
                if _is_conflict_relevant_file(path_l, name_l, ext_l):
                    paths.add(f"{path_l}/{name_l}.{ext_l}" if path_l not in ("", " ") else f"{name_l}.{ext_l}")

    res = frozenset(paths)
    _VPK_TREE_MEM_CACHE[key] = (sig, res)
    return res


def infer_category(
    is_campaign: bool,
    buckets: dict,
    ws_tags: list[str],
    title: str = "",
    addon_title: str = "",
    filename: str = "",
) -> str:
    """Classify a VPK into: campaign | weapon | survivor | sound | ui | mod."""
    if is_campaign:
        return "campaign"

    tags_l = {str(t).strip().lower() for t in (ws_tags or []) if t}
    if "campaigns" in tags_l:
        return "campaign"

    # Prefer strong internal VPK path signals
    w_cnt = int(buckets.get("weapon", 0) or 0)
    s_cnt = int(buckets.get("survivor", 0) or 0)
    snd_cnt = int(buckets.get("sound", 0) or 0)
    ui_cnt = int(buckets.get("ui", 0) or 0)
    oth_cnt = int(buckets.get("other", 0) or 0)

    if w_cnt > 0 and w_cnt >= s_cnt:
        return "weapon"
    if s_cnt > 0 and s_cnt > w_cnt:
        return "survivor"

    # Multi-part campaign asset packs (e.g. "Unattainable Part 2 / Part 3", "Pack-2", "2/3")
    # often carry only textures/models/sounds with no .bsp or 'Campaigns' tag.
    if (
        not (tags_l & _TAG_WEAPON)
        and not (tags_l & _TAG_SURVIVOR)
        and sync_mod.is_multipart_campaign_title(title, addon_title, filename)
    ):
        return "campaign"

    if ui_cnt > 0 and ui_cnt >= max(snd_cnt, oth_cnt // 2):
        return "ui"
    if snd_cnt > 0 and snd_cnt >= oth_cnt:
        return "sound"

    # Fallback to Workshop tags
    if tags_l & _TAG_WEAPON:
        return "weapon"
    if tags_l & _TAG_SURVIVOR:
        return "survivor"
    if tags_l & _TAG_UI:
        return "ui"
    if tags_l & _TAG_SOUND:
        return "sound"

    return "mod"


def _load_merged_meta_cache(extra_paths: Optional[List[Path]] = None) -> Dict[str, dict]:
    merged: Dict[str, dict] = {}
    candidates: List[Path] = []
    if extra_paths:
        candidates.extend(extra_paths)
    candidates.append(CLIENT_META_CACHE_PATH)

    for p in candidates:
        if p and p.is_file():
            try:
                data = json.loads(p.read_text(encoding="utf-8"))
                if isinstance(data, dict):
                    for wid, rec in data.items():
                        if isinstance(rec, dict):
                            cur = merged.get(str(wid), {})
                            # Merge keeping richer fields (tags/creator/title)
                            out = dict(cur)
                            for k, v in rec.items():
                                if v not in (None, "", [], {}):
                                    out[k] = v
                            merged[str(wid)] = out
            except Exception:
                pass
    return merged


# =========================================================================
# Conflict Detection (Enabled VPKs)
# =========================================================================

def _is_high_risk_conflict_path(rel_internal: str) -> bool:
    return rel_internal.startswith((
        "scripts/",
        "models/v_models/",
        "models/weapons/",
        "models/survivors/",
        "models/infected/",
        "maps/",
        "missions/",
        "resource/ui/",
    ))


def detect_enabled_conflicts(items: List[dict], max_pairs: int = 200) -> dict:
    """
    Compare internal VPK directory trees across all currently ENABLED VPKs.
    Excludes intra-campaign-group overlaps (different parts of the same campaign)
    from raising false-positive conflict alarms.
    Classifies pairs into 'mod_conflict' (Mod/script/model/map conflict) vs
    'campaign_overlap' (multiple enabled campaigns sharing textures/assets).
    """
    enabled_items = [it for it in items if it.get("enabled")]
    file_owners: Dict[str, List[dict]] = {}

    for it in enabled_items:
        p = Path(it["full_path"])
        sig = it.get("_sig", "")
        paths = get_vpk_conflict_paths(p, sig)
        for rel in paths:
            owners = file_owners.get(rel)
            if owners is None:
                file_owners[rel] = [it]
            else:
                owners.append(it)

    pair_files: Dict[Tuple[str, str], List[str]] = {}
    by_rel_key: Dict[str, dict] = {it["rel_key"]: it for it in enabled_items}

    for rel_internal, owners in file_owners.items():
        if len(owners) < 2:
            continue
        n = min(len(owners), 16)
        for i in range(n):
            for j in range(i + 1, n):
                a = owners[i]
                b = owners[j]
                ga = a.get("group_key") or ""
                gb = b.get("group_key") or ""
                if ga and ga == gb:
                    continue
                k1, k2 = sorted((a["rel_key"], b["rel_key"]))
                lst = pair_files.setdefault((k1, k2), [])
                lst.append(rel_internal)

    # Reset per-item conflict metadata
    for it in items:
        it["conflict_count"] = 0
        it["conflicts_with"] = []
        it["conflicts_with_total"] = 0

    all_pairs_meta: List[Tuple[int, int, str, str, dict]] = []
    conflicted_keys: set[str] = set()
    mod_conflict_pairs = 0
    campaign_overlap_pairs = 0

    for (k1, k2), files in pair_files.items():
        a = by_rel_key[k1]
        b = by_rel_key[k2]
        files_sorted = sorted(set(files))
        cnt = len(files_sorted)
        both_campaigns = bool(a.get("is_campaign") and b.get("is_campaign"))
        kind = "campaign_overlap" if both_campaigns else "mod_conflict"
        if kind == "mod_conflict":
            mod_conflict_pairs += 1
        else:
            campaign_overlap_pairs += 1

        conflicted_keys.add(k1)
        conflicted_keys.add(k2)
        a["conflict_count"] += cnt
        b["conflict_count"] += cnt
        a["conflicts_with_total"] += 1
        b["conflicts_with_total"] += 1
        if len(a["conflicts_with"]) < 8:
            a["conflicts_with"].append({"rel_key": k2, "title": b["title"], "count": cnt})
        if len(b["conflicts_with"]) < 8:
            b["conflicts_with"].append({"rel_key": k1, "title": a["title"], "count": cnt})

        # Sort priority: mod_conflict first (0), then campaign_overlap (1), then highest overlap count
        prio = 0 if kind == "mod_conflict" else 1
        # Prefer showing high-risk paths first in sample_files
        high_samples = [fp for fp in files_sorted if _is_high_risk_conflict_path(fp)]
        other_samples = [fp for fp in files_sorted if not _is_high_risk_conflict_path(fp)]
        samples = (high_samples + other_samples)[:18]

        all_pairs_meta.append((
            prio,
            -cnt,
            k1,
            k2,
            {
                "a_key": k1,
                "a_title": a["title"],
                "a_wid": a.get("wid", ""),
                "a_category": a.get("category", "mod"),
                "b_key": k2,
                "b_title": b["title"],
                "b_wid": b.get("wid", ""),
                "b_category": b.get("category", "mod"),
                "overlap_count": cnt,
                "kind": kind,
                "sample_files": samples,
            },
        ))

    all_pairs_meta.sort(key=lambda x: (x[0], x[1], x[2], x[3]))
    pairs_out = [x[4] for x in all_pairs_meta[:max_pairs]]

    return {
        "pair_count": len(all_pairs_meta),
        "shown_count": len(pairs_out),
        "mod_conflict_count": mod_conflict_pairs,
        "campaign_overlap_count": campaign_overlap_pairs,
        "addon_count": len(conflicted_keys),
        "pairs": pairs_out,
    }


# =========================================================================
# Full Client Addon Scanner (with 5-Signal Multi-Part Campaign Grouping)
# =========================================================================

def scan_client_addons(
    left4dead2_dir: str | Path,
    library_root: str = "",
    server_left4dead2_dir: str = "",
) -> dict:
    """
    Scan client left4dead2/addons/*.vpk and addons/workshop/*.vpk,
    enrich with Workshop metadata, group multi-part campaigns using the 5-signal grouper,
    read addonlist.txt enabled states, and compute live VPK file conflicts.
    """
    l4d2_dir = Path(str(left4dead2_dir or "").strip())
    addons_dir = l4d2_dir / "addons"
    if not str(left4dead2_dir or "").strip() or not addons_dir.is_dir():
        return {
            "ok": False,
            "error_key": "client_bad_dir",
            "items": [],
            "groups": [],
            "conflicts": {"pair_count": 0, "addon_count": 0, "pairs": []},
            "stats": {"total": 0, "campaigns": 0, "campaign_groups": 0, "mods": 0, "enabled": 0, "conflicts": 0},
        }

    # Load disk VPK cache
    disk_cache: dict = {}
    if CLIENT_VPK_CACHE_PATH.is_file():
        try:
            raw = json.loads(CLIENT_VPK_CACHE_PATH.read_text(encoding="utf-8"))
            if isinstance(raw, dict) and raw.get("_schema") == VPK_CACHE_SCHEMA_VER:
                disk_cache = raw.get("entries") or {}
        except Exception:
            disk_cache = {}

    extra_meta_paths: List[Path] = []
    if library_root and Path(library_root).is_dir():
        extra_meta_paths.append(Path(library_root) / "_meta_cache.json")
    meta_cache = _load_merged_meta_cache(extra_meta_paths)

    custom_groups: dict[str, str] = {}
    cg_path = TOOLS_DIR / "custom_groups.json"
    if cg_path.is_file():
        try:
            data = json.loads(cg_path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                custom_groups = data
        except Exception:
            pass

    current_states = parse_addonlist(l4d2_dir / "addonlist.txt")

    # Collect VPKs from addons/*.vpk and addons/workshop/*.vpk
    vpk_files: List[Tuple[str, Path, str]] = []  # (rel_key, full_path, source_kind)
    for fn in sorted(os.listdir(addons_dir)):
        if fn.lower().endswith(".vpk"):
            full = addons_dir / fn
            if full.is_file():
                vpk_files.append((fn, full, "manual"))

    ws_dir = addons_dir / "workshop"
    if ws_dir.is_dir():
        for fn in sorted(os.listdir(ws_dir)):
            if fn.lower().endswith(".vpk"):
                full = ws_dir / fn
                if full.is_file():
                    vpk_files.append((f"workshop\\{fn}", full, "workshop"))

    new_disk_cache: dict = {}
    raw_records: List[dict] = []
    vpk_infos_for_grouping: List[sync_mod.VpkInfo] = []
    record_by_path: Dict[Path, dict] = {}

    # Build optional fallback index from meta_cache (for renamed VPKs that match a known Workshop item)
    meta_by_size: Dict[int, List[tuple[str, dict]]] = {}
    for m_wid, m_info in meta_cache.items():
        if not str(m_wid).isdigit() or not isinstance(m_info, dict):
            continue
        msz = int(m_info.get("file_size") or 0)
        if msz > 0:
            meta_by_size.setdefault(msz, []).append((str(m_wid), m_info))

    for rel_key, full, source_kind in vpk_files:
        try:
            st = full.stat()
        except OSError:
            continue
        sig = f"{int(st.st_mtime)}:{st.st_size}"
        key_lower = rel_key.lower()
        cached = disk_cache.get(key_lower)

        if isinstance(cached, dict) and cached.get("sig") == sig:
            parsed = cached
        else:
            parsed_raw = _extract_vpk_tree_and_meta(full, need_conflict_paths=False)
            parsed = {
                "sig": sig,
                "bsps": parsed_raw["bsps"],
                "missions": parsed_raw["missions"],
                "addon_title": parsed_raw["addon_title"],
                "addon_author": parsed_raw["addon_author"],
                "addon_is_campaign": parsed_raw["addon_is_campaign"],
                "buckets": parsed_raw["buckets"],
                "total_files": parsed_raw["total_files"],
            }

        new_disk_cache[key_lower] = parsed

        wid = full.stem if full.stem.isdigit() else ""
        if not wid and st.st_size in meta_by_size:
            cands = meta_by_size[st.st_size]
            if len(cands) == 1:
                wid = cands[0][0]
            else:
                low_name = full.name.lower()
                low_addon = str(parsed.get("addon_title") or "").strip().lower()
                for c_wid, c_info in cands:
                    c_fn = str(c_info.get("filename") or "").strip().lower()
                    c_ti = str(c_info.get("title") or "").strip().lower()
                    if (c_fn and Path(c_fn).name == low_name) or (low_addon and c_ti and (low_addon in c_ti or c_ti in low_addon)):
                        wid = c_wid
                        break
        ws_meta = meta_cache.get(wid, {}) if wid else {}
        ws_title = str(ws_meta.get("title") or "").strip()
        ws_creator = str(ws_meta.get("creator") or "").strip()
        ws_filename = str(ws_meta.get("filename") or "").strip()
        ws_tags = list(ws_meta.get("tags") or [])

        # Rehydrate sync_mod.MissionParsed list for 5-signal grouper
        missions_objs: List[sync_mod.MissionParsed] = []
        for md in parsed.get("missions") or []:
            missions_objs.append(
                sync_mod.MissionParsed(
                    name=str(md.get("name") or ""),
                    display_title=str(md.get("display_title") or ""),
                    chapters=[(str(c[0]), str(c[1])) for c in (md.get("chapters") or [])],
                    all_maps=set(md.get("all_maps") or []),
                    modes=list(md.get("modes") or []),
                    source_mission_file=str(md.get("source_mission_file") or ""),
                )
            )

        vinfo = sync_mod.VpkInfo(
            path=full,
            source_kind="steam" if source_kind == "workshop" else "client_manual",
            workshop_id=wid,
            size=st.st_size,
            bsps=set(parsed.get("bsps") or []),
            missions=missions_objs,
            addon_title=str(parsed.get("addon_title") or ""),
            addon_author=str(parsed.get("addon_author") or ""),
            addon_is_campaign=bool(parsed.get("addon_is_campaign")),
            ws_title=ws_title,
            ws_creator=ws_creator,
            ws_filename=ws_filename,
            ws_tags=ws_tags,
        )
        vpk_infos_for_grouping.append(vinfo)

        # In L4D2, an unlisted VPK in addonlist.txt is enabled by default
        enabled = current_states.get(key_lower, "1") == "1"
        has_map_content = bool(vinfo.bsps or vinfo.missions)

        # Clean display title preference: Workshop title > AddonTitle > filename stem
        display_title = ws_title or vinfo.addon_title or full.stem
        category = infer_category(
            has_map_content or vinfo.addon_is_campaign,
            parsed.get("buckets") or {},
            ws_tags,
            title=ws_title,
            addon_title=vinfo.addon_title,
            filename=ws_filename or full.name,
        )
        is_camp_item = has_map_content or (category == "campaign")

        # Resolve optional local preview image (<wid>.jpg/.png) for Inspector Drawer
        preview_uri = ""
        for cand_img in (full.with_suffix(".jpg"), full.with_suffix(".png")):
            if cand_img.is_file():
                try:
                    preview_uri = cand_img.resolve().as_uri()
                except Exception:
                    preview_uri = ""
                break
        if not preview_uri and wid and library_root:
            cache_dir = Path(library_root) / "_workshop_cache"
            for ext in (".jpg", ".png"):
                cand_img = cache_dir / f"{wid}{ext}"
                if cand_img.is_file():
                    try:
                        preview_uri = cand_img.resolve().as_uri()
                    except Exception:
                        preview_uri = ""
                    break

        rec = {
            "rel_key": rel_key,
            "full_path": str(full),
            "filename": full.name,
            "wid": wid,
            "source": source_kind,  # "workshop" | "manual"
            "title": display_title,
            "addon_title": vinfo.addon_title,
            "author": vinfo.addon_author or ws_creator,
            "category": category,
            "is_campaign": is_camp_item,
            "_ws_creator": ws_creator,
            "_ws_filename": ws_filename,
            "group_key": "",
            "group_title": "",
            "group_size": 1,
            "maps": sorted(vinfo.bsps),
            "size": st.st_size,
            "enabled": enabled,
            "tags": ws_tags[:6],
            "file_count": int(parsed.get("total_files", 0) or 0),
            "preview_uri": preview_uri,
            "conflict_count": 0,
            "conflicts_with": [],
            "_sig": sig,
        }
        raw_records.append(rec)
        record_by_path[full] = rec

    # Persist lightweight VPK metadata cache
    try:
        CLIENT_VPK_CACHE_PATH.write_text(
            json.dumps({"_schema": VPK_CACHE_SCHEMA_VER, "entries": new_disk_cache}, ensure_ascii=False),
            encoding="utf-8",
        )
    except Exception:
        pass

    # Load optional SourceMod Chinese translations if server dir is configured
    phrases_mname: dict[str, str] = {}
    phrases_mtitle: dict[str, str] = {}
    phrases_map: dict[str, str] = {}
    phrases_mdisp: dict[str, str] = {}
    if server_left4dead2_dir:
        sm_trans = Path(server_left4dead2_dir) / "addons" / "sourcemod" / "translations"
        if sm_trans.is_dir():
            phrases_mname = sync_mod.load_sm_phrases(sm_trans / "missions_name.phrases.txt")
            phrases_mtitle = sync_mod.load_sm_phrases(sm_trans / "missions_displaytitle.phrases.txt")
            phrases_map = sync_mod.load_sm_phrases(sm_trans / "maps_map.phrases.txt")
            phrases_mdisp = sync_mod.load_sm_phrases(sm_trans / "maps_displayname.phrases.txt")

    # Run 5-signal multi-part campaign grouper!
    campaign_groups, _skipped = sync_mod.build_campaign_groups(
        vpk_infos_for_grouping,
        custom_groups,
        phrases_mname,
        phrases_mtitle,
        phrases_map,
        phrases_mdisp,
    )

    groups_out: List[dict] = []
    for g in campaign_groups:
        member_recs: List[dict] = []
        for v in g.vpks:
            rec = record_by_path.get(v.path)
            if rec is not None:
                member_recs.append(rec)
        if not member_recs:
            continue

        group_maps = sorted(set(g.all_maps) | {m for r in member_recs for m in r["maps"]})
        g_size = len(member_recs)
        for r in member_recs:
            r["is_campaign"] = True
            r["category"] = "campaign"
            r["group_key"] = g.key
            r["group_title"] = g.display_title
            r["group_size"] = g_size

        enabled_cnt = sum(1 for r in member_recs if r["enabled"])
        groups_out.append({
            "key": g.key,
            "title": g.display_title,
            "mission_name": g.mission_name,
            "maps": group_maps,
            "chapter_count": len(g.chapters),
            "rel_keys": [r["rel_key"] for r in member_recs],
            "vpk_count": g_size,
            "total_size": sum(r["size"] for r in member_recs),
            "enabled_count": enabled_cnt,
            "enabled": enabled_cnt == g_size,
            "partial": 0 < enabled_cnt < g_size,
        })

    # Group orphan multi-part campaign VPKs (e.g., Part 2 + Part 3 installed without Part 1's mission file)
    # by shared normalized base title or same creator + filename stem before falling back to solo groups.
    orphan_camps = [r for r in raw_records if r["is_campaign"] and not r["group_key"]]
    if len(orphan_camps) >= 2:
        parent_idx = list(range(len(orphan_camps)))

        def _uf_find(i: int) -> int:
            while parent_idx[i] != i:
                parent_idx[i] = parent_idx[parent_idx[i]]
                i = parent_idx[i]
            return i

        def _uf_union(i: int, j: int) -> None:
            ri, rj = _uf_find(i), _uf_find(j)
            if ri != rj:
                parent_idx[rj] = ri

        title_buckets: Dict[str, List[int]] = {}
        stem_buckets: Dict[tuple[str, str], List[int]] = {}
        for idx, r in enumerate(orphan_camps):
            seen_nt: set[str] = set()
            for raw_t in (r.get("title", ""), r.get("addon_title", ""), Path(r["filename"]).stem):
                nt = sync_mod.normalize_title_for_match(raw_t)
                if len(nt) >= 3 and nt not in seen_nt:
                    seen_nt.add(nt)
                    title_buckets.setdefault(nt, []).append(idx)
            creator = str(r.get("_ws_creator") or "").strip()
            ws_fn = str(r.get("_ws_filename") or "").strip()
            if creator and ws_fn:
                stem = re.sub(r"[\d_\-]+$", "", Path(ws_fn).stem.lower())
                if len(stem) >= 4:
                    stem_buckets.setdefault((creator, stem), []).append(idx)

        for idxs in list(title_buckets.values()) + list(stem_buckets.values()):
            if len(idxs) >= 2:
                first = idxs[0]
                for other in idxs[1:]:
                    _uf_union(first, other)

        clusters: Dict[int, List[dict]] = {}
        for idx, r in enumerate(orphan_camps):
            clusters.setdefault(_uf_find(idx), []).append(r)

        used_mp_keys: set[str] = {g["key"] for g in groups_out}
        for members in clusters.values():
            if len(members) < 2:
                continue
            members.sort(key=lambda x: str(x.get("title") or x["filename"]).lower())
            cleaned_titles = [sync_mod.clean_display_title(m.get("title") or m.get("addon_title") or m["filename"]) for m in members]
            grp_title = next((t for t in cleaned_titles if sync_mod.has_cjk(t)), None) or cleaned_titles[0]
            base_k = sync_mod.make_safe_key(
                "mp_" + (sync_mod.normalize_title_for_match(grp_title) or Path(members[0]["filename"]).stem),
                used_mp_keys,
            )
            g_size = len(members)
            group_maps = sorted({m for r in members for m in r["maps"]})
            for r in members:
                r["is_campaign"] = True
                r["category"] = "campaign"
                r["group_key"] = base_k
                r["group_title"] = grp_title
                r["group_size"] = g_size
            enabled_cnt = sum(1 for r in members if r["enabled"])
            groups_out.append({
                "key": base_k,
                "title": grp_title,
                "mission_name": "",
                "maps": group_maps,
                "chapter_count": len(group_maps),
                "rel_keys": [r["rel_key"] for r in members],
                "vpk_count": g_size,
                "total_size": sum(r["size"] for r in members),
                "enabled_count": enabled_cnt,
                "enabled": enabled_cnt == g_size,
                "partial": 0 < enabled_cnt < g_size,
            })

    # Standalone map VPKs (have .bsp or campaign tag/title, didn't merge into any multi-part group)
    for r in raw_records:
        r.pop("_ws_creator", None)
        r.pop("_ws_filename", None)
        if r["is_campaign"] and not r["group_key"]:
            gkey = f"solo_{re.sub(r'[^a-zA-Z0-9_-]+', '_', r['filename'].lower())}"
            r["group_key"] = gkey
            r["group_title"] = r["title"]
            r["group_size"] = 1
            groups_out.append({
                "key": gkey,
                "title": r["title"],
                "mission_name": "",
                "maps": list(r["maps"]),
                "chapter_count": len(r["maps"]),
                "rel_keys": [r["rel_key"]],
                "vpk_count": 1,
                "total_size": r["size"],
                "enabled_count": 1 if r["enabled"] else 0,
                "enabled": r["enabled"],
                "partial": False,
            })

    # Detect file conflicts across all currently enabled VPKs
    conflicts = detect_enabled_conflicts(raw_records)

    # Sort items: campaigns first (by group title), then mods by category & title
    cat_order = {"campaign": 0, "weapon": 1, "survivor": 2, "sound": 3, "ui": 4, "mod": 5}
    raw_records.sort(
        key=lambda r: (
            cat_order.get(r["category"], 9),
            (r["group_title"] or r["title"]).lower(),
            r["title"].lower(),
            r["rel_key"].lower(),
        )
    )
    groups_out.sort(key=lambda g: g["title"].lower())

    # Strip private _sig before returning to frontend JSON
    public_items = [{k: v for k, v in r.items() if not k.startswith("_")} for r in raw_records]

    camp_vpk_cnt = sum(1 for r in public_items if r["is_campaign"])
    mod_vpk_cnt = len(public_items) - camp_vpk_cnt
    en_cnt = sum(1 for r in public_items if r["enabled"])

    return {
        "ok": True,
        "client_dir": str(l4d2_dir),
        "items": public_items,
        "groups": groups_out,
        "conflicts": conflicts,
        "stats": {
            "total": len(public_items),
            "campaigns": camp_vpk_cnt,
            "campaign_groups": len(groups_out),
            "mods": mod_vpk_cnt,
            "enabled": en_cnt,
            "conflicts": conflicts["pair_count"],
            "conflicted_addons": conflicts["addon_count"],
        },
    }


# =========================================================================
# Running L4D2 Client Native Hot-Reload (Official Source Engine WM_COPYDATA)
# =========================================================================

class _COPYDATASTRUCT(ctypes.Structure):
    _fields_ = [
        ("dwData", ctypes.c_size_t),
        ("cbData", ctypes.c_uint32),
        ("lpData", ctypes.c_void_p),
    ]


def find_l4d2_client_hwnd() -> int:
    """
    Find the native Valve001 window belonging specifically to left4dead2.exe
    (ignores other Source games or srcds.exe). Pure Win32 ctypes, <0.5ms.
    """
    if os.name != "nt":
        return 0
    try:
        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32
        user32.GetClassNameW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
        user32.GetClassNameW.restype = ctypes.c_int
        user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        user32.GetWindowThreadProcessId.restype = wintypes.DWORD
        kernel32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
        kernel32.OpenProcess.restype = wintypes.HANDLE
        kernel32.QueryFullProcessImageNameW.argtypes = [
            wintypes.HANDLE,
            wintypes.DWORD,
            wintypes.LPWSTR,
            ctypes.POINTER(wintypes.DWORD),
        ]
        kernel32.QueryFullProcessImageNameW.restype = wintypes.BOOL
        kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
        kernel32.CloseHandle.restype = wintypes.BOOL

        PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
        found_hwnd = 0

        WNDENUMPROC = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

        def _cb(hwnd, _lparam):
            nonlocal found_hwnd
            cls_buf = ctypes.create_unicode_buffer(64)
            if user32.GetClassNameW(hwnd, cls_buf, 64) <= 0:
                return True
            if cls_buf.value != "Valve001":
                return True
            pid = wintypes.DWORD(0)
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            if not pid.value:
                return True
            hproc = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid.value)
            if not hproc:
                return True
            try:
                path_buf = ctypes.create_unicode_buffer(512)
                size = wintypes.DWORD(512)
                if kernel32.QueryFullProcessImageNameW(hproc, 0, path_buf, ctypes.byref(size)):
                    if Path(path_buf.value).name.lower() == "left4dead2.exe":
                        found_hwnd = int(hwnd)
                        return False
            finally:
                kernel32.CloseHandle(hproc)
            return True

        user32.EnumWindows.argtypes = [WNDENUMPROC, wintypes.LPARAM]
        user32.EnumWindows.restype = wintypes.BOOL
        user32.EnumWindows(WNDENUMPROC(_cb), 0)
        return found_hwnd
    except Exception:
        return 0


def send_l4d2_client_command(command: str, timeout_ms: int = 1500, restore_window: bool = False) -> Tuple[bool, str]:
    """
    Send a console command directly to a running left4dead2.exe via Valve's built-in
    WM_COPYDATA (Valve001 -> Cbuf_AddText) IPC channel. No launch flags or injection needed.
    Returns (ok, reason) where reason is 'ok' | 'not_running' | 'access_denied' | 'timeout' | 'error'.
    """
    if os.name != "nt":
        return False, "not_windows"
    cmd_clean = re.sub(r"[\r\n]+", "; ", str(command or "")).strip()
    if not cmd_clean:
        return False, "empty"

    hwnd = find_l4d2_client_hwnd()
    if not hwnd:
        return False, "not_running"

    try:
        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32
        user32.SendMessageTimeoutW.argtypes = [
            wintypes.HWND,
            wintypes.UINT,
            wintypes.WPARAM,
            wintypes.LPARAM,
            wintypes.UINT,
            wintypes.UINT,
            ctypes.POINTER(ctypes.c_size_t),
        ]
        user32.SendMessageTimeoutW.restype = ctypes.c_size_t
        user32.IsIconic.argtypes = [wintypes.HWND]
        user32.IsIconic.restype = wintypes.BOOL
        user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
        user32.ShowWindow.restype = wintypes.BOOL
        user32.SetForegroundWindow.argtypes = [wintypes.HWND]
        user32.SetForegroundWindow.restype = wintypes.BOOL

        WM_COPYDATA = 0x004A
        # Use SMTO_NORMAL (0x0000) with explicit timeout_ms instead of SMTO_ABORTIFHUNG:
        # during map transitions or large multi-part VPK mounts, L4D2's main thread can
        # legitimately block for 1-4 seconds before pumping WM_COPYDATA.
        SMTO_NORMAL = 0x0000

        raw_bytes = cmd_clean.encode("utf-8", errors="ignore") + b"\x00"
        buf = ctypes.create_string_buffer(raw_bytes, len(raw_bytes))
        cds = _COPYDATASTRUCT()
        cds.dwData = 0
        cds.cbData = len(raw_bytes)
        cds.lpData = ctypes.cast(buf, ctypes.c_void_p)

        result = ctypes.c_size_t(0)
        kernel32.SetLastError(0)
        ok = user32.SendMessageTimeoutW(
            wintypes.HWND(hwnd),
            WM_COPYDATA,
            0,
            ctypes.addressof(cds),
            SMTO_NORMAL,
            int(timeout_ms),
            ctypes.byref(result),
        )
        if not ok:
            err = kernel32.GetLastError()
            if err == 5:
                return False, "access_denied"
            if err in (0, 1460):  # ERROR_TIMEOUT
                return False, "timeout"
            return False, f"winerr_{err}"

        if restore_window:
            try:
                SW_RESTORE = 9
                if user32.IsIconic(wintypes.HWND(hwnd)):
                    user32.ShowWindow(wintypes.HWND(hwnd), SW_RESTORE)
                user32.SetForegroundWindow(wintypes.HWND(hwnd))
            except Exception:
                pass
        return True, "ok"
    except Exception as exc:
        return False, str(exc)


def _sanitize_connect_addr(addr: str) -> str:
    clean_addr = str(addr or "").strip()
    if clean_addr and re.fullmatch(r"[A-Za-z0-9.\-:\[\]]+", clean_addr):
        return clean_addr
    return ""


def connect_running_l4d2(server_addr: str, restore_window: bool = False) -> Tuple[bool, str]:
    """Send `connect <server_addr>` to a running left4dead2.exe via WM_COPYDATA."""
    clean_addr = _sanitize_connect_addr(server_addr)
    if not clean_addr:
        return False, "invalid_addr"
    return send_l4d2_client_command(f"connect {clean_addr}", timeout_ms=1500, restore_window=restore_window)


def reload_running_l4d2_addons(
    connect_addr: str = "",
    connect_delay: float = 0.0,
    restore_window: bool = False,
    disconnect_first: bool = False,
    disconnect_delay: float = 0.7,
) -> Tuple[bool, str]:
    """
    Hot-reload addonlist.txt inside a running left4dead2.exe by dispatching
    `update_addon_paths; mission_reload` (the exact two non-cheat commands executed
    by L4D2's Add-ons -> Done button). Optionally disconnects first and triggers
    `connect <addr>` after reload.

    Important engine detail (verified in engine.dll @ UpdateAddonPaths_f):
    `update_addon_paths` checks `cl.m_nSignonState >= SIGNONSTATE_CONNECTED (2)` and
    silently returns without remounting VPKs while connected to a server or mid-transition.
    When `disconnect_first=True`, we send `disconnect` first and wait for HostState
    shutdown to drop `m_nSignonState` to 0 before running `update_addon_paths; mission_reload`,
    and only then send `connect <addr>`.
    """
    clean_addr = _sanitize_connect_addr(connect_addr)
    if clean_addr and (disconnect_first or connect_delay > 0):
        if disconnect_first:
            ok, reason = send_l4d2_client_command("disconnect", timeout_ms=3000, restore_window=False)
            if not ok:
                return ok, reason
            time.sleep(min(2.0, max(0.05, float(disconnect_delay))))

        ok, reason = send_l4d2_client_command("update_addon_paths; mission_reload", timeout_ms=5000, restore_window=False)
        if not ok:
            return ok, reason
        if connect_delay > 0:
            time.sleep(min(2.5, max(0.05, float(connect_delay))))
        # Use a larger timeout here because mounting large multi-part VPKs inside
        # update_addon_paths can temporarily block L4D2's main thread for 1-4 seconds.
        return send_l4d2_client_command(f"connect {clean_addr}", timeout_ms=6000, restore_window=restore_window)

    cmd = "update_addon_paths; mission_reload"
    if clean_addr:
        cmd = f"{cmd}; connect {clean_addr}"
    return send_l4d2_client_command(cmd, timeout_ms=2500, restore_window=bool(restore_window and clean_addr))


def commit_client_states(
    left4dead2_dir: str | Path,
    state_updates: Dict[str, bool],
    library_root: str = "",
    server_left4dead2_dir: str = "",
    hot_reload: bool = True,
    skip_if_unchanged: bool = False,
) -> dict:
    """
    Apply {rel_key: enabled_bool} updates to addonlist.txt (preserving untouched entries),
    optionally hot-reload a running left4dead2.exe via WM_COPYDATA,
    then return a fresh scan + conflict analysis.
    """
    l4d2_dir = Path(str(left4dead2_dir or "").strip())
    if not (l4d2_dir / "addons").is_dir():
        return {"ok": False, "error_key": "client_bad_dir"}

    cur = scan_client_addons(l4d2_dir, library_root=library_root, server_left4dead2_dir=server_left4dead2_dir)
    if not cur.get("ok"):
        return cur

    upd_lower = {str(k).replace("/", "\\").lower(): bool(v) for k, v in (state_updates or {}).items()}
    entries: List[Tuple[str, bool]] = []
    changed_count = 0
    for it in cur["items"]:
        rk = it["rel_key"]
        rk_l = rk.lower()
        old_en = bool(it["enabled"])
        en = upd_lower.get(rk_l, old_en)
        if en != old_en:
            changed_count += 1
        entries.append((rk, en))

    addons_changed = changed_count > 0
    if skip_if_unchanged and not addons_changed:
        cur["applied_enabled"] = sum(1 for _, e in entries if e)
        cur["applied_disabled"] = len(entries) - cur["applied_enabled"]
        cur["changed_count"] = 0
        cur["addons_changed"] = False
        cur["hot_reloaded"] = False
        cur["hot_reload_reason"] = "unchanged"
        return cur

    write_addonlist(l4d2_dir, entries)
    hot_ok, hot_reason = (False, "skipped")
    if hot_reload:
        hot_ok, hot_reason = reload_running_l4d2_addons()

    res = scan_client_addons(l4d2_dir, library_root=library_root, server_left4dead2_dir=server_left4dead2_dir)
    res["applied_enabled"] = sum(1 for _, e in entries if e)
    res["applied_disabled"] = len(entries) - res["applied_enabled"]
    res["changed_count"] = changed_count
    res["addons_changed"] = addons_changed
    res["hot_reloaded"] = hot_ok
    res["hot_reload_reason"] = hot_reason
    return res


# =========================================================================
# Preset Profiles CRUD
# =========================================================================

def load_presets() -> List[dict]:
    if not CLIENT_PRESETS_PATH.is_file():
        return []
    try:
        data = json.loads(CLIENT_PRESETS_PATH.read_text(encoding="utf-8"))
        if isinstance(data, list):
            return [p for p in data if isinstance(p, dict) and p.get("id") and p.get("name")]
    except Exception:
        pass
    return []


def _write_presets(presets: List[dict]) -> None:
    CLIENT_PRESETS_PATH.write_text(json.dumps(presets, ensure_ascii=False, indent=2), encoding="utf-8")


def save_preset(name: str, enabled_keys: List[str], preset_id: str = "") -> dict:
    clean_name = str(name or "").strip()[:60]
    if not clean_name:
        return {"ok": False, "error_key": "preset_name_empty"}
    clean_keys = sorted({str(k).replace("/", "\\") for k in (enabled_keys or []) if str(k).strip()})
    presets = load_presets()
    now = int(time.time())

    target = None
    if preset_id:
        target = next((p for p in presets if p["id"] == preset_id), None)
    if target is None:
        target = next((p for p in presets if p["name"].lower() == clean_name.lower()), None)

    if target is not None:
        target["name"] = clean_name
        target["enabled_keys"] = clean_keys
        target["updated_at"] = now
        saved_id = target["id"]
    else:
        saved_id = f"preset_{now}_{len(presets) + 1}"
        presets.append({
            "id": saved_id,
            "name": clean_name,
            "enabled_keys": clean_keys,
            "created_at": now,
            "updated_at": now,
        })

    _write_presets(presets)
    return {"ok": True, "preset_id": saved_id, "presets": presets}


def delete_preset(preset_id: str) -> dict:
    presets = [p for p in load_presets() if p.get("id") != str(preset_id)]
    _write_presets(presets)
    return {"ok": True, "presets": presets}


def apply_preset(
    left4dead2_dir: str | Path,
    preset_id: str,
    library_root: str = "",
    server_left4dead2_dir: str = "",
) -> dict:
    presets = load_presets()
    preset = next((p for p in presets if p.get("id") == str(preset_id)), None)
    if preset is None:
        return {"ok": False, "error_key": "preset_not_found"}

    cur = scan_client_addons(left4dead2_dir, library_root=library_root, server_left4dead2_dir=server_left4dead2_dir)
    if not cur.get("ok"):
        return cur

    wanted_lower = {str(k).replace("/", "\\").lower() for k in (preset.get("enabled_keys") or [])}
    present_lower = {it["rel_key"].lower() for it in cur["items"]}
    missing_count = len(wanted_lower - present_lower)

    updates = {it["rel_key"]: (it["rel_key"].lower() in wanted_lower) for it in cur["items"]}
    res = commit_client_states(
        left4dead2_dir,
        updates,
        library_root=library_root,
        server_left4dead2_dir=server_left4dead2_dir,
    )
    res["preset_name"] = preset["name"]
    res["missing_count"] = missing_count
    return res


# =========================================================================
# UDP A2S_INFO Server Query & Campaign-Group Auto-Matching
# =========================================================================

def _get_local_ipv4_candidates() -> List[str]:
    """Return local non-loopback IPv4 addresses (primary route first) for Windows SRCDS loopback fallback."""
    ips: List[str] = []
    # Primary LAN IPv4 via routing table (no packets sent)
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("8.8.8.8", 80))
            primary = s.getsockname()[0]
            if primary and not primary.startswith("127.") and primary not in ips:
                ips.append(primary)
        finally:
            s.close()
    except OSError:
        pass
    # Additional local adapter IPv4 addresses
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
    except OSError:
        pass
    return ips


def _detect_local_srcds_udp_ports() -> List[int]:
    """Best-effort detection of UDP ports currently bound by local srcds.exe (for helpful error hints)."""
    try:
        import subprocess
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        ps = (
            "$pids = @(Get-Process -Name srcds -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id); "
            "if ($pids.Count -gt 0) { "
            "Get-NetUDPEndpoint -ErrorAction SilentlyContinue | "
            "Where-Object { $pids -contains $_.OwningProcess -and $_.LocalPort -ge 27000 -and $_.LocalPort -le 27999 } | "
            "Select-Object -ExpandProperty LocalPort -Unique }"
        )
        res = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps],
            capture_output=True,
            text=True,
            timeout=2.5,
            creationflags=flags,
        )
        ports: List[int] = []
        for line in (res.stdout or "").splitlines():
            s = line.strip()
            if s.isdigit():
                ports.append(int(s))
        return sorted(set(ports))
    except Exception:
        return []


def query_a2s_info(server_addr: str, timeout: float = 2.5) -> Tuple[bool, str, str]:
    """
    Query a Source Engine server via UDP A2S_INFO (handles 4-byte S2C_CHALLENGE 0x41).
    When host is 127.0.0.1 / localhost, also probes local LAN IPv4 addresses in parallel
    because Windows SRCDS (-ip 0.0.0.0) drops/ignores loopback A2S queries on 127.0.0.1.
    Returns (ok, server_name, current_map_lower_or_error).
    """
    host = str(server_addr or "").strip()
    if not host:
        return False, "", "Empty server address"
    port = 27015
    if ":" in host:
        h, p = host.rsplit(":", 1)
        host = h.strip()
        try:
            port = int(p.strip())
        except ValueError:
            return False, "", "Invalid port"

    is_loopback = host.lower() in ("127.0.0.1", "localhost", "::1")
    targets: List[str] = [host]
    if is_loopback:
        for lan_ip in _get_local_ipv4_candidates():
            if lan_ip not in targets:
                targets.append(lan_ip)

    req_base = b"\xff\xff\xff\xffTSource Engine Query\x00"
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.settimeout(timeout)
    # Disable WinSock ICMP Port Unreachable WSAECONNRESET on multi-target UDP sockets
    try:
        sock.ioctl(0x9800000C, struct.pack("<I", 0))
    except Exception:
        pass
    try:
        sent_any = False
        last_send_err = ""
        for t_host in targets:
            try:
                sock.sendto(req_base, (t_host, port))
                sent_any = True
            except OSError as exc:
                last_send_err = str(exc)

        if not sent_any:
            return False, "", last_send_err or "Failed to send A2S query"

        deadline = time.monotonic() + timeout
        challenged_addrs: set[Tuple[str, int]] = set()
        while True:
            rem = deadline - time.monotonic()
            if rem <= 0:
                break
            sock.settimeout(rem)
            try:
                data, peer = sock.recvfrom(4096)
            except socket.timeout:
                break
            except ConnectionResetError:
                continue

            if len(data) >= 9 and data[0:5] == b"\xff\xff\xff\xff\x41":
                if peer not in challenged_addrs:
                    challenged_addrs.add(peer)
                    challenge = data[5:9]
                    sock.sendto(req_base + challenge, peer)
                continue

            if len(data) >= 7 and data[0:5] == b"\xff\xff\xff\xff\x49":
                pos = 6  # skip 4-byte header + 'I' + protocol byte
                srv_name, pos = _read_cstring(data, pos)
                map_name, pos = _read_cstring(data, pos)
                return True, srv_name, map_name.strip().lower()

        if is_loopback:
            srcds_ports = _detect_local_srcds_udp_ports()
            other_ports = [p for p in srcds_ports if p != port]
            if other_ports:
                ports_str = ", ".join(str(p) for p in other_ports)
                return False, "", f"timed out (检测到本机 srcds 监听端口: {ports_str})"
        return False, "", "timed out"
    except Exception as exc:
        return False, "", str(exc)
    finally:
        sock.close()


def sync_client_with_a2s(
    left4dead2_dir: str | Path,
    server_addr: str,
    keep_mods: bool = True,
    library_root: str = "",
    server_left4dead2_dir: str = "",
    hot_reload: bool = True,
    skip_if_unchanged: bool = False,
    query_timeout: float = 2.5,
    prefetched_info: Optional[Tuple[str, str]] = None,
) -> dict:
    """
    Query server map via A2S_INFO, match against multi-part campaign groups,
    enable ALL VPKs of matched campaign(s), disable other campaigns, and preserve Mods if keep_mods.
    """
    if prefetched_info is not None:
        srv_name, map_or_err = prefetched_info
    else:
        ok, srv_name, map_or_err = query_a2s_info(server_addr, timeout=query_timeout)
        if not ok:
            return {"ok": False, "a2s_error": map_or_err, "server_addr": server_addr}

    cur = scan_client_addons(left4dead2_dir, library_root=library_root, server_left4dead2_dir=server_left4dead2_dir)
    if not cur.get("ok"):
        return cur

    matched_groups = [g for g in cur["groups"] if map_or_err in g.get("maps", [])]
    matched_rel_keys: set[str] = set()
    for g in matched_groups:
        for rk in g.get("rel_keys", []):
            matched_rel_keys.add(rk.lower())

    updates: Dict[str, bool] = {}
    for it in cur["items"]:
        rk_l = it["rel_key"].lower()
        if it["is_campaign"]:
            updates[it["rel_key"]] = rk_l in matched_rel_keys
        else:
            updates[it["rel_key"]] = True if keep_mods else bool(it["enabled"])

    res = commit_client_states(
        left4dead2_dir,
        updates,
        library_root=library_root,
        server_left4dead2_dir=server_left4dead2_dir,
        hot_reload=hot_reload,
        skip_if_unchanged=skip_if_unchanged,
    )
    res["server_name"] = srv_name
    res["map_name"] = map_or_err
    res["matched_titles"] = [g["title"] for g in matched_groups]
    res["matched_vpk_count"] = len(matched_rel_keys)
    return res
