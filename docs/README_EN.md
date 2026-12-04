[中文](README.md) | **English** · [Architecture & Implementation](ARCHITECTURE_EN.md)

# L4D2 On-Demand Cold Map Loader & Client Workshop Manager (`l4d2_ondemand_maps`)

![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D6?style=flat-square)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square)
![UI](https://img.shields.io/badge/UI-PyWebView-C96442?style=flat-square)
![SourceMod](https://img.shields.io/badge/SourceMod-L4D2%20Plugin%20v1.0.1-2E9B5F?style=flat-square)

An integrated dual-mode desktop suite for **Windows Left 4 Dead 2 Dedicated Servers (SRCDS) and Client Players**: launch from [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) and switch live between **Server** and **Client** modes right from the top bar (last-used mode is remembered automatically).

- **Server Mode**: Supports both **Dedicated Server (No Client)** and **Co-located Client Reuse** deployment modes (auto-recommended on first launch). Uses **Windows NTFS Directory Junctions** and a **zero-byte hardlink map library** to mount campaigns on demand in milliseconds and unmount back to `_empty` automatically, while recognizing Workshop & non-numeric manual VPKs across `_workshop_cache\`, `_manual_cache\`, and server `addons\`.
- **Client Mode**: Unifies local VPKs and cloud Workshop subscriptions into a single **My Library** master-detail workspace, cleanly hides all server/library options, auto-detects the local Steam L4D2 directory, requires no Administrator privileges, and manages **all Workshop item types (Campaigns / Weapons / Survivors / Sounds / UI / Mods)** with live Steam Cloud subscription syncing, 16-thread resumable downloads, grouped multi-part & orphan companion campaign toggles, live VPK file conflict detection, saved presets, live hot-reload for running L4D2, and A2S auto-matching with auto-reconnect.

## Documentation

| Guide | Audience | Overview |
| :--- | :--- | :--- |
| **Quick Start & User Guide (This Page)** | Players / Server Admins | Dual-mode setup, A2S auto-reconnect, multi-thread downloads, FAQ, plugin & CLI usage |
| [Architecture & Implementation](ARCHITECTURE_EN.md) | Developers / Power Users | System diagrams, NTFS Junction IPC, 5-signal grouper, multi-thread resumable HTTP, `WM_COPYDATA` hot-reload & 3-stage reconnect internals |

---

## Key Features

- **Unified Dual-Mode Switcher + Server Deployment Modes**: Live top-bar **Server | Client** toggle and consolidated **⚙ Settings** modal; Server Mode offers explicit **Dedicated Server (No Client)** (`--no-client-reuse`, strictly isolated to `_workshop_cache\` / `_manual_cache\` and server `addons\`) and **Co-located Client Reuse** (reuses Steam client Workshop maps with 1-click **Detect** button and zero duplicate downloads).
- **Dual-End 3-State Inspector Drawer & Zero-Duplication UX**:
  - **Strict Checkbox-Driven 3-State Inspector**: Both Client "My Library" and Server "Subscriptions & Library" share a master-detail layout with a collapsible shared live console: `0 checked` shows the **Library/Server Overview & Quick Tools**; `1 checked` shows the **Single-Item Inspector** (cover thumbnail, metadata, quick actions, **clickable Maps list with 1-click copy / Copy All** on both Server & Client, tags, and local file path); `>1 checked` switches to the **Batch Operations Panel** (batch download/update, enable/disable, unsubscribe, delete, and per-item removal).
  - **Stat-Chip Filter + Select-All & Sync Auto-Check**: Server includes a green **Downloaded** filter chip alongside Total / Missing / Update; clicking any stat filter chip on either side clears previous checkmarks and selects all matching items (click again to toggle off); both Client and Server automatically check missing/updatable items right after **Sync / Check Updates**.
  - **Multi-Part & Orphan Companion Campaign Grouping**: Enhanced bilingual part-title recognition (`Part N`, `Pack-N`, `Vol.N`, `2/3`, Chinese `第一部分`/`分包`/`分卷`) classifies pure-asset companion packs as Campaigns and automatically clusters orphan multi-part packs even when Part 1 is not yet installed.
  - **Live VPK File Conflict Detection**: Scans internal VPK trees of all enabled addons, distinguishing high-risk **Mod Conflicts** from **Campaign Overlaps**, listing exact overlapping paths with 1-click disable buttons inside the inspector modal.
  - **Zero-Restart Hot-Reload for Running L4D2**: Automatically dispatches `update_addon_paths; mission_reload` to a running `left4dead2.exe` via Valve's native Win32 `WM_COPYDATA` IPC channel (no launch flags or injection required), eliminating manual in-game **Add-ons → Done** clicks.
  - **Saved Presets + Customizable A2S Auto-Listen & Auto-Reconnect**: Unified **Save Preset** (overwrites on matching name, creates new on new name), apply, and delete; UDP A2S query (with automatic Windows `127.0.0.1` -> LAN IPv4 fallback for `-ip 0.0.0.0` servers), **1s default (1–60s customizable) auto-listen**, and **Auto-reconnect** — when the server switches to a matched custom campaign, automatically runs a 3-stage `disconnect → update_addon_paths; mission_reload → connect` sequence (while silently skipping same-campaign chapter transitions or official maps) to reconnect cleanly before empty-server auto-restart timers fire.
- **Zero-Copy Instant Map Switching & Cross-Drive Resilience (Server)**: Repoints `addons/workshop` via NTFS Junctions without copying multi-gigabyte `.vpk` files; enabling Cold Mode safely migrates existing VPKs from both server `addons\` and non-empty real `addons\workshop\` into library caches (fully reversible on disable); cross-drive server `addons\` VPKs mirror incrementally to `_srv_cache\` so hardlink indexing works without Administrator privileges.
- **Modern Quiet-Luxury Dual-Theme Desktop UI (PyWebView)**: Instant live switching between **Warm Alabaster (Light)** and **Obsidian Studio (Dark)** themes, full **中文 / EN** parity (438 I18N keys), custom frameless titlebar, and collapsible live console.
- **Full-Featured Steam Workshop Browser**:
  - Search by keyword, Workshop ID, or URL, with all 6 official L4D2 tag filter groups (optional Chinese tag localization), 5 sort modes, timeframe selector, and pagination.
  - Rich item detail modal featuring **multi-image HD gallery (with fullscreen lightbox)**, **YouTube video preview playback**, 5-star ratings, creator profile, community stats, **Required Items / multi-part dependency detection** (**Subscribe All** & **Add All** include both the current main item and all required parts), and safe Steam BBCode description rendering.
  - **Direct Steam Cloud Subscribe / Unsubscribe / Batch Subscribe**, add to manual offline list, or download immediately (automatically skips already up-to-date local VPKs); **manually downloaded / unsubscribed Workshop files are saved directly to `left4dead2\addons\`** (preventing L4D2 from auto-deleting them from `addons\workshop\` on launch); unsubscribing **automatically deletes downloaded local files & symlinks (while preserving manually added items)**.
- **Steam Mobile App QR Login & Live Cloud Subscription Sync**: Fetches live Steam Cloud L4D2 subscriptions concurrently via the QR-authenticated session (immediately catching newly subscribed maps before Steam Desktop syncs `550_subscriptions.vdf`, and working seamlessly on Dedicated Servers with no Steam client installed), with automatic fallback to local `550_subscriptions.vdf`.
- **High-Speed Multi-Threaded Resumable Downloader & Per-Map Progress Bars**:
  - Defaults to **multi-threaded HTTP Range downloading (16 threads by default, customizable `1–16` in UI/CLI)** with **crash-consistent chunk-bitmap resume** (`.vpk.part` + `.vpk.part.meta`) and automatic Windows system proxy support; optionally switchable to **SteamCMD First** (single-session batching with L4D2 Legacy UGC live disk tracking) with seamless bi-directional fallback.
  - Renders **one sleek in-place horizontal percentage bar per map** in the live console (%, MB, MB/s, ETA, engine/resume tag), automatically fetches `<wid>.jpg` thumbnails (backfilling missing covers without re-downloading up-to-date VPKs), and builds `addons/sourcemod/configs/ondemand_maps.cfg` via the 5-signal grouper.
- **Turnkey Setup & Auto-Installation**:
  - [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) auto-detects Python & `pywebview`, preferring offline installers in `python_installer/` before online fallback.
  - Setting the server `left4dead2` directory in Server Mode automatically installs `addons/` and syncs `<server_root>/ondemand_tools/junction_helper.py`; all paths auto-save to `config.json`.
- **Standard SourceMod Native API**: Ships `ondemand_maps.inc` for drop-in integration with existing map vote / chooser plugins.

---

## Directory Layout

```text
l4d2_ondemand_maps/
├── docs/
│   ├── README.md                           # Chinese overview (auto-rendered on GitHub home)
│   ├── README_EN.md                        # English documentation
│   ├── ARCHITECTURE.md                     # Technical Architecture & Implementation (ZH)
│   └── ARCHITECTURE_EN.md                  # Technical Architecture & Implementation (EN)
├── examples/
│   └── l4d2.bat                            # Example SRCDS auto-restart script with junction_helper.py
├── l4d2_ondemand_maps.bat                  # Unified launcher (Server/Client mode switcher, auto Python/pywebview, CLI)
├── python_installer/                       # Optional offline Python installers (python-*.exe)
├── addons/
│   └── sourcemod/
│       ├── plugins/
│       │   └── l4d2_ondemand_maps.smx      # Compiled SourceMod plugin
│       └── scripting/
│           ├── l4d2_ondemand_maps.sp       # SourceMod plugin source
│           └── include/
│               └── ondemand_maps.inc       # Native API header for vote/map plugins
└── ondemand_tools/
    ├── config.json                         # Path & account settings (defaults to {}, auto-saved)
    ├── gui.py                              # PyWebView (EdgeChromium) desktop entry & JS-API bridge
    ├── ui/                                 # Zero-build frontend (index.html / styles.css / app.js)
    ├── client_addon_manager.py             # Client VPK scanner, campaign grouper, conflict detector, presets & A2S
    ├── steam_auth.py                       # Steam QR auth, subscribe/unsubscribe, SSR browser & detail gallery
    ├── junction_helper.py                  # Resident NTFS Junction daemon (file IPC)
    ├── sync_workshop_maps.py               # Offline Workshop sync, category classifier, grouper & mode switcher
    └── workshop_sources.txt                # Manually added Workshop URLs, collections, or IDs
```

---

## Requirements

- **OS**: Windows 10 / 11 (NTFS Junction `mklink /J` + WebView2 EdgeChromium)
- **Python & Dependency**: Python 3.10+, `pywebview` (`pip install pywebview`, auto-checked by launcher `.bat`)
- **Server (Server Mode only)**: Left 4 Dead 2 Dedicated Server (`srcds.exe`) + SourceMod
- **Optional**: `steamcmd.exe` (automatic fallback when CDN direct download is unavailable)
- **Permissions**: Client Mode, Dedicated Server Mode, and same-drive hardlink libraries require **no Administrator privileges**; in Co-located Client Reuse mode, place the On-Demand Map Library on the same drive as the L4D2 client (`srcds.exe` crashes on 0 KB file symlinks, and cross-drive hardlinks report a clear path prompt instead of falsely requesting elevation).

---

## Quick Start

### Option A: Client Mode (Players & Co-op Friends)
1. Double-click [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) and switch the top-bar toggle to **Client**.
2. Your local Steam `left4dead2` directory is detected automatically and all local VPKs are scanned (defaulting to grouped campaign view).
3. **Daily Toggle, Quick Copy & Conflict Checks**: Enable/disable campaigns or mods with one click (hot-reloads running L4D2 automatically); hover any campaign for **Solo** or **Details** (Workshop gallery); hover copy icon or **right-click silently** on Workshop ID, title, or individual map codes to copy; click the conflict chip to inspect exact overlapping files and disable conflicting mods; use **Save Preset** to store and switch loadouts.
4. **A2S Auto-Listen & Auto-Reconnect**: Enter a server `IP:Port` and click **Query & Match**, **Match & Connect**, or enable **Auto-listen** (1s default, customizable 1–60s) + **Auto-reconnect**. Even mid-game on a server, when the server switches to a custom campaign, the tool automatically enables the matching group and runs `disconnect → hot-reload → connect` seamlessly.
5. **Browse & Download Without Subscribing**: Open **Workshop Browser** to search, preview screenshots/videos, subscribe via Steam, or click **Download Now** (unsubscribed/manual downloads save directly to `left4dead2\addons\` so L4D2 never wipes them on account switch).

### Option B: Server Mode (On-Demand Cold Map Library)
1. Make sure `srcds.exe` is **not running**, launch [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat), and confirm the top-bar toggle is set to **Server**.
2. Open **⚙ Settings** in the top bar, choose your Server Deployment Mode, and configure paths:
   - **Dedicated Server (No Client)**: Only **Server Dir** and **Map Library** (plus optional SteamCMD) are required; downloaded maps go straight to `<Map Library>\_workshop_cache\` with zero client dependency, and QR sign-in pulls live Steam Cloud subscriptions directly.
   - **Co-located Client Reuse**: Click **Detect** to populate your local Steam L4D2 client directory and share Workshop maps via same-drive zero-byte hardlinks with zero duplicate downloads.
   - Once a valid server `left4dead2` directory is set, `addons/` plugins and `junction_helper.py` are installed/synced automatically and all settings persist in `ondemand_tools/config.json`.
3. Browse/subscribe maps in **Workshop Browser**, then in **Subscriptions & Library** click **Sync / Check Updates**, download/update selected maps, and toggle **On-Demand Cold Mode** ON (automatically migrates existing VPKs from server `addons\` and `addons\workshop\` into caches and rebuilds the index).
4. **Start the Junction Helper with SRCDS**: Copy or adapt [examples/l4d2.bat](../examples/l4d2.bat) into your server root directory (next to `srcds.exe`), or add the following line right before launching `srcds.exe` in your existing startup script:

```bat
start /min "L4D2 OnDemand Map Helper" python.exe "%~dp0ondemand_tools\junction_helper.py" --follow-srcds
```
With `--follow-srcds`, the helper automatically resets `addons/workshop` back to `_empty` and exits cleanly after `srcds.exe` stops, and automatically relaunches whenever the server restart loop runs again.

---

## Tips & FAQ

- **Why are manually downloaded maps saved in `addons\` instead of `addons\workshop\`?**  
  When L4D2 starts, it reconciles `addons\workshop\` against the currently signed-in Steam account's subscriptions and deletes any unsubscribed VPKs, while leaving `addons\` untouched. Routing subscribed items to `addons\workshop\` and unsubscribed/manual items to `addons\` prevents duplicates and protects manual maps across Steam account switches.
- **How do `addonlist.txt` changes take effect while L4D2 is already running?**  
  Whenever this tool updates `addonlist.txt`, it automatically sends `update_addon_paths; mission_reload` to a running `left4dead2.exe` via Valve's native Win32 `WM_COPYDATA` channel — **no manual in-game Add-ons → Done click needed**. Because L4D2's engine ignores `update_addon_paths` while connected to a server (`m_nSignonState >= 2`), **Auto-reconnect** automatically sends `disconnect` first during mid-game custom map changes, mounts the new VPK, and reconnects cleanly. *(Note: if L4D2 is run as Administrator, run this tool elevated too so Windows allows `WM_COPYDATA`.)*
- **Querying local `-ip 0.0.0.0` SRCDS via A2S**  
  On Windows, SRCDS bound to `-ip 0.0.0.0` may drop UDP A2S packets sent to `127.0.0.1`. This tool automatically probes local LAN IPv4 addresses in parallel and hints the active local `srcds.exe` UDP port on timeout.

---

## SourceMod Plugin Reference

### Admin Commands

| Command | Admin Flag | Description |
| :--- | :--- | :--- |
| `sm_od_status` | `ADMFLAG_GENERIC` | Display cold library stats, mounted campaign, and helper heartbeat status |
| `sm_od_map <map\|campaign_key>` | `ADMFLAG_CHANGEMAP` | Mount target cold campaign if needed and switch map; accepts either a BSP map name (e.g. `l4d2_wanli01`) or campaign key (e.g. `wanli` -> resolves first chapter), strictly validating `IsMapValid` before `ForceChangeLevel` |
| `sm_od_unload` | `ADMFLAG_CHANGEMAP` | Manually unmount current custom campaign back to `_empty` |
| `sm_od_reload` | `ADMFLAG_CHANGEMAP` | Reload `addons/sourcemod/configs/ondemand_maps.cfg` |

### ConVars

| ConVar | Default | Description |
| :--- | :--- | :--- |
| `l4d2_ondemand_verbose` | `1` | Broadcast mount/unmount hints to in-game chat (`1`=on, `0`=off) |
| `l4d2_ondemand_version` | `1.0.1` | Plugin version (read-only) |

### Native API (`ondemand_maps.inc`)
- `OnDemand_GetCampaignCount()` / `OnDemand_GetCampaignInfo(...)`
- `OnDemand_GetChapterCount(...)` / `OnDemand_GetChapterInfo(...)`
- `OnDemand_IsColdMap(mapName)` / `OnDemand_GetMountedCampaign(...)`
- `OnDemand_ChangeLevel(mapName, reason)` / `OnDemand_ReloadConfig()`

---

## CLI Usage

```bat
:: Check for Workshop updates without downloading
l4d2_ondemand_maps.bat --check-only

:: Rebuild symlink library & ondemand_maps.cfg from local VPKs only
l4d2_ondemand_maps.bat --no-download

:: Enable on-demand mode (build library + switch server addons/workshop -> _empty)
l4d2_ondemand_maps.bat --enable-cold-mode

:: Disable on-demand mode (clear server mount & restore migrated manual VPKs)
l4d2_ondemand_maps.bat --disable-cold-mode

:: Download/update specific Workshop IDs (default 16-thread HTTP + resume; skips up-to-date VPKs)
l4d2_ondemand_maps.bat --download-ids 121086524,264729211 --threads 16

:: Dedicated Server mode (ignore client dir; scan/store exclusively in library_root/_workshop_cache)
l4d2_ondemand_maps.bat --enable-cold-mode --no-download --no-client-reuse

:: Client-only mode (scan/download exclusively against client addons/workshop, isolated from server caches)
l4d2_ondemand_maps.bat --download-ids 121086524 --client-only

:: Force re-download or override download engine (http / steamcmd) & thread count
l4d2_ondemand_maps.bat --download-ids 121086524 --force --download-mode http --threads 16
```
