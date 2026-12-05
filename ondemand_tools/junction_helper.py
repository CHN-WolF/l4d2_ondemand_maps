#!/usr/bin/env python3
"""
L4D2 On-Demand Map Loader — Instant Windows NTFS Junction Helper
Zero RCON, zero file copying, zero WinError 32.
Watches addons/sourcemod/data/ondemand_maps/req.txt and atomically repoints
addons/workshop between C:\\L4D2_MapLibrary\\_empty and C:\\L4D2_MapLibrary\\<campaign>.
"""

import argparse
import ctypes
from ctypes import wintypes
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

FILE_ATTRIBUTE_REPARSE_POINT = 0x0400
INVALID_FILE_ATTRIBUTES = 0xFFFFFFFF
ERROR_ALREADY_EXISTS = 183
VALID_KEY_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")

if os.name == "nt":
    import _winapi
    _KERNEL32 = ctypes.WinDLL("kernel32", use_last_error=True)
    _KERNEL32.CreateMutexW.argtypes = [wintypes.LPVOID, wintypes.BOOL, wintypes.LPCWSTR]
    _KERNEL32.CreateMutexW.restype = wintypes.HANDLE
    _KERNEL32.CloseHandle.argtypes = [wintypes.HANDLE]
    _KERNEL32.CloseHandle.restype = wintypes.BOOL
    _KERNEL32.GetFileAttributesW.argtypes = [wintypes.LPCWSTR]
    _KERNEL32.GetFileAttributesW.restype = ctypes.c_uint32
else:
    _winapi = None
    _KERNEL32 = None


def log(msg: str) -> None:
    ts = datetime.now().strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def acquire_single_instance_mutex(name: str = "Local\\L4D2_OnDemand_JunctionHelper"):
    if _KERNEL32 is None:
        return None
    ctypes.set_last_error(0)
    handle = _KERNEL32.CreateMutexW(None, False, name)
    if not handle:
        return None
    if ctypes.get_last_error() == ERROR_ALREADY_EXISTS:
        _KERNEL32.CloseHandle(handle)
        return None
    return handle


def is_reparse_point(path: Path) -> bool:
    if not os.path.lexists(path) or _KERNEL32 is None:
        return False
    attrs = _KERNEL32.GetFileAttributesW(str(path))
    return attrs != INVALID_FILE_ATTRIBUTES and bool(attrs & FILE_ATTRIBUTE_REPARSE_POINT)


