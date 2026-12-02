[中文](README.md) | **English**

# L4D2 On-Demand Cold Map Loader & Client Workshop Manager (`l4d2_ondemand_maps`)

An integrated dual-mode desktop suite for **Windows Left 4 Dead 2 Dedicated Servers (SRCDS) and Client Players**: launch from [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) and switch live between **Server** and **Client** modes right from the top bar (last-used mode is remembered automatically).

- **Server Mode**: Uses **Windows NTFS Directory Junctions** and a **zero-byte symlink map library** to mount campaigns on demand in milliseconds and unmount back to `_empty` automatically.
- **Client Mode**: Cleanly hides all server/library options, auto-detects the local Steam L4D2 directory, requires no Administrator privileges, and manages **all Workshop item types (Campaigns / Weapons / Survivors / Sounds / UI / Mods)** with offline downloads, grouped multi-part campaign toggles (with hover 1-click **Solo**), live VPK file conflict detection, saved presets, and A2S server auto-matching.

---

## Key Features

- **Unified Dual-Mode Switcher (Server / Client)**: Live top-bar **Server | Client** toggle sharing the same Steam session, Workshop browser, and download cache; switching to Client mode cleanly hides all server-only controls.
- **Client VPK Manager & 4 Power Enhancements**:
  - **All Workshop Categories**: Scan, filter, subscribe, and download Campaigns, Weapons/Items, Survivors/Infected, Sounds/Music, UI/Scripts, and other Mods.
  - **Multi-Part Campaign Grouped Toggle**: Reuses the 5-signal campaign grouper so multi-part campaigns (including pure-asset companion VPKs) toggle ON/OFF together in one click, with hover **Solo** and expandable inline control for individual parts.
  - **Live VPK File Conflict Detection**: Scans internal VPK trees of all enabled addons, distinguishing high-risk **Mod Conflicts** from **Campaign Overlaps**, listing exact overlapping paths with 1-click disable buttons inside the inspector modal.
  - **Saved Presets + A2S Server Auto-Sync**: Save/apply/overwrite/delete named `addonlist.txt` loadouts; query Source servers via UDP A2S (with optional 5-second auto-listen) to auto-enable the active campaign group and launch `steam://connect/`.
- **Zero-Copy Instant Map Switching (Server)**: Repoints `addons/workshop` via NTFS Junctions without copying multi-gigabyte `.vpk` files.
- **Modern Quiet-Luxury Dual-Theme Desktop UI (PyWebView)**: Instant live switching between **Warm Alabaster (Light)** and **Obsidian Studio (Dark)** themes, instant **中文 / EN** switching, custom frameless titlebar, and color-coded live console output.
- **Full-Featured Steam Workshop Browser**:
  - Search by keyword, Workshop ID, or URL, with all 6 official L4D2 tag filter groups (optional Chinese tag localization), 5 sort modes, timeframe selector, and pagination.
  - Rich item detail modal featuring **multi-image HD gallery (with fullscreen lightbox)**, **YouTube video preview playback**, 5-star ratings, creator profile, community stats, **Required Items / multi-part dependency detection**, and safe Steam BBCode description rendering.
  - **Direct Steam Cloud Subscribe / Unsubscribe / Batch Subscribe**, add to manual offline list, or download immediately; **manually downloaded / unsubscribed Workshop files are saved directly to `left4dead2\addons\`** (preventing L4D2 from auto-deleting them from `addons\workshop\` on launch); unsubscribing **automatically deletes downloaded local files & symlinks (while preserving manually added items)**.
- **Steam Mobile App QR Login & Multi-Account Switching**: Automatically reads local Steam client accounts while supporting in-app QR code sign-in, account switching, and logout.
- **Offline Workshop Updater & 5-Signal Campaign Grouper**: Checks and downloads Workshop updates without launching L4D2 (Steam Web API direct CDN + SteamCMD anonymous fallback), automatically groups single-part and multi-part campaigns, and generates `addons/sourcemod/configs/ondemand_maps.cfg`.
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
│   └── README_EN.md                        # English documentation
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
- **Server**: Left 4 Dead 2 Dedicated Server (`srcds.exe`) + SourceMod
- **Python & Dependency**: Python 3.10+, `pywebview` (`pip install pywebview`, auto-checked by launcher `.bat`)
- **Optional**: `steamcmd.exe` (automatic fallback when CDN direct download is unavailable)
- **Permissions**: Creating cross-drive symlinks requires Administrator privileges or Windows Developer Mode.

---

## Quick Start

### 1. Launch & Configure Paths
1. Make sure `srcds.exe` is **not running**.
2. Double-click [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) to launch the desktop manager.
3. Configure **Server Dir**, **Client Dir**, **Map Library**, and optionally **SteamCMD Dir**:
   - Once a valid server `left4dead2` directory is set, `addons/` is automatically installed into it.
   - All paths persist automatically in `ondemand_tools/config.json`.

### 2. Browse Workshop, Sync Maps & Enable On-Demand Mode
- Open the **Workshop Browser** tab to filter by tags, preview screenshots/videos, subscribe directly, or add items to your map list.
- In **Subscriptions & Library**, click **Load Subscriptions / Check Updates**, download/update selected maps, and click **Enable On-Demand Mode**.

### 3. Start the Junction Helper with SRCDS
Refer to or copy [examples/l4d2.bat](../examples/l4d2.bat) into your server root directory (next to `srcds.exe`) and adjust the port, max players, or SteamCMD path as needed.

Or add the following line right before launching `srcds.exe` in your existing server startup script:

```bat
start /min "L4D2 OnDemand Map Helper" python.exe "%~dp0ondemand_tools\junction_helper.py" --follow-srcds
```
With `--follow-srcds`, the helper automatically resets `addons/workshop` back to `_empty` and exits cleanly after `srcds.exe` stops, and automatically relaunches whenever the server restart loop runs again.

---

## SourceMod Plugin Reference

### Admin Commands

| Command | Admin Flag | Description |
| :--- | :--- | :--- |
| `sm_od_status` | `ADMFLAG_GENERIC` | Display cold library stats, mounted campaign, and helper heartbeat status |
| `sm_od_map <map>` | `ADMFLAG_CHANGEMAP` | Mount target cold campaign if needed and switch to `<map>` |
| `sm_od_unload` | `ADMFLAG_CHANGEMAP` | Manually unmount current custom campaign back to `_empty` |
| `sm_od_reload` | `ADMFLAG_CHANGEMAP` | Reload `addons/sourcemod/configs/ondemand_maps.cfg` |

### ConVars

| ConVar | Default | Description |
| :--- | :--- | :--- |
| `l4d2_ondemand_verbose` | `1` | Broadcast mount/unmount hints to in-game chat (`1`=on, `0`=off) |
| `l4d2_ondemand_version` | `1.0.0` | Plugin version (read-only) |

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

:: Download/update specific Workshop IDs (comma-separated)
l4d2_ondemand_maps.bat --download-ids 121086524,264729211
```
