**中文** | [English](ARCHITECTURE_EN.md) · [← 返回首页 README](README.md)

# L4D2 On-Demand Maps 完整技术架构与功能实现说明

本文档完整梳理 `l4d2_ondemand_maps` 从初始版本（服务端按需冷加载 + Steam 扫码工坊管理）到双模式桌面端、运行中 L4D2 热刷新与自动重连、以及多线程 HTTP 断点续传与单图横向进度条的**全部功能实现原理、关键流程、边界防护与源码落点**。

---

## 1. 系统全景与模块协作

```mermaid
flowchart LR
    BAT["统一启动器\n(l4d2_ondemand_maps.bat)"]
    UI["PyWebView 现代前端\n(index.html / styles.css / app.js)"]
    GUI["桌面端桥接与调度\n(gui.py)"]
    AUTH["Steam 扫码与工坊浏览\n(steam_auth.py)"]
    SYNC["多线程下载与建库引擎\n(sync_workshop_maps.py)"]
    CLI["客户端 VPK / A2S / 热刷新\n(client_addon_manager.py)"]
    HELP["NTFS Junction 守护进程\n(junction_helper.py)"]
    SM["SourceMod 插件 v1.0.1\n(l4d2_ondemand_maps.sp)"]
    GAME["运行中的 left4dead2.exe\n(Win32 WM_COPYDATA)"]

    BAT -->|"无参启动 GUI / 有参透传 CLI"| GUI
    BAT -->|"CLI 模式"| SYNC
    UI <-->|"pywebview.api / push_event"| GUI
    GUI --> AUTH
    GUI --> SYNC
    GUI --> CLI
    CLI <-->|"UDP A2S_INFO"| SM
    CLI -->|"WM_COPYDATA (disconnect / reload / connect)"| GAME
    SYNC -->|"0 字节软连接图库 + ondemand_maps.cfg"| HELP
    SM <-->|"文件 IPC (req.txt / res.txt / heartbeat.txt)"| HELP
```

---

## 2. 服务端零拷贝按需冷加载体系

