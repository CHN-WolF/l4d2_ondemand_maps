# -*- coding: utf-8 -*-
"""
PyWebView Desktop Application for L4D2 On-Demand Map Library & Steam Workshop Manager.
Features Quiet Luxury dual themes (Warm Alabaster / Obsidian Studio), bilingual UI,
custom frameless titlebar, native folder dialogs, real-time subprocess log streaming,
and in-app frosted modals.
"""

from __future__ import annotations

import base64
import ctypes
import json
import os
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
import client_addon_manager as client_mgr  # noqa: E402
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
    user32 = ctypes.windll.user32
    user32.SetWindowPos.argtypes = [
        ctypes.c_void_p,
        ctypes.c_void_p,
        ctypes.c_int,
        ctypes.c_int,
        ctypes.c_int,
        ctypes.c_int,
        ctypes.c_uint,
    ]
    user32.SetWindowPos.restype = ctypes.c_bool
    # SWP_NOSIZE (0x0001) | SWP_NOZORDER (0x0004) | SWP_NOACTIVATE (0x0010)
    return bool(user32.SetWindowPos(ctypes.c_void_p(hwnd), None, int(x), int(y), 0, 0, 0x0015))


def _start_native_drag(win: webview.Window | None) -> bool:
    """
    250Hz Win32 physical-pixel window drag loop.
    Immune to WebView2 cross-process mouse capture, FormBorderStyle.None,
    first-launch focus quirks, and mixed-DPI scaling drift.
    """
    global _DRAG_SEQ
    hwnd = _get_window_hwnd(win)
    if not hwnd or win is None:
        return False

    user32 = ctypes.windll.user32
    user32.GetCursorPos.argtypes = [ctypes.POINTER(_POINT)]
    user32.GetCursorPos.restype = ctypes.c_bool
    user32.GetWindowRect.argtypes = [ctypes.c_void_p, ctypes.POINTER(_RECT)]
    user32.GetWindowRect.restype = ctypes.c_bool
    user32.IsZoomed.argtypes = [ctypes.c_void_p]
    user32.IsZoomed.restype = ctypes.c_bool
    user32.GetAsyncKeyState.argtypes = [ctypes.c_int]
    user32.GetAsyncKeyState.restype = ctypes.c_short

    pt0 = _POINT()
    rc0 = _RECT()
    if not user32.GetCursorPos(ctypes.byref(pt0)) or not user32.GetWindowRect(ctypes.c_void_p(hwnd), ctypes.byref(rc0)):
        return False

    with _DRAG_LOCK:
        _DRAG_SEQ += 1
        my_seq = _DRAG_SEQ

    # Detect physical primary button (also works if left/right mouse buttons are swapped)
    swapped = bool(user32.GetSystemMetrics(23))  # SM_SWAPBUTTON
    vk_primary = 0x02 if swapped else 0x01

    def drag_worker() -> None:
        start_x, start_y = pt0.x, pt0.y
        base_x, base_y = rc0.left, rc0.top
        win_w = max(1, rc0.right - rc0.left)
        was_max = bool(user32.IsZoomed(ctypes.c_void_p(hwnd)) or _CTRL.is_maximized)
        ratio_x = min(0.85, max(0.15, (start_x - rc0.left) / float(win_w)))
        moved = False
        last_x, last_y = base_x, base_y
        pt = _POINT()

        while True:
            if _DRAG_SEQ != my_seq or _CTRL.window is None:
                return
            if not (user32.GetAsyncKeyState(vk_primary) & 0x8000):
                return
            if not user32.GetCursorPos(ctypes.byref(pt)):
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
                        _CTRL.is_maximized = False
                        _CTRL.push_event("win_state", {"maximized": False})
                    except Exception:
                        pass
                    time.sleep(0.02)
                    rc_now = _RECT()
                    if user32.GetWindowRect(ctypes.c_void_p(hwnd), ctypes.byref(rc_now)):
                        restored_w = max(200, rc_now.right - rc_now.left)
                        base_x = int(pt.x - restored_w * ratio_x)
                        base_y = max(0, int(pt.y - 22))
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
    try:
        user32 = ctypes.windll.user32
        rc = _RECT()
        # SPI_GETWORKAREA = 0x0030 (physical pixels when DPI aware)
        if user32.SystemParametersInfoW(0x0030, 0, ctypes.byref(rc), 0):
            work_w = max(800, rc.right - rc.left)
            work_h = max(600, rc.bottom - rc.top)
            dpi = 96
            try:
                dpi = user32.GetDpiForSystem()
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
    try:
        # Per-Monitor V2 DPI Awareness on Windows 10/11
        ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    except Exception:
        try:
            ctypes.windll.shcore.SetProcessDpiAwareness(2)
        except Exception:
            try:
                ctypes.windll.user32.SetProcessDPIAware()
            except Exception:
                pass


def _default_lang() -> str:
    try:
        lang_id = ctypes.windll.kernel32.GetUserDefaultUILanguage()
        return "zh" if (lang_id & 0xFF) == 0x04 else "en"
    except Exception:
        return "zh"


def _load_json_dict(path: Path) -> dict:
    if path.is_file():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    return {}


