# -*- coding: utf-8 -*-
"""
PyWebView Desktop Application for L4D2 On-Demand Map Library & Steam Workshop Manager.
Features Quiet Luxury dual themes (Warm Alabaster / Obsidian Studio), bilingual UI,
custom frameless titlebar, native folder dialogs, real-time subprocess log streaming,
and in-app frosted modals.
"""

from __future__ import annotations

import base64
from concurrent.futures import ThreadPoolExecutor
import ctypes
from ctypes import wintypes
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser
from pathlib import Path

import webview

TOOLS_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = TOOLS_DIR.parent
UI_DIR = TOOLS_DIR / "ui"
CONFIG_PATH = TOOLS_DIR / "config.json"
UI_CONFIG_PATH = TOOLS_DIR / "ui_config.json"
SYNC_SCRIPT = TOOLS_DIR / "sync_workshop_maps.py"

if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))
from common_io import (  # noqa: E402
    L4D2_APPID,
    atomic_write_json,
    prune_addonlist_keys,
    safe_load_json,
)
import client_addon_manager as client_mgr  # noqa: E402
import rcon_client as rcon_mod  # noqa: E402
import steam_auth  # noqa: E402
import sync_workshop_maps as sync_mod  # noqa: E402


def _parse_launch_mode() -> str | None:
    argv = sys.argv[1:]
    for i, tok in enumerate(argv):
        if tok == "--mode" and i + 1 < len(argv):
            val = argv[i + 1].strip().lower()
            return "client" if val == "client" else "server"
        if tok.startswith("--mode="):
            val = tok.split("=", 1)[1].strip().lower()
            return "client" if val == "client" else "server"
        if tok == "--client":
            return "client"
    return None


class _POINT(ctypes.Structure):
    _fields_ = [("x", ctypes.c_long), ("y", ctypes.c_long)]


class _RECT(ctypes.Structure):
    _fields_ = [
        ("left", ctypes.c_long),
        ("top", ctypes.c_long),
        ("right", ctypes.c_long),
        ("bottom", ctypes.c_long),
    ]


class _MONITORINFO(ctypes.Structure):
    _fields_ = [
        ("cbSize", wintypes.DWORD),
        ("rcMonitor", _RECT),
        ("rcWork", _RECT),
        ("dwFlags", wintypes.DWORD),
    ]


if os.name == "nt":
    _USER32 = ctypes.WinDLL("user32", use_last_error=True)
    _KERNEL32 = ctypes.WinDLL("kernel32", use_last_error=True)
    _SHELL32 = ctypes.WinDLL("shell32", use_last_error=True)

    _USER32.SetWindowPos.argtypes = [
        ctypes.c_void_p, ctypes.c_void_p,
        ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_uint,
    ]
    _USER32.SetWindowPos.restype = ctypes.c_bool
    _USER32.GetCursorPos.argtypes = [ctypes.POINTER(_POINT)]
    _USER32.GetCursorPos.restype = ctypes.c_bool
    _USER32.GetWindowRect.argtypes = [ctypes.c_void_p, ctypes.POINTER(_RECT)]
    _USER32.GetWindowRect.restype = ctypes.c_bool
    _USER32.IsZoomed.argtypes = [ctypes.c_void_p]
    _USER32.IsZoomed.restype = ctypes.c_bool
    _USER32.GetAsyncKeyState.argtypes = [ctypes.c_int]
    _USER32.GetAsyncKeyState.restype = ctypes.c_short
    _USER32.GetSystemMetrics.argtypes = [ctypes.c_int]
    _USER32.GetSystemMetrics.restype = ctypes.c_int
    _USER32.MonitorFromPoint.argtypes = [_POINT, wintypes.DWORD]
    _USER32.MonitorFromPoint.restype = ctypes.c_void_p
    _USER32.GetMonitorInfoW.argtypes = [ctypes.c_void_p, ctypes.POINTER(_MONITORINFO)]
    _USER32.GetMonitorInfoW.restype = ctypes.c_bool
    _USER32.SystemParametersInfoW.argtypes = [wintypes.UINT, wintypes.UINT, ctypes.c_void_p, wintypes.UINT]
    _USER32.SystemParametersInfoW.restype = ctypes.c_bool
    _SHELL32.ShellExecuteW.argtypes = [
        wintypes.HWND, wintypes.LPCWSTR, wintypes.LPCWSTR,
        wintypes.LPCWSTR, wintypes.LPCWSTR, ctypes.c_int,
    ]
    _SHELL32.ShellExecuteW.restype = ctypes.c_void_p
else:
    _USER32 = None
    _KERNEL32 = None
    _SHELL32 = None


_DRAG_SEQ = 0
_DRAG_LOCK = threading.Lock()


def _get_window_hwnd(win: webview.Window | None) -> int:
    """Safely obtain 64-bit Win32 HWND from a PyWebView Window."""
    if win is None:
        return 0
    native = getattr(win, "native", None)
    if native is not None:
        handle = getattr(native, "Handle", None)
        if handle is not None:
            try:
                return int(handle.ToInt64())
            except Exception:
                try:
                    return int(handle.ToInt32())
                except Exception:
                    pass
    return 0


def _move_hwnd_phys(hwnd: int, x: int, y: int) -> bool:
    if _USER32 is None:
        return False
    # SWP_NOSIZE (0x0001) | SWP_NOZORDER (0x0004) | SWP_NOACTIVATE (0x0010)
    return bool(_USER32.SetWindowPos(ctypes.c_void_p(hwnd), None, int(x), int(y), 0, 0, 0x0015))


def _monitor_work_top(pt: _POINT) -> int | None:
    if _USER32 is None:
        return None
    try:
        hmon = _USER32.MonitorFromPoint(pt, 2)  # MONITOR_DEFAULTTONEAREST
        if hmon:
            mi = _MONITORINFO()
            mi.cbSize = ctypes.sizeof(_MONITORINFO)
            if _USER32.GetMonitorInfoW(hmon, ctypes.byref(mi)):
                return int(mi.rcWork.top)
    except Exception:
        pass
    return None


def _start_native_drag(win: webview.Window | None) -> bool:
    """
    250Hz Win32 physical-pixel window drag loop.
    Immune to WebView2 cross-process mouse capture, FormBorderStyle.None,
    first-launch focus quirks, and mixed-DPI scaling drift.
    """
    global _DRAG_SEQ
    if _USER32 is None:
        return False
    hwnd = _get_window_hwnd(win)
    if not hwnd or win is None:
        return False

    pt0 = _POINT()
    rc0 = _RECT()
    if not _USER32.GetCursorPos(ctypes.byref(pt0)) or not _USER32.GetWindowRect(ctypes.c_void_p(hwnd), ctypes.byref(rc0)):
        return False

    with _DRAG_LOCK:
        _DRAG_SEQ += 1
        my_seq = _DRAG_SEQ

    swapped = bool(_USER32.GetSystemMetrics(23))  # SM_SWAPBUTTON
    vk_primary = 0x02 if swapped else 0x01
    ctrl = get_controller()

    def drag_worker() -> None:
        start_x, start_y = pt0.x, pt0.y
        base_x, base_y = rc0.left, rc0.top
        win_w = max(1, rc0.right - rc0.left)
        was_max = bool(_USER32.IsZoomed(ctypes.c_void_p(hwnd)) or ctrl.is_maximized)
        ratio_x = min(0.85, max(0.15, (start_x - rc0.left) / float(win_w)))
        moved = False
        last_x, last_y = base_x, base_y
        pt = _POINT()

        while True:
            if _DRAG_SEQ != my_seq or ctrl.window is None:
                return
            if not (_USER32.GetAsyncKeyState(vk_primary) & 0x8000):
                return
            if not _USER32.GetCursorPos(ctypes.byref(pt)):
                return

            dx = pt.x - start_x
            dy = pt.y - start_y

            if not moved:
                if abs(dx) < 3 and abs(dy) < 3:
                    time.sleep(0.004)
                    continue
                moved = True
                if was_max:
                    try:
                        win.restore()
                        ctrl.is_maximized = False
                        ctrl.push_event("win_state", {"maximized": False})
                    except Exception:
                        pass
                    time.sleep(0.02)
                    rc_now = _RECT()
                    if _USER32.GetWindowRect(ctypes.c_void_p(hwnd), ctypes.byref(rc_now)):
                        restored_w = max(200, rc_now.right - rc_now.left)
                        base_x = int(pt.x - restored_w * ratio_x)
                        work_top = _monitor_work_top(pt)
                        raw_y = int(pt.y - 22)
                        base_y = max(work_top, raw_y) if work_top is not None else raw_y
                        start_x, start_y = pt.x, pt.y
                        dx, dy = 0, 0

            nx = base_x + dx
            ny = base_y + dy
            if nx != last_x or ny != last_y:
                _move_hwnd_phys(hwnd, nx, ny)
                last_x, last_y = nx, ny

            time.sleep(0.004)

    threading.Thread(target=drag_worker, daemon=True).start()
    return True


def _calc_initial_window_bounds(default_w: int = 1280, default_h: int = 920) -> tuple[int, int, int | None, int | None]:
    """Compute comfortable logical window size and centered position within primary work area."""
    if _USER32 is None:
        return default_w, default_h, None, None
    try:
        rc = _RECT()
        if _USER32.SystemParametersInfoW(0x0030, 0, ctypes.byref(rc), 0):
            work_w = max(800, rc.right - rc.left)
            work_h = max(600, rc.bottom - rc.top)
            dpi = 96
            try:
                dpi = _USER32.GetDpiForSystem()
            except Exception:
                pass
            scale = max(1.0, dpi / 96.0)
            log_work_w = work_w / scale
            log_work_h = work_h / scale
            w = min(default_w, max(960, int(log_work_w * 0.94)))
            h = min(default_h, max(660, int(log_work_h * 0.93)))
            x = int(rc.left / scale + max(0, (log_work_w - w) / 2))
            y = int(rc.top / scale + max(0, (log_work_h - h) / 2))
            return w, h, x, y
    except Exception:
        pass
    return default_w, default_h, None, None


def _enable_hidpi() -> None:
    if _USER32 is None:
        return
    try:
        _USER32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    except Exception:
        try:
            ctypes.WinDLL("shcore", use_last_error=True).SetProcessDpiAwareness(2)
        except Exception:
            try:
                _USER32.SetProcessDPIAware()
            except Exception:
                pass


def _default_lang() -> str:
    if _KERNEL32 is None:
        return "zh"
    try:
        lang_id = _KERNEL32.GetUserDefaultUILanguage()
        return "zh" if (lang_id & 0xFF) == 0x04 else "en"
    except Exception:
        return "zh"


def _load_json_dict(path: Path) -> dict:
    return safe_load_json(path, {}, backup_corrupt=True)


def _resolve_console_python(cfg: dict) -> str:
    """Resolve python.exe (prefer current interpreter over potentially stale cfg['python_exe'])."""
    candidates = [sys.executable, str(cfg.get("python_exe") or "")]
    for raw in candidates:
        if not raw:
            continue
        try:
            p = Path(raw)
            if not p.is_file():
                continue
            if p.name.lower() == "pythonw.exe":
                py_console = p.with_name("python.exe")
                if py_console.is_file():
                    return str(py_console)
            return str(p)
        except OSError:
            continue
    return sys.executable


