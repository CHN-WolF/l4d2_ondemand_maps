[中文](ARCHITECTURE.md) | **English** · [← Back to README](README_EN.md)

# L4D2 On-Demand Maps — Technical Architecture & Implementation Guide

This document describes the complete technical architecture, protocols, edge-case hardening, and source-code map of `l4d2_ondemand_maps` — from its original server-side cold map loader and Steam QR Workshop manager through dual-mode desktop support, native Win32 L4D2 hot-reload & 3-stage auto-reconnect, and the multi-threaded resumable HTTP downloader with per-map horizontal progress bars.

---

## 1. System Overview & Module Collaboration

```mermaid
flowchart LR
    BAT["Unified Launcher\n(l4d2_ondemand_maps.bat)"]
    UI["PyWebView Frontend\n(index.html / styles.css / app.js)"]
    GUI["Desktop Bridge & Controller\n(gui.py)"]
    AUTH["Steam QR Auth & Browser\n(steam_auth.py)"]
    SYNC["Multi-Thread Downloader & Builder\n(sync_workshop_maps.py)"]
    CLI["Client VPK / A2S / Hot-Reload\n(client_addon_manager.py)"]
    HELP["NTFS Junction Daemon\n(junction_helper.py)"]
    SM["SourceMod Plugin v1.0.1\n(l4d2_ondemand_maps.sp)"]
    GAME["Running left4dead2.exe\n(Win32 WM_COPYDATA)"]

    BAT -->|"No args: GUI / Args: CLI"| GUI
    BAT -->|"CLI mode"| SYNC
    UI <-->|"pywebview.api / push_event"| GUI
    GUI --> AUTH
    GUI --> SYNC
    GUI --> CLI
    CLI <-->|"UDP A2S_INFO"| SM
    CLI -->|"WM_COPYDATA (disconnect / reload / connect)"| GAME
    SYNC -->|"Zero-byte symlink library + ondemand_maps.cfg"| HELP
    SM <-->|"File IPC (req.txt / res.txt / heartbeat.txt)"| HELP
```

---

## 2. Server-Side Zero-Copy Cold Map Loading

