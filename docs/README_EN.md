[中文](README.md) | **English** · [User Guide](USER_GUIDE.md)

# L4D2 On-Demand Cold Map Loader & Workshop Manager (`l4d2_ondemand_maps`)

![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D6?style=flat-square)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square)
![UI](https://img.shields.io/badge/UI-PyWebView-C96442?style=flat-square)
![SourceMod](https://img.shields.io/badge/SourceMod-L4D2%20Plugin%20v1.0.1-2E9B5F?style=flat-square)

An all-in-one dual-mode desktop tool for **Windows Left 4 Dead 2 Dedicated Servers (SRCDS) and client players**. Double-click [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) in the repository root to launch the desktop UI silently (no lingering console window), switch live between **Server** and **Client** modes from the top bar (automatically remembered), or pass flags to run directly as a CLI utility.

---

## Problems Solved

| Audience | Common Pain Point | How This Tool Solves It |
| :--- | :--- | :--- |
| **Server Admins** | Hosting hundreds of custom campaigns in `addons\workshop` causes sluggish startup and entity/precache overflow crashes (such as `ED_Alloc`) | **On-Demand Cold Loading**: Keeps `addons\workshop` pointed at `_empty` while idle, mounts the target campaign in milliseconds via an NTFS Junction on map change, and unmounts on official maps or hibernation with zero extra disk usage |
| **Server Admins** | Same-PC hosting wastes tens of GB duplicating client maps; standalone VPS hosts lack a Steam client to sync subscriptions | **Dual Deployment Modes**: Switch cleanly between **Co-located Client Reuse** (zero-byte hardlink sharing) and **Dedicated Server** (no client required, QR sign-in syncs Steam Cloud subscriptions directly) |
| **Server Admins** | Switching cold maps, managing players, changing difficulty, and inspecting logs require juggling separate RCON tools and log folders | **Built-in Server Console**: Integrates Source RCON, 1-click `rcon_password` setup, live SourceMod / `console.log` tailing, quick cold/official map switching, and player kick/ban controls |
| **Players** | Missing one part of a multi-part campaign breaks joining, mod conflicts are hard to trace, and editing `addonlist.txt` requires restarting or clicking **Add-ons → Done** | **"My Library" + Hot-Reload**: Auto-groups multi-part & orphan packs, offers 1-click **Solo** and live VPK conflict checks, and notifies running L4D2 automatically after every change |
| **Players** | When a server votes to switch to a new custom campaign mid-game, toggling maps manually takes too long and risks disconnects or empty-server restarts | **A2S Watch & Auto-Reconnect**: Polls the server map every 1s by default; on a new custom campaign, automatically enables the group, hot-reloads, and reconnects within 2–3s while leaving same-campaign chapters and official maps untouched |
| **Everyone** | Steam Workshop downloads can be slow, checking comments/galleries is clunky, and unsubscribed manual maps in `addons\workshop` get wiped on launch | **Built-in Workshop Browser + 16-Thread Resume**: View HD galleries, videos, and paginated comments without signing in; download with 16-thread resumable HTTP; route subscribed vs. manual maps to separate folders so L4D2 never wipes manual files |

---

## Key Features

### Server: On-Demand Cold Loader & RCON Ops
- **Zero-Copy On-Demand Cold Loading**: Uses Windows NTFS Directory Junctions and zero-byte hardlink campaign libraries to index multi-part custom maps and generate `ondemand_maps.cfg`; automatically migrates existing server maps when enabled and restores them cleanly on disable.
- **Dual Deployment Modes**: Supports **Dedicated Server (No Client)** and **Co-located Client Reuse (Zero Duplicate Downloads)** with full isolation in dedicated mode and automatic incremental mirroring for cross-drive server addons.
- **Built-in Server Console (Source RCON)**: Connects to local or remote SRCDS instances with Windows DPAPI-encrypted server profiles, 1-click local server detection and `rcon_password` configuration, live SourceMod log and `console.log` tailing, online player kick/ban management, quick cold/official map switching, and ops shortcuts.
- **Turnkey Deployment & Plugin API**: Automatically installs `l4d2_ondemand_maps.smx` and syncs `junction_helper.py` when the server path is configured, shipping `ondemand_maps.inc` Native API for third-party vote plugins.

### Client: My Library & Co-op Follow-Along
- **Unified Library & 3-State Inspector**: Combines local VPKs and Steam Cloud subscriptions with a checkbox-driven drawer switching cleanly between **Overview / Single-Item Details (with 1-click map-code copy) / Batch Operations**, plus stat-chip select-all filters and silent right-click copy.
- **Multi-Part Grouping, Conflict Detection & Presets**: Clusters multi-part campaigns and orphan companion packs automatically, provides 1-click **Solo** (with optional **Keep Mods**), inspects internal VPK trees to highlight and disable conflicting files, and saves reusable addon presets.
- **Zero-Restart Hot-Reload & A2S Auto-Reconnect**: Automatically hot-reloads a running `left4dead2.exe` after `addonlist.txt` updates; includes UDP A2S queries (with automatic local LAN fallback for `-ip 0.0.0.0`), 1–60s custom watch intervals, and 3-stage mid-game auto-reconnect.

### Shared: Workshop Browser, Comments & High-Speed Downloads
- **Workshop Browser & Login-Free Comments**: Search by keyword/ID/URL with all 6 official L4D2 tag groups (optional Chinese tags), fullscreen lightbox gallery, YouTube video previews, 1-click required-item bundling, and **paginated player comments** (quick-jump pills, 10/20/30 per page, author/pinned badges, emoticons, quotes, and spoiler toggles).
- **QR Cloud Sync & 16-Thread Resumable Downloads**: Authorize via Steam Mobile App QR code to sync live cloud subscriptions and subscribe/unsubscribe in one click (auto-cleaning local files while protecting manual entries); defaults to **16-thread HTTP Range resume** (with system proxy support and automatic SteamCMD fallback), in-place per-map progress bars, automatic cover syncing, and safe folder routing.
- **Turnkey Desktop Experience**: Root launcher auto-detects or installs Python 3.10+ and `pywebview`, featuring instant Light/Dark themes and live Chinese/English switching.

---

## Requirements

| Component | Requirement | Notes |
| :--- | :--- | :--- |
| OS | Windows 10 / 11 | Requires NTFS Directory Junction (`mklink /J`) and WebView2 |
| Python | Python 3.10+ | Auto-detected by launcher; falls back to `python_installer/` offline installers or online download |
| UI Package | `pywebview` | Checked and installed automatically on GUI launch |
| Game Server | L4D2 Dedicated Server (`srcds.exe`) + SourceMod | Required for Server Mode only |
| SteamCMD | `steamcmd.exe` (optional) | Automatic fallback engine when HTTP CDN download is unavailable |
| Privileges | Standard user account | Client Mode, Dedicated Server Mode, and same-drive hardlink libraries require no Administrator rights |

---

## Quick Start

### Client Mode (Players & Co-op Friends)

1. Double-click [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) and switch the top-bar toggle to **Client** (your local Steam `left4dead2` directory is detected automatically).
2. Enable or disable grouped campaigns and mods in **My Library** (running L4D2 hot-reloads automatically); to follow a server's map changes, enter `IP:Port` in the top bar and check **Watch** and **Reconn**.
3. Switch to **Workshop Browser** to search items, inspect HD galleries, videos, and player comments, and subscribe via Steam or download directly without subscribing.

### Server Mode (On-Demand Cold Map Library)

1. Make sure `srcds.exe` is stopped, launch [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat), and confirm the top bar is set to **Server**.
2. Open **Settings**, choose **Dedicated Server** or **Co-located Client Reuse**, and set your server `left4dead2` directory and Map Library path (the tool installs `addons/` plugins and syncs `junction_helper.py` automatically).
3. Sync and download maps in **Subscriptions & Library**, turn on **On-Demand Cold**, start SRCDS via [examples/l4d2.bat](../examples/l4d2.bat), and manage live server operations from **Server Console**.

> For detailed workflows, A2S auto-reconnect, Server Console (RCON), Workshop comments & download routing, SourceMod commands, and troubleshooting, see the **[User Guide](USER_GUIDE.md)**.

---

## Directory Layout

```text
l4d2_ondemand_maps/
├── docs/
│   ├── README.md                           # Chinese overview (auto-rendered on GitHub home)
│   ├── README_EN.md                        # English README
│   ├── 使用教程.md                          # Detailed User Guide & Troubleshooting (ZH)
│   └── USER_GUIDE.md                       # Detailed User Guide & Troubleshooting (EN)
├── examples/
│   └── l4d2.bat                            # Example SRCDS auto-restart script paired with junction_helper.py
├── l4d2_ondemand_maps.bat                  # Unified launcher (no args = GUI; with args = CLI passthrough)
├── python_installer/                       # Optional offline Python installers (python-*.exe)
├── addons/
│   └── sourcemod/
│       ├── plugins/
│       │   └── l4d2_ondemand_maps.smx      # Compiled SourceMod on-demand loader plugin
│       └── scripting/
│           ├── l4d2_ondemand_maps.sp       # SourceMod plugin source (v1.0.1)
│           └── include/
│               └── ondemand_maps.inc       # Native API header for vote/map-chooser plugins
└── ondemand_tools/
    ├── gui.py                              # PyWebView desktop entry & JS-Python bridge
    ├── ui/                                 # Zero-build desktop frontend (index.html / styles.css / app.js)
    ├── client_addon_manager.py             # Client VPK scanner, grouper, conflict detector, presets, A2S & hot-reload
    ├── rcon_client.py                      # Source RCON client, local log tailer & encrypted server profiles
    ├── steam_auth.py                       # Steam QR auth, cloud subscriptions, Workshop browser & comments parser
    ├── qr_encoder.py                       # Pure-Python QR code matrix encoder
    ├── common_io.py                        # Atomic file I/O, interprocess locks & Windows DPAPI helpers
    ├── junction_helper.py                  # Resident server-side NTFS Junction daemon
    ├── sync_workshop_maps.py               # Offline Workshop sync, multi-thread downloader, grouper & mode switcher
    └── workshop_sources.txt                # Manually added Workshop URLs, collections, or IDs
```

---

## CLI Usage

Pass any arguments to [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) to invoke `sync_workshop_maps.py` directly from the command line:

```bat
:: Check for Workshop updates without downloading
l4d2_ondemand_maps.bat --check-only

:: Rebuild hardlink library and ondemand_maps.cfg from local VPKs only
l4d2_ondemand_maps.bat --no-download

:: Enable On-Demand Cold Mode (build library and point server addons/workshop -> _empty)
l4d2_ondemand_maps.bat --enable-cold-mode

:: Disable On-Demand Cold Mode (clear mount and restore migrated server maps)
l4d2_ondemand_maps.bat --disable-cold-mode

:: Download/update specific Workshop IDs (default 16-thread HTTP + resume; skips up-to-date VPKs)
l4d2_ondemand_maps.bat --download-ids 121086524,264729211 --threads 16

:: Dedicated Server mode (ignore client directory; use library _workshop_cache only)
l4d2_ondemand_maps.bat --enable-cold-mode --no-download --no-client-reuse

:: Client-only mode (operate exclusively on client addons, isolated from server caches)
l4d2_ondemand_maps.bat --download-ids 121086524 --client-only

:: Force re-download or override download engine (http / steamcmd) and thread count
l4d2_ondemand_maps.bat --download-ids 121086524 --force --download-mode http --threads 16
```