def _qr_matrix_to_data_uri(url: str) -> str:
    """Render QR boolean matrix as crisp SVG data URI (sharp on any DPI)."""
    mat = steam_auth.make_qr_matrix(url)
    n = len(mat)
    quiet = 3
    dim = n + quiet * 2
    rects: list[str] = []
    for r in range(n):
        c = 0
        while c < n:
            if mat[r][c]:
                start = c
                while c < n and mat[r][c]:
                    c += 1
                rects.append(f'<rect x="{start + quiet}" y="{r + quiet}" width="{c - start}" height="1"/>')
            else:
                c += 1
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {dim} {dim}" shape-rendering="crispEdges">'
        f'<rect width="100%" height="100%" fill="#FFFFFF"/>'
        f'<g fill="#1C1B19">{"".join(rects)}</g>'
        f"</svg>"
    )
    b64 = base64.b64encode(svg.encode("utf-8")).decode("ascii")
    return f"data:image/svg+xml;base64,{b64}"


class _BackendController:
    """Internal non-serialized state & worker controller (never exposed directly to pywebview bridge)."""

    def __init__(self) -> None:
        self.window: webview.Window | None = None
        self.cfg: dict = _load_json_dict(CONFIG_PATH)
        self.ui_cfg: dict = _load_json_dict(UI_CONFIG_PATH)
        cli_mode = _parse_launch_mode()
        saved_mode = str(self.ui_cfg.get("app_mode") or "server").lower()
        if saved_mode not in ("server", "client"):
            saved_mode = "server"
        self.app_mode: str = cli_mode if cli_mode is not None else saved_mode
        self.ui_cfg["app_mode"] = self.app_mode
        self.client_cfg: dict = client_mgr.load_client_config()
        if "theme" not in self.ui_cfg:
            self.ui_cfg["theme"] = "light"
        if "lang" not in self.ui_cfg:
            self.ui_cfg["lang"] = _default_lang()
        if "log_collapsed" not in self.ui_cfg:
            self.ui_cfg["log_collapsed"] = False

        cfg_dirty = False
        # Smart first-run initialization for server_reuse_client:
        # - Dedicated server without installed client -> False (pure server mode)
        # - Co-located PC with Steam L4D2 client detected -> True (zero duplicate downloads)
        has_explicit_reuse = "server_reuse_client" in self.cfg
        existing_client = str(self.cfg.get("client_left4dead2_dir") or "").strip()
        if not has_explicit_reuse:
            if existing_client:
                self.cfg["server_reuse_client"] = True
                cfg_dirty = True
            else:
                detected = client_mgr.detect_client_l4d2_dir()
                if detected:
                    cp = Path(detected)
                    self.cfg["client_left4dead2_dir"] = str(cp)
                    self.cfg["client_root"] = str(cp.parent) if cp.name.lower() == "left4dead2" else str(cp)
                    self.cfg["server_reuse_client"] = True
                else:
                    self.cfg["server_reuse_client"] = False
                cfg_dirty = True
        elif not existing_client and (self.app_mode == "client" or bool(self.cfg.get("server_reuse_client"))):
            detected = client_mgr.detect_client_l4d2_dir()
            if detected:
                cp = Path(detected)
                self.cfg["client_left4dead2_dir"] = str(cp)
                self.cfg["client_root"] = str(cp.parent) if cp.name.lower() == "left4dead2" else str(cp)
                cfg_dirty = True

        # Ensure python_exe is recorded using console python.exe if available
        resolved_py = _resolve_console_python(self.cfg)
        if self.cfg.get("python_exe") != resolved_py:
            self.cfg["python_exe"] = resolved_py
            cfg_dirty = True
        if cfg_dirty:
            self.write_cfg()

        self.proc: subprocess.Popen | None = None
        self.running: bool = False
        self.stop_requested: bool = False
        self.is_maximized: bool = False
        self.last_installed_srv: str = ""
        self.last_a2s_key: tuple[str, str, bool] | None = None
        self.pending_kind: str = ""
        self.qr_cancel_event = threading.Event()
        self.lock = threading.Lock()
        self.runtime_sub_added: dict[str, set[str]] = {}
        self.runtime_sub_removed: dict[str, set[str]] = {}
        self.bg_pool = ThreadPoolExecutor(max_workers=6, thread_name_prefix="ondemand_bg")
        self.rcon_store = rcon_mod.RconConfigStore()
        self.rcon_client = rcon_mod.SourceRconClient()
        self.rcon_tailer = rcon_mod.LocalLogTailer(on_lines=self._on_rcon_log_lines)
        self.rcon_tail_sm: bool = False
        self.rcon_tail_con: bool = False
        self.rcon_connect_seq: int = 0
        self.rcon_status_busy: bool = False
        if self.app_mode != "client" and str(self.cfg.get("left4dead2_dir") or "").strip():
            self.sync_server_helper(Path(str(self.cfg["left4dead2_dir"])))

    def is_server_reuse_client(self) -> bool:
        return bool(self.cfg.get("server_reuse_client", False))

    def write_cfg(self) -> None:
        with self.lock:
            snap = dict(self.cfg)
        atomic_write_json(CONFIG_PATH, snap, indent=2)

    def write_ui_cfg(self) -> None:
        with self.lock:
            snap = dict(self.ui_cfg)
        atomic_write_json(UI_CONFIG_PATH, snap, indent=2)

    def push_event(self, event_name: str, payload: dict) -> None:
        win = self.window
        if win is None:
            return
        try:
            js_evt = json.dumps(event_name, ensure_ascii=False)
            js_pay = json.dumps(payload, ensure_ascii=False)
        except Exception as exc:
            print(f"[gui.push_event serialize error for {event_name}]: {exc}", file=sys.stderr)
            return
        try:
            js = f"window.__onBackendEvent && window.__onBackendEvent({js_evt}, {js_pay})"
            win.evaluate_js(js)
        except Exception:
            pass

    def push_log(self, lines: list[str] | str) -> None:
        items = [lines] if isinstance(lines, str) else list(lines)
        if items:
            self.push_event("log", {"lines": items})

    def is_cold_mode(self) -> bool:
        lib_str = str(self.cfg.get("library_root") or "").strip()
        return bool(lib_str) and (Path(lib_str) / ".cold_mode_enabled").is_file()

    def get_merged_accounts(self) -> tuple[list[dict], str]:
        steam_path = sync_mod.find_steam_path(self.cfg)
        local_accs = sync_mod.list_steam_accounts(steam_path)
        saved_accs = steam_auth.load_saved_sessions()

        merged: list[dict] = []
        seen: set[str] = set()
        local_by_id = {str(a.get("account_id") or ""): a for a in local_accs if a.get("account_id")}
        for a in saved_accs:
            aid = str(a.get("account_id") or a.get("steamid64") or "")
            if aid and aid not in seen:
                seen.add(aid)
                local_ref = local_by_id.get(aid, {})
                persona = str(a.get("persona_name") or "")
                acc_name = str(a.get("account_name") or "")
                if (not persona or persona == acc_name) and local_ref.get("persona_name"):
                    persona = str(local_ref["persona_name"])
                merged.append({
                    "account_id": aid,
                    "steamid64": str(a.get("steamid64") or ""),
                    "account_name": acc_name,
                    "persona_name": persona or acc_name or aid,
                    "source": "qr",
                })
        for a in local_accs:
            aid = str(a.get("account_id") or "")
            if aid and aid not in seen:
                seen.add(aid)
                merged.append({
                    "account_id": aid,
                    "steamid64": str(a.get("steamid64") or ""),
                    "account_name": str(a.get("account_name") or ""),
                    "persona_name": str(a.get("persona_name") or ""),
                    "source": "local",
                })

        active_id = str(self.cfg.get("active_account_id") or "")
        if active_id and not any(x["account_id"] == active_id for x in merged):
            active_id = ""
        if not active_id and merged:
            active_id = merged[0]["account_id"]
        return merged, active_id

    def get_subscribed_wids(self, account_id: str, *, use_cloud: bool = False) -> list[str]:
        aid = str(account_id or "").strip()
        wids: set[str] = set()
        cloud_ok = False
        try:
            steam_path = sync_mod.find_steam_path(self.cfg)
            chosen, sub_ids = sync_mod.read_steam_subscriptions(steam_path, account_id=aid, prefer_cloud=use_cloud)
            if chosen and (not aid or str(chosen.get("account_id")) == aid):
                wids.update(str(x) for x in sub_ids)
                cloud_ok = bool(chosen.get("sub_source") == "cloud")
        except Exception:
            pass
        with self.lock:
            added_set = self.runtime_sub_added.get(aid)
            rem_set = self.runtime_sub_removed.get(aid)
            if use_cloud and cloud_ok:
                if added_set:
                    added_set.difference_update(wids)
                if rem_set:
                    rem_set.intersection_update(wids)
            if added_set:
                wids.update(added_set)
            if rem_set:
                wids.difference_update(rem_set)
        return sorted(wids)

    def _prune_addonlist_entries(self, client_l4d2: Path | None, deleted_keys: list[str]) -> int:
        """Remove deleted workshop/local VPK entries from client left4dead2/addonlist.txt atomically."""
        try:
            return prune_addonlist_keys(client_l4d2, deleted_keys)
        except Exception as exc:
            self.push_log(f"[警告] 清理 addonlist.txt 残留条目失败：{exc}")
            return 0

    def _cleanup_local_files(
        self,
        wids: list[str],
        *,
        skip_manual: bool = False,
        remove_manual_entries: bool = False,
        action_label: str = "删除",
    ) -> dict:
        """
        Delete locally downloaded VPK/preview/resume files, library links, metadata caches,
        and addonlist.txt entries for the given Workshop IDs.
        """
        with self.lock:
            if self.running:
                return {"ok": False, "error": "busy", "error_key": "busy", "deleted_wids": [], "failed_wids": list(wids or [])}

        clean_wids: list[str] = []
        local_vpk_targets: list[tuple[str, str]] = []
        seen_w: set[str] = set()
        for wid in wids or []:
            w = str(wid).strip()
            if not w or w in seen_w:
                continue
            if w.isdigit():
                seen_w.add(w)
                clean_wids.append(w)
            elif w.startswith("local:"):
                fname = w[6:].strip()
                if fname and Path(fname).name == fname and ":" not in fname and fname.lower().endswith(".vpk"):
                    seen_w.add(w)
                    local_vpk_targets.append((w, fname))

        removed_manual = 0
        if remove_manual_entries and clean_wids:
            removed_manual = steam_auth.remove_manual_workshop_ids(clean_wids)

        manual_set: set[str] = set()
        if skip_manual:
            raw_manual = steam_auth.get_manual_workshop_ids()
            manual_set = set(raw_manual)
            if raw_manual:
                try:
                    expanded, _ = sync_mod.expand_collections(raw_manual)
                    manual_set.update(str(x) for x in expanded)
                except Exception:
                    pass

        touch_client = (self.app_mode == "client") or self.is_server_reuse_client()
        touch_server = (self.app_mode == "server") or self.is_server_reuse_client()
        client_l4d2 = sync_mod.resolve_client_l4d2_dir(self.cfg) if touch_client else None
        client_addons_dir = (client_l4d2 / "addons") if client_l4d2 is not None else None
        client_ws_dir = (client_addons_dir / "workshop") if client_addons_dir is not None else None
        lib_str = str(self.cfg.get("library_root") or "").strip() if touch_server else ""
        lib_root = Path(lib_str) if lib_str else None
        ws_cache_dir = (lib_root / "_workshop_cache") if lib_root is not None else None
        manual_cache_dir = (lib_root / "_manual_cache") if lib_root is not None else None
        srv_cache_dir = (lib_root / "_srv_cache") if lib_root is not None else None
        meta_cache_path = (lib_root / "_meta_cache.json") if lib_root is not None else None

        srv_str = str(self.cfg.get("left4dead2_dir") or "").strip() if touch_server else ""
        srv_l4d2 = Path(srv_str) if srv_str else None
        srv_distinct = srv_l4d2 is not None and not sync_mod._paths_same_dir(srv_l4d2, client_l4d2)
        srv_addons_dir = (srv_l4d2 / "addons") if srv_distinct else None
        srv_ws_raw = (srv_addons_dir / "workshop") if srv_addons_dir is not None else None
        srv_ws_dir = (
            srv_ws_raw
            if (srv_ws_raw is not None and srv_ws_raw.is_dir() and not sync_mod.is_reparse_point(srv_ws_raw))
            else None
        )

        deleted_wids: list[str] = []
        failed_wids: list[str] = []
        kept_manual_wids: list[str] = []
        total_files = 0
        total_bytes = 0
        meta_dirty = False
        meta_cache: dict = safe_load_json(meta_cache_path, {}) if meta_cache_path is not None else {}

        def unlink_file(p: Path) -> tuple[bool, int, bool]:
            try:
                if not os.path.lexists(p):
                    return False, 0, False
                sz = 0
                if not p.is_symlink():
                    try:
                        sz = p.stat().st_size
                    except OSError:
                        sz = 0
                p.unlink()
                return True, sz, False
            except OSError as exc:
                self.push_log(f"[警告] 删除文件失败 ({p}): {exc}")
                return False, 0, True

        def unlink_library_links(target_names_lower: set[str]) -> tuple[int, bool]:
            if lib_root is None or not lib_root.is_dir():
                return 0, False
            removed_cnt = 0
            any_err = False
            for camp_dir in list(lib_root.iterdir()):
                if not camp_dir.is_dir() or camp_dir.name.startswith(("_", ".")):
                    continue
                removed_in_camp = False
                for entry in list(camp_dir.iterdir()):
                    match = entry.name.lower() in target_names_lower
                    if not match and entry.is_symlink():
                        try:
                            if Path(os.readlink(entry)).name.lower() in target_names_lower:
                                match = True
                        except OSError:
                            pass
                    if match:
                        ok, _, err = unlink_file(entry)
                        if ok:
                            removed_cnt += 1
                            removed_in_camp = True
                        elif err:
                            any_err = True
                if removed_in_camp:
                    try:
                        if not any(camp_dir.iterdir()):
                            camp_dir.rmdir()
                    except OSError:
                        pass
            return removed_cnt, any_err

        file_exts = (".vpk", ".jpg", ".png", ".vpk.part", ".vpk.part.meta")

        for w in clean_wids:
            if skip_manual and w in manual_set:
                kept_manual_wids.append(w)
                self.push_log(f"[保留] 工坊 {w} 属于手动添加列表，已保留本地文件不删除。")
                continue

            wid_files = 0
            wid_bytes = 0
            wid_failed = False

            for extra_dir in (client_ws_dir, client_addons_dir, ws_cache_dir, manual_cache_dir, srv_cache_dir, srv_addons_dir, srv_ws_dir):
                if extra_dir is not None and extra_dir.is_dir():
                    for ext in file_exts:
                        ok, sz, err = unlink_file(extra_dir / f"{w}{ext}")
                        if ok:
                            wid_files += 1
                            wid_bytes += sz
                        elif err:
                            wid_failed = True

            l_cnt, l_err = unlink_library_links({f"{w}.vpk", f"ws_{w}.vpk"})
            wid_files += l_cnt
            if l_err:
                wid_failed = True

            if wid_failed:
                failed_wids.append(w)
            else:
                if w in meta_cache:
                    meta_cache.pop(w, None)
                    meta_dirty = True
                deleted_wids.append(w)

            total_files += wid_files
            total_bytes += wid_bytes
            if wid_files > 0:
                mb = wid_bytes / 1048576.0
                self.push_log(f"[完成] 已{action_label}本地地图 {w}（清理 {wid_files} 个文件/链接，释放 {mb:.1f} MB）")

        for raw_id, fname in local_vpk_targets:
            wid_files = 0
            wid_bytes = 0
            wid_failed = False
            stem = Path(fname).stem
            sidecar_names = (fname, f"{stem}.jpg", f"{stem}.png")
            for extra_dir in (ws_cache_dir, manual_cache_dir, srv_cache_dir, srv_addons_dir, srv_ws_dir):
                if extra_dir is not None and extra_dir.is_dir():
                    for sname in sidecar_names:
                        ok, sz, err = unlink_file(extra_dir / sname)
                        if ok:
                            wid_files += 1
                            wid_bytes += sz
                        elif err:
                            wid_failed = True
            l_cnt, l_err = unlink_library_links({fname.lower()})
            wid_files += l_cnt
            if l_err:
                wid_failed = True
            if wid_failed:
                failed_wids.append(raw_id)
            else:
                deleted_wids.append(raw_id)
            total_files += wid_files
            total_bytes += wid_bytes
            if wid_files > 0:
                mb = wid_bytes / 1048576.0
                self.push_log(f"[完成] 已{action_label}本地手动 VPK {fname}（清理 {wid_files} 个文件/链接，释放 {mb:.1f} MB）")

        if meta_dirty and meta_cache_path is not None:
            try:
                atomic_write_json(meta_cache_path, meta_cache, indent=2)
            except Exception:
                pass

        # Prune deleted wids from client_meta_cache.json
        if deleted_wids and client_mgr.CLIENT_META_CACHE_PATH.is_file():
            try:
                cm = safe_load_json(client_mgr.CLIENT_META_CACHE_PATH, {})
                if cm:
                    cm_changed = False
                    for w in deleted_wids:
                        if w in cm:
                            cm.pop(w, None)
                            cm_changed = True
                    if cm_changed:
                        atomic_write_json(client_mgr.CLIENT_META_CACHE_PATH, cm, indent=2)
            except Exception:
                pass

        # Prune deleted wids from client addonlist.txt
        if deleted_wids and client_l4d2 is not None:
            self._prune_addonlist_entries(client_l4d2, deleted_wids)

        return {
            "ok": len(failed_wids) == 0,
            "deleted_wids": deleted_wids,
            "failed_wids": failed_wids,
            "kept_manual_wids": kept_manual_wids,
            "removed_manual": removed_manual,
            "deleted_files": total_files,
            "freed_bytes": total_bytes,
        }

    def cleanup_unsubscribed_files(self, wids: list[str]) -> dict:
        """
        Delete locally downloaded VPK/preview files and library links for unsubscribed items,
        strictly skipping any item present in manual workshop_sources.txt (including collections).
        """
        return self._cleanup_local_files(
            wids,
            skip_manual=True,
            remove_manual_entries=False,
            action_label="自动删除取消订阅的",
        )

    def delete_local_items(self, wids: list[str]) -> dict:
        return self._cleanup_local_files(
            wids,
            skip_manual=False,
            remove_manual_entries=True,
            action_label="删除",
        )

    def delete_client_vpk_files(self, rel_keys: list[str]) -> dict:
        """
        Safely delete standalone local VPK files inside client left4dead2/addons/ by rel_key,
        pruning matching entries from addonlist.txt (without following final symlinks).
        """
        with self.lock:
            if self.running:
                return {"ok": False, "error": "busy", "error_key": "busy", "deleted_files": 0, "freed_bytes": 0, "failed_keys": list(rel_keys or [])}
        client_l4d2 = sync_mod.resolve_client_l4d2_dir(self.cfg)
        if client_l4d2 is None or not (client_l4d2 / "addons").is_dir():
            return {"ok": False, "deleted_files": 0, "freed_bytes": 0, "failed_keys": list(rel_keys or [])}
        addons_root = (client_l4d2 / "addons").resolve()
        deleted_keys: list[str] = []
        failed_keys: list[str] = []
        total_files = 0
        total_bytes = 0
        for raw_rk in (rel_keys or []):
            rk = str(raw_rk or "").strip().replace("/", "\\")
            rel_p = Path(rk)
            if not rk or rel_p.is_absolute() or ".." in rel_p.parts or ":" in rk or rel_p.suffix.lower() != ".vpk":
                if rk:
                    failed_keys.append(rk)
                continue
            try:
                parent_resolved = (addons_root / rel_p.parent).resolve()
                parent_resolved.relative_to(addons_root)
                target = parent_resolved / rel_p.name
            except Exception:
                failed_keys.append(rk)
                continue
            if target.is_dir() and not target.is_symlink():
                failed_keys.append(rk)
                continue
            if not os.path.lexists(target):
                deleted_keys.append(rk)
                continue
            try:
                sz = target.stat().st_size if not target.is_symlink() else 0
                target.unlink()
                total_files += 1
                total_bytes += sz
                if target.parent.name.lower() == "workshop":
                    for ext in (".jpg", ".png"):
                        sib = target.with_suffix(ext)
                        if sib.is_file() and not sib.is_symlink():
                            try:
                                total_bytes += sib.stat().st_size
                                sib.unlink()
                                total_files += 1
                            except OSError:
                                pass
                deleted_keys.append(rk)
                self.push_log(f"[完成] 已删除客户端本地文件：{rk}（释放 {sz / 1048576.0:.1f} MB）")
            except OSError as exc:
                self.push_log(f"[警告] 删除本地文件失败 ({rk}): {exc}")
                failed_keys.append(rk)

        if deleted_keys:
            with self.lock:
                self.last_a2s_key = None
            self._prune_addonlist_entries(client_l4d2, deleted_keys)

        return {
            "ok": len(failed_keys) == 0,
            "deleted_keys": deleted_keys,
            "failed_keys": failed_keys,
            "deleted_files": total_files,
            "freed_bytes": total_bytes,
        }

    def sync_server_helper(self, srv_l4d2_dir: Path) -> bool:
        """Keep <server_root>/ondemand_tools/junction_helper.py & config.json synced for server startup scripts."""
        if not srv_l4d2_dir.is_dir():
            return False
        if srv_l4d2_dir.name.lower() != "left4dead2" and not (srv_l4d2_dir / "gameinfo.txt").is_file():
            return False
        srv_root = srv_l4d2_dir.parent if srv_l4d2_dir.name.lower() == "left4dead2" else srv_l4d2_dir
        if not srv_root.is_dir():
            return False
        dst_tools = srv_root / "ondemand_tools"
        try:
            if dst_tools.resolve() == TOOLS_DIR.resolve():
                return True
        except Exception:
            pass
        src_helper = TOOLS_DIR / "junction_helper.py"
        if not src_helper.is_file():
            return False
        try:
            dst_tools.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src_helper, dst_tools / "junction_helper.py")
            with self.lock:
                lib_val = str(self.cfg.get("library_root") or "")
            helper_cfg = {
                "server_root": str(srv_root),
                "left4dead2_dir": str(srv_l4d2_dir),
                "library_root": lib_val,
            }
            atomic_write_json(dst_tools / "config.json", helper_cfg, indent=2)
            return True
        except Exception as exc:
            self.push_log(f"[警告] 同步服务端守护脚本失败：{exc}")
            return False

    def auto_install_addons(self, srv_l4d2_dir: Path) -> int:
        src_addons = PROJECT_ROOT / "addons"
        if not src_addons.is_dir() or not srv_l4d2_dir.is_dir():
            return 0
        if srv_l4d2_dir.name.lower() != "left4dead2" and not (srv_l4d2_dir / "gameinfo.txt").is_file():
            return 0
        self.sync_server_helper(srv_l4d2_dir)
        norm_key = str(srv_l4d2_dir.resolve()).lower()
        dst_smx = srv_l4d2_dir / "addons" / "sourcemod" / "plugins" / "l4d2_ondemand_maps.smx"
        if self.last_installed_srv == norm_key and dst_smx.is_file():
            return 0
        try:
            copied = 0
            dst_addons = srv_l4d2_dir / "addons"
            for item in src_addons.rglob("*"):
                if item.is_file():
                    rel = item.relative_to(src_addons)
                    target = dst_addons / rel
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(item, target)
                    copied += 1
            self.last_installed_srv = norm_key
            self.push_log(f"[插件] 已自动将 addons 与守护脚本安装/更新到服务端目录：{srv_l4d2_dir}（共复制 {copied} 个插件文件）")
            return copied
        except Exception as exc:
            self.push_log(f"[警告] 自动安装 addons 到服务端目录失败：{exc}")
            return 0

    def save_paths(self, srv: str, client: str, lib: str, steamcmd: str, server_reuse_client=None) -> dict:
        srv_str = (srv or "").strip()
        client_str = (client or "").strip()
        lib_str = (lib or "").strip()
        steamcmd_str = (steamcmd or "").strip()
        addons_copied = 0
        srv_l4d2_target: Path | None = None

        with self.lock:
            if server_reuse_client is not None:
                self.cfg["server_reuse_client"] = bool(server_reuse_client)

            if self.app_mode != "client":
                if lib_str:
                    self.cfg["library_root"] = lib_str
                else:
                    self.cfg.pop("library_root", None)
                if srv_str:
                    p = Path(srv_str)
                    if (p / "left4dead2" / "addons").is_dir() or (p / "left4dead2" / "gameinfo.txt").is_file():
                        p = p / "left4dead2"
                    self.cfg["left4dead2_dir"] = str(p)
                    self.cfg["server_root"] = str(p.parent) if p.name.lower() == "left4dead2" else str(p)
                    srv_l4d2_target = p
                else:
                    self.cfg.pop("left4dead2_dir", None)
                    self.cfg.pop("server_root", None)

            if self.app_mode == "client" or self.is_server_reuse_client():
                if client_str:
                    cp = Path(client_str)
                    if (cp / "left4dead2" / "addons").is_dir() or (cp / "left4dead2" / "gameinfo.txt").is_file():
                        cp = cp / "left4dead2"
                    self.cfg["client_left4dead2_dir"] = str(cp)
                    self.cfg["client_root"] = str(cp.parent) if cp.name.lower() == "left4dead2" else str(cp)
                else:
                    self.cfg.pop("client_left4dead2_dir", None)
                    self.cfg.pop("client_root", None)

            if steamcmd_str:
                sp = Path(steamcmd_str)
                if sp.is_dir() and (sp / "steamcmd.exe").is_file():
                    sp = sp / "steamcmd.exe"
                self.cfg["steamcmd_exe"] = str(sp)
            else:
                self.cfg.pop("steamcmd_exe", None)

            self.cfg["python_exe"] = _resolve_console_python(self.cfg)
            self.last_a2s_key = None

        self.write_cfg()
        if srv_l4d2_target is not None:
            addons_copied = self.auto_install_addons(srv_l4d2_target)
            if addons_copied == 0:
                self.sync_server_helper(srv_l4d2_target)

        accounts, active_id = self.get_merged_accounts()
        return {
            "ok": True,
            "cfg": dict(self.cfg),
            "server_reuse_client": self.is_server_reuse_client(),
            "cold_mode": self.is_cold_mode(),
            "accounts": accounts,
            "active_account_id": active_id,
            "addons_copied": addons_copied,
        }

    def run_sync_task(
        self,
        extra_args: list[str],
        kind: str,
        *,
        pending_json_path: Path | None = None,
        cleanup_paths: list[Path] | None = None,
    ) -> dict:
        with self.lock:
            if self.running:
                for cp in cleanup_paths or []:
                    cp.unlink(missing_ok=True)
                if pending_json_path is not None:
                    pending_json_path.unlink(missing_ok=True)
                return {"ok": False, "error": "busy"}
            self.running = True
            self.stop_requested = False
            self.pending_kind = kind
            py_exe = _resolve_console_python(self.cfg)
            task_mode = self.app_mode
            task_reuse = self.is_server_reuse_client()

        final_args = list(extra_args)
        if task_mode == "server" and not task_reuse and "--no-client-reuse" not in final_args:
            final_args.append("--no-client-reuse")
        elif task_mode == "client" and "--client-only" not in final_args:
            final_args.append("--client-only")
        cmd = [py_exe, "-u", str(SYNC_SCRIPT), *final_args]
        self.push_event("task_state", {
            "running": True,
            "cold_mode": self.is_cold_mode(),
            "task_mode": task_mode,
            "server_reuse_client": task_reuse,
        })
        self.push_log(f"> {' '.join(cmd)}")

        def worker() -> None:
            rc = 0
            was_stopped = False
            proc: subprocess.Popen | None = None
            try:
                env = os.environ.copy()
                env["PYTHONIOENCODING"] = "utf-8"
                env["ONDEMAND_GUI_PROGRESS"] = "1"
                proc = subprocess.Popen(
                    cmd,
                    cwd=str(TOOLS_DIR),
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    bufsize=1,
                    env=env,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                )
                with self.lock:
                    if self.stop_requested:
                        try:
                            proc.terminate()
                        except Exception:
                            pass
                    else:
                        self.proc = proc

                if proc.stdout is not None:
                    batch: list[str] = []
                    last_flush = time.monotonic()
                    prog_prefix = getattr(sync_mod, "PROGRESS_PREFIX", "@@PROGRESS@@")
                    for line in proc.stdout:
                        stripped = line.rstrip("\r\n")
                        if stripped.startswith(prog_prefix):
                            if batch:
                                self.push_log(batch)
                                batch = []
                                last_flush = time.monotonic()
                            try:
                                prog_data = json.loads(stripped[len(prog_prefix):])
                                if isinstance(prog_data, dict):
                                    prog_data["task_mode"] = task_mode
                                    prog_data["server_reuse_client"] = task_reuse
                                    self.push_event("download_progress", prog_data)
                            except Exception:
                                pass
                            continue
                        batch.append(stripped)
                        now = time.monotonic()
                        if len(batch) >= 24 or (now - last_flush) >= 0.05:
                            self.push_log(batch)
                            batch = []
                            last_flush = now
                    if batch:
                        self.push_log(batch)
                rc = proc.wait()
            except Exception as exc:
                rc = -1
                self.push_log(f"[ERROR] {exc}")
            finally:
                if proc is not None:
                    if proc.stdout is not None:
                        try:
                            proc.stdout.close()
                        except OSError:
                            pass
                    if proc.poll() is None:
                        try:
                            proc.kill()
                            proc.wait(timeout=2)
                        except Exception:
                            pass

                with self.lock:
                    was_stopped = self.stop_requested
                    self.proc = None
                    self.running = False
                    finished_kind = self.pending_kind
                    self.pending_kind = ""

                if not was_stopped and rc == 0 and finished_kind == "check_subs" and pending_json_path is not None:
                    if pending_json_path.is_file():
                        try:
                            data = json.loads(pending_json_path.read_text(encoding="utf-8"))
                            self.push_event("subscriptions", {
                                "items": data.get("items", []),
                                "subscribed_wids": data.get("subscribed_wids"),
                                "scan_mode": task_mode,
                                "server_reuse_client": task_reuse,
                            })
                        except Exception as exc:
                            self.push_log(f"[WARN] Failed to parse subscriptions JSON: {exc}")

                if pending_json_path is not None:
                    pending_json_path.unlink(missing_ok=True)
                for cp in cleanup_paths or []:
                    cp.unlink(missing_ok=True)

                self.push_event("task_done", {
                    "rc": rc,
                    "was_stopped": was_stopped,
                    "kind": finished_kind,
                    "cold_mode": self.is_cold_mode(),
                    "task_mode": task_mode,
                    "server_reuse_client": task_reuse,
                })

        threading.Thread(target=worker, daemon=True).start()
        return {"ok": True}

    def stop_task(self) -> None:
        with self.lock:
            self.stop_requested = True
            proc = self.proc
            self.proc = None
        if proc is not None and proc.poll() is None:
            try:
                subprocess.run(
                    ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=5,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                )
            except Exception:
                try:
                    proc.terminate()
                except Exception:
                    pass

    # ------------------------------------------------------------------
    # RCON Server Console & Local Log Tailing
    # ------------------------------------------------------------------

    def _get_local_l4d2_dir(self) -> Path | None:
        raw = str(self.cfg.get("left4dead2_dir") or "").strip()
        if not raw:
            return None
        p = Path(raw)
        return p if p.is_dir() else None

    def _on_rcon_log_lines(self, entries: list[dict]) -> None:
        if entries:
            self.push_event("rcon_log", {"entries": entries})

    def cleanup_rcon(self) -> None:
        with self.lock:
            self.rcon_connect_seq += 1
            self.rcon_tail_sm = False
            self.rcon_tail_con = False
        try:
            self.rcon_tailer.stop()
        except Exception:
            pass
        try:
            self.rcon_client.disconnect()
        except Exception:
            pass

    def get_rcon_initial_state(self) -> dict:
        pub = self.rcon_store.get_public_state()
        l4d2_dir = self._get_local_l4d2_dir()
        pub["connected"] = self.rcon_client.is_connected
        pub["session"] = self.rcon_client.get_state_snapshot()
        pub["has_local_server"] = l4d2_dir is not None
        pub["tail_sm"] = self.rcon_tail_sm
        pub["tail_con"] = self.rcon_tail_con
        return pub

    def _rcon_fetch_status_payload(self) -> dict:
        status_raw = self.rcon_client.execute("status")
        status_parsed = rcon_mod.parse_l4d2_status(status_raw)
        od_parsed = {
            "available": False,
            "campaign_count": 0,
            "current_map": "",
            "mounted_key": "",
            "helper_online": False,
            "cold_mode": False,
        }
        try:
            od_raw = self.rcon_client.execute("sm_od_status", allow_reconnect=False)
            od_parsed = rcon_mod.parse_ondemand_status(od_raw)
        except rcon_mod.RconConnectionError:
            raise
        except Exception:
            pass
        return {
            "ok": True,
            "status": status_parsed,
            "ondemand": od_parsed,
            "ts": time.time(),
        }

    def rcon_connect(self, params: dict) -> dict:
        p = params if isinstance(params, dict) else {}
        addr = str(p.get("addr") or "").strip()
        profile_id = str(p.get("profile_id") or "").strip()
        try:
            if addr:
                host, port = rcon_mod.parse_host_port(addr, default_port=27015)
            else:
                host = str(p.get("host") or "").strip()
                port = int(p.get("port") or 27015)
                if not host or not (1 <= port <= 65535):
                    raise ValueError("Invalid host or port")
        except Exception as exc:
            return {"ok": False, "error": f"invalid_address: {exc}"}

        password = str(p.get("password") or "")
        if not password and profile_id:
            saved = self.rcon_store.get_profile_with_password(profile_id)
            if saved:
                password = str(saved.get("password") or "")
        if not password:
            return {"ok": False, "error": "empty_password"}

        is_local = host.lower() in ("127.0.0.1", "localhost", "::1")
        tail_sm = bool(p.get("tail_sm", is_local))
        tail_con = bool(p.get("tail_con", False))

        with self.lock:
            self.rcon_connect_seq += 1
            seq = self.rcon_connect_seq

        self.push_event("rcon_state", {
            "status": "connecting",
            "connected": False,
            "address": rcon_mod.format_host_port(host, port),
            "profile_id": profile_id,
        })

        def _worker() -> None:
            try:
                snap = self.rcon_client.connect(host, port, password, timeout=5.0, profile_id=profile_id)
            except rcon_mod.RconAuthError as exc:
                with self.lock:
                    stale = seq != self.rcon_connect_seq
                if stale:
                    return
                self.push_event("rcon_state", {
                    "status": "auth_failed",
                    "connected": False,
                    "error": str(exc),
                    "address": rcon_mod.format_host_port(host, port),
                    "session": self.rcon_client.get_state_snapshot(),
                })
                return
            except Exception as exc:
                with self.lock:
                    stale = seq != self.rcon_connect_seq
                if stale:
                    return
                self.push_event("rcon_state", {
                    "status": "error",
                    "connected": False,
                    "error": str(exc),
                    "address": rcon_mod.format_host_port(host, port),
                    "session": self.rcon_client.get_state_snapshot(),
                })
                return

            with self.lock:
                stale = seq != self.rcon_connect_seq
            if stale:
                self.rcon_client.disconnect()
                return

            l4d2_dir = self._get_local_l4d2_dir()
            active_tail_sm = bool(is_local and l4d2_dir and tail_sm)
            active_tail_con = bool(is_local and l4d2_dir and tail_con)
            with self.lock:
                self.rcon_tail_sm = active_tail_sm
                self.rcon_tail_con = active_tail_con
            self.rcon_tailer.update_options(l4d2_dir, tail_sm=active_tail_sm, tail_con=active_tail_con)

            self.push_event("rcon_state", {
                "status": "connected",
                "connected": True,
                "address": snap.get("address", ""),
                "session": snap,
                "tail_sm": active_tail_sm,
                "tail_con": active_tail_con,
            })

            try:
                status_payload = self._rcon_fetch_status_payload()
                self.push_event("rcon_status", status_payload)
            except Exception as exc:
                self.push_event("rcon_status", {"ok": False, "error": str(exc)})

        self.bg_pool.submit(_worker)
        return {"ok": True, "connecting": True}

    def rcon_disconnect(self) -> dict:
        with self.lock:
            self.rcon_connect_seq += 1
            self.rcon_tail_sm = False
            self.rcon_tail_con = False
        self.rcon_tailer.stop()
        snap = self.rcon_client.disconnect()
        self.push_event("rcon_state", {
            "status": "disconnected",
            "connected": False,
            "session": snap,
            "tail_sm": False,
            "tail_con": False,
        })
        return {"ok": True, "session": snap}

    def _run_rcon_command_async(
        self,
        cmd: str,
        *,
        history: list[str] | None = None,
        source_action: str = "",
        refresh_delay: float = 0.0,
    ) -> None:
        def _worker() -> None:
            t0 = time.perf_counter()
            try:
                output = self.rcon_client.execute(cmd)
                elapsed_ms = int((time.perf_counter() - t0) * 1000)
                payload: dict = {
                    "ok": True,
                    "command": cmd,
                    "output": output,
                    "elapsed_ms": elapsed_ms,
                    "source_action": source_action,
                }
                if history is not None:
                    payload["history"] = history
                self.push_event("rcon_output", payload)

                if refresh_delay > 0 and self.rcon_client.is_connected:
                    time.sleep(refresh_delay)
                    if self.rcon_client.is_connected:
                        try:
                            st = self._rcon_fetch_status_payload()
                            self.push_event("rcon_status", st)
                        except Exception:
                            pass
            except rcon_mod.RconAuthError as exc:
                self.push_event("rcon_output", {
                    "ok": False,
                    "command": cmd,
                    "error": str(exc),
                    "source_action": source_action,
                })
                self.push_event("rcon_state", {
                    "status": "auth_failed",
                    "connected": False,
                    "error": str(exc),
                    "session": self.rcon_client.get_state_snapshot(),
                })
            except rcon_mod.RconConnectionError as exc:
                self.push_event("rcon_output", {
                    "ok": False,
                    "command": cmd,
                    "error": str(exc),
                    "source_action": source_action,
                })
                self.push_event("rcon_state", {
                    "status": "disconnected",
                    "connected": False,
                    "error": str(exc),
                    "session": self.rcon_client.get_state_snapshot(),
                })
            except Exception as exc:
                self.push_event("rcon_output", {
                    "ok": False,
                    "command": cmd,
                    "error": str(exc),
                    "source_action": source_action,
                })

        self.bg_pool.submit(_worker)

    def rcon_exec(self, command: str) -> dict:
        cmd = str(command or "").strip()
        if not cmd:
            return {"ok": False, "error": "empty_command"}
        if any(ch in cmd for ch in ("\r", "\n", "\x00")):
            return {"ok": False, "error": "invalid_command_chars"}
        if not self.rcon_client.is_connected:
            return {"ok": False, "error": "not_connected"}
        hist = self.rcon_store.append_history(cmd)
        self._run_rcon_command_async(cmd, history=hist)
        return {"ok": True, "command": cmd, "history": hist}

    def rcon_quick_action(self, action: str, params: dict | None = None) -> dict:
        if not self.rcon_client.is_connected:
            return {"ok": False, "error": "not_connected"}
        try:
            cmd = rcon_mod.build_quick_command(action, params)
        except ValueError as exc:
            return {"ok": False, "error": str(exc)}

        act = str(action or "").strip().lower()
        key = str((params or {}).get("key") or "").strip()
        delay = 0.0
        if act == "change_map":
            delay = 1.4
        elif act in ("kick", "ban", "reload_plugin") or (
            act == "preset" and key in ("sm_od_reload", "sm_od_unload", "sm_od_unload_force", "reload_od_plugin", "exec_server_cfg")
        ):
            delay = 0.45

        self._run_rcon_command_async(cmd, source_action=act, refresh_delay=delay)
        return {"ok": True, "command": cmd}

    def rcon_refresh_status(self) -> dict:
        if not self.rcon_client.is_connected:
            return {"ok": False, "error": "not_connected"}
        with self.lock:
            if self.rcon_status_busy:
                return {"ok": True, "skipped": True}
            self.rcon_status_busy = True

        def _worker() -> None:
            try:
                payload = self._rcon_fetch_status_payload()
                self.push_event("rcon_status", payload)
            except rcon_mod.RconConnectionError as exc:
                self.push_event("rcon_status", {"ok": False, "error": str(exc)})
                self.push_event("rcon_state", {
                    "status": "disconnected",
                    "connected": False,
                    "error": str(exc),
                    "session": self.rcon_client.get_state_snapshot(),
                })
            except Exception as exc:
                self.push_event("rcon_status", {"ok": False, "error": str(exc)})
            finally:
                with self.lock:
                    self.rcon_status_busy = False

        self.bg_pool.submit(_worker)
        return {"ok": True}

    def rcon_toggle_log_tail(self, tail_sm: bool, tail_con: bool) -> dict:
        l4d2_dir = self._get_local_l4d2_dir()
        if not l4d2_dir and (tail_sm or tail_con):
            return {"ok": False, "error": "no_local_server_dir", "tail_sm": False, "tail_con": False}
        sm_on = bool(l4d2_dir and tail_sm)
        con_on = bool(l4d2_dir and tail_con)
        with self.lock:
            self.rcon_tail_sm = sm_on
            self.rcon_tail_con = con_on
        self.rcon_tailer.update_options(l4d2_dir, tail_sm=sm_on, tail_con=con_on)
        return {"ok": True, "tail_sm": sm_on, "tail_con": con_on, "has_local_server": l4d2_dir is not None}

    def rcon_detect_local(self) -> dict:
        return rcon_mod.detect_local_server_rcon(self._get_local_l4d2_dir())

    def rcon_setup_local_password(self, password: str) -> dict:
        l4d2_dir = self._get_local_l4d2_dir()
        if not l4d2_dir:
            return {"ok": False, "error": "no_local_server_dir"}
        try:
            res = rcon_mod.set_local_server_rcon_password(l4d2_dir, password)
            return res
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def rcon_get_map_catalog(self) -> dict:
        cat = rcon_mod.load_map_catalog(self._get_local_l4d2_dir())
        return {"ok": True, **cat}


