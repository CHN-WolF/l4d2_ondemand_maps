# -*- coding: utf-8 -*-
"""
Shared I/O, Windows DPAPI, File Locking, URL Validation, and AddonList Helpers.
Zero third-party dependencies.
"""

from __future__ import annotations

import base64
import ctypes
from ctypes import wintypes
import json
import os
import re
import shutil
import tempfile
import threading
import time
import urllib.parse
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Dict, Iterable, Iterator, List, Tuple

STEAMID64_BASE = 76561197960265728
L4D2_APPID = "550"
VPK_MAGIC = 0x55AA1234
VPK_MAGIC_BYTES = b"\x34\x12\xaa\x55"
MAX_VPK_TREE_BYTES = 64 * 1024 * 1024

FILE_ATTRIBUTE_REPARSE_POINT = 0x0400
INVALID_FILE_ATTRIBUTES = 0xFFFFFFFF
_CRYPTPROTECT_UI_FORBIDDEN = 0x01

_PATH_LOCKS_GUARD = threading.Lock()
_PATH_LOCKS: Dict[str, threading.Lock] = {}
ADDONLIST_LOCK = threading.Lock()

if os.name == "nt":
    import msvcrt

    _KERNEL32 = ctypes.WinDLL("kernel32", use_last_error=True)
    _KERNEL32.GetFileAttributesW.argtypes = [wintypes.LPCWSTR]
    _KERNEL32.GetFileAttributesW.restype = ctypes.c_uint32
    _KERNEL32.LocalFree.argtypes = [wintypes.HLOCAL]
    _KERNEL32.LocalFree.restype = wintypes.HLOCAL

    _CRYPT32 = ctypes.WinDLL("crypt32", use_last_error=True)

    class _DATA_BLOB(ctypes.Structure):
        _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_byte))]

    _CRYPT32.CryptProtectData.argtypes = [
        ctypes.POINTER(_DATA_BLOB),
        wintypes.LPCWSTR,
        ctypes.POINTER(_DATA_BLOB),
        ctypes.c_void_p,
        ctypes.c_void_p,
        wintypes.DWORD,
        ctypes.POINTER(_DATA_BLOB),
    ]
    _CRYPT32.CryptProtectData.restype = wintypes.BOOL
    _CRYPT32.CryptUnprotectData.argtypes = [
        ctypes.POINTER(_DATA_BLOB),
        ctypes.POINTER(wintypes.LPWSTR),
        ctypes.POINTER(_DATA_BLOB),
        ctypes.c_void_p,
        ctypes.c_void_p,
        wintypes.DWORD,
        ctypes.POINTER(_DATA_BLOB),
    ]
    _CRYPT32.CryptUnprotectData.restype = wintypes.BOOL
else:
    msvcrt = None  # type: ignore[assignment]
    _KERNEL32 = None
    _CRYPT32 = None


def get_path_lock(path: Path | str) -> threading.Lock:
    """Return a process-wide threading.Lock keyed by normalized path."""
    key = os.path.normcase(os.path.abspath(str(path)))
    with _PATH_LOCKS_GUARD:
        lk = _PATH_LOCKS.get(key)
        if lk is None:
            lk = threading.Lock()
            _PATH_LOCKS[key] = lk
        return lk


@contextmanager
def interprocess_file_lock(lock_path: Path, timeout: float = 5.0) -> Iterator[None]:
    """Cross-process + intra-process advisory lock using msvcrt.locking on Windows."""
    tlock = get_path_lock(lock_path)
    with tlock:
        lock_path.parent.mkdir(parents=True, exist_ok=True)
        fh = open(lock_path, "a+b")
        locked = False
        try:
            if os.name == "nt" and msvcrt is not None:
                deadline = time.monotonic() + max(0.2, timeout)
                while True:
                    try:
                        fh.seek(0)
                        msvcrt.locking(fh.fileno(), msvcrt.LK_NBLCK, 1)
                        locked = True
                        break
                    except OSError:
                        if time.monotonic() >= deadline:
                            break
                        time.sleep(0.02)
            yield
        finally:
            if locked and os.name == "nt" and msvcrt is not None:
                try:
                    fh.seek(0)
                    msvcrt.locking(fh.fileno(), msvcrt.LK_UNLCK, 1)
                except OSError:
                    pass
            fh.close()


