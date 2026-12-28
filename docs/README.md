**中文** | [English](README_EN.md) · [使用教程](使用教程.md)

# L4D2 按需冷加载地图库与创意工坊管理器 (`l4d2_ondemand_maps`)

![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D6?style=flat-square)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square)
![UI](https://img.shields.io/badge/UI-PyWebView-C96442?style=flat-square)
![SourceMod](https://img.shields.io/badge/SourceMod-L4D2%20Plugin%20v1.0.1-2E9B5F?style=flat-square)

面向 **Windows 平台 Left 4 Dead 2 专用服务器（SRCDS）与客户端玩家** 的一体双模式桌面工具。双击根目录的 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 即可无黑框启动图形界面，在顶栏实时切换 **「服务端 | 客户端」** 模式（自动记忆上次状态），也支持带参数作为命令行工具运行。

---

## 解决什么痛点

| 角色 | 常见痛点 | 本工具如何解决 |
| :--- | :--- | :--- |
| **服主** | 服务端 `addons\workshop` 放上百张三方图导致开服极慢、实体/预载表溢出崩溃（如 `ED_Alloc`） | **按需冷加载**：平时挂载空目录 `_empty`，换图时通过 NTFS 目录联接毫秒级挂载目标战役，切回官图或休眠自动卸载，零额外占盘 |
| **服主** | 同机开服不想重复占几十 GB 磁盘；云主机没装 Steam 客户端又难以管理工坊订阅 | **双部署模式**：支持「同机复用客户端（0 字节硬链接共享）」与「独立服务器（免客户端，扫码直拉云端订阅）」自由切换 |
| **服主** | 切冷库图、踢/封玩家、改难度、查报错日志需要频繁切换外部 RCON 与文件目录 | **内置服务器控制台**：集成 Source RCON、一键配置 `rcon_password`、实时追踪 SM 日志与 `console.log`，自带冷库/官图快捷切图与玩家管理 |
| **玩家** | 多卷战役漏启分卷进不去、Mod 冲突难排查；改完 `addonlist.txt` 要重启游戏或手动点「附加内容」 | **「我的图库」+ 热刷新**：自动识别多卷与孤立分卷成组、一键「只启此图」、实时查 VPK 冲突，改完自动通知运行中的 L4D2 立即生效 |
| **玩家** | 联机跟服投票切到新三方图时来不及切图重进，容易掉线或触发空服重启 | **A2S 监听与自动重连**：默认 1 秒轮询服务器当前地图，换新三方图时自动启图、热刷新并在 2–3 秒内完成重连，同战役切章与官图不打断游玩 |
| **通用** | Steam 工坊下载慢、难看评论与多图详情；未订阅的手动图放在 `addons\workshop` 启动即被删 | **内置工坊浏览器 + 16 线程续传**：免登录浏览高清画廊、视频与分页评论，16 线程断点续传下载；已订阅与手动图自动分目录存放防误删 |

---

## 核心功能

### 服务端：按需冷加载与 RCON 运维
- **零拷贝按需冷加载**：基于 Windows NTFS 目录联接（Junction）与 0 字节硬链接图库，自动将多卷三方战役归类索引并生成 `ondemand_maps.cfg`；开启冷加载时自动迁移服务端已有地图，关闭时可一键原样还原。
- **双部署模式**：提供 **独立服务器（无需客户端）** 与 **同机复用客户端（零重复下载）** 两种模式，独立服务器彻底隔离客户端目录与列表，跨盘手动图自动增量镜像建库。
- **内置服务器控制台（Source RCON）**：支持本机/远程 RCON 连接与多服加密档案（Windows DPAPI）、一键探测本服并写入 `rcon_password`、实时追踪 SourceMod 日志与 `console.log`、在线玩家踢出/封禁、冷库与官图快捷切图及常用运维命令。
- **自动部署与插件接口**：配置服务端目录后自动安装 SourceMod 插件（`l4d2_ondemand_maps.smx`）并同步 `junction_helper.py` 守护进程，附带 `ondemand_maps.inc` Native API 供第三方投票插件接入。

### 客户端：我的图库与联机跟服
- **统一图库与三态详情抽屉**：融合本地 VPK 与 Steam 云端订阅，按勾选数量自动呈现「概览 / 单条详情（含关卡代码一键复制）/ 批量操作」三态侧栏，支持统计胶囊一键全选与右键静默复制。
- **多卷成组、冲突检测与预设**：自动合并多卷战役及孤立资源分卷，支持一键「只启此图」（可选保留非地图 Mod）、实时扫描已启用 VPK 内部文件树定位冲突并一键禁用，以及常用启停预设方案管理。
- **免重启热刷新与 A2S 自动重连**：修改 `addonlist.txt` 后自动热刷新运行中的 `left4dead2.exe`；支持 UDP A2S 查服（兼容 `-ip 0.0.0.0` 自动探测本机局域网 IP）、1–60 秒自定义监听与三段式换图自动重连。

### 通用：创意工坊浏览器、评论与高速下载
- **创意工坊浏览与免登录评论**：支持关键词/ID/链接搜索、6 大 L4D2 官方分类与标签中文化、多图全屏灯箱与 YouTube 视频预览、依赖分卷一键全选，并内置**分页玩家评论查看**（快速跳转、10/20/30 条切换、作者/置顶徽章、表情/引用/剧透展开）。
- **扫码云端订阅与高速续传**：Steam 手机 App 扫码登录后直接同步云端订阅并一键订阅/退订（自动清理本地文件、严格保留手动项）；默认 **16 线程 HTTP 断点续传**（继承系统代理，异常自动回退 SteamCMD），每张地图单行横向进度条实时展示，自动补全封面图并按订阅/手动分目录防误删。
- **开箱即用桌面体验**：启动脚本自动探测或安装 Python 3.10+ 与 `pywebview`，支持浅色/深色双主题与中英双语实时切换。

---

## 环境要求

| 项目 | 要求 | 说明 |
| :--- | :--- | :--- |
| 操作系统 | Windows 10 / 11 | 需支持 NTFS 目录联接（`mklink /J`）与 WebView2 |
| Python | Python 3.10+ | 启动脚本自动探测，缺失时优先使用 `python_installer/` 离线包或在线安装 |
| 桌面依赖 | `pywebview` | 无参启动 GUI 时自动检测并安装 |
| 游戏服务端 | L4D2 Dedicated Server (`srcds.exe`) + SourceMod | 仅服务端模式需要 |
| SteamCMD | `steamcmd.exe`（可选） | 作为 HTTP 下载的备用通道 |
| 系统权限 | 普通用户权限即可 | 客户端模式、独立服务器模式及同盘硬链接建库均无需管理员权限 |

---

## 快速开始

### 客户端模式（普通玩家 / 联机好友）

1. 双击 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 启动程序，在右上角切换至 **「客户端」** 模式（工具会自动识别本机 Steam 的 `left4dead2` 目录）。
2. 在 **「我的图库」** 中按战役分组启用或禁用三方图，修改后会自动热刷新运行中的 L4D2；如需跟服换图，在顶栏填入服务器 `IP:端口` 并开启 **「监听」** 与 **「自动重连」**。
3. 切至 **「创意工坊浏览」** 搜索地图或 Mod，可在详情页查看截图、视频与玩家评论，支持扫码一键订阅或免订阅直接下载。

### 服务端模式（自建按需冷加载服）

1. 先关闭正在运行的 `srcds.exe`，双击 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 并确认顶栏处于 **「服务端」** 模式。
2. 点击顶栏 **「设置」**，选择 **独立服务器** 或 **同机复用客户端**，填写服务端 `left4dead2` 目录与按需地图库路径（程序会自动安装 `addons/` 插件并同步 `junction_helper.py`）。
3. 在 **「订阅与按需管理」** 同步并下载所需地图，打开左上角 **「按需冷加载」** 开关，然后使用 [examples/l4d2.bat](../examples/l4d2.bat) 启动服务器与守护进程，并可在 **「服务器控制台」** 直接通过 RCON 运维与切图。

> 完整界面操作、A2S 自动重连、服务器控制台（RCON）、创意工坊评论与下载机制、SourceMod 插件命令及故障排查，请查看 **[使用教程](使用教程.md)**。

---

## 目录结构

```text
l4d2_ondemand_maps/
├── docs/
│   ├── README.md                           # 中文首页（GitHub 仓库主页自动渲染）
│   ├── README_EN.md                        # English README
│   ├── 使用教程.md                          # 详细操作手册、插件参考与故障排查（中文）
│   └── USER_GUIDE.md                       # Detailed User Guide & Troubleshooting (EN)
├── examples/
│   └── l4d2.bat                            # 服务端循环开服脚本示例（自动联动 junction_helper.py）
├── l4d2_ondemand_maps.bat                  # 统一启动入口（无参启动 GUI，带参透传 CLI）
├── python_installer/                       # 可选离线 Python 安装包目录（python-*.exe）
├── addons/
│   └── sourcemod/
│       ├── plugins/
│       │   └── l4d2_ondemand_maps.smx      # 已编译的 SourceMod 按需加载插件
│       └── scripting/
│           ├── l4d2_ondemand_maps.sp       # SourceMod 插件源码（v1.0.1）
│           └── include/
│               └── ondemand_maps.inc       # 供投票/换图插件调用的 Native 接口头文件
└── ondemand_tools/
    ├── gui.py                              # PyWebView 桌面端入口与前后端桥接
    ├── ui/                                 # 桌面端前端界面（index.html / styles.css / app.js）
    ├── client_addon_manager.py             # 客户端 VPK 扫描、成组、冲突检测、预设、A2S 与热刷新
    ├── rcon_client.py                      # Source RCON 客户端、本地日志追踪与加密配置档案
    ├── steam_auth.py                       # Steam 扫码登录、云端订阅、工坊浏览与评论解析
    ├── qr_encoder.py                       # 纯 Python 二维码矩阵编码器
    ├── common_io.py                        # 原子写入、跨进程文件锁与 Windows DPAPI 加密辅助
    ├── junction_helper.py                  # 服务端常驻 NTFS 目录联接守护进程
    ├── sync_workshop_maps.py               # 离线工坊同步、多线程下载、战役分组建库与模式切换
    └── workshop_sources.txt                # 手动添加的离线工坊条目清单（支持链接、合集或 ID）
```

---

## 命令行用法

向 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 传入任意参数即可直接以 CLI 模式调用 `sync_workshop_maps.py`：

```bat
:: 仅检查工坊地图更新，不执行下载
l4d2_ondemand_maps.bat --check-only

:: 跳过下载，仅基于本地已有 VPK 重建地图库索引与 ondemand_maps.cfg
l4d2_ondemand_maps.bat --no-download

:: 开启按需冷加载模式（建库并将服务端 addons/workshop 切换至 _empty）
l4d2_ondemand_maps.bat --enable-cold-mode

:: 关闭按需冷加载模式（清理挂载点并还原曾迁移的本地地图）
l4d2_ondemand_maps.bat --disable-cold-mode

:: 按指定工坊 ID 下载/更新（默认 16 线程 HTTP + 断点续传，自动跳过已最新项）
l4d2_ondemand_maps.bat --download-ids 121086524,264729211 --threads 16

:: 独立服务器模式（忽略客户端目录，仅使用地图库 _workshop_cache）
l4d2_ondemand_maps.bat --enable-cold-mode --no-download --no-client-reuse

:: 客户端独立模式（仅操作客户端 addons 目录，与服务端缓存隔离）
l4d2_ondemand_maps.bat --download-ids 121086524 --client-only

:: 强制重下指定条目，或显式指定下载通道（http / steamcmd）与线程数
l4d2_ondemand_maps.bat --download-ids 121086524 --force --download-mode http --threads 16
```