_CTRL: _BackendController | None = None
_CTRL_INIT_LOCK = threading.Lock()


def get_controller() -> _BackendController:
    global _CTRL
    if _CTRL is None:
        with _CTRL_INIT_LOCK:
            if _CTRL is None:
                _CTRL = _BackendController()
    return _CTRL


def _build_window_title(ctrl: _BackendController) -> str:
    is_zh = ctrl.ui_cfg.get("lang") == "zh"
    if ctrl.app_mode == "client":
        return "L4D2 创意工坊与地图管理 · 客户端" if is_zh else "L4D2 Workshop & Map Manager · Client"
    return "L4D2 创意工坊与地图管理 · 服务端" if is_zh else "L4D2 Workshop & Map Manager · Server"


def _safe_int(val, default: int = 0) -> int:
    try:
        return int(val)
    except (TypeError, ValueError):
        return default


class OnDemandApi:
    """Clean JS-API bridge exposed to PyWebView frontend (public methods only)."""

    def _ctrl(self) -> _BackendController:
        return get_controller()

    def get_initial_state(self) -> dict:
        ctrl = self._ctrl()
        accounts, active_id = ctrl.get_merged_accounts()
        manual_wids = list(steam_auth.get_manual_workshop_ids()) if hasattr(steam_auth, "get_manual_workshop_ids") else []
        return {
            "app_mode": ctrl.app_mode,
            "cfg": dict(ctrl.cfg),
            "server_reuse_client": ctrl.is_server_reuse_client(),
            "ui_cfg": dict(ctrl.ui_cfg),
            "client_cfg": dict(ctrl.client_cfg),
            "download_mode": sync_mod.normalize_download_mode(ctrl.cfg.get("download_mode", "http")),
            "download_threads": sync_mod.clamp_download_threads(ctrl.cfg.get("download_threads", 16)),
            "presets": client_mgr.load_presets(),
            "accounts": accounts,
            "active_account_id": active_id,
            "cold_mode": ctrl.is_cold_mode(),
            "running": ctrl.running,
            "is_maximized": ctrl.is_maximized,
            "tag_groups": steam_auth.L4D2_TAG_GROUPS,
            "manual_wids": manual_wids,
            "subscribed_wids": ctrl.get_subscribed_wids(active_id),
            "rcon_state": ctrl.get_rcon_initial_state(),
        }

    def _update_window_title(self) -> None:
        ctrl = self._ctrl()
        win = ctrl.window
        if win is None or not hasattr(win, "set_title"):
            return
        try:
            win.set_title(_build_window_title(ctrl))
        except Exception:
            pass

    def set_app_mode(self, mode: str) -> dict:
        ctrl = self._ctrl()
        new_mode = "client" if str(mode).lower() == "client" else "server"
        with ctrl.lock:
            ctrl.app_mode = new_mode
            ctrl.ui_cfg["app_mode"] = new_mode
            srv_dir_str = str(ctrl.cfg.get("left4dead2_dir") or "").strip()
        ctrl.write_ui_cfg()
        if new_mode == "server" and srv_dir_str:
            ctrl.sync_server_helper(Path(srv_dir_str))
        self._update_window_title()
        return {"ok": True, "app_mode": new_mode, "cold_mode": ctrl.is_cold_mode()}

    def save_ui_prefs(self, theme: str, lang: str, log_collapsed: bool) -> dict:
        ctrl = self._ctrl()
        with ctrl.lock:
            ctrl.ui_cfg["theme"] = "dark" if theme == "dark" else "light"
            ctrl.ui_cfg["lang"] = "en" if lang == "en" else "zh"
            ctrl.ui_cfg["log_collapsed"] = bool(log_collapsed)
        ctrl.write_ui_cfg()
        self._update_window_title()
        return {"ok": True}

    def save_download_prefs(self, download_mode: str, download_threads: int) -> dict:
        ctrl = self._ctrl()
        mode = sync_mod.normalize_download_mode(download_mode)
        threads = sync_mod.clamp_download_threads(download_threads)
        with ctrl.lock:
            ctrl.cfg["download_mode"] = mode
            ctrl.cfg["download_threads"] = threads
        ctrl.write_cfg()
        return {"ok": True, "download_mode": mode, "download_threads": threads}

    def save_paths(self, srv: str, client: str, lib: str, steamcmd: str, server_reuse_client=None) -> dict:
        return self._ctrl().save_paths(srv, client, lib, steamcmd, server_reuse_client=server_reuse_client)

    def detect_client_dir(self) -> dict:
        detected = client_mgr.detect_client_l4d2_dir()
        if detected:
            return {"ok": True, "path": str(detected)}
        return {"ok": False, "path": ""}

    def browse_path(self, kind: str) -> dict:
        ctrl = self._ctrl()
        key_map = {
            "srv": "left4dead2_dir",
            "client": "client_left4dead2_dir",
            "lib": "library_root",
            "steamcmd": "steamcmd_exe",
        }
        if kind not in key_map:
            return {"cancelled": True, "error": "invalid_kind"}
        win = ctrl.window
        if win is None:
            return {"cancelled": True}

        cur = str(ctrl.cfg.get(key_map[kind], "") or "").strip()
        initial_dir = ""
        if cur:
            try:
                p = Path(cur)
                if p.is_dir():
                    initial_dir = str(p)
                elif p.parent.is_dir():
                    initial_dir = str(p.parent)
            except OSError:
                pass

        folder_type = getattr(getattr(webview, "FileDialog", None), "FOLDER", getattr(webview, "FOLDER_DIALOG", 20))
        res = win.create_file_dialog(folder_type, directory=initial_dir)
        if not res:
            return {"cancelled": True}

        chosen = str(res[0] if isinstance(res, (list, tuple)) else res).strip()
        if not chosen:
            return {"cancelled": True}

        srv = str(ctrl.cfg.get("left4dead2_dir", ""))
        client = str(ctrl.cfg.get("client_left4dead2_dir", ""))
        lib = str(ctrl.cfg.get("library_root", ""))
        steamcmd = str(ctrl.cfg.get("steamcmd_exe", ""))

        if kind == "srv":
            srv = chosen
        elif kind == "client":
            client = chosen
        elif kind == "lib":
            lib = chosen
        elif kind == "steamcmd":
            steamcmd = chosen

        out = ctrl.save_paths(srv, client, lib, steamcmd)
        out["cancelled"] = False
        return out

    def select_account(self, account_id: str) -> dict:
        ctrl = self._ctrl()
        aid = str(account_id or "").strip()
        with ctrl.lock:
            if aid:
                ctrl.cfg["active_account_id"] = aid
            else:
                ctrl.cfg.pop("active_account_id", None)
        ctrl.write_cfg()
        return {"ok": True, "subscribed_wids": ctrl.get_subscribed_wids(aid)}

    def logout_account(self, account_id: str) -> dict:
        ctrl = self._ctrl()
        accounts, _ = ctrl.get_merged_accounts()
        target = next((a for a in accounts if a["account_id"] == str(account_id)), None)
        if not target:
            return {"ok": True, "kind": "none", "accounts": accounts, "active_account_id": ""}

        aid = target["account_id"]
        name = target.get("persona_name") or target.get("account_name") or aid
        src = target.get("source")
        if src == "qr":
            steam_auth.remove_session_account(aid)

        with ctrl.lock:
            ctrl.runtime_sub_added.pop(aid, None)
            ctrl.runtime_sub_removed.pop(aid, None)
            active_now = str(ctrl.cfg.get("active_account_id") or "")
            cfg_changed = False
            if active_now == aid:
                ctrl.cfg.pop("active_account_id", None)
                cfg_changed = True
        if cfg_changed:
            ctrl.write_cfg()

        new_accounts, new_active = ctrl.get_merged_accounts()
        return {
            "ok": True,
            "kind": "qr" if src == "qr" else "local",
            "name": name,
            "accounts": new_accounts,
            "active_account_id": new_active,
        }

    def start_qr_login(self) -> dict:
        ctrl = self._ctrl()
        with ctrl.lock:
            ctrl.qr_cancel_event.set()
            cancel_evt = threading.Event()
            ctrl.qr_cancel_event = cancel_evt

        def worker() -> None:
            try:
                session = steam_auth.begin_qr_auth()
                client_id = session["client_id"]
                request_id = session["request_id"]
                interval = max(2.0, float(session.get("interval", 5.0) or 5.0))
                if cancel_evt.is_set():
                    return
                ctrl.push_event("qr_ready", {
                    "data_uri": _qr_matrix_to_data_uri(session["challenge_url"]),
                })
                deadline = time.monotonic() + 600.0
                transient_errs = 0
                while not cancel_evt.is_set():
                    if time.monotonic() >= deadline:
                        ctrl.push_event("qr_error", {"error": "QR session timed out"})
                        return
                    if cancel_evt.wait(interval):
                        return
                    try:
                        res = steam_auth.poll_qr_auth(client_id, request_id)
                        transient_errs = 0
                    except Exception as poll_exc:
                        transient_errs += 1
                        if transient_errs >= 3:
                            raise poll_exc
                        continue
                    if cancel_evt.is_set():
                        return
                    st = res.get("status")
                    if st == "ok":
                        acc = res["account"]
                        steam_auth.save_session_account(acc)
                        with ctrl.lock:
                            ctrl.cfg["active_account_id"] = acc.get("account_id", "")
                        ctrl.write_cfg()
                        accounts, active_id = ctrl.get_merged_accounts()
                        ctrl.push_event("qr_success", {
                            "display_name": acc.get("persona_name") or acc.get("account_name") or acc.get("account_id"),
                            "accounts": accounts,
                            "active_account_id": active_id,
                            "subscribed_wids": ctrl.get_subscribed_wids(active_id, use_cloud=True),
                        })
                        return
                    if st == "expired":
                        ctrl.push_event("qr_error", {"error": "QR session expired"})
                        return
                    if st == "refresh_qr":
                        client_id = res["client_id"]
                        ctrl.push_event("qr_refresh", {
                            "data_uri": _qr_matrix_to_data_uri(res["challenge_url"]),
                        })
            except Exception as exc:
                if not cancel_evt.is_set():
                    ctrl.push_event("qr_error", {"error": str(exc)})

        threading.Thread(target=worker, daemon=True).start()
        return {"ok": True}

    def cancel_qr_login(self) -> dict:
        ctrl = self._ctrl()
        with ctrl.lock:
            ctrl.qr_cancel_event.set()
        return {"ok": True}

    def _check_sync_prereqs(self) -> dict | None:
        ctrl = self._ctrl()
        lib_str = str(ctrl.cfg.get("library_root") or "").strip()
        use_client = (ctrl.app_mode == "client") or ctrl.is_server_reuse_client()
        client_dir = sync_mod.resolve_client_l4d2_dir(ctrl.cfg) if use_client else None
        if ctrl.app_mode == "server" and not ctrl.is_server_reuse_client():
            if not lib_str:
                return {"ok": False, "error_key": "need_lib"}
        elif not lib_str and client_dir is None:
            return {"ok": False, "error_key": "need_client_or_lib"}
        return None

    def check_subscriptions(self, account_id: str, include_all_types: bool = False) -> dict:
        err_res = self._check_sync_prereqs()
        if err_res is not None:
            return err_res
        fd, tmp_str = tempfile.mkstemp(prefix="l4d2_subs_", suffix=".json")
        os.close(fd)
        tmp = Path(tmp_str)
        args = ["--list-subscriptions-json", str(tmp)]
        if include_all_types:
            args.append("--include-all-types")
        aid = str(account_id or "").strip()
        if aid.isdigit():
            args.extend(["--account-id", aid])
        return self._ctrl().run_sync_task(args, kind="check_subs", pending_json_path=tmp)

    def download_selected(self, wids: list[str], account_id: str = "") -> dict:
        ctrl = self._ctrl()
        err_res = self._check_sync_prereqs()
        if err_res is not None:
            return err_res
        clean = list(dict.fromkeys(str(w).strip() for w in (wids or []) if str(w).strip().isdigit()))
        if not clean:
            return {"ok": False, "error_key": "no_selection"}
        with ctrl.lock:
            aid = str(account_id or ctrl.cfg.get("active_account_id") or "").strip()
            dl_mode = sync_mod.normalize_download_mode(ctrl.cfg.get("download_mode", "http"))
            dl_threads = sync_mod.clamp_download_threads(ctrl.cfg.get("download_threads", 16))
            rt_add = sorted(ctrl.runtime_sub_added.get(aid, set()))
            rt_rem = sorted(ctrl.runtime_sub_removed.get(aid, set()))

        args = [
            "--download-mode", dl_mode,
            "--threads", str(dl_threads),
        ]
        cleanup_files: list[Path] = []
        if len(clean) > 150 or len(rt_add) > 150 or len(rt_rem) > 150:
            fd, dl_file_str = tempfile.mkstemp(prefix="l4d2_dl_ids_", suffix=".json")
            os.close(fd)
            dl_file = Path(dl_file_str)
            atomic_write_json(dl_file, {
                "ids": clean,
                "runtime_sub_added": rt_add,
                "runtime_sub_removed": rt_rem,
            }, indent=None)
            args.extend(["--download-ids-file", str(dl_file)])
            cleanup_files.append(dl_file)
        else:
            args.extend(["--download-ids", ",".join(clean)])
            if rt_add:
                args.extend(["--runtime-sub-added", ",".join(rt_add)])
            if rt_rem:
                args.extend(["--runtime-sub-removed", ",".join(rt_rem)])
        if aid.isdigit():
            args.extend(["--account-id", aid])
        return ctrl.run_sync_task(args, kind="download", cleanup_paths=cleanup_files)

    # =========================================================================
    # Client Addons (addonlist.txt, Campaign Grouping, Conflicts, Presets, A2S)
    # =========================================================================

    def _client_scan_kwargs(self) -> tuple[str, str, str]:
        ctrl = self._ctrl()
        with ctrl.lock:
            cdir_p = sync_mod.resolve_client_l4d2_dir(ctrl.cfg)
            lib_str = str(ctrl.cfg.get("library_root") or "").strip()
            srv_str = str(ctrl.cfg.get("left4dead2_dir") or "").strip()
        cdir = str(cdir_p).strip() if cdir_p is not None else ""
        return cdir, lib_str, srv_str

    def scan_client_addons(self) -> dict:
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        return client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)

    def _log_hot_reload(self, res: dict, connect_addr: str = "") -> None:
        ctrl = self._ctrl()
        if not isinstance(res, dict):
            return
        if res.get("hot_reloaded"):
            if connect_addr:
                ctrl.push_log(f"[热刷新] 已通知运行中的 L4D2 自动刷新附加组件并直连 {connect_addr}（无需手动点附加组件）。")
            else:
                ctrl.push_log("[热刷新] 已通知运行中的 L4D2 自动执行 update_addon_paths; mission_reload（无需手动点附加组件）。")
        elif res.get("hot_reload_reason") == "access_denied":
            ctrl.push_log("[提示] 检测到运行中的 L4D2 权限高于本工具，无法自动推送热刷新；请以同等权限运行本工具或在游戏内控制台输入 update_addon_paths。")

    def _invalidate_a2s_cache(self) -> None:
        ctrl = self._ctrl()
        with ctrl.lock:
            ctrl.last_a2s_key = None

    def set_client_addon_states(self, state_map: dict) -> dict:
        self._invalidate_a2s_cache()
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        res = client_mgr.commit_client_states(cdir, state_map or {}, library_root=lib_str, server_left4dead2_dir=srv_str)
        if res.get("ok"):
            self._ctrl().push_log(f"[客户端] 已更新 addonlist.txt：启用 {res.get('applied_enabled', 0)} 项，禁用 {res.get('applied_disabled', 0)} 项。")
            self._log_hot_reload(res)
        return res

    def toggle_client_group(self, group_key: str, enabled: bool) -> dict:
        self._invalidate_a2s_cache()
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        cur = client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)
        if not cur.get("ok"):
            return cur
        gkey = str(group_key or "")
        grp = next((g for g in cur["groups"] if g["key"] == gkey), None)
        if grp is None:
            return cur
        updates = {rk: bool(enabled) for rk in grp.get("rel_keys", [])}
        res = client_mgr.commit_client_states(cdir, updates, library_root=lib_str, server_left4dead2_dir=srv_str, pre_scan=cur)
        if res.get("ok"):
            act = "启用" if enabled else "禁用"
            self._ctrl().push_log(f"[客户端] 已整组{act}战役「{grp['title']}」（共 {len(updates)} 个 VPK）。")
            self._log_hot_reload(res)
        return res

    def enable_only_client_campaigns(self, rel_keys: list[str], group_keys: list[str], keep_mods: bool = True) -> dict:
        self._invalidate_a2s_cache()
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        cur = client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)
        if not cur.get("ok"):
            return cur
        sel_rel = {str(k).replace("/", "\\").lower() for k in (rel_keys or [])}
        sel_grp = {str(g) for g in (group_keys or []) if g}
        for it in cur["items"]:
            if it["rel_key"].lower() in sel_rel and it.get("group_key"):
                sel_grp.add(it["group_key"])
        for g in cur["groups"]:
            if g["key"] in sel_grp:
                for rk in g.get("rel_keys", []):
                    sel_rel.add(rk.lower())

        updates: dict[str, bool] = {}
        for it in cur["items"]:
            rk_l = it["rel_key"].lower()
            if rk_l in sel_rel:
                updates[it["rel_key"]] = True
            elif it["is_campaign"]:
                updates[it["rel_key"]] = False
            else:
                updates[it["rel_key"]] = bool(keep_mods)
        res = client_mgr.commit_client_states(cdir, updates, library_root=lib_str, server_left4dead2_dir=srv_str, pre_scan=cur)
        if res.get("ok"):
            self._ctrl().push_log(f"[客户端] 已仅启用选中战役并写入 addonlist.txt（启用 {res.get('applied_enabled', 0)} / 禁用 {res.get('applied_disabled', 0)}）。")
            self._log_hot_reload(res)
        return res

    def disable_all_client_campaigns(self, keep_mods: bool = True) -> dict:
        self._invalidate_a2s_cache()
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        cur = client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)
        if not cur.get("ok"):
            return cur
        updates: dict[str, bool] = {}
        for it in cur["items"]:
            if it["is_campaign"]:
                updates[it["rel_key"]] = False
            elif keep_mods:
                updates[it["rel_key"]] = True
        res = client_mgr.commit_client_states(cdir, updates, library_root=lib_str, server_left4dead2_dir=srv_str, pre_scan=cur)
        if res.get("ok"):
            self._ctrl().push_log(f"[客户端] 已禁用全部三方战役（当前启用 {res.get('applied_enabled', 0)} 项）。")
            self._log_hot_reload(res)
        return res

    def set_all_client_addons(self, enabled: bool) -> dict:
        self._invalidate_a2s_cache()
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        cur = client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)
        if not cur.get("ok"):
            return cur
        updates = {it["rel_key"]: bool(enabled) for it in cur["items"]}
        res = client_mgr.commit_client_states(cdir, updates, library_root=lib_str, server_left4dead2_dir=srv_str, pre_scan=cur)
        if res.get("ok"):
            act = "全部启用" if enabled else "全部禁用"
            self._ctrl().push_log(f"[客户端] 已{act}所有本地 VPK（共 {len(updates)} 项）。")
            self._log_hot_reload(res)
        return res

    def save_client_prefs(self, prefs: dict) -> dict:
        ctrl = self._ctrl()
        saved = client_mgr.save_client_config(prefs or {})
        with ctrl.lock:
            ctrl.client_cfg = saved
        return {"ok": True, "client_cfg": dict(saved)}

    def get_client_presets(self) -> dict:
        return {"ok": True, "presets": client_mgr.load_presets()}

    def save_client_preset(self, name: str, preset_id: str = "") -> dict:
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        cur = client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)
        if not cur.get("ok"):
            return cur
        enabled_keys = [it["rel_key"] for it in cur["items"] if it["enabled"]]
        res = client_mgr.save_preset(name, enabled_keys, preset_id=preset_id)
        if res.get("ok"):
            self._ctrl().push_log(f"[客户端] 已保存启用预设「{name}」（记录 {len(enabled_keys)} 个已启用 VPK）。")
        return res

    def delete_client_preset(self, preset_id: str) -> dict:
        return client_mgr.delete_preset(preset_id)

    def apply_client_preset(self, preset_id: str) -> dict:
        self._invalidate_a2s_cache()
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        res = client_mgr.apply_preset(cdir, preset_id, library_root=lib_str, server_left4dead2_dir=srv_str)
        if res.get("ok"):
            self._ctrl().push_log(
                f"[客户端] 已应用预设「{res.get('preset_name', '')}」：启用 {res.get('applied_enabled', 0)} 项，"
                f"禁用 {res.get('applied_disabled', 0)} 项。"
            )
            self._log_hot_reload(res)
        return res

    def sync_client_a2s(
        self,
        server_addr: str,
        keep_mods: bool = True,
        connect_after: bool = False,
        silent: bool = False,
        auto_reconnect: bool = True,
    ) -> dict:
        ctrl = self._ctrl()
        addr = str(server_addr or "").strip()
        if not silent:
            saved_cc = client_mgr.save_client_config({
                "server_addr": addr,
                "keep_mods": bool(keep_mods),
                "auto_reconnect": bool(auto_reconnect),
            })
            with ctrl.lock:
                ctrl.client_cfg = saved_cc
        cdir, lib_str, srv_str = self._client_scan_kwargs()

        prefetched = None
        if silent:
            ok, srv_name, map_or_err = client_mgr.query_a2s_info(addr, timeout=1.2, probe_local_ports=False)
            if not ok:
                return {"ok": False, "silent": True, "a2s_error": map_or_err}
            cur_key = (addr.lower(), map_or_err, bool(keep_mods))
            with ctrl.lock:
                if cur_key == ctrl.last_a2s_key:
                    return {"ok": True, "unchanged": True, "server_name": srv_name, "map_name": map_or_err}
            prefetched = (srv_name, map_or_err)

        defer_reload = bool(silent or (connect_after and addr))
        res = client_mgr.sync_client_with_a2s(
            cdir,
            addr,
            keep_mods=bool(keep_mods),
            library_root=lib_str,
            server_left4dead2_dir=srv_str,
            hot_reload=not defer_reload,
            skip_if_unchanged=bool(silent),
            query_timeout=1.2 if silent else 2.5,
            prefetched_info=prefetched,
            probe_local_ports=not silent,
        )
        if res.get("ok"):
            with ctrl.lock:
                ctrl.last_a2s_key = (addr.lower(), str(res.get("map_name") or ""), bool(keep_mods))
            titles = ", ".join(res.get("matched_titles") or [])
            addons_changed = bool(res.get("addons_changed", True))

            if silent and not addons_changed:
                ctrl.push_log(
                    f"[A2S] 服务器「{res.get('server_name')}」切换至 {res.get('map_name')}（对应战役已启用，无需重载/重连）。"
                )
                return res

            if titles:
                ctrl.push_log(
                    f"[A2S] 服务器「{res.get('server_name')}」地图 {res.get('map_name')} → 已整组启用：{titles}（{res.get('matched_vpk_count', 0)} 个 VPK）"
                )
            else:
                ctrl.push_log(
                    f"[A2S] 服务器「{res.get('server_name')}」运行官方图或未匹配三方图 ({res.get('map_name')}) → 已禁用全部三方战役"
                )

            if connect_after and addr:
                hot_ok, hot_reason = client_mgr.reload_running_l4d2_addons(
                    connect_addr=addr,
                    connect_delay=0.8,
                    disconnect_first=True,
                    disconnect_delay=0.6,
                    restore_window=True,
                )
                res["hot_reloaded"] = hot_ok
                res["hot_reload_reason"] = hot_reason
                self._log_hot_reload(res, connect_addr=addr)
                if not hot_ok:
                    try:
                        os.startfile(f"steam://connect/{addr}")
                    except Exception:
                        webbrowser.open(f"steam://connect/{addr}")
            elif silent:
                should_reconnect = bool(auto_reconnect and addons_changed and res.get("matched_titles") and addr)
                if should_reconnect:
                    hot_ok, hot_reason = client_mgr.reload_running_l4d2_addons(
                        connect_addr=addr,
                        connect_delay=0.9,
                        disconnect_first=True,
                        disconnect_delay=0.7,
                        restore_window=False,
                    )
                    res["hot_reloaded"] = hot_ok
                    res["auto_reconnected"] = hot_ok
                    res["hot_reload_reason"] = hot_reason
                    if hot_ok:
                        ctrl.push_log(
                            f"[A2S 自动重连] 已断开旧连接 → 热刷新 VPK → 自动重连 {addr}（地图 {res.get('map_name')}）。"
                        )
                    else:
                        self._log_hot_reload(res)
                else:
                    hot_ok, hot_reason = client_mgr.reload_running_l4d2_addons()
                    res["hot_reloaded"] = hot_ok
                    res["hot_reload_reason"] = hot_reason
                    self._log_hot_reload(res)
            else:
                self._log_hot_reload(res)
        elif not silent and res.get("a2s_error"):
            ctrl.push_log(f"[警告] A2S 查服失败 ({addr})：{res.get('a2s_error')}")
        return res

    def open_client_addons_dir(self) -> dict:
        cdir, _, _ = self._client_scan_kwargs()
        addons = (Path(cdir) / "addons") if cdir else None
        if addons is not None and addons.is_dir():
            try:
                os.startfile(str(addons))
                return {"ok": True}
            except OSError as exc:
                return {"ok": False, "error": str(exc)}
        return {"ok": False, "error_key": "client_bad_dir"}

    def launch_l4d2(self) -> dict:
        url = f"steam://rungameid/{L4D2_APPID}"
        try:
            os.startfile(url)
            return {"ok": True}
        except Exception:
            webbrowser.open(url)
            return {"ok": True}

    def _require_server_and_lib(self) -> dict | None:
        ctrl = self._ctrl()
        with ctrl.lock:
            has_srv = bool(str(ctrl.cfg.get("left4dead2_dir") or "").strip())
            has_lib = bool(str(ctrl.cfg.get("library_root") or "").strip())
        if not has_srv or not has_lib:
            return {"ok": False, "error_key": "need_paths"}
        return None

    def rebuild_index(self) -> dict:
        err = self._require_server_and_lib()
        if err is not None:
            return err
        return self._ctrl().run_sync_task(["--no-download"], kind="index")

    def enable_cold_mode(self) -> dict:
        err = self._require_server_and_lib()
        if err is not None:
            return err
        return self._ctrl().run_sync_task(["--enable-cold-mode", "--no-download"], kind="enable")

    def disable_cold_mode(self) -> dict:
        err = self._require_server_and_lib()
        if err is not None:
            return err
        return self._ctrl().run_sync_task(["--disable-cold-mode"], kind="disable")

    def stop_task(self) -> dict:
        self._ctrl().stop_task()
        return {"ok": True}

    def relaunch_as_admin(self) -> dict:
        if _SHELL32 is None:
            return {"ok": False}
        ctrl = self._ctrl()
        pyw = Path(sys.executable).with_name("pythonw.exe")
        exe = str(pyw) if pyw.is_file() else sys.executable
        mode_arg = f" --mode {ctrl.app_mode}" if ctrl.app_mode else ""
        ret = _SHELL32.ShellExecuteW(
            None, "runas", exe, f'"{Path(__file__).resolve()}"{mode_arg}', str(TOOLS_DIR), 1
        )
        if int(ret or 0) > 32:
            self.win_close()
            return {"ok": True}
        return {"ok": False}

    def search_workshop(self, query: str) -> dict:
        return self.browse_workshop({"query": str(query or "").strip(), "sort": "textsearch", "page": 1, "req_id": 0})

    def browse_workshop(self, params: dict) -> dict:
        ctrl = self._ctrl()
        p = params if isinstance(params, dict) else {}
        req_id = _safe_int(p.get("req_id", 0), 0)
        query = str(p.get("query", "") or "").strip()
        sort = str(p.get("sort", "trend") or "trend")
        days = _safe_int(p.get("days", 7), 7)
        raw_tags = p.get("tags")
        tags = [str(t) for t in raw_tags] if isinstance(raw_tags, (list, tuple)) else []
        page = max(1, _safe_int(p.get("page", 1), 1))
        id_mode = bool(p.get("id_mode", False))

        def worker() -> None:
            try:
                res = steam_auth.browse_workshop(
                    query=query, sort=sort, days=days, tags=tags, page=page, id_mode=id_mode
                )
                ctrl.push_event("ws_browse_done", {**res, "req_id": req_id})
            except Exception as exc:
                ctrl.push_event("ws_browse_error", {"req_id": req_id, "error": str(exc)})

        ctrl.bg_pool.submit(worker)
        return {"ok": True}

    def get_workshop_detail(self, wid: str, req_id: int = 0) -> dict:
        ctrl = self._ctrl()
        clean_id = str(wid or "").strip()
        rid = _safe_int(req_id, 0)

        def worker() -> None:
            try:
                detail = steam_auth.get_workshop_detail(clean_id)
                ctrl.push_event("ws_detail_done", {**detail, "req_id": rid})
            except Exception as exc:
                ctrl.push_event("ws_detail_error", {"req_id": rid, "wid": clean_id, "error": str(exc)})

        ctrl.bg_pool.submit(worker)
        return {"ok": True}

    def get_workshop_comments(self, params: dict) -> dict:
        ctrl = self._ctrl()
        p = params if isinstance(params, dict) else {}
        req_id = _safe_int(p.get("req_id", 0), 0)
        clean_id = str(p.get("wid", "") or "").strip()
        owner = str(p.get("owner", "") or "").strip()
        page = max(1, _safe_int(p.get("page", 1), 1))
        count = max(1, min(50, _safe_int(p.get("count", 10), 10)))
        raw_contribs = p.get("contributors")
        contributors = [str(c) for c in raw_contribs] if isinstance(raw_contribs, (list, tuple)) else []
        extended_data = str(p.get("extended_data", "") or "")
        force_refresh = bool(p.get("force_refresh", False))

        def worker() -> None:
            try:
                res = steam_auth.get_workshop_comments(
                    wid=clean_id,
                    owner=owner,
                    page=page,
                    count=count,
                    contributors=contributors,
                    extended_data=extended_data,
                    force_refresh=force_refresh,
                )
                ctrl.push_event("ws_comments_done", {**res, "req_id": req_id})
            except Exception as exc:
                ctrl.push_event("ws_comments_error", {"req_id": req_id, "wid": clean_id, "error": str(exc)})

        ctrl.bg_pool.submit(worker)
        return {"ok": True}

    def open_external_url(self, url: str) -> dict:
        u = str(url or "").strip()
        if u.startswith(("https://", "http://")):
            webbrowser.open(u)
            return {"ok": True}
        return {"ok": False}

    def open_steam_client_item(self, wid: str) -> dict:
        clean_id = str(wid or "").strip()
        if clean_id.isdigit():
            try:
                os.startfile(f"steam://url/CommunityFilePage/{clean_id}")
                return {"ok": True}
            except Exception:
                webbrowser.open(f"https://steamcommunity.com/sharedfiles/filedetails/?id={clean_id}")
                return {"ok": True}
        return {"ok": False}

    def subscribe_workshop(self, account_id: str, wids: list[str], unsubscribe: bool = False) -> dict:
        ctrl = self._ctrl()
        with ctrl.lock:
            aid = str(account_id or ctrl.cfg.get("active_account_id") or "").strip()
        clean_ids = list(dict.fromkeys(str(w).strip() for w in (wids or []) if str(w).strip().isdigit()))
        if not clean_ids:
            return {"ok": False, "error": "No valid Workshop IDs"}
        is_unsub = bool(unsubscribe)

        def worker() -> None:
            try:
                res = steam_auth.subscribe_workshop_items(aid, clean_ids, unsubscribe=is_unsub)
                succeeded = [str(x) for x in (res.get("succeeded") or [])]
                if succeeded:
                    with ctrl.lock:
                        added_set = ctrl.runtime_sub_added.setdefault(aid, set())
                        rem_set = ctrl.runtime_sub_removed.setdefault(aid, set())
                        for wid in succeeded:
                            if is_unsub:
                                added_set.discard(wid)
                                rem_set.add(wid)
                            else:
                                rem_set.discard(wid)
                                added_set.add(wid)
                    action_cn = "取消订阅" if is_unsub else "订阅"
                    ctrl.push_log(f"[完成] Steam 创意工坊{action_cn}成功：{', '.join(succeeded)}")
                    if is_unsub:
                        cleanup = ctrl.cleanup_unsubscribed_files(succeeded)
                        res["cleanup"] = cleanup
                        for k in ("deleted_wids", "failed_wids", "kept_manual_wids", "deleted_files", "freed_bytes"):
                            if k in cleanup:
                                res[k] = cleanup[k]
                res["account_id"] = aid
                res["subscribed_wids"] = ctrl.get_subscribed_wids(aid, use_cloud=True)
                ctrl.push_event("ws_subscribe_done", res)
            except Exception as exc:
                ctrl.push_event("ws_subscribe_done", {
                    "ok": False,
                    "wids": clean_ids,
                    "unsubscribe": is_unsub,
                    "account_id": aid,
                    "error": str(exc),
                })

        ctrl.bg_pool.submit(worker)
        return {"ok": True}

    def add_manual_items(self, items: list[dict]) -> dict:
        wids = [str(it.get("wid", "")).strip() for it in (items or []) if str(it.get("wid", "")).strip().isdigit()]
        titles = {str(it.get("wid", "")).strip(): str(it.get("title", "")) for it in (items or [])}
        added = steam_auth.add_manual_workshop_ids(wids, titles=titles)
        return {"ok": True, "added": added}

    def delete_manual_items(self, wids: list[str]) -> dict:
        removed = steam_auth.remove_manual_workshop_ids([str(w) for w in (wids or [])])
        return {"ok": True, "removed": removed}

    def delete_local_items(self, wids: list[str]) -> dict:
        return self._ctrl().delete_local_items(wids or [])

    def delete_client_vpk_files(self, rel_keys: list[str]) -> dict:
        return self._ctrl().delete_client_vpk_files(rel_keys or [])

    def get_sync_report(self) -> dict:
        lib_str = str(self._ctrl().cfg.get("library_root") or "").strip()
        if not lib_str:
            return {"ok": False, "exists": False}
        report = Path(lib_str) / "_sync_report.txt"
        if not report.is_file():
            return {"ok": True, "exists": False, "path": str(report)}
        try:
            text = report.read_text(encoding="utf-8", errors="replace")
            return {"ok": True, "exists": True, "content": text, "path": str(report)}
        except OSError as exc:
            return {"ok": False, "exists": True, "error": str(exc), "path": str(report)}

    def open_sync_report_external(self) -> dict:
        lib_str = str(self._ctrl().cfg.get("library_root") or "").strip()
        if not lib_str:
            return {"ok": False}
        report = Path(lib_str) / "_sync_report.txt"
        if report.is_file():
            try:
                os.startfile(str(report))
                return {"ok": True}
            except OSError:
                return {"ok": False}
        return {"ok": False}

    # --- RCON Server Console Bridge ---

    def rcon_connect(self, params: dict) -> dict:
        return self._ctrl().rcon_connect(params or {})

    def rcon_disconnect(self) -> dict:
        return self._ctrl().rcon_disconnect()

    def rcon_exec(self, command: str) -> dict:
        return self._ctrl().rcon_exec(command)

    def rcon_refresh_status(self) -> dict:
        return self._ctrl().rcon_refresh_status()

    def rcon_quick_action(self, action: str, params: dict | None = None) -> dict:
        return self._ctrl().rcon_quick_action(action, params or {})

    def rcon_get_map_catalog(self) -> dict:
        return self._ctrl().rcon_get_map_catalog()

    def rcon_save_profile(self, profile: dict) -> dict:
        try:
            rec, pub = self._ctrl().rcon_store.save_profile(profile or {})
            return {"ok": True, "profile": rec, "store": pub}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def rcon_delete_profile(self, profile_id: str) -> dict:
        try:
            pub = self._ctrl().rcon_store.delete_profile(profile_id)
            return {"ok": True, "store": pub}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def rcon_save_prefs(self, active_profile_id: str | None = None, auto_refresh_sec: int | None = None) -> dict:
        try:
            pub = self._ctrl().rcon_store.set_prefs(
                active_profile_id=active_profile_id,
                auto_refresh_sec=auto_refresh_sec,
            )
            return {"ok": True, "store": pub}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def rcon_detect_local(self) -> dict:
        return self._ctrl().rcon_detect_local()

    def rcon_setup_local_password(self, password: str) -> dict:
        return self._ctrl().rcon_setup_local_password(password)

    def rcon_toggle_log_tail(self, tail_sm: bool, tail_con: bool) -> dict:
        return self._ctrl().rcon_toggle_log_tail(bool(tail_sm), bool(tail_con))

    def win_start_drag(self) -> dict:
        ok = _start_native_drag(self._ctrl().window)
        return {"ok": ok}

    def win_minimize(self) -> dict:
        win = self._ctrl().window
        if win:
            win.minimize()
        return {"ok": True}

    def win_toggle_maximize(self) -> dict:
        ctrl = self._ctrl()
        win = ctrl.window
        if win:
            if ctrl.is_maximized:
                win.restore()
                ctrl.is_maximized = False
            else:
                win.maximize()
                ctrl.is_maximized = True
        return {"maximized": ctrl.is_maximized}

    def win_close(self) -> dict:
        ctrl = self._ctrl()
        with ctrl.lock:
            ctrl.qr_cancel_event.set()
        ctrl.stop_task()
        ctrl.cleanup_rcon()
        win = ctrl.window
        ctrl.window = None
        if win:
            win.destroy()
        return {"ok": True}


