**中文** | [English](README_EN.md)

# L4D2 On-Demand Cold Map Loader & Client Workshop Manager (`l4d2_ondemand_maps`)

面向 **Windows 平台 Left 4 Dead 2 专用服务器（SRCDS）与客户端玩家** 的一体双模式桌面工具：统一从 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 启动，在顶栏一键实时切换 **「服务端 | 客户端」** 界面（自动记忆上次所用模式）。

- **服务端模式**：通过 **Windows NTFS 目录联接（Junction）** 与 **0 字节软连接地图库**，服务器平时仅挂载空目录（`_empty`），在投票或换图时毫秒级挂载目标战役并在切回官图/休眠时自动卸载。
- **客户端模式**：面向玩家与联机好友，完全隐藏服务端与按需图库选项，开箱自动识别本机 Steam 客户端目录，无需管理员权限即可完成**全类型工坊（战役 / 武器 / 人物 / 音效 / UI / Mod）订阅、离线下载更新、多卷战役成组启停（支持悬停一键「只启此图」）、VPK 文件冲突检测、启用预设方案与 A2S 查服自动换图**。

---

## 核心特性

- **一体双模式切换（服务端 / 客户端）**：顶栏内置 **「服务端 | 客户端」** 实时切换开关，共享同一套 Steam 账号会话、工坊浏览与下载缓存，切到客户端模式即刻隐藏全部服务端控件。
- **客户端 VPK 启停与四大体验增强**：
  - **全类型工坊支持**：订阅检查与列表筛选全面覆盖三方战役、武器/物品、人物/特感、音效/音乐、界面/脚本与其他 Mod。
  - **多卷战役自动成组启停**：复用 5 信号多卷战役分组算法，一键启用/禁用多卷战役时自动联动其全部 Part 分卷与纯资源依赖包，悬停任意战役可一键 **「只启此图」**，也支持展开单独控制任意分卷。
  - **实时 VPK 文件冲突检测**：扫描所有已启用 VPK 的内部文件树，分级提示 **Mod 冲突** 与 **多战役并发重叠**，支持查看具体冲突文件路径并在弹窗内一键禁用冲突项。
  - **启用预设（Presets）+ A2S 查服自动同步**：支持保存/应用/覆盖/删除多套 `addonlist.txt` 启用方案；内置 UDP A2S 查服与每 5 秒自动监听换图，自动整组启用服务器当前三方图并支持一键 `steam://connect/` 连服。
- **零拷贝瞬时换图（服务端）**：基于 NTFS 目录联接（Junction）切换 `addons/workshop` 指向，无需复制数 GB 的 `.vpk` 文件。
- **现代高定双主题桌面界面（PyWebView）**：内置 **暖调羊皮纸（浅色）** 与 **曜石黑金（深色）** 实时热切换、中英双语切换、自定义无边框顶栏与实时着色日志终端。
- **沉浸式 Steam 创意工坊浏览器**：
  - 支持关键词、物品 ID 与链接搜索，内置 6 大 L4D2 官方分类筛选（支持标签中文化）、5 大排序方式、时间范围过滤与分页浏览。
  - 点击卡片查看完整详情画廊：**高清多图预览（支持全屏灯箱放大）**、**YouTube 视频预览播放**、5 星评分、创作者信息、统计数据、必需物品/分卷依赖检测与 BBCode 富文本简介。
  - 支持 **真实 Steam 账号一键订阅 / 取消订阅 / 批量订阅**、加入手动列表或直接下载；**手动下载或未订阅的工坊文件自动存入 `left4dead2\addons\` 根目录**（防止切换账号或启动游戏时被 L4D2 自动清理 `addons\workshop\` 误删）；取消订阅后**自动删除本地已下载的对应文件与软连接（手动添加项严格保留）**。
- **Steam App 扫码登录与多账号切换**：优先读取本机 Steam 客户端账号数据，同时支持手机 Steam App 二维码登录、多账号切换与注销。
- **离线工坊同步与自动分组**：无需启动游戏即可通过 Steam Web API（CDN 直连 + SteamCMD 匿名回退）检查与下载创意工坊更新，按 5 项信号将单部及多部曲战役归类，自动生成 `addons/sourcemod/configs/ondemand_maps.cfg`。
- **开箱即用与自动化部署**：
  - [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 自动检测本机 Python 与 `pywebview`，缺失 Python 时优先调用 `python_installer/` 离线安装包，否则自动在线下载安装。
  - 在服务端模式下设置服务端 `left4dead2` 目录后，自动将 `addons/` 插件文件与 `<server_root>/ondemand_tools/junction_helper.py` 守护脚本同步安装到服务端目录；所有路径自动持久化到 `config.json`。
- **标准 Native API**：提供 `ondemand_maps.inc` 接口，方便现有投票/换图插件直接集成。

---

## 目录结构

```text
l4d2_ondemand_maps/
├── docs/
│   ├── README.md                           # 中文说明（GitHub 首页自动渲染）
│   └── README_EN.md                        # English Documentation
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
- **服务端**：Left 4 Dead 2 Dedicated Server (`srcds.exe`) + SourceMod
- **Python 与依赖**：Python 3.10+、`pywebview`（`pip install pywebview`，启动脚本可自动检测安装）
- **可选工具**：`steamcmd.exe`（部分工坊物品无法 CDN 直连时自动回退）
- **权限说明**：跨盘符创建符号链接时需管理员权限或开启 Windows「开发人员模式」。

