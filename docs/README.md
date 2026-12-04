**中文** | [English](README_EN.md) · [技术架构与实现说明](ARCHITECTURE.md)

# L4D2 On-Demand Cold Map Loader & Client Workshop Manager (`l4d2_ondemand_maps`)

![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D6?style=flat-square)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square)
![UI](https://img.shields.io/badge/UI-PyWebView-C96442?style=flat-square)
![SourceMod](https://img.shields.io/badge/SourceMod-L4D2%20Plugin%20v1.0.1-2E9B5F?style=flat-square)

面向 **Windows 平台 Left 4 Dead 2 专用服务器（SRCDS）与客户端玩家** 的一体双模式桌面工具：统一从 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 启动，在顶栏一键实时切换 **「服务端 | 客户端」** 界面（自动记忆上次所用模式）。

- **服务端模式**：支持 **「独立服务器（无需客户端）」** 与 **「同机复用客户端（零重复下载）」** 双部署模式（首启按本机环境自动推荐），通过 **Windows NTFS 目录联接（Junction）** 与 **0 字节硬链接地图库**，平时仅挂载空目录（`_empty`），投票或换图时毫秒级挂载目标战役并在切回官图/休眠时自动卸载；同时完整识别 `_workshop_cache\`、`_manual_cache\` 与服务端 `addons\` 下的工坊及非数字手动 VPK。
- **客户端模式**：面向玩家与联机好友，将本地 VPK 与云端订阅融合为统一的 **「我的图库」**，完全隐藏服务端与按需图库选项，开箱自动识别本机 Steam 客户端目录，无需管理员权限即可完成**全类型工坊（战役 / 武器 / 人物 / 音效 / UI / Mod）订阅与云端实时同步、16 线程断点续传下载更新、多卷战役与孤立分卷自动成组启停（支持一键「只启此图」）、VPK 文件冲突检测、启用预设方案、运行中游戏自动热刷新与 A2S 查服自动换图重连**。

## 文档导航

| 文档 | 面向读者 | 内容概要 |
| :--- | :--- | :--- |
| **使用说明与快速开始（当前页）** | 玩家 / 服主 | 双模式快速上手、A2S 监听重连、多线程下载、FAQ、插件与 CLI 命令 |
| [技术架构与实现说明](ARCHITECTURE.md) | 开发者 / 进阶用户 | 全模块架构图、NTFS Junction 文件 IPC、5 信号分组、多线程断点续传、`WM_COPYDATA` 热刷新与三段式重连底层原理及源码索引 |

---

## 核心特性

- **一体双模式切换 + 服务端双部署模式**：顶栏内置 **「服务端 | 客户端」** 实时切换开关与统一 **「⚙ 设置」** 弹窗；服务端支持 **「独立服务器（无需客户端）」**（`--no-client-reuse`，纯走地图库 `_workshop_cache\` / `_manual_cache\` 与服务端 `addons\`，与客户端列表/下载/删图彻底隔离）和 **「同机复用客户端（零重复下载）」**（软/硬链接复用本机 Steam 工坊地图，带「自动探测」客户端目录按钮）。
- **双端统一三态抽屉与零重复交互**：
  - **严格勾选驱动的右侧三态抽屉**：客户端「我的图库」与服务端「订阅与按需管理」均采用 Master-Detail 分栏与底部可折叠共享日志台：0 项勾选显示**图库/订阅概览与快捷工具**；1 项勾选显示**完整单条详情**（封面、元数据、快捷操作、**包含关卡代码一键单选/全部复制**、本地路径）；多项勾选自动切入**批量操作面板**（批量下载/更新、批量启停、批量退订/删除与可单项移出的已选清单）。
  - **一键统计胶囊筛选全选与同步自动勾选**：双端统计胶囊（服务端 `共 / 已下载 / 未下载 / 可更新`、客户端 `共 / 战役 / Mod / 已启用 / 未下载·更新`）点击时自动清空旧勾选并全选目标分类（再次点击取消）；双端「同步订阅 / 检测更新」完成后均自动勾选全部待下载/可更新项。
  - **多卷战役与孤立分卷智能识别成组**：复用 5 信号分组算法并增强中英文多卷标题识别（`Part N` / `Pack-N` / `Vol.N` / `第二部分` / `分包` / `2/3`），即使未安装主卷（Part 1），孤立的资源分卷也能正确识别为「三方战役」并自动合并成组。
  - **实时 VPK 文件冲突检测**：扫描所有已启用 VPK 的内部文件树，分级提示 **Mod 冲突** 与 **多战役并发重叠**，支持查看具体冲突文件路径并在弹窗内一键禁用冲突项。
  - **运行中游戏自动热刷新（免手动进附加内容）**：修改 `addonlist.txt` 后自动通过 L4D2 原生 Win32 `WM_COPYDATA` 通道向运行中的 `left4dead2.exe` 下发 `update_addon_paths; mission_reload`（无需任何启动参数或内存注入），免去切回主菜单手动点「附加内容 → 完成」。
  - **启用预设（Presets）+ A2S 实时监听与换图自动重连**：支持 **「保存预设」**（同名自动覆盖更新、新名另存为新预设）、一键应用与删除；内置 UDP A2S 查服（兼容 `-ip 0.0.0.0` 下 Windows 回环自动回退局域网 IP 探测），支持 **默认 1 秒（1–60 秒自定义）自动监听换图** 与 **「换图自动重连」**——检测到服务端切换到新三方战役时自动执行三段式 `disconnect → update_addon_paths; mission_reload → connect` 流程（同战役切换下一章或切回官图自动静默跳过，不打断正常游玩），快速重连进服避免触发服务端无人自动重启插件。
- **零拷贝瞬时换图与跨盘兼容（服务端）**：基于 NTFS 目录联接（Junction）与 0 字节硬链接切换 `addons/workshop` 指向；开启冷加载时自动将服务端 `addons\` 与非空实体 `addons\workshop\` 内的已有地图安全迁入冷库（关闭时一键原样还原）；若服务端 `addons\` 与按需地图库跨盘，重建索引自动通过 `_srv_cache\` 增量镜像免管理员权限建库。
- **现代高定双主题桌面界面（PyWebView）**：内置 **暖调羊皮纸（浅色）** 与 **曜石黑金（深色）** 实时热切换、完整中英双语（438 项 1:1 词典）、自定义无边框顶栏与可折叠实时着色日志台。
- **沉浸式 Steam 创意工坊浏览器**：
  - 支持关键词、物品 ID 与链接搜索，内置 6 大 L4D2 官方分类筛选（支持标签中文化）、5 大排序方式、时间范围过滤与分页浏览。
  - 点击卡片查看完整详情画廊：**高清多图预览（支持全屏灯箱放大）**、**YouTube 视频预览播放**、5 星评分、创作者信息、统计数据、必需物品/分卷依赖检测（**「全部订阅」与「全部加入列表」自动包含当前主卷与全部分卷**）与 BBCode 富文本简介。
  - 支持 **真实 Steam 账号一键订阅 / 取消订阅 / 批量订阅**、加入手动列表或直接下载；自动跳过本地已最新项避免重复下载；**手动下载或未订阅的工坊文件自动存入 `left4dead2\addons\` 根目录**（防止切换账号或启动游戏时被 L4D2 自动清理 `addons\workshop\` 误删）；取消订阅后**自动删除本地已下载的对应文件与软连接（手动添加项严格保留）**。
- **Steam App 扫码登录与云端实时订阅同步**：扫码登录后并发拉取 Steam 云端实时订阅列表（无需等待本机 Steam 客户端刷新 `550_subscriptions.vdf`，**独立服务器未安装 Steam 客户端也可直接拉取全部云端订阅**），离线或未扫码时自动回退本地缓存。
- **高速多线程离线下载、断点续传与单图横向进度条**：
  - 默认采用 **HTTP 多线程分片下载（默认 16 线程，支持界面与 CLI 自定义 `1–16` 线程）** + **崩溃一致性断点续传**（`.vpk.part` + `.vpk.part.meta` 分片位图），自动继承系统代理并大幅提升跨境下载速度；支持切换 **SteamCMD 优先**（单会话批处理 + L4D2 Legacy UGC 实时进度追踪），双通道异常时自动无缝回退。
  - 日志终端按 **每张地图固定 1 条横向百分比进度条** 原地实时刷新（百分比、已下/总 MB、实时 MB/s、剩余时间与续传标识），自动同步同目录 `<工坊ID>.jpg` 预览图（已最新但缺封面的订阅项仅补图不重下 VPK），并按 5 项信号归类生成 `addons/sourcemod/configs/ondemand_maps.cfg`。
- **开箱即用与自动化部署**：
  - [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 自动检测本机 Python 与 `pywebview`，缺失 Python 时优先调用 `python_installer/` 离线安装包，否则自动在线下载安装。
  - 在服务端模式下设置服务端 `left4dead2` 目录后，自动将 `addons/` 插件文件与 `<server_root>/ondemand_tools/junction_helper.py` 守护脚本同步安装到服务端目录；所有路径自动持久化到 `config.json`。
- **标准 Native API**：提供 `ondemand_maps.inc` 接口，方便现有投票/换图插件直接集成。

---

## 目录结构

```text
l4d2_ondemand_maps/
├── docs/
│   ├── README.md                           # 中文门户说明（GitHub 首页自动渲染）
│   ├── README_EN.md                        # English Documentation
│   ├── ARCHITECTURE.md                     # 完整技术架构与实现说明（中文）
│   └── ARCHITECTURE_EN.md                  # Technical Architecture & Implementation (EN)
├── examples/
│   └── l4d2.bat                            # 服务端开服循环启动脚本示例（自动联动 junction_helper.py）
├── l4d2_ondemand_maps.bat                  # 统一入口：内置服务端/客户端切换，自动检测 Python/pywebview，带参透传 CLI
├── python_installer/                       # 放置离线 Python 安装包（python-*.exe，优先离线安装）
├── addons/
│   └── sourcemod/
│       ├── plugins/
│       │   └── l4d2_ondemand_maps.smx      # 已编译的 SourceMod 插件
│       └── scripting/
│           ├── l4d2_ondemand_maps.sp       # SourceMod 插件源码
│           └── include/
│               └── ondemand_maps.inc       # 供其他插件调用的 Native 接口头文件
└── ondemand_tools/
    ├── config.json                         # 目录与账号配置（默认空 {}，界面设置后自动保存）
    ├── gui.py                              # PyWebView (EdgeChromium) 现代桌面端入口与 JS-API 桥接
    ├── ui/                                 # 纯净无构建依赖前端（index.html / styles.css / app.js）
    ├── client_addon_manager.py             # 客户端 VPK 扫描、多卷战役成组、冲突检测、预设与 A2S 同步
    ├── steam_auth.py                       # Steam App 扫码登录、订阅/退订、工坊 SSR 浏览与详情画廊
    ├── junction_helper.py                  # 常驻 NTFS Junction 守护进程（文件 IPC 通信）
    ├── sync_workshop_maps.py               # 离线工坊同步、全类型分类、战役分组建库与模式切换脚本
    └── workshop_sources.txt                # 手动添加的离线工坊清单（支持单图链接、合集链接或纯 ID）
```

---

## 环境要求

- **操作系统**：Windows 10 / 11（支持 NTFS 目录联接 `mklink /J` 与 WebView2 EdgeChromium）
- **Python 与依赖**：Python 3.10+、`pywebview`（`pip install pywebview`，启动脚本可自动检测安装）
- **服务端（仅服务端模式需要）**：Left 4 Dead 2 Dedicated Server (`srcds.exe`) + SourceMod
- **可选工具**：`steamcmd.exe`（部分工坊物品无法 CDN 直连时自动回退）
- **权限说明**：客户端模式、独立服务器模式以及同盘硬链接建库**均无需管理员权限**；同机复用客户端模式下建议将「按需地图库」放在与客户端目录相同的盘符（因为 `srcds.exe` 加载 0 KB 文件符号链接会闪退，跨盘硬链接限制会自动提示并在设置中调整盘符）。

---

## 快速开始

### 方式 A：客户端模式（普通玩家 / 联机好友）
1. 双击 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 打开界面，在右上角将模式切换到 **「客户端」**。
2. 工具会自动识别本机 Steam 的 `left4dead2` 目录并扫描本地全部 VPK（默认按战役成组展示）。
3. **日常启停、快捷复制与排错**：勾选或点击状态开关启停任意战役/Mod（运行中的 L4D2 会自动热刷新）；悬停战役可一键 **「只启此图」** 或点 **「详情」** 查看工坊介绍；在工坊 ID、战役/Mod 名称或地图列悬停点击复制图标或**直接右键静默复制**（地图列支持右键单个地图代码）；顶栏自动提示已启用 VPK 冲突，点冲突胶囊即可定位并一键禁用冲突项；可通过 **「保存预设」** 管理常用启停方案。
4. **A2S 实时监听与换图自动重连**：填入服务器 `IP:端口`，点击 **「查服并启用当前图」**、**「启用并连服」**，或勾选 **「自动监听」**（默认 1 秒，支持自定义 1–60 秒）与 **「换图自动重连」**。即使正在服内游玩，服务端投票切换新三方图后工具也会自动启用对应战役并完成 `disconnect → 热刷新 → 自动重连` 进服。
5. **浏览与免订阅下载**：在 **「创意工坊浏览」** 中搜索并预览工坊地图/Mod，支持真实账号订阅或直接 **「立即下载」**（未订阅的手动下载文件会自动存入 `left4dead2\addons\`，切换 Steam 账号启动游戏也不会被删）。

### 方式 B：服务端模式（自建按需冷加载服）
1. 确保 `srcds.exe` 当前**未运行**，双击 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 并确认顶栏处于 **「服务端」** 模式。
2. 点击顶栏 **「⚙ 设置」**，按本机环境选择部署模式并配置路径：
   - **独立服务器（无需客户端）**：仅需填写 **服务端目录** 与 **按需地图库**（及可选 SteamCMD），下载的地图自动存入 `<按需地图库>\_workshop_cache\`，不依赖也不触碰任何 L4D2 客户端；扫码登录后可直接拉取 Steam 云端实时订阅。
   - **同机复用客户端（零重复下载）**：点击 **「自动探测」** 填入本机客户端 `left4dead2` 目录，直接通过同盘 0 字节硬链接复用客户端工坊地图，避免重复占盘。
   - 设置完服务端 `left4dead2` 目录后，工具会自动安装 `addons/` 插件并同步 `junction_helper.py`；所有配置自动保存至 `ondemand_tools/config.json`。
3. 在 **「创意工坊浏览」** 中添加或订阅地图，在 **「订阅与按需管理」** 页面点击 **「同步订阅 / 检测更新」**、下载/更新勾选地图，然后打开左上角 **「按需冷加载」** 开关（开启时会自动迁移服务端 `addons\` 与 `addons\workshop\` 内的已有地图至冷库并完成重建索引）。
4. **启动守护进程与服务器**：直接参考或复制 [examples/l4d2.bat](../examples/l4d2.bat) 到你的服务端根目录（与 `srcds.exe` 同级），按需修改端口、人数或 SteamCMD 路径即可开服；也可在现有开服脚本的 `srcds.exe` 启动前加入：

```bat
start /min "L4D2 OnDemand Map Helper" python.exe "%~dp0ondemand_tools\junction_helper.py" --follow-srcds
```
添加 `--follow-srcds` 后，守护进程会随 `srcds.exe` 关闭自动将 `addons/workshop` 重置回 `_empty` 并退出；当 `srcds.exe` 崩溃或重启循环再次触发时，脚本会自动重新拉起 `junction_helper.py`。

---

## 使用提示与常见问题

- **为什么手动下载的图放在 `addons\` 而不是 `addons\workshop\`？**  
  L4D2 启动时会根据当前登录的 Steam 账号同步工坊列表，自动删除 `addons\workshop\` 中未订阅的 VPK，但不会触碰 `addons\` 根目录。本工具因此自动将已订阅项放入 `addons\workshop\`，将未订阅/手动下载项放入 `addons\`，既避免重复文件，又能防止切号或离线游玩时地图被删。
- **游戏已经在运行时，修改 `addonlist.txt` 如何生效？**  
  本工具在改写 `addonlist.txt` 后会自动通过 L4D2 原生 Win32 `WM_COPYDATA` 通道向运行中的 `left4dead2.exe` 下发 `update_addon_paths; mission_reload`，**无需手动进主菜单点「附加内容 → 完成」**。由于引擎限制 `update_addon_paths` 在已连服状态会被忽略，开启 **「换图自动重连」** 后在服内中途切新三方图时，工具会自动先 `disconnect` 断开旧连接、完成热刷新挂载后再 `connect` 重连进服。（注：若以管理员身份启动了 L4D2，工具也需同级权限才能发送窗口消息。）
- **本机服务器 `-ip 0.0.0.0` 下 A2S 查服说明**  
  Windows 下 `srcds.exe` 绑定 `-ip 0.0.0.0` 时可能忽略 `127.0.0.1` 回环查询；本工具的 A2S 查服会自动并行探测本机局域网 IPv4 地址，并提示检测到的本机 `srcds.exe` 监听端口。

---

## SourceMod 插件说明

### 管理员命令

| 命令 | 权限 | 说明 |
| :--- | :--- | :--- |
| `sm_od_status` | `ADMFLAG_GENERIC` | 查看冷加载目录统计、当前挂载战役与守护进程心跳状态 |
| `sm_od_map <map\|campaign_key>` | `ADMFLAG_CHANGEMAP` | 按需挂载对应战役并切图；既支持完整章节名（如 `l4d2_wanli01`），也支持直接填战役键名（如 `wanli` 自动解析首章），切图前严格校验地图存在避免卡住换图状态 |
| `sm_od_unload` | `ADMFLAG_CHANGEMAP` | 手动卸载当前挂载的三方战役并重置回 `_empty` |
| `sm_od_reload` | `ADMFLAG_CHANGEMAP` | 重新加载 `addons/sourcemod/configs/ondemand_maps.cfg` |

### ConVar 变量

| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `l4d2_ondemand_verbose` | `1` | 是否在游戏内聊天框播报三方图按需挂载/卸载提示（`1`=开启，`0`=关闭） |
| `l4d2_ondemand_version` | `1.0.1` | 插件版本号（只读标识） |

### Native API (`ondemand_maps.inc`)
- `OnDemand_GetCampaignCount()` / `OnDemand_GetCampaignInfo(...)`
- `OnDemand_GetChapterCount(...)` / `OnDemand_GetChapterInfo(...)`
- `OnDemand_IsColdMap(mapName)` / `OnDemand_GetMountedCampaign(...)`
- `OnDemand_ChangeLevel(mapName, reason)` / `OnDemand_ReloadConfig()`

---

## 命令行工具用法

```bat
:: 仅检查哪些工坊地图有更新，不执行下载
l4d2_ondemand_maps.bat --check-only

:: 跳过下载，仅根据本地现有 VPK 重建索引与配置
l4d2_ondemand_maps.bat --no-download

:: 开启按需加载模式（建库 + 切换服务端 addons/workshop -> _empty）
l4d2_ondemand_maps.bat --enable-cold-mode

:: 关闭按需加载模式（清理挂载点并还原曾迁移的手动地图）
l4d2_ondemand_maps.bat --disable-cold-mode

:: 指定工坊 ID 列表进行多线程下载更新（默认 16 线程 + 断点续传，自动跳过本地已最新项）
l4d2_ondemand_maps.bat --download-ids 121086524,264729211 --threads 16

:: 独立服务器模式（忽略客户端目录，纯走按需地图库 _workshop_cache）
l4d2_ondemand_maps.bat --enable-cold-mode --no-download --no-client-reuse

:: 客户端独立模式（仅针对客户端 addons/workshop 扫描或下载，隔离服务端缓存）
l4d2_ondemand_maps.bat --download-ids 121086524 --client-only

:: 强制重新下载指定工坊 ID，或指定下载通道（http / steamcmd）
l4d2_ondemand_maps.bat --download-ids 121086524 --force --download-mode http --threads 16
```