def atomic_write_text(
    path: Path,
    content: str,
    *,
    encoding: str = "utf-8",
    newline: str | None = None,
    fsync: bool = True,
) -> None:
    """Atomically write text to a file via unique temp file in same directory + os.replace."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=str(path.parent), prefix=f".{path.name}.", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding=encoding, newline=newline) as f:
            f.write(content)
            f.flush()
            if fsync:
                try:
                    os.fsync(f.fileno())
                except OSError:
                    pass
        for attempt in range(6):
            try:
                os.replace(tmp_name, path)
                return
            except PermissionError:
                if attempt == 5:
                    raise
                time.sleep(0.03 * (attempt + 1))
    finally:
        if os.path.exists(tmp_name):
            try:
                os.unlink(tmp_name)
            except OSError:
                pass


def atomic_write_json(path: Path, data: Any, *, indent: int | None = 2) -> None:
    """Serialize JSON and write atomically under a per-path lock."""
    payload = json.dumps(data, ensure_ascii=False, indent=indent)
    if indent is not None:
        payload += "\n"
    with get_path_lock(path):
        atomic_write_text(path, payload, encoding="utf-8", newline="\n")


def safe_load_json(path: Path, default: Any, *, backup_corrupt: bool = False) -> Any:
    """Load JSON matching type(default); optionally preserve corrupt file before returning default."""
    if not path.is_file():
        return default
    try:
        raw = path.read_text(encoding="utf-8")
        data = json.loads(raw)
        if isinstance(data, type(default)):
            return data
    except Exception:
        if backup_corrupt:
            try:
                bak = path.with_suffix(path.suffix + ".corrupt")
                if not bak.exists():
                    shutil.copy2(path, bak)
            except OSError:
                pass
    return default


def decode_text_bytes(raw: bytes) -> str:
    """Decode Valve/Windows text files safely across UTF-16, UTF-8, GB18030, and Latin-1."""
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16", errors="replace")
    if raw.startswith(b"\xef\xbb\xbf"):
        return raw.decode("utf-8-sig", errors="replace")
    for enc in ("utf-8", "gb18030"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("latin-1")


def is_reparse_point(path: Path) -> bool:
    """Check if path is a Windows NTFS reparse point (junction/symlink) safely with unsigned uint32."""
    if not os.path.lexists(path):
        return False
    if _KERNEL32 is not None:
        attrs = _KERNEL32.GetFileAttributesW(str(path))
        return attrs != INVALID_FILE_ATTRIBUTES and bool(attrs & FILE_ATTRIBUTE_REPARSE_POINT)
    return os.path.islink(path)


def validate_http_url(url: str) -> str:
    """Ensure URL is a valid http(s) URL with a non-empty hostname (blocks file://, ftp://, etc.)."""
    u = str(url or "").strip()
    parsed = urllib.parse.urlparse(u)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.hostname:
        raise ValueError(f"Unsupported or invalid HTTP(S) URL: {u!r}")
    return u


def dpapi_protect(raw: bytes) -> bytes:
    """Encrypt bytes for the current Windows user via DPAPI (raises OSError on failure)."""
    if os.name != "nt" or _CRYPT32 is None or _KERNEL32 is None:
        return raw
    if not raw:
        return b""
    buf = (ctypes.c_byte * len(raw)).from_buffer_copy(raw)
    in_blob = _DATA_BLOB(len(raw), buf)
    out_blob = _DATA_BLOB()
    ctypes.set_last_error(0)
    if not _CRYPT32.CryptProtectData(
        ctypes.byref(in_blob),
        None,
        None,
        None,
        None,
        _CRYPTPROTECT_UI_FORBIDDEN,
        ctypes.byref(out_blob),
    ):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        return ctypes.string_at(out_blob.pbData, out_blob.cbData)
    finally:
        _KERNEL32.LocalFree(out_blob.pbData)


def dpapi_unprotect(enc: bytes) -> bytes:
    """Decrypt bytes protected by dpapi_protect (raises OSError on failure)."""
    if os.name != "nt" or _CRYPT32 is None or _KERNEL32 is None:
        return enc
    if not enc:
        return b""
    buf = (ctypes.c_byte * len(enc)).from_buffer_copy(enc)
    in_blob = _DATA_BLOB(len(enc), buf)
    out_blob = _DATA_BLOB()
    ctypes.set_last_error(0)
    if not _CRYPT32.CryptUnprotectData(
        ctypes.byref(in_blob),
        None,
        None,
        None,
        None,
        _CRYPTPROTECT_UI_FORBIDDEN,
        ctypes.byref(out_blob),
    ):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        return ctypes.string_at(out_blob.pbData, out_blob.cbData)
    finally:
        _KERNEL32.LocalFree(out_blob.pbData)


def dpapi_protect_b64(text: str) -> str:
    return base64.b64encode(dpapi_protect(text.encode("utf-8"))).decode("ascii")


def dpapi_unprotect_b64(b64_text: str) -> str:
    return dpapi_unprotect(base64.b64decode(b64_text.encode("ascii"))).decode("utf-8")


_ADDONLIST_LINE_RE = re.compile(r'^\s*"([^"]+)"\s+"([01])"(?:\s*(//.*)?)?$')


def _is_valid_addonlist_key(rel_key: str) -> bool:
    return bool(rel_key) and not any(ch in rel_key for ch in ('"', "\r", "\n", "\x00"))


def parse_addonlist_entries(addonlist_path: Path) -> Dict[str, str]:
    """Read left4dead2/addonlist.txt into {normalized_rel_key_lower: '0'|'1'}."""
    result: Dict[str, str] = {}
    if not addonlist_path.is_file():
        return result
    try:
        text = decode_text_bytes(addonlist_path.read_bytes())
    except OSError:
        return result
    for line in text.splitlines():
        m = _ADDONLIST_LINE_RE.match(line)
        if m:
            key = m.group(1).replace("\\\\", "\\").replace("/", "\\").lower()
            result[key] = m.group(2)
    return result


def write_addonlist_preserving(
    left4dead2_dir: Path,
    entries: List[Tuple[str, bool]],
    *,
    managed_keys_lower: Iterable[str] | None = None,
) -> Path:
    """
    Atomically write left4dead2/addonlist.txt with CRLF line endings while preserving
    untouched/non-scanned entries (e.g., unpacked directory mods, nested VPKs, unmounted items).
    """
    addonlist_path = left4dead2_dir / "addonlist.txt"
    bak_path = left4dead2_dir / "addonlist.txt.bak"

    clean_entries: List[Tuple[str, bool]] = []
    entry_map: Dict[str, Tuple[str, bool]] = {}
    for rk, en in entries:
        norm = str(rk).replace("/", "\\").strip()
        if not _is_valid_addonlist_key(norm):
            continue
        norm_l = norm.lower()
        if norm_l not in entry_map:
            entry_map[norm_l] = (norm, bool(en))
            clean_entries.append((norm, bool(en)))

    managed_l = set(entry_map.keys())
    if managed_keys_lower is not None:
        managed_l.update(str(k).replace("/", "\\").lower() for k in managed_keys_lower)

    with ADDONLIST_LOCK:
        preserved_entries: List[Tuple[str, bool]] = []
        if addonlist_path.is_file():
            if not bak_path.is_file():
                try:
                    shutil.copy2(addonlist_path, bak_path)
                except OSError:
                    pass
            try:
                old_text = decode_text_bytes(addonlist_path.read_bytes())
                for line in old_text.splitlines():
                    m = _ADDONLIST_LINE_RE.match(line)
                    if not m:
                        continue
                    old_key = m.group(1).replace("\\\\", "\\").replace("/", "\\").strip()
                    old_l = old_key.lower()
                    if old_l not in managed_l and _is_valid_addonlist_key(old_key):
                        preserved_entries.append((old_key, m.group(2) == "1"))
                        managed_l.add(old_l)
            except OSError:
                pass

        lines = ['"AddonList"', "{"]
        for rel_key, enabled in clean_entries + preserved_entries:
            val = "1" if enabled else "0"
            lines.append(f'\t"{rel_key}"\t\t"{val}"')
        lines.append("}")
        content = "\n".join(lines) + "\n"
        atomic_write_text(addonlist_path, content, encoding="utf-8", newline="\r\n")
    return addonlist_path


def prune_addonlist_keys(left4dead2_dir: Path | None, keys_to_prune: Iterable[str]) -> int:
    """Remove specified VPK rel_keys or workshop IDs from addonlist.txt atomically, preserving other entries."""
    if left4dead2_dir is None:
        return 0
    addonlist_path = left4dead2_dir / "addonlist.txt"
    targets: set[str] = set()
    for raw in keys_to_prune:
        s = str(raw or "").strip().replace("/", "\\").lower()
        if not s:
            continue
        if s.startswith("local:"):
            s = s[6:].strip()
        if s.endswith(".vpk"):
            targets.add(s)
        else:
            targets.add(f"{s}.vpk")
            targets.add(f"workshop\\{s}.vpk")
    if not targets:
        return 0

    with ADDONLIST_LOCK:
        if not addonlist_path.is_file():
            return 0
        try:
            text = decode_text_bytes(addonlist_path.read_bytes())
        except OSError:
            return 0
        old_lines = text.splitlines()
        new_lines: List[str] = []
        removed = 0
        for line in old_lines:
            m = _ADDONLIST_LINE_RE.match(line)
            if m and m.group(1).replace("\\\\", "\\").replace("/", "\\").lower() in targets:
                removed += 1
                continue
            new_lines.append(line)
        if removed > 0:
            bak_path = left4dead2_dir / "addonlist.txt.bak"
            if not bak_path.is_file():
                try:
                    shutil.copy2(addonlist_path, bak_path)
                except OSError:
                    pass
            atomic_write_text(addonlist_path, "\n".join(new_lines) + "\n", encoding="utf-8", newline="\r\n")
        return removed