---

## 快速开始

### 1. 启动工具与配置路径
1. 确保 `srcds.exe` 当前**未运行**。
2. 直接双击 [l4d2_ondemand_maps.bat](../l4d2_ondemand_maps.bat) 打开图形管理界面。
3. 在顶部配置 **服务端目录**、**客户端目录**、**按需地图库** 与可选的 **SteamCMD 目录**：
   - 设置完服务端 `left4dead2` 目录后，工具会自动将 `addons/` 安装到该目录。
   - 所有路径自动保存至 `ondemand_tools/config.json`，下次打开自动读取。

### 2. 浏览工坊、同步地图并开启按需模式
- 在 **「创意工坊浏览」** 页面可按标签筛选、预览图文与视频、直接订阅或添加到按需列表。
- 在 **「订阅与按需管理」** 页面点击 **「读取订阅 / 检测更新」**、勾选下载/更新，完成后点击 **「开启按需加载模式」**。

### 3. 启动守护进程与服务器
直接参考或复制 [examples/l4d2.bat](../examples/l4d2.bat) 到你的服务端根目录（与 `srcds.exe` 同级），按需修改端口、人数或 SteamCMD 路径即可开服。

也可以在现有开服脚本的 `srcds.exe` 启动前加入：

```bat
start /min "L4D2 OnDemand Map Helper" python.exe "%~dp0ondemand_tools\junction_helper.py" --follow-srcds
```
添加 `--follow-srcds` 后，守护进程会随 `srcds.exe` 关闭自动将 `addons/workshop` 重置回 `_empty` 并退出；当 `srcds.exe` 崩溃或重启循环再次触发时，脚本会自动重新拉起 `junction_helper.py`。

---

## SourceMod 插件说明

### 管理员命令

| 命令 | 权限 | 说明 |
| :--- | :--- | :--- |
| `sm_od_status` | `ADMFLAG_GENERIC` | 查看冷加载目录统计、当前挂载战役与守护进程心跳状态 |
| `sm_od_map <map>` | `ADMFLAG_CHANGEMAP` | 按需挂载对应战役（如需要）并换图到指定 `<map>` |
| `sm_od_unload` | `ADMFLAG_CHANGEMAP` | 手动卸载当前挂载的三方战役并重置回 `_empty` |
| `sm_od_reload` | `ADMFLAG_CHANGEMAP` | 重新加载 `addons/sourcemod/configs/ondemand_maps.cfg` |

### ConVar 变量

| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `l4d2_ondemand_verbose` | `1` | 是否在游戏内聊天框播报三方图按需挂载/卸载提示（`1`=开启，`0`=关闭） |
| `l4d2_ondemand_version` | `1.0.0` | 插件版本号（只读标识） |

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

:: 指定工坊 ID 列表进行下载更新（逗号分隔）
l4d2_ondemand_maps.bat --download-ids 121086524,264729211
```