def is_process_running(image_name: str = "srcds.exe") -> bool:
    try:
        res = subprocess.run(
            ["tasklist", "/FI", f"IMAGENAME eq {image_name}", "/NH"],
            capture_output=True,
            timeout=5,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        return image_name.lower().encode("ascii") in (res.stdout or b"").lower()
    except Exception:
        return True  # fail-safe: assume running


def atomic_write(path: Path, text: str) -> None:
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    try:
        tmp.write_text(text, encoding="utf-8", newline="\n")
        for attempt in range(5):
            try:
                os.replace(tmp, path)
                return
            except PermissionError:
                if attempt == 4:
                    raise
                time.sleep(0.03)
    finally:
        try:
            if tmp.exists():
                tmp.unlink()
        except OSError:
            pass


def repoint_junction(junction_path: Path, target_dir: Path) -> tuple[bool, str]:
    if not target_dir.is_dir():
        return False, f"target_not_found:{target_dir.name}"

    if os.path.lexists(junction_path):
        if not is_reparse_point(junction_path):
            if junction_path.is_dir() and not any(junction_path.iterdir()):
                try:
                    junction_path.rmdir()
                except OSError as exc:
                    return False, f"rmdir_empty_failed:{exc}"
            else:
                return False, "workshop_is_real_dir_not_junction"
        else:
            try:
                os.rmdir(junction_path)
            except OSError as exc:
                if os.path.lexists(junction_path):
                    return False, f"rmdir_failed:{exc}"

    try:
        if _winapi is not None and hasattr(_winapi, "CreateJunction"):
            _winapi.CreateJunction(str(target_dir), str(junction_path))
        else:
            os.symlink(str(target_dir), str(junction_path), target_is_directory=True)
    except OSError as exc:
        return False, f"mklink_failed:{exc}"

    return True, ""


def load_config() -> dict:
    cfg_path = Path(__file__).resolve().parent / "config.json"
    if cfg_path.is_file():
        try:
            data = json.loads(cfg_path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}
    return {}


def main() -> int:
    parser = argparse.ArgumentParser(description="L4D2 On-Demand NTFS Junction Helper")
    parser.add_argument("--follow-srcds", action="store_true", help="Exit cleanly after srcds.exe stops")
    parser.add_argument("--no-mutex", action="store_true", help="Disable single-instance mutex (for isolated tests)")
    parser.add_argument("--ipc-dir", type=str, default="", help="Override IPC directory")
    parser.add_argument("--junction", type=str, default="", help="Override workshop junction path")
    parser.add_argument("--library", type=str, default="", help="Override cold map library root")
    parser.add_argument("--once", action="store_true", help="Process at most one request then exit (test mode)")
    args = parser.parse_args()

    mutex_handle = None
    if not args.no_mutex:
        mutex_handle = acquire_single_instance_mutex()
        if mutex_handle is None:
            log("Another junction_helper instance is already running; exiting.")
            return 0

    cfg = load_config()
    l4d2_str = str(cfg.get("left4dead2_dir") or "").strip()
    lib_str = str(cfg.get("library_root") or "").strip()
    if not args.ipc_dir and not l4d2_str:
        log("ERROR: left4dead2_dir is not configured in config.json.")
        return 1
    if not args.library and not lib_str:
        log("ERROR: library_root is not configured in config.json.")
        return 1

    l4d2_dir = Path(l4d2_str) if l4d2_str else None
    if not args.junction and l4d2_dir is None:
        log("ERROR: left4dead2_dir or --junction is required.")
        return 1
    ipc_dir = Path(args.ipc_dir) if args.ipc_dir else (l4d2_dir / "addons" / "sourcemod" / "data" / "ondemand_maps")
    junction_path = Path(args.junction) if args.junction else (l4d2_dir / "addons" / "workshop")
    library_root = Path(args.library) if args.library else Path(lib_str)

    ipc_dir.mkdir(parents=True, exist_ok=True)
    empty_dir = library_root / "_empty"
    cold_marker = library_root / ".cold_mode_enabled"

    req_path = ipc_dir / "req.txt"
    res_path = ipc_dir / "res.txt"
    hb_path = ipc_dir / "heartbeat.txt"
    mounted_path = ipc_dir / "mounted.txt"

    def is_cold_mode() -> bool:
        return cold_marker.is_file()

    log("=== L4D2 On-Demand Map Junction Helper ===")
    log(f"IPC Dir  : {ipc_dir}")
    log(f"Junction : {junction_path}")
    log(f"Library  : {library_root}")
    log(f"Cold Mode: {'ENABLED' if is_cold_mode() else 'DISABLED (standby)'}")

    # On startup, if cold mode is enabled and srcds.exe is not already running, cleanly reset junction to _empty
    if is_cold_mode() and not is_process_running("srcds.exe"):
        empty_dir.mkdir(parents=True, exist_ok=True)
        ok, err = repoint_junction(junction_path, empty_dir)
        if ok:
            atomic_write(mounted_path, "")
            log("Boot reset: workshop junction -> _empty (0 third-party maps mounted).")
        else:
            log(f"WARNING: Boot reset failed: {err}")
    elif is_cold_mode():
        log("srcds.exe already running; preserving current workshop mount state.")

    last_hb = 0.0
    last_proc_check = 0.0
    start_time = time.monotonic()
    saw_srcds = False
    srcds_gone_since = 0.0
    processed = 0

    try:
        while True:
            now = time.monotonic()

            # Write heartbeat every 2 seconds
            if now - last_hb >= 2.0:
                try:
                    atomic_write(hb_path, f"{int(time.time())}|{1 if is_cold_mode() else 0}\n")
                except Exception as exc:
                    log(f"Heartbeat write warning: {exc}")
                last_hb = now

            # Watch srcds.exe lifecycle if launched by l4d2.bat
            if args.follow_srcds and (now - last_proc_check >= 5.0):
                last_proc_check = now
                running = is_process_running("srcds.exe")
                if running:
                    saw_srcds = True
                    srcds_gone_since = 0.0
                else:
                    # Wait 120s grace before first detection, or 20s after srcds exits
                    if not saw_srcds:
                        if now - start_time > 120.0:
                            log("srcds.exe did not start within 120s; exiting helper.")
                            break
                    else:
                        if srcds_gone_since == 0.0:
                            srcds_gone_since = now
                        elif now - srcds_gone_since >= 20.0:
                            log("srcds.exe exited; resetting junction to _empty and shutting down helper.")
                            if is_cold_mode():
                                empty_dir.mkdir(parents=True, exist_ok=True)
                                repoint_junction(junction_path, empty_dir)
                                atomic_write(mounted_path, "")
                            break

            # Poll IPC request (atomically claim req.txt before reading to avoid read-unlink race)
            if req_path.is_file():
                proc_path = ipc_dir / f"req.{os.getpid()}.proc"
                raw = ""
                try:
                    try:
                        os.replace(req_path, proc_path)
                        raw = proc_path.read_text(encoding="utf-8", errors="replace").strip()
                    except PermissionError:
                        time.sleep(0.03)
                        continue
                    finally:
                        try:
                            proc_path.unlink(missing_ok=True)
                        except OSError:
                            pass

                    if not raw:
                        continue

                    parts = raw.split("|")
                    if len(parts) < 3:
                        log(f"Ignoring malformed IPC request: {raw[:80]!r}")
                        continue

                    verb = parts[0].strip().upper()
                    key = parts[1].strip()
                    req_id = parts[2].strip()
                    t0 = time.perf_counter()

                    if verb == "PING":
                        atomic_write(res_path, f"OK|{req_id}|PONG\n")
                        log(f"PING #{req_id} -> OK")
                    elif not is_cold_mode():
                        atomic_write(res_path, f"ERR|{req_id}|cold_mode_disabled\n")
                        log(f"{verb} {key} (#{req_id}) -> REJECTED (cold mode disabled)")
                    elif verb == "UNLOAD":
                        empty_dir.mkdir(parents=True, exist_ok=True)
                        ok, err = repoint_junction(junction_path, empty_dir)
                        ms = (time.perf_counter() - t0) * 1000.0
                        if ok:
                            atomic_write(mounted_path, "")
                            atomic_write(res_path, f"OK|{req_id}|\n")
                            log(f"UNLOAD (#{req_id}) -> _empty OK ({ms:.1f}ms)")
                        else:
                            atomic_write(res_path, f"ERR|{req_id}|{err}\n")
                            log(f"UNLOAD (#{req_id}) -> ERR ({err})")
                    elif verb == "LOAD":
                        if not VALID_KEY_RE.fullmatch(key) or key.startswith(("_", ".")):
                            atomic_write(res_path, f"ERR|{req_id}|invalid_campaign_key\n")
                            log(f"LOAD {key} (#{req_id}) -> ERR (invalid key)")
                        else:
                            target_dir = library_root / key
                            vpks = [p for p in target_dir.glob("*.vpk") if p.exists()] if target_dir.is_dir() else []
                            if not vpks:
                                atomic_write(res_path, f"ERR|{req_id}|campaign_missing_vpks\n")
                                log(f"LOAD {key} (#{req_id}) -> ERR (no VPKs in {target_dir})")
                            else:
                                ok, err = repoint_junction(junction_path, target_dir)
                                ms = (time.perf_counter() - t0) * 1000.0
                                if ok:
                                    atomic_write(mounted_path, f"{key}\n")
                                    atomic_write(res_path, f"OK|{req_id}|{key}\n")
                                    log(f"LOAD {key} ({len(vpks)} VPKs, #{req_id}) -> OK ({ms:.1f}ms)")
                                else:
                                    atomic_write(res_path, f"ERR|{req_id}|{err}\n")
                                    log(f"LOAD {key} (#{req_id}) -> ERR ({err})")
                    else:
                        atomic_write(res_path, f"ERR|{req_id}|unknown_verb\n")
                        log(f"UNKNOWN VERB {verb} (#{req_id})")

                    processed += 1
                    if args.once and processed >= 1:
                        break
                except OSError as exc:
                    log(f"IPC I/O error: {exc}")
                except Exception as exc:
                    log(f"IPC unexpected error: {exc}")

            time.sleep(0.12)
    except KeyboardInterrupt:
        log("Interrupted by user, exiting.")
    finally:
        if mutex_handle and _KERNEL32 is not None:
            _KERNEL32.CloseHandle(mutex_handle)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