### 2.1 Windows NTFS Junctions & Zero-Byte Map Library
- **Goal**: Prevent L4D2 dedicated servers from suffering slow boot times, string-table exhaustion, and precache crashes (`ED_Alloc`) when hosting hundreds of custom campaigns — without duplicating multi-gigabyte `.vpk` files.
- **Zero-Byte Hardlink Library & Cross-Drive Handling**: `ensure_hardlink` in `sync_workshop_maps.py` creates **0-byte NTFS hardlinks** (`os.link`, preserving real file size for `srcds.exe`, zero extra disk usage, zero Admin privileges) under `library_root/<campaign_key>/`:
  - When manual VPKs in server `addons\` or real `addons\workshop\` reside on a different drive than `library_root`, `run_sync` incrementally mirrors them into `library_root/_srv_cache/` (auto-pruned when deleted or migrated) so hardlinks succeed without elevation;
  - When a Co-located Client Reuse directory sits on a different drive than `library_root`, `ensure_hardlink` raises a dedicated `CrossDriveLinkError` (`rc=3`, distinct from real permission errors `SymlinkPrivilegeError` `rc=2`) so the UI guides the user to Settings instead of falsely prompting for Administrator restart.
- **Instant Repointing & Full Reversible Migration**:
  - `repoint_junction` swaps `addons\workshop` between `_empty` and the target campaign via `cmd /c rmdir` + `cmd /c mklink /J` (using `encoding="mbcs", errors="replace"` for Chinese Windows safety), verifying `is_reparse_point` first.
  - `--enable-cold-mode` / `--disable-cold-mode` verify `srcds.exe` is stopped; when server `addons` is distinct from client `addons`, enabling Cold Mode safely migrates both `addons\*.vpk` (`_migrated_manual.json` -> `_manual_cache`) and any non-empty real `addons\workshop\*` (`_migrated_workshop.json` -> `_workshop_cache` / `_manual_cache` / `_workshop_backup`), automatically rebuilds the index, and fully restores everything on disable.
- **Dual Deployment Modes & Symmetric Isolation (`--no-client-reuse` / `--client-only`)**:
  - Explicit `server_reuse_client` boolean in `config.json` (auto-recommended on first run); `gui.py` injects `--no-client-reuse` for Dedicated Server tasks (scanning/storing exclusively in `_workshop_cache`, `_manual_cache`, and server `addons/`, including non-numeric manual VPKs) and `--client-only` for Client tasks, tagging all events with `task_mode`/`scan_mode` while `app.js` isolates `state.items` vs `state.clientSubItems`.

### 2.2 File-IPC Resident Daemon (`junction_helper.py`)
- **Why File IPC**: Eliminates RCON credentials/ports and avoids `WinError 32` file-lock errors while `srcds.exe` runs.
- **Single-Instance & Lifecycle Coupling**:
  - [`acquire_single_instance_mutex`](../ondemand_tools/junction_helper.py#L30-L38) guards against duplicate helpers using Win32 mutex `Local\L4D2_OnDemand_JunctionHelper`;
  - [`--follow-srcds`](../ondemand_tools/junction_helper.py#L123-L308) monitors `srcds.exe` via raw-bytes ASCII matching in [`is_process_running`](../ondemand_tools/junction_helper.py#L50-L60) (avoiding Chinese Windows GBK decode issues in `tasklist`), resetting `addons\workshop` back to `_empty` and exiting cleanly once `srcds.exe` terminates; pairs with [examples/l4d2.bat](../examples/l4d2.bat#L45-L61) auto-restart loops.
- **Atomic Protocol & Auto-Sync**: Polls `addons/sourcemod/data/ondemand_maps/req.txt`, validates campaign keys against `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`, invokes [`repoint_junction`](../ondemand_tools/junction_helper.py#L69-L109), and writes `res.txt`, `mounted.txt`, and periodic `heartbeat.txt` via [`atomic_write`](../ondemand_tools/junction_helper.py#L63-L66). Setting the Server Dir in the GUI automatically installs plugins ([gui.py `auto_install_addons`](../ondemand_tools/gui.py#L618-L644)) and syncs `<server_root>/ondemand_tools/junction_helper.py` ([`sync_server_helper`](../ondemand_tools/gui.py#L585-L616)).

### 2.3 SourceMod Plugin & Changelevel Hardening (`l4d2_ondemand_maps.sp` v1.0.1)
- **Async Mount & Unload**: [`LoadCatalog`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L207-L300) loads `configs/ondemand_maps.cfg`; [`SendHelperRequest`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L401-L442) + [`Timer_PollHelper`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L634-L761) mount asynchronously without stalling server ticks, then execute `update_addon_paths; mission_reload; ServerExecute()`. Switching back to official maps ([`OnMapStart`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L152-L172)) or entering hibernation ([`OnServerEnterHibernation`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L174-L189)) triggers [`StartSilentUnload`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L458-L474).
- **v1.0.1 Anti-Stuck Hardening**:
  - **Campaign-Key Resolution**: [`FindCampaignIndexByKey`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L318-L336) and [`RequestChangeLevelInternal`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L476-L521) accept campaign keys directly (e.g. `sm_od_map wanli` -> first chapter `l4d2_wanli01`);
  - **Pre-Changelevel `FindMap`/`IsMapValid` Guard**: [`RequestChangeLevelInternal`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L476-L544) rejects invalid map names before touching `ForceChangeLevel`, preventing plugins like `l4d2_fix_changelevel` / `CDirector::m_isTransitioning` from getting permanently stuck;
  - **Post-Mount Verification**: [`Timer_VerifyAndChange`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L763-L811) polls `IsMapValid` (re-issuing `update_addon_paths; mission_reload` on retry 2) before calling `ForceChangeLevel`.
- **Native API**: [ondemand_maps.inc](../addons/sourcemod/scripting/include/ondemand_maps.inc#L14-L64) exports 8 natives (`OnDemand_GetCampaignCount`, `OnDemand_GetCampaignInfo`, `OnDemand_GetChapterCount`, `OnDemand_GetChapterInfo`, `OnDemand_IsColdMap`, `OnDemand_GetMountedCampaign`, `OnDemand_ChangeLevel`, `OnDemand_ReloadConfig`).

---

## 3. Pure-Python VPK Parser & 5-Signal Multi-Part Campaign Grouper

- **Binary VPK v1/v2 & KeyValues Parser**: [sync_workshop_maps.py `inspect_vpk`](../ondemand_tools/sync_workshop_maps.py#L351-L447) parses VPK headers (`0x55AA1234`) and directory trees directly in Python, extracting `.bsp` lists, `missions/*.txt`, and `addoninfo.txt` via [`tokenize_kv`](../ondemand_tools/sync_workshop_maps.py#L152-L193) / [`parse_kv`](../ondemand_tools/sync_workshop_maps.py#L196-L230) / [`parse_mission_text`](../ondemand_tools/sync_workshop_maps.py#L271-L348).
- **5-Signal Campaign Grouping Engine** ([`build_campaign_groups`](../ondemand_tools/sync_workshop_maps.py#L1980-L2200)):
  1. **Mission Name** match across parts;
  2. **BSP-in-Mission** membership linking chapter-only VPKs;
  3. **Steam Creator + Bilingual Normalized Title / Filename Stem**: `normalize_title_for_match` and `is_multipart_campaign_title` recognize and strip `Part N`, `Pack-N`, `Vol.N`, `2/3`, `[Assets]`, and Chinese part markers (`第二部分`, `分包`, `分卷`);
  4. **Pure-Asset Companion Scoring & Orphan Multi-Part Clustering**: scores texture/model companion VPKs (threshold `>= 55`) against mission anchors, and runs Union-Find orphan multi-part clustering in `client_addon_manager.py` so multi-part asset packs still classify as `campaign` and group together even when Part 1 is missing;
  5. **Manual Overrides** via `custom_groups.json`.
- **Localized Title Resolution & Config Generation**: [`load_sm_phrases`](../ondemand_tools/sync_workshop_maps.py#L454-L475) merges SourceMod Chinese translation phrases, generating `ondemand_maps.cfg` via [`write_ondemand_cfg`](../ondemand_tools/sync_workshop_maps.py#L2244-L2273) and `_sync_report.txt`.

---

## 4. Steam Mobile QR Auth, Multi-Account Sessions & Workshop Browser

### 4.1 Zero-Dependency QR Encoder & Steam Auth Protocol
- **Pure-Python QR Matrix**: [steam_auth.py `make_qr_matrix`](../ondemand_tools/steam_auth.py#L114-L290) implements GF(256) Reed-Solomon error correction from scratch and [gui.py `_qr_matrix_to_data_uri`](../ondemand_tools/gui.py#L270-L294) renders it as an inline SVG data URI without Pillow/qrcode.
- **Steam `IAuthenticationService`**: [`begin_qr_auth`](../ondemand_tools/steam_auth.py#L332-L347) and [`poll_qr_auth`](../ondemand_tools/steam_auth.py#L350-L403) handle QR challenge polling, live URL refresh, JWT persistence, and upfront [`_exchange_community_cookie`](../ondemand_tools/steam_auth.py#L458-L531) (`sessionid` + `steamLoginSecure`). [gui.py `get_merged_accounts`](../ondemand_tools/gui.py#L379-L420) merges local `loginusers.vdf` accounts with QR-authorized sessions.

### 4.2 Workshop Browser & Safe Unsubscribe Cleanup
- **SSR Browse & Detail Gallery**: [steam_auth.py `browse_workshop`](../ondemand_tools/steam_auth.py#L850-L1008) / [`_parse_ssr_browse`](../ondemand_tools/steam_auth.py#L772-L847) / [`get_workshop_detail`](../ondemand_tools/steam_auth.py#L1011-L1170) scrape Steam Workshop listings with all 6 official L4D2 tag groups, multi-image HD galleries (lightbox), YouTube previews, required-item dependency detection, and safe BBCode rendering.
- **Live Cloud Subscription Sync & Safe Cleanup**: `steam_auth.fetch_cloud_subscriptions` concurrently fetches paginated `myworkshopfiles` subscriptions via the QR-authenticated `sessionid` + `steamLoginSecure` cookies (auto-refreshing expired cookies and falling back to local `550_subscriptions.vdf`), syncing `subscribed_wids` back to the UI and enabling full subscription syncing on Dedicated Servers without Steam Desktop. `subscribe_workshop_items` powers single & batch cloud operations (with **Subscribe All** / **Add All** automatically including both the main item and all `required_items`), and `cleanup_unsubscribed_files` cleans local files strictly within the active mode's boundary while preserving manual `workshop_sources.txt` entries.

---

## 5. Multi-Threaded Resumable HTTP Downloader, SteamCMD Mode & Single-Line Progress Bars

### 5.1 Dynamic Chunked Multi-Thread HTTP + Crash-Consistent Resume (Default)
- **Range Probing**: [sync_workshop_maps.py `_probe_http_range`](../ondemand_tools/sync_workshop_maps.py#L820-L848) probes `Range: bytes=0-0` to verify `206 Partial Content` and exact total size (`cdn.steamusercontent.com` natively supports `Accept-Ranges: bytes`).
- **Dynamic Work-Stealing Queue**: `download_via_http` defaults to **16 threads (customizable `1–16`)**, slicing files into adaptive `1 / 2 / 4 MB` chunks fetched dynamically by `ThreadPoolExecutor` while automatically respecting Windows system proxy and `HTTP_PROXY`/`HTTPS_PROXY`.
- **Crash-Consistent Resume**:
  - Pre-allocates `<wid>.vpk.part` via NTFS sparse seek; after each chunk completes, **flushes `out_f.flush()` BEFORE atomically persisting the completed-chunk bitmap in `<wid>.vpk.part.meta`**;
  - Failed chunks deduct in-flight bytes and retry up to 4 times with exponential backoff; on network failure or hard cancel (`taskkill`), completed chunks remain intact and resume cleanly on the next run;
  - Small files (`< 2 MB`), 1-thread mode, or non-Range servers fall back to [`_download_http_single_stream`](../ondemand_tools/sync_workshop_maps.py#L867-L961) with single-stream `Range` resume.

### 5.2 SteamCMD Mode & L4D2 Legacy UGC Progress Tracking
- **Single-Session Batching**: [`download_batch_via_steamcmd`](../ondemand_tools/sync_workshop_maps.py#L1316-L1492) chains multiple `+workshop_download_item 550 <wid>` commands in one SteamCMD session.
- **L4D2 Legacy UGC Monitoring**: Because L4D2 (`AppID 550`) has `Workshop depot not defined, legacy support only`, SteamCMD writes single-threaded compressed downloads to `<steamcmd>/userdata/anonymous/ugc/download/<hcontent_file>/*.download.z` and block-buffers piped stdout. The watcher resolves `hcontent_file` via [`_extract_ugc_handle`](../ondemand_tools/sync_workshop_maps.py#L1206-L1213) / [`_lookup_ugc_handle_from_log`](../ondemand_tools/sync_workshop_maps.py#L1216-L1231), measures live disk growth via [`_measure_steamcmd_item_bytes`](../ondemand_tools/sync_workshop_maps.py#L1234-L1281) (filtering stale files via `min_mtime`), and tails unbuffered `logs/console_log.txt`.
- **Bi-Directional Fallback**: [`execute_download_queue`](../ondemand_tools/sync_workshop_maps.py#L1525-L1660) switches between `http` (default) and `steamcmd` priority (persisted via GUI or `--download-mode` / `--threads`), automatically falling back on error while reusing the exact same `ProgressReporter`.

### 5.3 Manual `addons\` Routing & Preview Thumbnail Backfill
- **Startup Wipe Protection**: [`_should_store_in_addons_root`](../ondemand_tools/sync_workshop_maps.py#L1879-L1900) routes subscribed items to `addons\workshop\` and unsubscribed/manual downloads directly to `addons\` so L4D2 never deletes them on launch.
- **Preview Thumbnails (`<wid>.jpg`)**: [`download_preview_image`](../ondemand_tools/sync_workshop_maps.py#L577-L614) fetches valid JPEG thumbnails (`imw=512&imh=512`, validating `\xff\xd8\xff` magic) alongside subscribed VPKs; [`inspect_subscriptions`](../ondemand_tools/sync_workshop_maps.py#L2727-L2921) flags `missing_preview` so missing covers backfill without re-downloading up-to-date VPKs.

### 5.4 Per-Map Single-Line Horizontal Progress Bar
- **Structured Progress Stream**: [sync_workshop_maps.py `ProgressReporter`](../ondemand_tools/sync_workshop_maps.py#L617-L817) computes a thread-safe 2.5s sliding-window speed & ETA, emitting `@@PROGRESS@@<json>` lines when `ONDEMAND_GUI_PROGRESS=1` is set by [gui.py `run_sync_task`](../ondemand_tools/gui.py#L703-L793) (or rendering in-place `\r` Unicode bars in plain CLI).
- **In-Place Terminal DOM Row**: [app.js `upsertDownloadProgressRow`](../ondemand_tools/ui/app.js#L3122-L3240) and [styles.css `.log-progress-row`](../ondemand_tools/ui/styles.css#L1140-L1250) create exactly **one** horizontal bar row per map `wid`, updating percentage, MB, MB/s, ETA, engine/resume badge, green completion (`100%`), and red interrupted/resume-saved status in place.

---

## 6. Unified Dual-Mode Architecture (Server / Client)

- **Live Mode Switching**: Top-bar **Server | Client** toggle ([app.js `switchAppMode`](../ondemand_tools/ui/app.js#L989-L1030), [gui.py `set_app_mode`](../ondemand_tools/gui.py#L855-L863)) persists `app_mode` in `ui_config.json`, toggles `body.mode-client` / `body.mode-server`, and updates the native window title.
- **Zero-Elevation Client Detection**: [client_addon_manager.py `detect_client_l4d2_dir`](../ondemand_tools/client_addon_manager.py#L101-L135) locates Steam via `HKCU\Software\Valve\Steam` and parses `steamapps\libraryfolders.vdf`.

---

## 7. Client VPK Manager, Conflict Inspector & Presets

- **Single-Pass Scanner & Cache**: [client_addon_manager.py `_extract_vpk_tree_and_meta`](../ondemand_tools/client_addon_manager.py#L248-L420) extracts maps, missions, [`infer_category`](../ondemand_tools/client_addon_manager.py#L476-L515) types, and conflict paths cached by `(mtime_ns, size)` in [`get_vpk_conflict_paths`](../ondemand_tools/client_addon_manager.py#L423-L473).
- **Grouped Toggle & 1-Click Solo**: [`scan_client_addons`](../ondemand_tools/client_addon_manager.py#L680-L972) groups multi-part campaigns; [gui.py `toggle_client_group`](../ondemand_tools/gui.py#L1096-L1111) toggles full groups; [`enable_only_client_campaigns`](../ondemand_tools/gui.py#L1113-L1142) powers hover **Solo** while honoring `keep_mods`.
- **Conflict Detection**: [`detect_enabled_conflicts`](../ondemand_tools/client_addon_manager.py#L561-L673) indexes enabled VPK trees, excludes intra-group overlaps, separates `mod_conflict` vs `campaign_overlap`, prioritizes high-risk paths ([`_is_high_risk_conflict_path`](../ondemand_tools/client_addon_manager.py#L548-L558)), and feeds [app.js `openConflictModal`](../ondemand_tools/ui/app.js#L2959-L3055).
- **Atomic `addonlist.txt` & Unified Presets**: [`write_addonlist`](../ondemand_tools/client_addon_manager.py#L193-L217) backs up `addonlist.txt.bak` and writes atomically; [`save_preset`](../ondemand_tools/client_addon_manager.py#L1268-L1298) merges overwrite/new-save into one button and [`apply_preset`](../ondemand_tools/client_addon_manager.py#L1307-L1335) reports missing VPKs.

---

## 8. Zero-Restart Hot-Reload for Running L4D2 (Win32 `WM_COPYDATA`)

- **Engine Verification**: Disassembly of `engine.dll` confirms `Valve001` unconditionally feeds `WM_COPYDATA` (`0x004A`, at `engine.dll+0x204c54`) into `Cbuf_AddText`, and both `update_addon_paths` and `mission_reload` carry `flags = 0` (non-cheat, equivalent to clicking **Add-ons → Done**, requiring zero launch flags or memory injection).
- **Safe Delivery**: [client_addon_manager.py `find_l4d2_client_hwnd`](../ondemand_tools/client_addon_manager.py#L987-L1048) enumerates `Valve001` and verifies process name `left4dead2.exe` with explicit 64-bit ctypes `.argtypes`/`.restype`; [`send_l4d2_client_command`](../ondemand_tools/client_addon_manager.py#L1051-L1129) uses `SendMessageTimeoutW(..., SMTO_NORMAL, timeout_ms)` to tolerate brief VPK-mount main-thread pauses and surfaces `access_denied` on UAC mismatch.

---

## 9. A2S Polling (1s Customizable) & 3-Stage Auto-Reconnect

### 9.1 `-ip 0.0.0.0`-Compatible UDP A2S & Non-Overlapping 1s Loop
- [client_addon_manager.py `query_a2s_info`](../ondemand_tools/client_addon_manager.py#L1397-L1481) handles `A2S_INFO` + 4-byte `0x41` Challenge, probes local LAN IPv4s via [`_get_local_ipv4_candidates`](../ondemand_tools/client_addon_manager.py#L1342-L1365) on loopback targets, suppresses WinSock `WSAECONNRESET`, and hints local `srcds.exe` ports via [`_detect_local_srcds_udp_ports`](../ondemand_tools/client_addon_manager.py#L1368-L1394).
- [`load_client_config`](../ondemand_tools/client_addon_manager.py#L146-L160) defaults to `1s` (migrating legacy `5s` -> `1s`, clamping `1–60s`); [app.js `scheduleNextA2sTick`](../ondemand_tools/ui/app.js#L2077-L2086) chains `setTimeout` with `cliA2sBusy` + `cliA2sTimerGen` guards, and [`updateA2sStatusUI`](../ondemand_tools/ui/app.js#L2026-L2067) strictly separates idle (`Idle · <map>`) from active (`Listening · <map>`).

### 9.2 3-Stage Auto-Reconnect (Solving Mid-Game Custom Map Switches)
- **Root Cause in `engine.dll`**: `update_addon_paths` (`0x1017d850`) checks `cl.m_nSignonState >= 2` and silently returns while connected to a server; `disconnect` (`0x10193010`) schedules `HS_GAME_SHUTDOWN` (`0x101a0170`) for the next frame.
- **3-Stage Sequence** ([client_addon_manager.py `reload_running_l4d2_addons`](../ondemand_tools/client_addon_manager.py#L1147-L1187) & [gui.py `sync_client_a2s`](../ondemand_tools/gui.py#L1206-L1308)):

```mermaid
sequenceDiagram
    participant SRCDS as "SRCDS Server"
    participant Tool as "Client Tool (1s A2S)"
    participant L4D2 as "Running left4dead2.exe"

    SRCDS->>SRCDS: "Votes new custom campaign (e.g. l4d2_wanli01)"
    Tool->>SRCDS: "UDP A2S_INFO (1s chained poll)"
    SRCDS-->>Tool: "map = l4d2_wanli01"
    Tool->>Tool: "Enable campaign group in addonlist.txt (addons_changed=True)"
    Tool->>L4D2: "Stage 1: WM_COPYDATA 'disconnect' (timeout 3s)"
    Note over L4D2: "Host_Disconnect -> HS_GAME_SHUTDOWN\nWait 0.7s so m_nSignonState == 0"
    Tool->>L4D2: "Stage 2: WM_COPYDATA 'update_addon_paths; mission_reload' (timeout 5s)"
    Note over L4D2: "m_nSignonState == 0 -> VPKs actually mount\nWait 0.9s"
    Tool->>L4D2: "Stage 3: WM_COPYDATA 'connect <IP:Port>' (timeout 6s)"
    L4D2->>SRCDS: "Reconnects in ~2-3s with new VPK mounted"
```

- **False-Trigger Guards**: [`commit_client_states`](../ondemand_tools/client_addon_manager.py#L1190-L1245) computes `addons_changed` so same-campaign chapter transitions (`addons_changed=False`) never interrupt play, official maps (`matched_titles=[]`) never reconnect, and [`_sanitize_connect_addr`](../ondemand_tools/client_addon_manager.py#L1132-L1136) whitelists server addresses against command injection.

---

## 10. Desktop Engineering & Frontend UX

- **Native Win32 Physical-Pixel Frameless Drag & HiDPI**: [gui.py `_start_native_drag`](../ondemand_tools/gui.py#L105-L190), [`_enable_hidpi`](../ondemand_tools/gui.py#L220-L231), and [`_calc_initial_window_bounds`](../ondemand_tools/gui.py#L193-L217) (`1280×920` centered).
- **Dynamic Modal Stacking**: [app.js `openModal`](../ondemand_tools/ui/app.js#L906-L914) increments `modalZCounter` so nested QR login modals always appear on top.
- **Dual-End 3-State Inspector Drawer, Resizable Tables & Quick Copy**: Master-detail Server & Client layouts with collapsible shared console and consolidated `#modal-settings`; strict checkbox-driven 3-state inspector (`0` overview / `1` single detail with clickable map-code copy chips on both ends / `>1` batch operations); clickable stat chips that clear prior selection and select all matching items; `initResizableTable` drag/double-click auto-fit; hover & delegated silent `contextmenu` copy; Shift range-check; dual themes; and 438 1:1 bilingual I18N keys.

---

## 11. Turnkey Launcher & Offline Setup

- [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat#L1-L139) performs 5-tier Python 3.10+ discovery (`config.json` → `PATH` → `py -3` → common directories → registry), prefers offline installers in `python_installer/python-*.exe`, auto-installs `pywebview`, launches `gui.py` console-free via `pythonw.exe` when run with no arguments, and forwards CLI arguments straight to `sync_workshop_maps.py`.

---

## 12. Repository Module Index

| File | Primary Responsibility |
| :--- | :--- |
| [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) | Turnkey launcher: 5-tier Python detection, offline installer fallback, auto `pywebview`, GUI/CLI dispatch |
| [examples/l4d2.bat](../examples/l4d2.bat) | Example SRCDS restart loop auto-launching `junction_helper.py --follow-srcds` |
| [addons/sourcemod/scripting/l4d2_ondemand_maps.sp](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp) | SourceMod plugin `v1.0.1`: async file-IPC mount, hibernation unload, campaign-key resolution, changelevel guard, 8 natives |
| [addons/sourcemod/scripting/include/ondemand_maps.inc](../addons/sourcemod/scripting/include/ondemand_maps.inc) | Native API include header for third-party vote/map plugins |
| [ondemand_tools/junction_helper.py](../ondemand_tools/junction_helper.py) | Resident NTFS Junction daemon: single-instance mutex, atomic file IPC, heartbeat, `--follow-srcds` |
| [ondemand_tools/sync_workshop_maps.py](../ondemand_tools/sync_workshop_maps.py) | VPK v1/v2 parser, 5-signal grouper, zero-byte symlink builder, multi-thread resumable HTTP, SteamCMD Legacy UGC monitor, thumbnail backfill & `@@PROGRESS@@` stream |
| [ondemand_tools/steam_auth.py](../ondemand_tools/steam_auth.py) | Pure-Python QR encoder, Steam mobile QR auth, community cookie exchange, Workshop SSR browser & batch cloud subscribe/unsubscribe |
| [ondemand_tools/client_addon_manager.py](../ondemand_tools/client_addon_manager.py) | Client dir detector, incremental VPK scanner & classifier, conflict detector, presets, A2S LAN fallback, Win32 `WM_COPYDATA` hot-reload & 3-stage auto-reconnect |
| [ondemand_tools/gui.py](../ondemand_tools/gui.py) | PyWebView entry: Win32 physical-pixel drag, dual-mode JS bridge, `download_progress` forwarding, auto plugin deploy & safe unsubscribe cleanup |
| [ondemand_tools/ui/index.html](../ondemand_tools/ui/index.html) / [styles.css](../ondemand_tools/ui/styles.css) / [app.js](../ondemand_tools/ui/app.js) | Zero-build frontend: dual themes/languages, dual-mode views, resizable tables, hover/right-click copy, download engine/thread controls & per-map horizontal progress bars |