def main() -> None:
    _enable_hidpi()
    ctrl = get_controller()
    bg = "#111113" if ctrl.ui_cfg.get("theme") == "dark" else "#F6F5F1"
    title = _build_window_title(ctrl)
    index_url = (UI_DIR / "index.html").resolve().as_uri()
    api = OnDemandApi()

    init_w, init_h, init_x, init_y = _calc_initial_window_bounds(1280, 920)
    window = webview.create_window(
        title=title,
        url=index_url,
        js_api=api,
        width=init_w,
        height=init_h,
        x=init_x,
        y=init_y,
        min_size=(960, 660),
        resizable=True,
        frameless=True,
        easy_drag=False,
        shadow=True,
        text_select=True,
        background_color=bg,
    )
    ctrl.window = window

    def _on_maximized() -> None:
        ctrl.is_maximized = True
        ctrl.push_event("win_state", {"maximized": True})

    def _on_restored() -> None:
        ctrl.is_maximized = False
        ctrl.push_event("win_state", {"maximized": False})

    def _on_closing() -> None:
        ctrl.window = None
        with ctrl.lock:
            ctrl.qr_cancel_event.set()
        ctrl.stop_task()
        ctrl.cleanup_rcon()

    window.events.maximized += _on_maximized
    window.events.restored += _on_restored
    window.events.closing += _on_closing
    webview.start(gui="edgechromium", debug=False)


if __name__ == "__main__":
    main()