def _resolve_console_python(cfg: dict) -> str:
    """Resolve python.exe (prefer console interpreter over pythonw.exe for live stdout pipe)."""
    candidates = [str(cfg.get("python_exe") or ""), sys.executable]
    for raw in candidates:
        if not raw:
            continue
        p = Path(raw)
        if not p.is_file():
            continue
        if p.name.lower() == "pythonw.exe":
            py_console = p.with_name("python.exe")
            if py_console.is_file():
                return str(py_console)
        return str(p)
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
        self.is_maximized: bool = False
        self.last_installed_srv: str = ""
        self.last_a2s_map: str = ""
        self.pending_json_path: Path | None = None
        self.pending_kind: str = ""
        self.qr_cancel_event = threading.Event()
        self.lock = threading.Lock()
        self.runtime_sub_added: dict[str, set[str]] = {}
        self.runtime_sub_removed: dict[str, set[str]] = {}
        if self.app_mode != "client" and str(self.cfg.get("left4dead2_dir") or "").strip():
            self.sync_server_helper(Path(str(self.cfg["left4dead2_dir"])))

    def is_server_reuse_client(self) -> bool:
        return bool(self.cfg.get("server_reuse_client", False))

    def write_cfg(self) -> None:
        CONFIG_PATH.write_text(json.dumps(self.cfg, ensure_ascii=False, indent=2), encoding="utf-8")

    def write_ui_cfg(self) -> None:
        UI_CONFIG_PATH.write_text(json.dumps(self.ui_cfg, ensure_ascii=False, indent=2), encoding="utf-8")

    def push_event(self, event_name: str, payload: dict) -> None:
        win = self.window
        if win is None:
            return
        try:
            js = (
                "window.__onBackendEvent && window.__onBackendEvent("
                f"{json.dumps(event_name, ensure_ascii=False)}, "
                f"{json.dumps(payload, ensure_ascii=False)})"
            )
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
        try:
            steam_path = sync_mod.find_steam_path(self.cfg)
            chosen, sub_ids = sync_mod.read_steam_subscriptions(steam_path, account_id=aid, prefer_cloud=use_cloud)
            if chosen and (not aid or str(chosen.get("account_id")) == aid):
                wids.update(str(x) for x in sub_ids)
        except Exception:
            pass
        wids.update(self.runtime_sub_added.get(aid, set()))
        wids.difference_update(self.runtime_sub_removed.get(aid, set()))
        return sorted(wids)

    def _prune_addonlist_entries(self, client_l4d2: Path | None, deleted_wids: list[str]) -> int:
        """Remove deleted workshop VPK entries from client left4dead2/addonlist.txt while preserving other lines."""
        if client_l4d2 is None or not deleted_wids:
            return 0
        addonlist_path = client_l4d2 / "addonlist.txt"
        if not addonlist_path.is_file():
            return 0
        targets: set[str] = set()
        for w in deleted_wids:
            targets.add(f"{w}.vpk")
            targets.add(f"workshop\\{w}.vpk")
        try:
            text = sync_mod.decode_text_bytes(addonlist_path.read_bytes())
            old_lines = text.splitlines()
            new_lines: list[str] = []
            removed = 0
            for line in old_lines:
                m = sync_mod.re.match(r'^\s*"([^"]+\.vpk)"\s+"([01])"', line, sync_mod.re.IGNORECASE)
                if m and m.group(1).replace("/", "\\").lower() in targets:
                    removed += 1
                    continue
                new_lines.append(line)
            if removed > 0:
                bak_path = client_l4d2 / "addonlist.txt.bak"
                if not bak_path.is_file():
                    try:
                        shutil.copy2(addonlist_path, bak_path)
                    except OSError:
                        pass
                tmp_path = client_l4d2 / "addonlist.txt.tmp"
                with open(tmp_path, "w", encoding="utf-8", newline="\r\n") as f:
                    f.write("\n".join(new_lines) + "\n")
                os.replace(tmp_path, addonlist_path)
            return removed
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
        Delete locally downloaded VPK/preview/resume files, library symlinks, metadata caches,
        and addonlist.txt entries for the given Workshop IDs.
        - skip_manual=True (used after Steam unsubscribe): preserves files listed in workshop_sources.txt.
        - remove_manual_entries=True (used by local Delete): also removes IDs from workshop_sources.txt
          and deletes files across client addons/, addons/workshop/, and _workshop_cache/.
        """
        clean_wids: list[str] = []
        local_vpk_targets: list[tuple[str, str]] = []  # (raw_id "local:foo.vpk", safe_filename "foo.vpk")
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
                if fname and "/" not in fname and "\\" not in fname and ".." not in fname and fname.lower().endswith(".vpk"):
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
        meta_cache: dict = {}
        if meta_cache_path is not None and meta_cache_path.is_file():
            try:
                meta_cache = json.loads(meta_cache_path.read_text(encoding="utf-8"))
                if not isinstance(meta_cache, dict):
                    meta_cache = {}
            except Exception:
                meta_cache = {}

        def unlink_file(p: Path) -> tuple[bool, int, bool]:
            try:
                if not p.exists() and not p.is_symlink():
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

        file_exts = (".vpk", ".jpg", ".png", ".vpk.part", ".vpk.part.meta")

        for w in clean_wids:
            if skip_manual and w in manual_set:
                kept_manual_wids.append(w)
                self.push_log(f"[保留] 工坊 {w} 属于手动添加列表，已保留本地文件不删除。")
                continue

            wid_files = 0
            wid_bytes = 0
            wid_failed = False

            # 1. Client addons/workshop/<wid>.*
            if client_ws_dir is not None and client_ws_dir.is_dir():
                for ext in file_exts:
                    ok, sz, err = unlink_file(client_ws_dir / f"{w}{ext}")
                    if ok:
                        wid_files += 1
                        wid_bytes += sz
                    elif err:
                        wid_failed = True

            # 2. Client addons/<wid>.* (manual / unsubscribed items stored in addons root)
            if client_addons_dir is not None and client_addons_dir.is_dir():
                for ext in file_exts:
                    ok, sz, err = unlink_file(client_addons_dir / f"{w}{ext}")
                    if ok:
                        wid_files += 1
                        wid_bytes += sz
                    elif err:
                        wid_failed = True

            # 3. Offline cache _workshop_cache/<wid>.*, _manual_cache/<wid>.*, and server addons/workshop (when distinct)
            for extra_dir in (ws_cache_dir, manual_cache_dir, srv_cache_dir, srv_addons_dir, srv_ws_dir):
                if extra_dir is not None and extra_dir.is_dir():
                    for ext in file_exts:
                        ok, sz, err = unlink_file(extra_dir / f"{w}{ext}")
                        if ok:
                            wid_files += 1
                            wid_bytes += sz
                        elif err:
                            wid_failed = True

            # 4. Symlinks / hardlinks inside library_root/<campaign_key>/
            if lib_root is not None and lib_root.is_dir():
                target_names = {f"{w}.vpk", f"ws_{w}.vpk"}
                for camp_dir in list(lib_root.iterdir()):
                    if not camp_dir.is_dir() or camp_dir.name.startswith(("_", ".")):
                        continue
                    removed_in_camp = False
                    for entry in list(camp_dir.iterdir()):
                        match = entry.name.lower() in target_names
                        if not match and entry.is_symlink():
                            try:
                                link_dst = os.readlink(entry)
                                if Path(link_dst).name.lower() == f"{w}.vpk":
                                    match = True
                            except OSError:
                                pass
                        if match:
                            ok, _, err = unlink_file(entry)
                            if ok:
                                wid_files += 1
                                removed_in_camp = True
                            elif err:
                                wid_failed = True
                    if removed_in_camp:
                        try:
                            if not any(camp_dir.iterdir()):
                                camp_dir.rmdir()
                        except OSError:
                            pass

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

        # Also clean up non-numeric local manual VPKs ("local:<filename>.vpk")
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
            if lib_root is not None and lib_root.is_dir():
                fn_low = fname.lower()
                for camp_dir in list(lib_root.iterdir()):
                    if not camp_dir.is_dir() or camp_dir.name.startswith(("_", ".")):
                        continue
                    removed_in_camp = False
                    for entry in list(camp_dir.iterdir()):
                        match = entry.name.lower() == fn_low
                        if not match and entry.is_symlink():
                            try:
                                if Path(os.readlink(entry)).name.lower() == fn_low:
                                    match = True
                            except OSError:
                                pass
                        if match:
                            ok, _, err = unlink_file(entry)
                            if ok:
                                wid_files += 1
                                removed_in_camp = True
                            elif err:
                                wid_failed = True
                    if removed_in_camp:
                        try:
                            if not any(camp_dir.iterdir()):
                                camp_dir.rmdir()
                        except OSError:
                            pass
            if wid_failed:
                failed_wids.append(raw_id)
            else:
                deleted_wids.append(raw_id)
            total_files += wid_files
            total_bytes += wid_bytes
            if wid_files > 0:
                mb = wid_bytes / 1048576.0
                self.push_log(f"[完成] 已{action_label}本地手动 VPK {fname}（清理 {wid_files} 个文件/链接，释放 {mb:.1f} MB）")

        if meta_dirty and lib_str:
            try:
                meta_cache_path.write_text(json.dumps(meta_cache, ensure_ascii=False, indent=2), encoding="utf-8")
            except Exception:
                pass

        # Prune deleted wids from client_meta_cache.json
        if deleted_wids and client_mgr.CLIENT_META_CACHE_PATH.is_file():
            try:
                cm = json.loads(client_mgr.CLIENT_META_CACHE_PATH.read_text(encoding="utf-8"))
                if isinstance(cm, dict):
                    cm_changed = False
                    for w in deleted_wids:
                        if w in cm:
                            cm.pop(w, None)
                            cm_changed = True
                    if cm_changed:
                        client_mgr.CLIENT_META_CACHE_PATH.write_text(
                            json.dumps(cm, ensure_ascii=False, indent=2),
                            encoding="utf-8",
                        )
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
        Delete locally downloaded VPK/preview files and library symlinks for unsubscribed items,
        strictly skipping any item present in manual workshop_sources.txt (including collections).
        """
        return self._cleanup_local_files(
            wids,
            skip_manual=True,
            remove_manual_entries=False,
            action_label="自动删除取消订阅的",
        )

    def delete_local_items(self, wids: list[str]) -> dict:
        """
        Remove manual workshop_sources.txt entries (if any) and delete all local files
        (addons/, addons/workshop/, _workshop_cache/, symlinks, caches, addonlist.txt)
        without altering Steam cloud subscriptions.
        """
        return self._cleanup_local_files(
            wids,
            skip_manual=False,
            remove_manual_entries=True,
            action_label="删除",
        )

    def delete_client_vpk_files(self, rel_keys: list[str]) -> dict:
        """
        Safely delete standalone local VPK files inside client left4dead2/addons/ by rel_key,
        pruning matching entries from addonlist.txt.
        """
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
            if not rk or ".." in rk.split("\\"):
                continue
            try:
                target = (addons_root / rk).resolve()
                target.relative_to(addons_root)
            except Exception:
                failed_keys.append(rk)
                continue
            if not target.exists() and not target.is_symlink():
                deleted_keys.append(rk)
                continue
            try:
                sz = target.stat().st_size if not target.is_symlink() else 0
                target.unlink()
                total_files += 1
                total_bytes += sz
                # Also remove matching sibling preview image if inside workshop/
                if target.parent.name.lower() == "workshop":
                    for ext in (".jpg", ".png"):
                        sib = target.with_suffix(ext)
                        if sib.is_file():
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
            prune_lower = {k.lower() for k in deleted_keys}
            try:
                addonlist_path = client_l4d2 / "addonlist.txt"
                if addonlist_path.is_file():
                    raw_text = addonlist_path.read_text(encoding="utf-8", errors="replace")
                    lines = raw_text.splitlines(keepends=True)
                    new_lines = []
                    changed = False
                    for line in lines:
                        m = re.match(r'^\s*"([^"]+)"\s+"[01]"\s*$', line.strip())
                        if m and m.group(1).replace("/", "\\").lower() in prune_lower:
                            changed = True
                            continue
                        new_lines.append(line)
                    if changed:
                        addonlist_path.write_text("".join(new_lines), encoding="utf-8")
            except Exception as exc:
                self.push_log(f"[警告] 更新 addonlist.txt 失败：{exc}")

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
            helper_cfg = {
                "server_root": str(srv_root),
                "left4dead2_dir": str(srv_l4d2_dir),
                "library_root": str(self.cfg.get("library_root") or ""),
            }
            (dst_tools / "config.json").write_text(
                json.dumps(helper_cfg, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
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

        if server_reuse_client is not None:
            self.cfg["server_reuse_client"] = bool(server_reuse_client)

        if self.app_mode != "client":
            if srv_str:
                p = Path(srv_str)
                if (p / "left4dead2" / "addons").is_dir() or (p / "left4dead2" / "gameinfo.txt").is_file():
                    p = p / "left4dead2"
                self.cfg["left4dead2_dir"] = str(p)
                self.cfg["server_root"] = str(p.parent) if p.name.lower() == "left4dead2" else str(p)
                addons_copied = self.auto_install_addons(p)
            else:
                self.cfg.pop("left4dead2_dir", None)
                self.cfg.pop("server_root", None)

        # In dedicated server mode (server_reuse_client=False), preserve any stored client path
        # so switching back to Client Mode or re-enabling client reuse keeps it intact.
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

        if self.app_mode != "client":
            if lib_str:
                self.cfg["library_root"] = lib_str
            else:
                self.cfg.pop("library_root", None)

        if steamcmd_str:
            sp = Path(steamcmd_str)
            if sp.is_dir() and (sp / "steamcmd.exe").is_file():
                sp = sp / "steamcmd.exe"
            self.cfg["steamcmd_exe"] = str(sp)
        else:
            self.cfg.pop("steamcmd_exe", None)

        self.cfg["python_exe"] = _resolve_console_python(self.cfg)
        self.write_cfg()
        if self.app_mode != "client" and srv_str:
            self.sync_server_helper(Path(self.cfg["left4dead2_dir"]))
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

    def run_sync_task(self, extra_args: list[str], kind: str) -> dict:
        with self.lock:
            if self.running:
                return {"ok": False, "error": "busy"}
            self.running = True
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
                    self.proc = proc

                assert proc.stdout is not None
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
                with self.lock:
                    was_stopped = (self.proc is None)
                    self.proc = None
                    self.running = False
                    finished_kind = self.pending_kind
                    self.pending_kind = ""

                if not was_stopped and rc == 0 and finished_kind == "check_subs":
                    jp = self.pending_json_path
                    if jp and jp.is_file():
                        try:
                            data = json.loads(jp.read_text(encoding="utf-8"))
                            self.push_event("subscriptions", {
                                "items": data.get("items", []),
                                "subscribed_wids": data.get("subscribed_wids"),
                                "scan_mode": task_mode,
                                "server_reuse_client": task_reuse,
                            })
                        except Exception as exc:
                            self.push_log(f"[WARN] Failed to parse subscriptions JSON: {exc}")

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
            proc = self.proc
            self.proc = None
        if proc is not None and proc.poll() is None:
            try:
                # Terminate full process tree (handles child steamcmd.exe cleanly on Windows)
                subprocess.run(
                    ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                )
            except Exception:
                try:
                    proc.terminate()
                except Exception:
                    pass


_CTRL = _BackendController()


class OnDemandApi:
    """Clean JS-API bridge exposed to PyWebView frontend (public methods only)."""

    def get_initial_state(self) -> dict:
        accounts, active_id = _CTRL.get_merged_accounts()
        manual_wids = list(steam_auth.get_manual_workshop_ids()) if hasattr(steam_auth, "get_manual_workshop_ids") else []
        return {
            "app_mode": _CTRL.app_mode,
            "cfg": dict(_CTRL.cfg),
            "server_reuse_client": _CTRL.is_server_reuse_client(),
            "ui_cfg": dict(_CTRL.ui_cfg),
            "client_cfg": dict(_CTRL.client_cfg),
            "download_mode": sync_mod.normalize_download_mode(_CTRL.cfg.get("download_mode", "http")),
            "download_threads": sync_mod.clamp_download_threads(_CTRL.cfg.get("download_threads", 16)),
            "presets": client_mgr.load_presets(),
            "accounts": accounts,
            "active_account_id": active_id,
            "cold_mode": _CTRL.is_cold_mode(),
            "running": _CTRL.running,
            "is_maximized": _CTRL.is_maximized,
            "tag_groups": steam_auth.L4D2_TAG_GROUPS,
            "manual_wids": manual_wids,
            "subscribed_wids": _CTRL.get_subscribed_wids(active_id),
        }

    def _update_window_title(self) -> None:
        win = _CTRL.window
        if win is None or not hasattr(win, "set_title"):
            return
        try:
            is_zh = _CTRL.ui_cfg.get("lang") == "zh"
            if _CTRL.app_mode == "client":
                t = "L4D2 创意工坊与地图管理 · 客户端" if is_zh else "L4D2 Workshop & Map Manager · Client"
            else:
                t = "L4D2 创意工坊与地图管理 · 服务端" if is_zh else "L4D2 Workshop & Map Manager · Server"
            win.set_title(t)
        except Exception:
            pass

    def set_app_mode(self, mode: str) -> dict:
        new_mode = "client" if str(mode).lower() == "client" else "server"
        _CTRL.app_mode = new_mode
        _CTRL.ui_cfg["app_mode"] = new_mode
        _CTRL.write_ui_cfg()
        if new_mode == "server" and str(_CTRL.cfg.get("left4dead2_dir") or "").strip():
            _CTRL.sync_server_helper(Path(str(_CTRL.cfg["left4dead2_dir"])))
        self._update_window_title()
        return {"ok": True, "app_mode": new_mode, "cold_mode": _CTRL.is_cold_mode()}

    def save_ui_prefs(self, theme: str, lang: str, log_collapsed: bool) -> dict:
        _CTRL.ui_cfg["theme"] = "dark" if theme == "dark" else "light"
        _CTRL.ui_cfg["lang"] = "en" if lang == "en" else "zh"
        _CTRL.ui_cfg["log_collapsed"] = bool(log_collapsed)
        _CTRL.write_ui_cfg()
        self._update_window_title()
        return {"ok": True}

    def save_download_prefs(self, download_mode: str, download_threads: int) -> dict:
        mode = sync_mod.normalize_download_mode(download_mode)
        threads = sync_mod.clamp_download_threads(download_threads)
        _CTRL.cfg["download_mode"] = mode
        _CTRL.cfg["download_threads"] = threads
        _CTRL.write_cfg()
        return {"ok": True, "download_mode": mode, "download_threads": threads}

    def save_paths(self, srv: str, client: str, lib: str, steamcmd: str, server_reuse_client=None) -> dict:
        return _CTRL.save_paths(srv, client, lib, steamcmd, server_reuse_client=server_reuse_client)

    def detect_client_dir(self) -> dict:
        detected = client_mgr.detect_client_l4d2_dir()
        if detected:
            return {"ok": True, "path": str(detected)}
        return {"ok": False, "path": ""}

    def browse_path(self, kind: str) -> dict:
        win = _CTRL.window
        if win is None:
            return {"cancelled": True}

        key_map = {
            "srv": "left4dead2_dir",
            "client": "client_left4dead2_dir",
            "lib": "library_root",
            "steamcmd": "steamcmd_exe",
        }
        cur = str(_CTRL.cfg.get(key_map.get(kind, ""), "") or "").strip()
        initial_dir = ""
        if cur:
            p = Path(cur)
            if p.is_dir():
                initial_dir = str(p)
            elif p.parent.is_dir():
                initial_dir = str(p.parent)

        folder_type = getattr(getattr(webview, "FileDialog", None), "FOLDER", getattr(webview, "FOLDER_DIALOG", 20))
        res = win.create_file_dialog(folder_type, directory=initial_dir)
        if not res:
            return {"cancelled": True}

        chosen = str(res[0] if isinstance(res, (list, tuple)) else res).strip()
        if not chosen:
            return {"cancelled": True}

        srv = str(_CTRL.cfg.get("left4dead2_dir", ""))
        client = str(_CTRL.cfg.get("client_left4dead2_dir", ""))
        lib = str(_CTRL.cfg.get("library_root", ""))
        steamcmd = str(_CTRL.cfg.get("steamcmd_exe", ""))

        if kind == "srv":
            srv = chosen
        elif kind == "client":
            client = chosen
        elif kind == "lib":
            lib = chosen
        elif kind == "steamcmd":
            steamcmd = chosen

        out = _CTRL.save_paths(srv, client, lib, steamcmd)
        out["cancelled"] = False
        return out

    def select_account(self, account_id: str) -> dict:
        aid = str(account_id or "").strip()
        if aid:
            _CTRL.cfg["active_account_id"] = aid
        else:
            _CTRL.cfg.pop("active_account_id", None)
        _CTRL.write_cfg()
        return {"ok": True, "subscribed_wids": _CTRL.get_subscribed_wids(aid)}

    def logout_account(self, account_id: str) -> dict:
        accounts, _ = _CTRL.get_merged_accounts()
        target = next((a for a in accounts if a["account_id"] == str(account_id)), None)
        if not target:
            return {"ok": True, "kind": "none", "accounts": accounts, "active_account_id": ""}

        aid = target["account_id"]
        name = target.get("persona_name") or target.get("account_name") or aid
        if target.get("source") == "qr":
            steam_auth.remove_session_account(aid)
            if _CTRL.cfg.get("active_account_id") == aid:
                _CTRL.cfg.pop("active_account_id", None)
                _CTRL.write_cfg()
            new_accounts, new_active = _CTRL.get_merged_accounts()
            return {
                "ok": True,
                "kind": "qr",
                "name": name,
                "accounts": new_accounts,
                "active_account_id": new_active,
            }
        _CTRL.cfg.pop("active_account_id", None)
        _CTRL.write_cfg()
        new_accounts, new_active = _CTRL.get_merged_accounts()
        return {
            "ok": True,
            "kind": "local",
            "name": name,
            "accounts": new_accounts,
            "active_account_id": new_active,
        }

    def start_qr_login(self) -> dict:
        _CTRL.qr_cancel_event.set()
        cancel_evt = threading.Event()
        _CTRL.qr_cancel_event = cancel_evt

        def worker() -> None:
            try:
                session = steam_auth.begin_qr_auth()
                client_id = session["client_id"]
                request_id = session["request_id"]
                interval = max(2.0, float(session.get("interval", 5.0) or 5.0))
                if cancel_evt.is_set():
                    return
                _CTRL.push_event("qr_ready", {
                    "data_uri": _qr_matrix_to_data_uri(session["challenge_url"]),
                })
                while not cancel_evt.is_set():
                    if cancel_evt.wait(interval):
                        return
                    res = steam_auth.poll_qr_auth(client_id, request_id)
                    if cancel_evt.is_set():
                        return
                    if res["status"] == "ok":
                        acc = res["account"]
                        steam_auth.save_session_account(acc)
                        _CTRL.cfg["active_account_id"] = acc.get("account_id", "")
                        _CTRL.write_cfg()
                        accounts, active_id = _CTRL.get_merged_accounts()
                        _CTRL.push_event("qr_success", {
                            "display_name": acc.get("persona_name") or acc.get("account_name") or acc.get("account_id"),
                            "accounts": accounts,
                            "active_account_id": active_id,
                            "subscribed_wids": _CTRL.get_subscribed_wids(active_id, use_cloud=True),
                        })
                        return
                    if res["status"] == "refresh_qr":
                        client_id = res["client_id"]
                        _CTRL.push_event("qr_refresh", {
                            "data_uri": _qr_matrix_to_data_uri(res["challenge_url"]),
                        })
            except Exception as exc:
                if not cancel_evt.is_set():
                    _CTRL.push_event("qr_error", {"error": str(exc)})

        threading.Thread(target=worker, daemon=True).start()
        return {"ok": True}

    def cancel_qr_login(self) -> dict:
        _CTRL.qr_cancel_event.set()
        return {"ok": True}

    def check_subscriptions(self, account_id: str, include_all_types: bool = False) -> dict:
        lib_str = str(_CTRL.cfg.get("library_root") or "").strip()
        use_client = (_CTRL.app_mode == "client") or _CTRL.is_server_reuse_client()
        client_dir = sync_mod.resolve_client_l4d2_dir(_CTRL.cfg) if use_client else None
        if _CTRL.app_mode == "server" and not _CTRL.is_server_reuse_client():
            if not lib_str:
                return {"ok": False, "error_key": "need_lib"}
        elif not lib_str and client_dir is None:
            return {"ok": False, "error_key": "need_client_or_lib"}
        tmp = Path(tempfile.gettempdir()) / "l4d2_ondemand_subs.json"
        _CTRL.pending_json_path = tmp
        args = ["--list-subscriptions-json", str(tmp)]
        if include_all_types:
            args.append("--include-all-types")
        if account_id:
            args.extend(["--account-id", str(account_id)])
        return _CTRL.run_sync_task(args, kind="check_subs")

    def download_selected(self, wids: list[str], account_id: str = "") -> dict:
        lib_str = str(_CTRL.cfg.get("library_root") or "").strip()
        use_client = (_CTRL.app_mode == "client") or _CTRL.is_server_reuse_client()
        client_dir = sync_mod.resolve_client_l4d2_dir(_CTRL.cfg) if use_client else None
        if _CTRL.app_mode == "server" and not _CTRL.is_server_reuse_client():
            if not lib_str:
                return {"ok": False, "error_key": "need_lib"}
        elif not lib_str and client_dir is None:
            return {"ok": False, "error_key": "need_client_or_lib"}
        clean = [str(w).strip() for w in (wids or []) if str(w).strip().isdigit()]
        if not clean:
            return {"ok": False, "error_key": "no_selection"}
        aid = str(account_id or _CTRL.cfg.get("active_account_id") or "").strip()
        dl_mode = sync_mod.normalize_download_mode(_CTRL.cfg.get("download_mode", "http"))
        dl_threads = sync_mod.clamp_download_threads(_CTRL.cfg.get("download_threads", 16))
        args = [
            "--download-ids", ",".join(clean),
            "--download-mode", dl_mode,
            "--threads", str(dl_threads),
        ]
        if aid:
            args.extend(["--account-id", aid])
        rt_add = sorted(_CTRL.runtime_sub_added.get(aid, set()))
        rt_rem = sorted(_CTRL.runtime_sub_removed.get(aid, set()))
        if rt_add:
            args.extend(["--runtime-sub-added", ",".join(rt_add)])
        if rt_rem:
            args.extend(["--runtime-sub-removed", ",".join(rt_rem)])
        return _CTRL.run_sync_task(args, kind="download")

    # =========================================================================
    # Client Addons (addonlist.txt, Campaign Grouping, Conflicts, Presets, A2S)
    # =========================================================================

    def _client_scan_kwargs(self) -> tuple[str, str, str]:
        cdir_p = sync_mod.resolve_client_l4d2_dir(_CTRL.cfg)
        cdir = str(cdir_p).strip() if cdir_p is not None else ""
        lib_str = str(_CTRL.cfg.get("library_root") or "").strip()
        srv_str = str(_CTRL.cfg.get("left4dead2_dir") or "").strip()
        return cdir, lib_str, srv_str

    def scan_client_addons(self) -> dict:
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        return client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)

    def _log_hot_reload(self, res: dict, connect_addr: str = "") -> None:
        if not isinstance(res, dict):
            return
        if res.get("hot_reloaded"):
            if connect_addr:
                _CTRL.push_log(f"[热刷新] 已通知运行中的 L4D2 自动刷新附加组件并直连 {connect_addr}（无需手动点附加组件）。")
            else:
                _CTRL.push_log("[热刷新] 已通知运行中的 L4D2 自动执行 update_addon_paths; mission_reload（无需手动点附加组件）。")
        elif res.get("hot_reload_reason") == "access_denied":
            _CTRL.push_log("[提示] 检测到运行中的 L4D2 权限高于本工具，无法自动推送热刷新；请以同等权限运行本工具或在游戏内控制台输入 update_addon_paths。")

    def set_client_addon_states(self, state_map: dict) -> dict:
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        res = client_mgr.commit_client_states(cdir, state_map or {}, library_root=lib_str, server_left4dead2_dir=srv_str)
        if res.get("ok"):
            _CTRL.push_log(f"[客户端] 已更新 addonlist.txt：启用 {res.get('applied_enabled', 0)} 项，禁用 {res.get('applied_disabled', 0)} 项。")
            self._log_hot_reload(res)
        return res

    def toggle_client_group(self, group_key: str, enabled: bool) -> dict:
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        cur = client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)
        if not cur.get("ok"):
            return cur
        gkey = str(group_key or "")
        grp = next((g for g in cur["groups"] if g["key"] == gkey), None)
        if grp is None:
            return cur
        updates = {rk: bool(enabled) for rk in grp.get("rel_keys", [])}
        res = client_mgr.commit_client_states(cdir, updates, library_root=lib_str, server_left4dead2_dir=srv_str)
        if res.get("ok"):
            act = "启用" if enabled else "禁用"
            _CTRL.push_log(f"[客户端] 已整组{act}战役「{grp['title']}」（共 {len(updates)} 个 VPK）。")
            self._log_hot_reload(res)
        return res

    def enable_only_client_campaigns(self, rel_keys: list[str], group_keys: list[str], keep_mods: bool = True) -> dict:
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        cur = client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)
        if not cur.get("ok"):
            return cur
        sel_rel = {str(k).replace("/", "\\").lower() for k in (rel_keys or [])}
        sel_grp = {str(g) for g in (group_keys or []) if g}
        # Expand any selected VPK that belongs to a campaign group so all companion parts stay together!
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
        res = client_mgr.commit_client_states(cdir, updates, library_root=lib_str, server_left4dead2_dir=srv_str)
        if res.get("ok"):
            _CTRL.push_log(f"[客户端] 已仅启用选中战役并写入 addonlist.txt（启用 {res.get('applied_enabled', 0)} / 禁用 {res.get('applied_disabled', 0)}）。")
            self._log_hot_reload(res)
        return res

    def disable_all_client_campaigns(self, keep_mods: bool = True) -> dict:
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
        res = client_mgr.commit_client_states(cdir, updates, library_root=lib_str, server_left4dead2_dir=srv_str)
        if res.get("ok"):
            _CTRL.push_log(f"[客户端] 已禁用全部三方战役（当前启用 {res.get('applied_enabled', 0)} 项）。")
            self._log_hot_reload(res)
        return res

    def set_all_client_addons(self, enabled: bool) -> dict:
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        cur = client_mgr.scan_client_addons(cdir, library_root=lib_str, server_left4dead2_dir=srv_str)
        if not cur.get("ok"):
            return cur
        updates = {it["rel_key"]: bool(enabled) for it in cur["items"]}
        res = client_mgr.commit_client_states(cdir, updates, library_root=lib_str, server_left4dead2_dir=srv_str)
        if res.get("ok"):
            act = "全部启用" if enabled else "全部禁用"
            _CTRL.push_log(f"[客户端] 已{act}所有本地 VPK（共 {len(updates)} 项）。")
            self._log_hot_reload(res)
        return res

    def save_client_prefs(self, prefs: dict) -> dict:
        _CTRL.client_cfg = client_mgr.save_client_config(prefs or {})
        return {"ok": True, "client_cfg": dict(_CTRL.client_cfg)}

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
            _CTRL.push_log(f"[客户端] 已保存启用预设「{name}」（记录 {len(enabled_keys)} 个已启用 VPK）。")
        return res

    def delete_client_preset(self, preset_id: str) -> dict:
        return client_mgr.delete_preset(preset_id)

    def apply_client_preset(self, preset_id: str) -> dict:
        cdir, lib_str, srv_str = self._client_scan_kwargs()
        res = client_mgr.apply_preset(cdir, preset_id, library_root=lib_str, server_left4dead2_dir=srv_str)
        if res.get("ok"):
            _CTRL.push_log(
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
        addr = str(server_addr or "").strip()
        if not silent:
            _CTRL.client_cfg = client_mgr.save_client_config({
                "server_addr": addr,
                "keep_mods": bool(keep_mods),
                "auto_reconnect": bool(auto_reconnect),
            })
        cdir, lib_str, srv_str = self._client_scan_kwargs()

        prefetched = None
        if silent:
            ok, srv_name, map_or_err = client_mgr.query_a2s_info(addr, timeout=1.2)
            if not ok:
                return {"ok": False, "silent": True, "a2s_error": map_or_err}
            if map_or_err == _CTRL.last_a2s_map:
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
        )
        if res.get("ok"):
            _CTRL.last_a2s_map = str(res.get("map_name") or "")
            titles = ", ".join(res.get("matched_titles") or [])
            addons_changed = bool(res.get("addons_changed", True))

            if silent and not addons_changed:
                _CTRL.push_log(
                    f"[A2S] 服务器「{res.get('server_name')}」切换至 {res.get('map_name')}（对应战役已启用，无需重载/重连）。"
                )
                return res

            if titles:
                _CTRL.push_log(
                    f"[A2S] 服务器「{res.get('server_name')}」地图 {res.get('map_name')} → 已整组启用：{titles}（{res.get('matched_vpk_count', 0)} 个 VPK）"
                )
            else:
                _CTRL.push_log(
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
                # Auto-reconnect ONLY when server switched to a matched custom campaign whose addons just changed!
                # Must disconnect first because L4D2's update_addon_paths silently no-ops while connected (m_nSignonState >= 2).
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
                        _CTRL.push_log(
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
            _CTRL.push_log(f"[警告] A2S 查服失败 ({addr})：{res.get('a2s_error')}")
        return res

    def open_client_addons_dir(self) -> dict:
        cdir, _, _ = self._client_scan_kwargs()
        addons = (Path(cdir) / "addons") if cdir else None
        if addons is not None and addons.is_dir():
            os.startfile(str(addons))
            return {"ok": True}
        return {"ok": False, "error_key": "client_bad_dir"}

    def launch_l4d2(self) -> dict:
        try:
            os.startfile("steam://rungameid/550")
            return {"ok": True}
        except Exception:
            webbrowser.open("steam://rungameid/550")
            return {"ok": True}

    def rebuild_index(self) -> dict:
        if not str(_CTRL.cfg.get("left4dead2_dir") or "").strip() or not str(_CTRL.cfg.get("library_root") or "").strip():
            return {"ok": False, "error_key": "need_paths"}
        return _CTRL.run_sync_task(["--no-download"], kind="index")

    def enable_cold_mode(self) -> dict:
        if not str(_CTRL.cfg.get("left4dead2_dir") or "").strip() or not str(_CTRL.cfg.get("library_root") or "").strip():
            return {"ok": False, "error_key": "need_paths"}
        return _CTRL.run_sync_task(["--enable-cold-mode", "--no-download"], kind="enable")

    def disable_cold_mode(self) -> dict:
        if not str(_CTRL.cfg.get("left4dead2_dir") or "").strip() or not str(_CTRL.cfg.get("library_root") or "").strip():
            return {"ok": False, "error_key": "need_paths"}
        return _CTRL.run_sync_task(["--disable-cold-mode"], kind="disable")

    def stop_task(self) -> dict:
        _CTRL.stop_task()
        return {"ok": True}

    def relaunch_as_admin(self) -> dict:
        pyw = Path(sys.executable).with_name("pythonw.exe")
        exe = str(pyw) if pyw.is_file() else sys.executable
        mode_arg = f' --mode {_CTRL.app_mode}' if _CTRL.app_mode else ""
        ret = ctypes.windll.shell32.ShellExecuteW(
            None, "runas", exe, f'"{Path(__file__).resolve()}"{mode_arg}', str(TOOLS_DIR), 1
        )
        if ret > 32:
            self.win_close()
            return {"ok": True}
        return {"ok": False}

    def search_workshop(self, query: str) -> dict:
        return self.browse_workshop({"query": str(query or "").strip(), "sort": "textsearch", "page": 1, "req_id": 0})

    def browse_workshop(self, params: dict) -> dict:
        p = params if isinstance(params, dict) else {}
        req_id = int(p.get("req_id", 0) or 0)
        query = str(p.get("query", "") or "").strip()
        sort = str(p.get("sort", "trend") or "trend")
        days = int(p.get("days", 7) if p.get("days") is not None else 7)
        tags = list(p.get("tags") or [])
        page = int(p.get("page", 1) or 1)
        id_mode = bool(p.get("id_mode", False))

        def worker() -> None:
            try:
                res = steam_auth.browse_workshop(
                    query=query, sort=sort, days=days, tags=tags, page=page, id_mode=id_mode
                )
                res["req_id"] = req_id
                _CTRL.push_event("ws_browse_done", res)
            except Exception as exc:
                _CTRL.push_event("ws_browse_error", {"req_id": req_id, "error": str(exc)})

        threading.Thread(target=worker, daemon=True).start()
        return {"ok": True}

    def get_workshop_detail(self, wid: str, req_id: int = 0) -> dict:
        clean_id = str(wid or "").strip()
        rid = int(req_id or 0)

        def worker() -> None:
            try:
                detail = steam_auth.get_workshop_detail(clean_id)
                detail["req_id"] = rid
                _CTRL.push_event("ws_detail_done", detail)
            except Exception as exc:
                _CTRL.push_event("ws_detail_error", {"req_id": rid, "wid": clean_id, "error": str(exc)})

        threading.Thread(target=worker, daemon=True).start()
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
        aid = str(account_id or _CTRL.cfg.get("active_account_id") or "").strip()
        clean_ids = [str(w).strip() for w in (wids or []) if str(w).strip().isdigit()]
        if not clean_ids:
            return {"ok": False, "error": "No valid Workshop IDs"}
        is_unsub = bool(unsubscribe)

        def worker() -> None:
            res = steam_auth.subscribe_workshop_items(aid, clean_ids, unsubscribe=is_unsub)
            succeeded = [str(x) for x in (res.get("succeeded") or [])]
            if succeeded:
                added_set = _CTRL.runtime_sub_added.setdefault(aid, set())
                rem_set = _CTRL.runtime_sub_removed.setdefault(aid, set())
                for wid in succeeded:
                    if is_unsub:
                        added_set.discard(wid)
                        rem_set.add(wid)
                    else:
                        rem_set.discard(wid)
                        added_set.add(wid)
                action_cn = "取消订阅" if is_unsub else "订阅"
                _CTRL.push_log(f"[完成] Steam 创意工坊{action_cn}成功：{', '.join(succeeded)}")
                if is_unsub:
                    cleanup = _CTRL.cleanup_unsubscribed_files(succeeded)
                    res.update(cleanup)
            res["account_id"] = aid
            res["subscribed_wids"] = _CTRL.get_subscribed_wids(aid, use_cloud=True)
            _CTRL.push_event("ws_subscribe_done", res)

        threading.Thread(target=worker, daemon=True).start()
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
        return _CTRL.delete_local_items(wids or [])

    def delete_client_vpk_files(self, rel_keys: list[str]) -> dict:
        return _CTRL.delete_client_vpk_files(rel_keys or [])

    def get_sync_report(self) -> dict:
        lib_str = str(_CTRL.cfg.get("library_root") or "").strip()
        if not lib_str:
            return {"ok": False, "exists": False}
        report = Path(lib_str) / "_sync_report.txt"
        if not report.is_file():
            return {"ok": True, "exists": False, "path": str(report)}
        text = report.read_text(encoding="utf-8", errors="replace")
        return {"ok": True, "exists": True, "content": text, "path": str(report)}

    def open_sync_report_external(self) -> dict:
        lib_str = str(_CTRL.cfg.get("library_root") or "").strip()
        if not lib_str:
            return {"ok": False}
        report = Path(lib_str) / "_sync_report.txt"
        if report.is_file():
            os.startfile(str(report))
            return {"ok": True}
        return {"ok": False}

    def win_start_drag(self) -> dict:
        ok = _start_native_drag(_CTRL.window)
        return {"ok": ok}

    def win_minimize(self) -> dict:
        if _CTRL.window:
            _CTRL.window.minimize()
        return {"ok": True}

    def win_toggle_maximize(self) -> dict:
        win = _CTRL.window
        if win:
            if _CTRL.is_maximized:
                win.restore()
                _CTRL.is_maximized = False
            else:
                win.maximize()
                _CTRL.is_maximized = True
        return {"maximized": _CTRL.is_maximized}

    def win_close(self) -> dict:
        _CTRL.qr_cancel_event.set()
        _CTRL.stop_task()
        win = _CTRL.window
        _CTRL.window = None
        if win:
            win.destroy()
        return {"ok": True}


def main() -> None:
    _enable_hidpi()
    bg = "#111113" if _CTRL.ui_cfg.get("theme") == "dark" else "#F6F5F1"
    is_zh = _CTRL.ui_cfg.get("lang") == "zh"
    if _CTRL.app_mode == "client":
        title = "L4D2 创意工坊与地图管理 · 客户端" if is_zh else "L4D2 Workshop & Map Manager · Client"
    else:
        title = "L4D2 创意工坊与地图管理 · 服务端" if is_zh else "L4D2 Workshop & Map Manager · Server"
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
    _CTRL.window = window

    def _on_maximized() -> None:
        _CTRL.is_maximized = True
        _CTRL.push_event("win_state", {"maximized": True})

    def _on_restored() -> None:
        _CTRL.is_maximized = False
        _CTRL.push_event("win_state", {"maximized": False})

    def _on_closing() -> None:
        _CTRL.window = None
        _CTRL.qr_cancel_event.set()
        _CTRL.stop_task()

    window.events.maximized += _on_maximized
    window.events.restored += _on_restored
    window.events.closing += _on_closing
    webview.start(gui="edgechromium", debug=False)


if __name__ == "__main__":
    main()