### 2.1 Windows NTFS 目录联接（Junction）与零字节地图库
- **设计目标**：解决 L4D2 专用服务器同时挂载数百张三方图导致启动极慢、内存与字符串表溢出崩溃（`ED_Alloc` / precache overflow）的问题，同时不产生额外磁盘复制。
- **零空间图库构建与跨盘处理**：`sync_workshop_maps.py` 中的 `ensure_hardlink` 在 `library_root/<campaign_key>/` 下为每张战役的 VPK 建立 **0 字节 NTFS 硬链接**（`os.link`，真实文件体积让 `srcds.exe` 稳定加载、0 额外占盘、无需管理员权限）：
  - 当服务端 `addons\` 或实体 `addons\workshop\` 内的手动图与按需地图库跨盘时，`run_sync` 自动增量镜像至 `library_root/_srv_cache/` 后在同盘建硬链接（并在源图删除或冷加载迁移后自动清理镜像）；
  - 当同机复用客户端模式下客户端目录与地图库跨盘时，抛出独立异常 `CrossDriveLinkError`（退出码 `3`，区别于真实权限不足 `SymlinkPrivilegeError` 退出码 `2`），由前端明确提示调整地图库至同盘。
- **毫秒级切图与全目录可逆迁移**：
  - `repoint_junction` 通过 `cmd /c rmdir` + `cmd /c mklink /J`（使用 `encoding="mbcs", errors="replace"` 兼容中文 Windows）将服务端 `addons\workshop` 原子重指向 `_empty` 或目标战役目录；先用 Win32 `GetFileAttributesW & FILE_ATTRIBUTE_REPARSE_POINT`（`is_reparse_point`）校验，绝不误删真实目录。
  - `--enable-cold-mode` / `--disable-cold-mode` 执行前检查 `srcds.exe` 未运行；独立服务器或服务端目录与客户端目录不同时，开启冷加载自动将服务端 `addons\*.vpk` 迁入 `_manual_cache\`（`_migrated_manual.json`），并将非空实体 `addons\workshop\*` 分类迁入 `_workshop_cache\` / `_manual_cache\` / `_workshop_backup\`（`_migrated_workshop.json`），随后自动重建索引；关闭冷加载时按两份清单全部原样还原。
- **双部署模式与对称隔离（`--no-client-reuse` / `--client-only`）**：
  - `config.json` 引入显式 `server_reuse_client` 布尔项（首启按本机是否探测到客户端自动推荐）：独立服务器模式由 `gui.py` 自动注入 `--no-client-reuse`（纯走 `_workshop_cache\`、`_manual_cache\` 与服务端 `addons\`，同时识别非数字手动 VPK）；客户端模式自动注入 `--client-only`（纯走客户端 `addons\` 与 `addons\workshop\`），且 `gui.py` 在所有任务/订阅/进度事件中附加 `task_mode` / `scan_mode`，前端分设 `state.items` 与 `state.clientSubItems` 实现完全隔离。

### 2.2 文件 IPC 常驻守护进程（`junction_helper.py`）
- **为什么采用文件 IPC**：完全脱离 RCON 密码和端口暴露，避免 `srcds.exe` 占用文件时的 `WinError 32`。
- **单实例与随服生命周期**：
  - [`acquire_single_instance_mutex`](../ondemand_tools/junction_helper.py#L30-L38) 通过 Win32 命名互斥锁 `Local\L4D2_OnDemand_JunctionHelper` 防止多开冲突；
  - [`--follow-srcds`](../ondemand_tools/junction_helper.py#L123-L308) 模式下持续检测 `srcds.exe` 存活（[`is_process_running`](../ondemand_tools/junction_helper.py#L50-L60) 直接对 `tasklist` 原始字节流做 ASCII 匹配，修复中文 Windows 下 GBK 编码导致的解码报错），一旦 `srcds.exe` 退出即自动将 `addons\workshop` 重置回 `_empty` 并安全退出；配合 [examples/l4d2.bat](../examples/l4d2.bat#L45-L61) 开服循环，服务器重启时自动重新拉起。
- **原子文件协议**：监听 `addons/sourcemod/data/ondemand_maps/req.txt`，对战役键名执行白名单正则 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$` 校验后调用 [`repoint_junction`](../ondemand_tools/junction_helper.py#L69-L109)，通过 [`atomic_write`](../ondemand_tools/junction_helper.py#L63-L66)（写 `.tmp` 后 `os.replace`）更新 `res.txt`、`mounted.txt` 与定期刷新的 `heartbeat.txt`。
- **自动部署同步**：在服务端模式下保存服务端目录时，[gui.py `auto_install_addons`](../ondemand_tools/gui.py#L618-L644) 自动安装 `addons/` 插件文件，[`sync_server_helper`](../ondemand_tools/gui.py#L585-L616) 自动将 `junction_helper.py` 与 `config.json` 同步到 `<server_root>/ondemand_tools/`。

### 2.3 SourceMod 插件与切图防卡加固（`l4d2_ondemand_maps.sp` v1.0.1）
- **目录与异步挂载流程**：[`LoadCatalog`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L207-L300) 解析 `configs/ondemand_maps.cfg`；换图时通过 [`SendHelperRequest`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L401-L442) 写入 `req.txt`，并由 [`Timer_PollHelper`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L634-L761) 非阻塞轮询 `res.txt`，完成后下发 `update_addon_paths; mission_reload; ServerExecute()`。
- **休眠与切官图静默卸载**：[`OnMapStart`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L152-L172) 检测到切回官图、或 [`OnServerEnterHibernation`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L174-L189) 检测到服务器进入休眠时，自动调用 [`StartSilentUnload`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L458-L474) 将挂载点重置回 `_empty`。
- **v1.0.1 防卡死加固**：
  - **战役键名自动解析首章**：[`FindCampaignIndexByKey`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L318-L336) 与 [`RequestChangeLevelInternal`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L476-L521) 支持管理员直接输入战役键名（如 `sm_od_map wanli` 自动解析为首章 `l4d2_wanli01`）；
  - **前置 `FindMap`/`IsMapValid` 严格校验**：在 [`RequestChangeLevelInternal`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L476-L544) 拦截不存在的地图名，彻底避免无效地图名进入引擎导致 `l4d2_fix_changelevel` / `CDirector::m_isTransitioning` 状态永久卡死；
  - **挂载后二次校验与重试**：[`Timer_VerifyAndChange`](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp#L763-L811) 轮询 `IsMapValid`，第 2 次重试补发一次 `update_addon_paths; mission_reload`，确认引擎已识别 BSP 后才调用 `ForceChangeLevel`。
- **标准 Native 接口**：[ondemand_maps.inc](../addons/sourcemod/scripting/include/ondemand_maps.inc#L14-L64) 暴露 `OnDemand_GetCampaignCount`、`OnDemand_GetCampaignInfo`、`OnDemand_GetChapterCount`、`OnDemand_GetChapterInfo`、`OnDemand_IsColdMap`、`OnDemand_GetMountedCampaign`、`OnDemand_ChangeLevel`、`OnDemand_ReloadConfig` 共 8 个接口供第三方投票插件集成。

---

## 3. VPK 二进制解析与 5 信号多卷战役自动分组

- **纯 Python VPK v1/v2 与 KeyValues 解析**：
  - [sync_workshop_maps.py `inspect_vpk`](../ondemand_tools/sync_workshop_maps.py#L351-L447) 直接解析 VPK 目录树（魔数 `0x55AA1234`），无需依赖 `vpk.exe`，精准读取所有 `.bsp`、解出内嵌 `missions/*.txt` 与 `addoninfo.txt`；
  - [`tokenize_kv`](../ondemand_tools/sync_workshop_maps.py#L152-L193) / [`parse_kv`](../ondemand_tools/sync_workshop_maps.py#L196-L230) / [`parse_mission_text`](../ondemand_tools/sync_workshop_maps.py#L271-L348) 兼容 UTF-8/UTF-16/GBK 多编码及不规范引号注释，提取战役名、模式与有序章节列表。
- **5 信号多卷战役自动分组引擎**（[`build_campaign_groups`](../ondemand_tools/sync_workshop_maps.py#L1980-L2200)）：
  1. **Mission 名称匹配**：同一 `missions/*.txt` 声明归为同一战役；
  2. **BSP-in-Mission 关联**：根据章节 BSP 列表把仅含部分章节的分卷归入对应主战役；
  3. **Steam 创作者 + 中英文标题/文件名标准化**：`normalize_title_for_match` 与 `is_multipart_campaign_title` 统一剥离并识别 `Part 1/2`、`Pack-2`、`Vol.3`、`2/3`、`第二部分`、`分包`、`分卷`、`[Assets]` 等多语言分卷标记，联合创作者 ID 与文件名前缀识别多部曲；
  4. **纯资源依赖包加权打分与孤立分卷聚类**：对不含 BSP 与 Mission 的材质/模型分卷按标题相似度、同创作者、同 `addoninfo` 作者综合打分（阈值 `>= 55`）自动挂载到主战役；客户端 `scan_client_addons` 在缺少主卷（Part 1）时额外执行 Union-Find 孤立分卷聚类，自动识别为 `campaign` 并合并成组；
  5. **自定义分组覆盖**：支持 `custom_groups.json` 手动微调边界战役。
- **中英文标题优先级与配置生成**：[`load_sm_phrases`](../ondemand_tools/sync_workshop_maps.py#L454-L475) 读取服务端 SourceMod 翻译词库，按「SourceMod 中文翻译 → 手动/工坊中文标题 → Mission DisplayTitle → 工坊原标题」择优展示，并由 [`write_ondemand_cfg`](../ondemand_tools/sync_workshop_maps.py#L2244-L2273) 生成 `ondemand_maps.cfg` 及 `_sync_report.txt` 分组报告。

---

## 4. Steam App 扫码登录、多账号会话与创意工坊浏览器

### 4.1 零依赖纯 Python 二维码与 Steam 扫码授权
- **纯 Python QR 编码器**：[steam_auth.py `make_qr_matrix`](../ondemand_tools/steam_auth.py#L114-L290) 完整实现 GF(256) 伽罗瓦域乘法与 Reed-Solomon 纠错码生成，[gui.py `_qr_matrix_to_data_uri`](../ondemand_tools/gui.py#L270-L294) 直接编码为 SVG Data URI 供前端渲染，无需 Pillow 或 qrcode 依赖。
- **Steam `IAuthenticationService` 扫码协议**：[`begin_qr_auth`](../ondemand_tools/steam_auth.py#L332-L347) 获取 `challenge_url` 与 `client_id`，[`poll_qr_auth`](../ondemand_tools/steam_auth.py#L350-L403) 轮询手机端确认并在链接轮换时实时推送 `qr_refresh` 事件；成功后持久化 refresh/access JWT，并预先调用 [`_exchange_community_cookie`](../ondemand_tools/steam_auth.py#L458-L531) 完成 `steamcommunity.com` 的 `sessionid` 与 `steamLoginSecure` Cookie 交换，确保后续订阅/退订零延迟生效。
- **本地账号与扫码账号融合**：[gui.py `get_merged_accounts`](../ondemand_tools/gui.py#L379-L420) 合并读取 Steam `loginusers.vdf` 本地账号与扫码授权会话，清晰区分「本地读取（只读订阅清单）」与「扫码已登录（支持云端订阅/退订）」。

### 4.2 创意工坊浏览器与退订精准清理
- **SSR 抓取与结构化详情**：[steam_auth.py `browse_workshop`](../ondemand_tools/steam_auth.py#L850-L1008) 与 [`_parse_ssr_browse`](../ondemand_tools/steam_auth.py#L772-L847) 抓取 Steam 工坊列表页，内置 6 大 L4D2 官方分类筛选与中文标签映射；[`get_workshop_detail`](../ondemand_tools/steam_auth.py#L1011-L1170) 提取高清多图画廊、YouTube 视频 ID、5 星评分、必需物品/多卷依赖列表及 BBCode 描述，前端渲染安全富文本与全屏灯箱。
- **云端实时订阅拉取与退订精准清理**：`steam_auth.fetch_cloud_subscriptions` 基于已扫码登录的 `sessionid` + `steamLoginSecure` 并发分页拉取 `myworkshopfiles` 实时订阅（自动处理 Cookie 过期刷新与本地 `550_subscriptions.vdf` 回退），并随 `subscriptions` 事件同步更新前端 `subscribed_wids`，使独立服务器在未安装 Steam 客户端时也能完整同步账号订阅；`subscribe_workshop_items` 支持真实 Steam 云端批量订阅（详情页「全部订阅」与「全部加入列表」自动包含当前主卷与全部 `required_items`）与退订，退订后 `cleanup_unsubscribed_files` 自动按当前模式隔离清理本地文件并严格保护 `workshop_sources.txt` 手动项。

---

## 5. 高速多线程 HTTP 断点续传、SteamCMD 通道与单图横向进度条

### 5.1 动态分片多线程 HTTP + 崩溃一致性断点续传（默认通道）
- **Range 能力探测**：[sync_workshop_maps.py `_probe_http_range`](../ondemand_tools/sync_workshop_maps.py#L820-L848) 发送 `Range: bytes=0-0` 验证服务端支持 `206 Partial Content`（已实测 `cdn.steamusercontent.com` 原生支持 `Accept-Ranges: bytes`）并取得精确总字节数。
- **动态工作窃取分片调度**：`download_via_http` 默认启用 **16 线程（支持自定义 `1–16` 线程）**，按文件体积自适应切分为 `1 MB / 2 MB / 4 MB` 分片队列并由 `ThreadPoolExecutor` 动态领取（避免跨境网络下单个慢连接拖垮整张图），且自动继承 Windows 系统代理及 `HTTP_PROXY`/`HTTPS_PROXY`。
- **崩溃一致性断点续传**：
  - 首次下载使用 NTFS 稀疏定位预创建 `<wid>.vpk.part`，并在每完成一个分片时**先 `out_f.flush()` 落盘，再原子写入 `<wid>.vpk.part.meta` 的已完成分片位图**；
  - 单分片出错时扣除当前分片已计字节后执行最多 4 次指数退避重试；即使断网或点击「中止任务」硬终止进程，已落盘分片 100% 保留，下次重新下载自动校对 `url + total + chunk_size` 后**仅续传剩余分片**；
  - 小文件（`< 2 MB`）、单线程或不支持 `Range` 的源自动走 [`_download_http_single_stream`](../ondemand_tools/sync_workshop_maps.py#L867-L961)（支持单流 `Range` 续传）。

### 5.2 SteamCMD 通道与 L4D2 Legacy UGC 实时进度追踪
- **单会话批处理与 L4D2 特性适配**：[`download_batch_via_steamcmd`](../ondemand_tools/sync_workshop_maps.py#L1316-L1492) 在单次 `steamcmd.exe` 会话内连续传递多个 `+workshop_download_item 550 <wid>`，省去重复登录耗时；
- **Legacy UGC 落盘监测与管道缓冲绕过**：经实测日志验证，L4D2（AppID 550）在 SteamCMD 中属于 `Workshop depot not defined, legacy support only`（单线程 UGC 拉取，写入 `<steamcmd>/userdata/anonymous/ugc/download/<hcontent_file>/*.download.z`），且重定向 stdout 时存在块缓冲。因此系统通过：
  1. [`_extract_ugc_handle`](../ondemand_tools/sync_workshop_maps.py#L1206-L1213) / [`_lookup_ugc_handle_from_log`](../ondemand_tools/sync_workshop_maps.py#L1216-L1231) 解析 UGC 句柄，由 [`_measure_steamcmd_item_bytes`](../ondemand_tools/sync_workshop_maps.py#L1234-L1281)（带 `min_mtime` 过滤旧残留文件）实时统计字节进度；
  2. 后台线程增量读取无缓冲的 `logs/console_log.txt`，实时捕获切换与完成事件；
- **双向自动回退**：[`execute_download_queue`](../ondemand_tools/sync_workshop_maps.py#L1525-L1660) 支持 `HTTP 多线程`（默认）与 `SteamCMD 优先` 切换，任一通道异常时**复用同一个 `ProgressReporter`** 自动回退到另一通道，支持 CLI `--download-mode` / `--threads` 与界面胶囊持久化。

### 5.3 手动下载路径分流与订阅封面图 `<wid>.jpg` 自动补全
- **防 L4D2 启动误删**：[`_should_store_in_addons_root`](../ondemand_tools/sync_workshop_maps.py#L1879-L1900) 将当前账号已订阅项存至 `left4dead2\addons\workshop\`，而将未订阅或手动下载项直接存至 `left4dead2\addons\` 根目录（L4D2 启动只清理 `addons\workshop\` 中未订阅文件，不触碰 `addons\`）。
- **封面缩略图同步与零冗余补全**：[`download_preview_image`](../ondemand_tools/sync_workshop_maps.py#L577-L614) 优先使用 Steam CDN 缩放参数（`imw=512&imh=512`）确保标准 JPEG 魔数 `\xff\xd8\xff` 并原子落盘 `<wid>.jpg`；在 [`inspect_subscriptions`](../ondemand_tools/sync_workshop_maps.py#L2727-L2921) 中标记缺失封面的已订阅项（`missing_preview`），下载时仅补图而不重下已最新的 VPK。

### 5.4 每张地图单行横向百分比进度条
- **结构化进度事件流**：[sync_workshop_maps.py `ProgressReporter`](../ondemand_tools/sync_workshop_maps.py#L617-L817) 维护线程安全的 2.5 秒滑动窗口实时速率与 ETA：
  - GUI 启动时 [gui.py `run_sync_task`](../ondemand_tools/gui.py#L703-L793) 注入环境变量 `ONDEMAND_GUI_PROGRESS=1`，子进程输出 `@@PROGRESS@@<json>` 行，`gui.py` 拦截后即时推送 `download_progress` 事件而不污染文本日志；
  - 纯命令行运行时自动原地 `\r` 渲染 Unicode 横向进度条（`[━━━━━━━━━━━━━━░░░░░░] 68.4%`）。
- **前端原地单行更新**：[app.js `upsertDownloadProgressRow`](../ondemand_tools/ui/app.js#L3122-L3240) 与 [styles.css `.log-progress-row`](../ondemand_tools/ui/styles.css#L1140-L1250) 按每张地图 `wid` 仅创建 1 条横向进度行（编号、ID、标题、平滑彩色填充条、百分比、已下/总 MB、实时 MB/s、剩余时间与 `HTTP·8T` / `续传` / `SteamCMD` 标签），完成后原地转绿显示用时与「含封面」，中止时原地标出「已中止 · 已保留断点」。

---

## 6. 一体双模式架构（服务端 / 客户端实时切换）

- **实时双模式切换**：顶栏内置「服务端 | 客户端」切换器（[app.js `switchAppMode`](../ondemand_tools/ui/app.js#L989-L1030)、[gui.py `set_app_mode`](../ondemand_tools/gui.py#L855-L863)），状态自动持久化到 `ui_config.json`，通过 `body.mode-client` / `body.mode-server` 实时隐藏无关控件并同步更新窗口标题。
- **免权限目录识别**：[client_addon_manager.py `detect_client_l4d2_dir`](../ondemand_tools/client_addon_manager.py#L101-L135) 自动解析 Windows 注册表 `HKCU\Software\Valve\Steam` 与 `steamapps\libraryfolders.vdf` 定位客户端 `left4dead2` 目录。

---

## 7. 客户端 VPK 启停、多卷成组、冲突检测与预设方案

- **单遍解析与增量缓存**：[client_addon_manager.py `_extract_vpk_tree_and_meta`](../ondemand_tools/client_addon_manager.py#L248-L420) 单遍扫描 VPK 内部树，提取 BSP、Mission、[`infer_category`](../ondemand_tools/client_addon_manager.py#L476-L515) 资产分类（三方战役 / 武器 / 人物特感 / 音效 / UI 脚本 / 其他 Mod）及冲突路径集合，[`get_vpk_conflict_paths`](../ondemand_tools/client_addon_manager.py#L423-L473) 以 `(mtime_ns, size)` 签名增量缓存。
- **多卷成组与一键「只启此图」**：[`scan_client_addons`](../ondemand_tools/client_addon_manager.py#L680-L972) 复用 5 信号分组将多卷战役聚合成组；[gui.py `toggle_client_group`](../ondemand_tools/gui.py#L1096-L1111) 联动整组分卷，[`enable_only_client_campaigns`](../ondemand_tools/gui.py#L1113-L1142) 支持悬停一键只启目标战役并按 `keep_mods` 保持非地图 Mod 启用。
- **实时 VPK 冲突检测**：[`detect_enabled_conflicts`](../ondemand_tools/client_addon_manager.py#L561-L673) 对已启用 VPK 构建内部文件倒排索引，**自动排除同战役不同分卷间重叠**，区分 `mod_conflict` 与 `campaign_overlap` 并按 [`_is_high_risk_conflict_path`](../ondemand_tools/client_addon_manager.py#L548-L558) 高危路径加权排序；前端 [`openConflictModal`](../ondemand_tools/ui/app.js#L2959-L3055) 支持查看精确冲突路径并一键禁用。
- **原子清单写入与合并预设**：[`write_addonlist`](../ondemand_tools/client_addon_manager.py#L193-L217) 首次自动备份 `addonlist.txt.bak` 并原子写盘；[`save_preset`](../ondemand_tools/client_addon_manager.py#L1268-L1298) 合并同名覆盖与新名新建为单一「保存预设」按钮，[`apply_preset`](../ondemand_tools/client_addon_manager.py#L1307-L1335) 应用并上报缺失项。

---

## 8. 运行中 L4D2 原生免重启热刷新（Win32 `WM_COPYDATA`）

- **引擎通道验证**：反汇编 `engine.dll` 确认窗口类 `Valve001` 在 `engine.dll+0x204c54` 无条件将 `WM_COPYDATA`（`0x004A`）写入 `Cbuf_AddText`，且 `update_addon_paths` 与 `mission_reload` 均为非作弊命令（`flags = 0`），等价于游戏主菜单点击「附加内容 → 完成」，无需启动参数或内存注入。
- **安全精确投递**：
  - [client_addon_manager.py `find_l4d2_client_hwnd`](../ondemand_tools/client_addon_manager.py#L987-L1048) 枚举 `Valve001` 并核验进程名为 `left4dead2.exe`（排除 `srcds.exe` 及其他 Source 游戏），全部 Win32 API 显式声明 64 位 `.argtypes`/`.restype` 防止句柄截断；
  - [`send_l4d2_client_command`](../ondemand_tools/client_addon_manager.py#L1051-L1129) 使用 `SendMessageTimeoutW(..., SMTO_NORMAL, timeout_ms)` 避免地图切换或大 VPK 挂载阻塞期间误判假死超时，并在权限隔离时返回 `access_denied`。

---

## 9. A2S 查服探测、1 秒自定义监听与三段式换图自动重连

### 9.1 兼容 `-ip 0.0.0.0` 的 UDP A2S 查服与 1 秒自定义轮询
- **UDP A2S 实现**：[client_addon_manager.py `query_a2s_info`](../ondemand_tools/client_addon_manager.py#L1397-L1481) 支持标准 `A2S_INFO` 与 4 字节 `S2C_CHALLENGE`（`0x41`）握手；针对 Windows 下 `srcds.exe -ip 0.0.0.0` 丢弃 `127.0.0.1` 回环查询的问题，自动调用 [`_get_local_ipv4_candidates`](../ondemand_tools/client_addon_manager.py#L1342-L1365) 并行探测局域网 IPv4、屏蔽 WinSock `WSAECONNRESET`，并在超时时由 [`_detect_local_srcds_udp_ports`](../ondemand_tools/client_addon_manager.py#L1368-L1394) 提示本机 `srcds.exe` 监听端口。
- **1 秒默认（1–60 秒自定义）防重入监听**：[`load_client_config`](../ondemand_tools/client_addon_manager.py#L146-L160) 默认 1 秒（低于 SRCDS 默认限流 `sv_max_queries_sec = 3`）并自动将旧配置默认 `5` 迁移为 `1`；前端 [app.js `scheduleNextA2sTick`](../ondemand_tools/ui/app.js#L2077-L2086) 采用串行 `setTimeout` + `cliA2sBusy` 防重入锁 + `cliA2sTimerGen` 代数令牌防过期回调，[`updateA2sStatusUI`](../ondemand_tools/ui/app.js#L2026-L2067) 严格区分未勾选灰色 `未监听 · 地图名` 与勾选绿色 `监听中 · 地图名`。

### 9.2 三段式自动重连（解决服内中途换图难题）
- **引擎底层限制**：反汇编 `engine.dll` 发现 `update_addon_paths`（`0x1017d850`）入口检查 `cl.m_nSignonState >= 2` 时直接 `ret` 跳过挂载，且 `disconnect`（`0x10193010` → `Host_Disconnect`）将真正卸载延迟至下一帧 `HS_GAME_SHUTDOWN`（`0x101a0170`）。
- **三段式时序**（[client_addon_manager.py `reload_running_l4d2_addons`](../ondemand_tools/client_addon_manager.py#L1147-L1187) & [gui.py `sync_client_a2s`](../ondemand_tools/gui.py#L1206-L1308)）：

```mermaid
sequenceDiagram
    participant SRCDS as "SRCDS 服务器"
    participant Tool as "客户端工具 (1s A2S)"
    participant L4D2 as "运行中的 left4dead2.exe"

    SRCDS->>SRCDS: "投票切换至新三方战役 (如 l4d2_wanli01)"
    Tool->>SRCDS: "UDP A2S_INFO (1s 串行轮询)"
    SRCDS-->>Tool: "map = l4d2_wanli01"
    Tool->>Tool: "匹配整组并写入 addonlist.txt (addons_changed=True)"
    Tool->>L4D2: "Stage 1: WM_COPYDATA 'disconnect' (timeout 3s)"
    Note over L4D2: "执行 Host_Disconnect -> HS_GAME_SHUTDOWN\n等待 0.7s 确保 m_nSignonState 归零"
    Tool->>L4D2: "Stage 2: WM_COPYDATA 'update_addon_paths; mission_reload' (timeout 5s)"
    Note over L4D2: "m_nSignonState == 0 -> 真正挂载新 VPK\n等待 0.9s"
    Tool->>L4D2: "Stage 3: WM_COPYDATA 'connect <IP:Port>' (timeout 6s)"
    L4D2->>SRCDS: "携带已挂载的新 VPK 约 2-3s 内连回服务器"
```

- **精准防误触发**：[`commit_client_states`](../ondemand_tools/client_addon_manager.py#L1190-L1245) 计算 `addons_changed` 变更 diff，同战役切下一章（`addons_changed=False`）静默跳过不重载不断连；切回官图（`matched_titles=[]`）仅禁用战役不重连；关闭「换图自动重连」时仅热刷新；[`_sanitize_connect_addr`](../ondemand_tools/client_addon_manager.py#L1132-L1136) 白名单校验地址防止命令注入。

---

## 10. 现代桌面端工程与前端交互体系

- **无边框窗口原生拖拽与 HiDPI 适配**：[gui.py `_start_native_drag`](../ondemand_tools/gui.py#L105-L190) 基于 Win32 物理像素坐标实现首次打开即刻顺滑拖拽并支持全顶栏非按钮区域拖拽；[`_enable_hidpi`](../ondemand_tools/gui.py#L220-L231) 与 [`_calc_initial_window_bounds`](../ondemand_tools/gui.py#L193-L217) 计算 `1280×920` 居中高分屏窗口尺寸。
- **动态弹窗层级堆叠**：[app.js `openModal`](../ondemand_tools/ui/app.js#L906-L914) 使用自增 `modalZCounter` 确保从工坊详情弹窗内唤起扫码登录弹窗时永远渲染在最顶层。
- **双端统一三态抽屉、快捷复制与双语架构**：
  - 双端均采用 Master-Detail 分栏 + 底部可折叠共享控制台 + 顶栏集中设置弹窗（`#modal-settings`）；右侧严格由勾选数驱动三态（0 项概览 / 1 项单条详情含可点击复制的关卡代码列表 / >1 项批量操作面板）；
  - 双端统计筛选胶囊点击时清空旧勾选并全选目标分类；`initResizableTable` 支持拖拽列宽与双击自适应；悬停复制按钮 + 委托右键静默复制；支持 Shift 范围勾选、暖调羊皮纸/曜石黑金双主题与完整中英双语（438 组 1:1 I18N 键）。

---

## 11. 一键启动与离线部署机制

- [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat#L1-L139) 作为统一入口：
  - 按「`config.json` → `PATH` → `py -3` → 常见安装目录 → 注册表」5 级自动检测 Python 3.10+；
  - 缺失 Python 时优先静默安装 `python_installer/python-*.exe` 离线包，否则在线拉取官方安装包；
  - 无参启动时自动检测并 `pip install pywebview`，通过 `pythonw.exe` 无黑框启动桌面端；带参数运行则直接透传给 `sync_workshop_maps.py` 执行 CLI 任务。

---

## 12. 全仓库核心文件索引

| 模块文件 | 核心职责 |
| :--- | :--- |
| [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) | 统一启动器：5 级 Python 探测、离线安装回退、自动安装 `pywebview`、GUI/CLI 双入口 |
| [examples/l4d2.bat](../examples/l4d2.bat) | 服务端循环开服脚本示例：自动拉起 `junction_helper.py --follow-srcds` 与 `srcds.exe` |
| [addons/sourcemod/scripting/l4d2_ondemand_maps.sp](../addons/sourcemod/scripting/l4d2_ondemand_maps.sp) | SourceMod 按需挂载插件 `v1.0.1`：异步文件 IPC、休眠卸载、战役键名解析、防卡死强校验与 8 个 Native |
| [addons/sourcemod/scripting/include/ondemand_maps.inc](../addons/sourcemod/scripting/include/ondemand_maps.inc) | 供投票/换图插件调用的 SourceMod Native 头文件 |
| [ondemand_tools/junction_helper.py](../ondemand_tools/junction_helper.py) | 常驻 NTFS Junction 守护进程：命名互斥锁、原子文件 IPC、心跳上报、`--follow-srcds` 随服退出 |
| [ondemand_tools/sync_workshop_maps.py](../ondemand_tools/sync_workshop_maps.py) | VPK v1/v2 解析、5 信号多卷分组、零空间软连接建库、多线程 HTTP 断点续传、批量 SteamCMD Legacy UGC 监测、封面补全与 `@@PROGRESS@@` 进度流 |
| [ondemand_tools/steam_auth.py](../ondemand_tools/steam_auth.py) | 纯 Python 二维码编码、Steam App 扫码授权、Cookie 预交换、工坊 SSR 浏览/详情与云端批量订阅/退订 |
| [ondemand_tools/client_addon_manager.py](../ondemand_tools/client_addon_manager.py) | 客户端目录识别、VPK 增量扫描与分类、实时冲突检测、预设管理、A2S 查服与 LAN 回退、Win32 `WM_COPYDATA` 原生热刷新与三段式自动重连 |
| [ondemand_tools/gui.py](../ondemand_tools/gui.py) | PyWebView 桌面端入口：Win32 物理像素拖拽、双模式 API 桥接、`download_progress` 实时转发、插件自动部署与退订精准清理 |
| [ondemand_tools/ui/index.html](../ondemand_tools/ui/index.html) / [styles.css](../ondemand_tools/ui/styles.css) / [app.js](../ondemand_tools/ui/app.js) | 无构建依赖前端：双主题双语、双模式视图、可调列宽表格、悬停/右键静默复制、下载通道与线程控制、每图单行横向进度条 |
