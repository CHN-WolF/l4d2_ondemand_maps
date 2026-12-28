[中文](使用教程.md) | **English** · [← Back to README](README_EN.md)

# L4D2 On-Demand Cold Map Loader & Workshop Manager · User Guide

This guide is written for **Left 4 Dead 2 players and server admins**, covering first-time setup, Client Mode with A2S auto-reconnect, Server Mode on-demand cold loading, the Workshop Browser & comments viewer, the Source RCON Server Console, SourceMod commands & Native API, and troubleshooting.

---

## 1. First Launch & Setup

### 1. Automatic Environment Setup & Silent Launch
Double-click [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) in the repository root to start the desktop UI:
- The launcher probes for Python 3.10+ across `ondemand_tools\config.json`, `PATH`, `py -3`, standard install folders, and the Windows Registry (automatically skipping broken `WindowsApps` stubs).
- If Python is missing, it installs silently from an offline installer in `python_installer\` when present, or prompts to download and install Python automatically.
- Once Python is verified, it checks/installs `pywebview` and launches the desktop window silently via `pythonw.exe` (no lingering console window). All task output and download bars appear in the collapsible in-app log drawer at the bottom.

### 2. Top-Bar Navigation, Themes & Local Config Files
- **Mode Switcher**: Toggle **Server | Client** live from the top-right bar. Irrelevant controls are hidden automatically and the last-used mode is persisted.
- **Primary Tabs**:
  - Server Mode: **Subscriptions & Library** / **Workshop Browser** / **Server Console**
  - Client Mode: **My Library** / **Workshop Browser**
- **Theme & Language**: Switch live between **Light** and **Dark** themes and **中文 / EN** from the top bar; preferences persist in `ondemand_tools\ui_config.json`.
- **Configs & Credential Security**:
  - Directory and account paths persist in `ondemand_tools\config.json`; client presets and A2S settings persist in `ondemand_tools\client_config.json`.
  - Saved Steam QR sessions (`.steam_sessions.json`) and RCON profile passwords (`rcon_config.json`) are encrypted using **Windows DPAPI** bound to the current Windows user account — never stored in plaintext.

### 3. Automatic Server Plugin Deployment
When you open **Settings** in Server Mode and save a valid server `left4dead2` directory, the tool automatically:
1. Installs or updates `addons\sourcemod\plugins\l4d2_ondemand_maps.smx` (plus source and include files) into the server's `left4dead2\addons\` folder;
2. Syncs `junction_helper.py` and configuration files to `<server_root>\ondemand_tools\` so your server startup script can launch the helper directly.

---

## 2. Client Mode: My Library, Conflict Detection & A2S Auto-Reconnect

Client Mode is designed for everyday play and co-op sessions. On launch, it automatically locates your local Steam `left4dead2` folder from the Windows Registry and `libraryfolders.vdf` with no Administrator privileges required.

### 1. "My Library" & 3-State Inspector Drawer
Client Mode combines local VPKs from `addons\` and `addons\workshop\` with Steam Cloud subscriptions in one master-detail view:
- **Checkbox-Driven Right Inspector**:
  - **0 checked**: Shows the library overview, health status, and global quick tools (such as disabling all custom campaigns at once or enabling/disabling all items).
  - **1 checked**: Displays cover preview, metadata, quick download/toggle/Workshop detail buttons, a **clickable Maps list** (copy individual map names or Copy All), and the local file path.
  - **Multiple checked**: Switches to the batch actions panel for batch download/update, enable/disable, unsubscribe, delete, and per-item removal from the selection.
- **Fast Filtering & Copy Shortcuts**:
  - Clicking top stat chips (`Total / Campaigns / Mods / Enabled / Pending`) clears previous checkmarks and selects every item in that category (click again to clear).
  - Double-click a row to toggle enable/disable, use `Shift+Click` for range selection, and drag table column dividers (or double-click to auto-fit).
  - Hover over Workshop ID, title, filename, or map columns to click the copy icon — or **right-click directly to copy silently** (including individual map codes).

### 2. Multi-Part Campaign Grouping & "Solo" Mode
- **Multi-Part & Orphan Companion Clustering**: The scanner inspects internal VPK map/mission data and recognizes bilingual multi-part naming (`Part N`, `Pack-N`, `Vol.N`, `2/3`, Chinese `第二部分`/`分包`/`分卷`). Even if Part 1 is not installed yet, orphan asset packs are still classified as custom campaigns and grouped together.
- **1-Click "Solo"**: Hover over any campaign group and click **Solo** to disable all other custom campaigns while enabling every part of the chosen campaign. With **Keep Mods** checked, weapon, survivor, sound, and UI mods remain enabled.

### 3. Live VPK File Conflict Detection & Loadout Presets
- **Conflict Detection**: Scans the internal file trees of all enabled VPKs, automatically excludes normal overlaps between parts of the same campaign, and separates high-risk **Mod Conflicts** from **Campaign Overlaps**. Click the conflict badge in the toolbar to inspect exact overlapping file paths and disable conflicting addons in one click.
- **Saved Presets**: Use **Apply / Save / Delete** in the top command bar to switch between custom addon loadouts (saving under an existing name overwrites it; a new name creates a new preset). The first time the tool modifies `addonlist.txt`, it automatically backs up the original as `addonlist.txt.bak`.

### 4. Zero-Restart Hot-Reload for Running L4D2
- **Pain Point**: Editing `addonlist.txt` externally while L4D2 is running normally requires returning to the main menu and clicking **Add-ons → Done** manually before newly toggled maps or mods load.
- **Root Cause & How It Works**: The L4D2 game window natively accepts console commands over a Windows window message channel, and both `update_addon_paths` and `mission_reload` are standard non-cheat engine commands. Whenever this tool writes `addonlist.txt`, it finds the running `left4dead2.exe` window and sends `update_addon_paths; mission_reload` automatically (no launch flags or memory injection needed).
- **Outcome**: Addon toggles take effect immediately in the lobby or main menu without restarting the game or clicking through the Add-ons menu.

### 5. A2S Server Query, Auto-Listen & Auto-Reconnect
Enter a server `IP:Port` in the Client Mode top bar to use A2S integration:
- **Sync Map / Connect**: Queries the server's current map over UDP A2S, matches and enables the corresponding local custom campaign group, and optionally launches or connects L4D2 directly to the server.
- **Watch (1s default, 1–60s customizable) & Auto-Reconnect**:
  - **Pain Point**: If a server votes to switch to a custom campaign you did not have enabled yet while you are already playing, staying connected prevents the client from loading the new VPK, causing disconnects or missing-map errors.
  - **Root Cause**: While the client is connected to a server, the game engine ignores `update_addon_paths`. The client must briefly disconnect to the menu state before the engine will mount newly enabled VPK files.
  - **How It Works**: With **Watch** and **Reconn** enabled, the tool polls the server at your chosen interval. When the server switches to a matched custom campaign and your local addon state changes, it runs a 3-stage sequence automatically: `disconnect` (drop cleanly to menu state) → `update_addon_paths; mission_reload` (mount the newly enabled campaign VPKs) → `connect <IP:Port>` (rejoin the server).
  - **Outcome**: Reconnection typically completes within 2–3 seconds before empty-server auto-restart plugins trigger. Chapter transitions within the same campaign and switches back to official maps are skipped silently so gameplay is never interrupted.

---

## 3. Server Mode: On-Demand Cold Loader & Deployment Modes

### 1. Why Cold Loading Matters & How It Works
- **Pain Point**: Hosting hundreds of custom campaigns inside `addons\workshop\` causes very slow SRCDS startup and frequent crashes from exhausted entity/string/precache tables (such as `ED_Alloc` overflows).
- **Root Cause**: On startup, `srcds.exe` scans and preloads every VPK inside `addons\workshop\` even when the server is sitting on an official map.
- **How It Works**:
  1. The tool organizes custom campaigns into the On-Demand Map Library, placing zero-extra-space **NTFS hardlinks** under `<Map Library>\<campaign_key>\` alongside an empty `_empty` directory.
  2. When Cold Mode is enabled, the server's `left4dead2\addons\workshop` becomes an **NTFS Directory Junction** pointing to `_empty` while idle.
  3. During server operation, the resident `junction_helper.py` daemon communicates with the SourceMod plugin over atomic files in `addons\sourcemod\data\ondemand_maps\` (`req.txt`, `res.txt`, `mounted.txt`, `heartbeat.txt`): when switching to a custom campaign, the helper repoints the junction in milliseconds, and the plugin executes `update_addon_paths; mission_reload` and verifies the map before changing level. Returning to an official map or entering hibernation automatically unmounts back to `_empty`.
- **Outcome**: Zero file copying, zero extra disk usage, millisecond campaign swaps, and the server only ever holds one active custom campaign in memory at a time.

### 2. Server Deployment Modes
Open **Settings** in Server Mode to choose your deployment mode (auto-recommended on first launch based on whether a local Steam L4D2 client is present):
- **Dedicated Server (No Client)**: Ideal for VPS or standalone hosts. Configure only **Server Dir** and **Map Library** (plus optional SteamCMD). Workshop maps download to `<Map Library>\_workshop_cache\` and manual maps live in `_manual_cache\`, completely isolated from any client folder.
- **Co-located Client Reuse (Zero Duplicate Downloads)**: Ideal when running both the client and server on the same PC. Click **Detect** to populate your local Steam `left4dead2` path and share Workshop maps via same-drive NTFS hardlinks with zero duplicate downloads.

### 3. Enabling / Disabling Cold Mode & Safe Migration
Ensure `srcds.exe` is stopped before toggling Cold Mode:
- **Enable On-Demand Cold Mode**: Toggle **On-Demand Cold** ON in the top-left bar. Existing VPKs in server `addons\` and any non-empty real `addons\workshop\` directory are safely migrated into the library caches, hardlink groups and `addons\sourcemod\configs\ondemand_maps.cfg` are built, and `addons\workshop` is pointed to `_empty`.
- **Cross-Drive Server Addons**: If server `addons\` and the Map Library are on different drives, indexing incrementally mirrors manual VPKs into `<Map Library>\_srv_cache\` before creating same-drive hardlinks — no Administrator rights required.
- **Disable Cold Mode**: Toggle **On-Demand Cold** OFF to remove the junction mount and restore previously migrated local maps back to their original server folders.
- **Multi-Part Grouping, Reports & Custom Overrides**: Campaigns are grouped using 5 signals (mission declarations, chapter BSP links, creator & normalized bilingual titles, asset-pack scoring, and custom rules). For multi-mission VPKs, the indexer prefers the `coop` mission and merges supported game modes. Click **Sync Report** to view `_sync_report.txt`, or edit `custom_groups.json` inside your Map Library to override special packs.

### 4. Pairing Your Startup Script with `junction_helper.py`
Copy [examples/l4d2.bat](../examples/l4d2.bat) into your server root (next to `srcds.exe`) and adjust port, player slots, or SteamCMD path as needed — or add the following line before `srcds.exe` in your existing startup script:

```bat
start /min "L4D2 OnDemand Map Helper" python.exe "%~dp0ondemand_tools\junction_helper.py" --follow-srcds
```

- With `--follow-srcds`, the helper automatically resets `addons\workshop` back to `_empty` and exits whenever `srcds.exe` closes, then starts cleanly again on the next restart loop (protected by a single-instance mutex).
- Keep `+con_logfile "console.log"` in your `srcds.exe` launch flags (already included in [examples/l4d2.bat](../examples/l4d2.bat)) if you want live `console.log` tailing inside **Server Console**.

---

## 4. Workshop Browser, Comments Viewer & Multi-Thread Downloads

### 1. Browsing, Filtering & Rich Detail Gallery
Open **Workshop Browser** to explore the L4D2 Steam Workshop directly inside the app:
- Search by keyword, Workshop ID, URL, or **Item ID Search Mode**, with all 6 official L4D2 tag groups (optional Chinese tag localization), 5 sort modes, timeframe filter, and pagination.
- Click any card to open the detail modal featuring a **multi-image HD gallery (click to open fullscreen lightbox; arrow keys navigate)**, **YouTube video previews**, 5-star ratings, creator info, visitor/subscriber/favorite stats, clickable tag chips, **Required Items / Parts** (**Subscribe All** and **Add All** automatically include both the main item and all required parts), and rich BBCode descriptions.

### 2. Login-Free Workshop Comments Viewer
- **Quick-Jump & Card Indicators**: Workshop grid cards show a subtle comment count indicator alongside ratings. Inside the detail modal, both the sticky top modal header and the Description section bar display a clickable **Comments** counter pill that smoothly scrolls straight to the comments section — even past very long descriptions.
- **Zero-Extra-Request First Page & Rate-Limit Fallback**: Page 1 parses comments already embedded in the Workshop item page with no extra HTTP call. If Steam rate-limits the item page (HTTP 429) or omits inline comments, the UI automatically falls back to Steam's public comment render endpoint — no Steam login required.
- **Reading & Pagination Controls**:
  - Supports **Previous / Next / Enter-to-jump page number**, selectable page size (**10 / 20 / 30 per page**), manual **Refresh**, and **Retry** on error.
  - Highlights **Author** and **Pinned** badges, renders reply quotes, Steam emoticons, inline images/stickers (click for lightbox), code blocks, unwrapped links (opening in your default browser), click-to-reveal spoilers, and clickable author avatars/names to open Steam profiles.
  - Click **Post on Steam ↗** in the comments header to jump directly to the comments section on Steam in your browser when you want to post a reply.

### 3. Steam Mobile App QR Login & Live Cloud Sync
- Open **Settings** (or follow the prompt when subscribing) and scan the QR code with the Steam Mobile App to authorize your session.
- Once signed in, you can **Subscribe / Unsubscribe / Batch Subscribe** in one click and pull live Steam Cloud subscriptions concurrently (even on Dedicated Servers with no local Steam client installed).
- Unsubscribing automatically removes downloaded local files and symlinks for the active mode while strictly preserving manual entries listed in `ondemand_tools\workshop_sources.txt`.

### 4. Multi-Thread Resumable Downloads, Progress Bars & Path Routing
- **Download Engine & Threads**: In **Settings**, choose **HTTP Multi-Thread (default, 1–16 configurable threads, inherits Windows system proxy)** or **SteamCMD First**, with automatic fallback between engines if one fails.
- **Resumable Chunks & Progress Bars**: HTTP downloads track completed chunks in `.vpk.part` and `.vpk.part.meta` so interrupted or stopped downloads resume only remaining chunks. The live log drawer displays one in-place horizontal progress bar per map (%, downloaded/total MB, MB/s, ETA, engine/resume badge) and automatically syncs `<wid>.jpg` preview covers (up-to-date VPKs missing only a cover backfill the image without re-downloading the VPK).
- **Subscribed vs. Manual Download Path Routing**:
  - **Root Cause**: When L4D2 launches, it reconciles `addons\workshop\` against the currently logged-in Steam account and deletes unsubscribed VPKs, while leaving `addons\` untouched.
  - **How It Works & Outcome**: Subscribed items save to `left4dead2\addons\workshop\`, whereas unsubscribed or manually downloaded items save directly to `left4dead2\addons\`, preventing duplicates and protecting manual maps across Steam account switches.

---

## 5. Server Console (Source RCON & Local Log Tailing)

Server Mode includes a built-in **Server Console** tab for managing local and remote SRCDS instances without external RCON tools.

### 1. Connecting & Server Profiles
- Enter `host:port` and your RCON password in the top bar to connect to any local or remote L4D2 server, and click **Save Profile** to store multiple server profiles (passwords are encrypted via Windows DPAPI in `ondemand_tools\rcon_config.json`).
- **Detect Local & 1-Click `rcon_password` Setup**: For a local server, click **Detect Local** to read `left4dead2\cfg\server.cfg` and active `srcds.exe` ports automatically. If `rcon_password` is empty in `server.cfg`, a banner appears with a **Set Password** button that writes `rcon_password` into `left4dead2\cfg\server.cfg` while preserving existing comments (run `exec server.cfg` on a running server or restart to apply).

### 2. Interactive Terminal & Live Local Log Tailing
- **Command Input**: Press `Enter` to send commands, `↑ / ↓` for command history, and `Tab` for SRCDS / SourceMod autocomplete. Filter output by **All / RCON / Local Logs**, toggle auto-scroll, copy, or clear output.
- **Local Log Tailing**: Check **SM Logs** to live-tail the latest log and error files in `addons\sourcemod\logs\`, and check **console.log** to live-tail `left4dead2\console.log` (requires `+con_logfile "console.log"` in your SRCDS launch flags).

### 3. Live Server Ops Sidebar
- **Server Status**: Displays hostname, current map, player count, and currently mounted cold campaign, with manual refresh or `5s / 10s / 30s` auto-refresh.
- **Online Players**: Lists connected players (with a **Show Bots** toggle), 1-click SteamID copy, and **Kick** / **Ban** actions.
- **Quick Map Switch**: Search and switch directly across both On-Demand Cold Campaigns and Official Campaigns.
- **Quick Commands**: One-click shortcuts for on-demand loader commands (`sm_od_status`, `sm_od_reload`, `sm_od_unload`, `sm_od_unload force`, reload plugin) and server ops (`status`, plugins list, `exec server.cfg`, difficulty switcher, and `say` server broadcasts).

---

## 6. SourceMod Plugin Commands, ConVars & Native API

### 1. Admin Commands

| Command | Admin Flag | Description |
| :--- | :--- | :--- |
| `sm_od_status` | `ADMFLAG_GENERIC` | Show cold library stats, mounted campaign, and `junction_helper.py` heartbeat status |
| `sm_od_map <map\|campaign_key>` | `ADMFLAG_CHANGEMAP` | Mount target custom campaign if needed and change level; accepts either a chapter map name (e.g. `l4d2_wanli01`) or a campaign key (auto-resolves first chapter) and validates map existence before switching |
| `sm_od_unload [force]` | `ADMFLAG_CHANGEMAP` | Manually unmount the current custom campaign back to `_empty`; refuses while actively running a cold custom map unless you switch to an official map first or pass `force` |
| `sm_od_reload` | `ADMFLAG_CHANGEMAP` | Reload `addons/sourcemod/configs/ondemand_maps.cfg` |

### 2. ConVars

| ConVar | Default | Description |
| :--- | :--- | :--- |
| `l4d2_ondemand_verbose` | `1` | Broadcast on-demand mount/unmount hints to in-game chat (`1` = on, `0` = off) |
| `l4d2_ondemand_version` | `1.0.1` | Plugin version (read-only) |

### 3. Native API (`ondemand_maps.inc`)
To integrate existing map-vote or map-chooser plugins with the cold library, include [ondemand_maps.inc](../addons/sourcemod/scripting/include/ondemand_maps.inc) and call these 8 natives:
- `OnDemand_GetCampaignCount()` / `OnDemand_GetCampaignInfo(...)`
- `OnDemand_GetChapterCount(...)` / `OnDemand_GetChapterInfo(...)`
- `OnDemand_IsColdMap(mapName)` / `OnDemand_GetMountedCampaign(...)`
- `OnDemand_ChangeLevel(mapName, reason)` / `OnDemand_ReloadConfig()`

---

## 7. FAQ & Troubleshooting

### 1. Running L4D2 did not hot-reload after editing `addonlist.txt`?
- **Root Cause**: Windows privilege isolation blocks a standard-privilege process from sending window messages to an elevated (Administrator) process; additionally, the game ignores refresh commands while connected to a server.
- **Solution**: If Steam or L4D2 is launched as Administrator, run this tool as Administrator as well. If you are connected to a server, enable **Reconn** (Auto-Reconnect) or return to the main menu first.

### 2. A2S queries to a local server time out?
- **Root Cause**: On Windows, `srcds.exe` started with `-ip 0.0.0.0` may ignore UDP queries addressed to `127.0.0.1`; polling faster than the server's `sv_max_queries_sec` limit (default `3` queries/sec) can also cause packets to be dropped.
- **Solution**: When querying `127.0.0.1`, this tool automatically probes local LAN IPv4 addresses in parallel and hints any detected local `srcds.exe` UDP ports on timeout. If timeouts persist, verify the port number, allow UDP through Windows Firewall, and keep the watch interval at `1` second or higher.

### 3. Cross-drive hardlink error in Co-located Client Reuse mode?
- **Root Cause**: NTFS hardlinks can only exist within the same disk volume. Falling back to 0 KB file symlinks across drives causes `srcds.exe` to crash on load, so cross-drive file symlinks are intentionally disallowed.
- **Solution**: Open **Settings** and move your **Map Library** onto the same drive as your L4D2 client directory — or switch to **Dedicated Server (No Client)** mode if you do not need to share client files.

### 4. `sm_od_unload` refuses to unmount while a custom map is running?
- **Root Cause**: Unmounting the active campaign while players are in it can cause missing assets or chapter-transition errors, so the plugin blocks unmounting an active cold map by default.
- **Solution**: Change back to any official map first (the plugin unmounts automatically), or run `sm_od_unload force` if you explicitly want to force an unmount.

### 5. Server Console cannot connect via RCON or local logs stay blank?
- **Root Cause**: Typically caused by an empty `rcon_password` in `left4dead2\cfg\server.cfg`, unapplied config changes on a running server, a blocked TCP firewall port, or missing `+con_logfile "console.log"` in SRCDS launch arguments.
- **Solution**: For local servers, click **Detect Local** and use **Set Password**, then run `exec server.cfg` on the running server console before reconnecting. For remote servers, ensure the server TCP port (default `27015`) is open. To enable **console.log** tailing, add `+con_logfile "console.log"` to your server startup script.

### 6. Workshop details load slowly or comments report an error?
- **Root Cause**: Rapid requests to Steam Community pages can trigger temporary HTTP 429 rate limits, or local proxy/network routing to `steamcommunity.com` may be unstable.
- **Solution**: When item HTML is rate-limited, the comments section automatically falls back to Steam's public comment render endpoint. If an error still appears, wait a few seconds and click **Retry**, or click **View on Steam ↗** to open the page in your browser.
