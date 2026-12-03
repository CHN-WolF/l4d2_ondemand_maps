/* ==========================================================================
   L4D2 On-Demand Cold Map Loader - Vanilla JS Frontend Controller
   Includes full-featured L4D2 Steam Workshop Browser (images, videos, ratings,
   official tag filters, sorting, pagination, BBCode detail & lightbox).
   ========================================================================== */

(function () {
  "use strict";

  const I18N = {
    zh: {
      title: "L4D2 创意工坊与地图管理 · 服务端",
      subtitle: "按需冷加载 · 零空间软连接图库 · 离线工坊同步与订阅管理",
      title_client: "L4D2 创意工坊与地图管理 · 客户端",
      subtitle_client: "多卷战役成组启停 · VPK 冲突检测 · 启用预设 · A2S 查服同步",
      mode_tab_server: "服务端",
      mode_tab_client: "客户端",
      nav_client: "VPK 启停",
      nav_manager: "订阅与按需管理",
      nav_manager_client: "订阅与下载",
      nav_workshop: "创意工坊浏览",
      scope_all: "全部物品 (地图+Mod)",
      scope_maps: "仅三方战役",
      cat_all: "全部分类",
      cat_campaign: "三方战役",
      cat_all_mods: "全部 Mod (非地图)",
      cat_weapon: "武器 / 物品",
      cat_survivor: "人物 / 特感",
      cat_sound: "音效 / 音乐",
      cat_ui: "界面 / 脚本",
      cat_mod: "其他 Mod",
      need_client_or_lib: "请先设置「客户端目录」或「按需地图库」路径。",
      cli_rescan: "重新扫描 VPK",
      cli_open_dir: "打开 addons",
      cli_launch_game: "启动 L4D2",
      cli_a2s_label: "服务器地址 (A2S)",
      cli_a2s_sync: "查服并启用当前图",
      cli_a2s_connect: "启用并连服",
      cli_a2s_auto: "自动监听",
      cli_a2s_sec: "秒",
      cli_a2s_interval_tip: "自定义 A2S 轮询间隔（1～60 秒）",
      cli_a2s_reconnect: "换图自动重连",
      cli_a2s_reconnect_tip: "监听到服务端切换到三方战役时，自动热刷新并重连进服",
      cli_a2s_idle: "A2S 未监听",
      cli_a2s_idle_map: "未监听 · {map}",
      cli_a2s_listening: "监听中 · {map}",
      cli_a2s_listening_wait: "正在监听服务器...",
      cli_a2s_fail: "A2S 查询失败：{err}",
      cli_a2s_matched: "服务器「{srv}」地图 {map} → 已整组启用：{titles}",
      cli_a2s_official: "服务器「{srv}」运行官图或未匹配三方图 ({map}) → 已禁用全部战役",
      cli_hot_reloaded_tag: "（已自动热刷新运行中的 L4D2）",
      cli_a2s_reconnected_tag: "（已热刷新并自动重连）",
      dl_mode_http: "HTTP 多线程",
      dl_mode_steamcmd: "SteamCMD 优先",
      dl_threads_unit: "线程",
      dl_mode_tip: "选择下载通道：推荐「HTTP 多线程」（1～16 线程并发 + 断点续传 + 自动走系统代理）；「SteamCMD 优先」为备用通道（L4D2 为单线程 Legacy UGC）",
      dl_threads_tip: "自定义 HTTP 分片并发线程数（1～16，默认 8）",
      dl_prog_connecting: "连接中...",
      dl_prog_done: "已完成",
      dl_prog_failed: "失败",
      dl_prog_stopped: "已中止 · 已保留断点",
      dl_prog_resumed: "续传",
      dl_prog_eta: "剩 {s}",
      dl_prog_elapsed: "用时 {s}s",
      cli_preset_label: "启用预设",
      cli_preset_empty: "— 暂无预设 —",
      cli_preset_apply: "应用预设",
      cli_preset_save: "保存预设",
      cli_preset_del: "删除",
      cli_keep_mods: "切图时保持非地图 Mod 启用",
      cli_table_title: "本地 VPK 启停列表 (addonlist.txt)",
      cli_stat_groups: "战役",
      cli_stat_mods: "Mod",
      cli_stat_enabled: "已启用",
      cli_no_conflict: "✓ 无冲突",
      cli_conflict_badge: "⚠ 冲突 {n} 处",
      cli_view_grouped: "按战役成组",
      cli_view_flat: "逐个 VPK",
      cli_enable_sel: "启用",
      cli_disable_sel: "禁用",
      cli_batch_btn: "批量",
      cli_st_partial: "部分启用",
      cli_select_first: "请先在列表中勾选至少一个条目。",
      cli_solo_btn: "只启此图",
      cli_solo_tip: "仅启用此战役，自动禁用其他三方战役（保留常驻 Mod）",
      cli_detail_btn: "详情",
      cli_detail_tip: "查看 Steam 创意工坊详情画廊、简介与依赖",
      cli_size_tip: "总占用 {total} · 已启用 {enabled}",
      cli_disable_maps: "禁全部战役",
      cli_enable_all: "全部启用",
      cli_disable_all: "全部禁用",
      cli_filter_ph: "搜索名称、地图代码、工坊 ID、文件名...",
      cli_st_all: "全部状态",
      cli_st_on: "已启用",
      cli_st_off: "已禁用",
      cli_st_conflict: "存在冲突",
      cli_col_toggle: "启停",
      cli_col_cat: "分类",
      cli_col_title: "战役 / Mod 名称",
      cli_col_maps: "包含地图 / 文件与冲突",
      cli_empty_title: "未扫描到客户端 VPK",
      cli_empty_desc: "请确认上方客户端 left4dead2 目录正确，或前往「创意工坊浏览」订阅下载",
      cli_flt_empty_title: "没有符合筛选条件的本地 VPK",
      cli_flt_empty_desc: "尝试清空搜索词或重置分类、状态筛选条件",
      cli_parts_fmt: "{n} 分卷",
      cli_applied_toast: "已写入 addonlist.txt：启用 {on} 项，禁用 {off} 项。",
      client_bad_dir: "未找到有效的客户端 left4dead2\\addons 目录，请先检查路径。",
      conflict_modal_title: "已启用 VPK 文件冲突检测",
      conflict_tab_all: "全部冲突",
      conflict_tab_mod: "Mod 冲突",
      conflict_tab_camp: "战役重叠",
      conflict_camp_tip_fmt: "当前有 {n} 对三方战役因同时启用产生了资源重叠。建议点击右侧按钮禁用全部战役，或仅启用当前要玩的单张战役。",
      conflict_shown_fmt: "显示前 {s} / 共 {t} 对冲突（涉及 {a} 个已启用 VPK）",
      conflict_files_fmt: "重叠 {n} 个文件",
      conflict_disable_btn: "禁用",
      conflict_none_msg: "当前所有已启用的 VPK 之间未发现文件覆盖冲突，非常干净！",
      conflict_kind_mod: "Mod 冲突",
      conflict_kind_camp: "战役重叠",
      conflict_item_badge: "⚠ {n} 冲突",
      preset_modal_title: "保存当前启用状态为预设",
      preset_modal_desc: "输入预设名称以记录当前已启用的 VPK（共 {n} 项）；保留已有名称将覆盖更新，输入新名称将另存为新预设。",
      preset_name_ph: "例如：纯净联机 / 仅常驻 Mod / 整活娱乐...",
      preset_saved_ok: "已保存预设「{name}」。",
      preset_updated_ok: "已覆盖更新预设「{name}」。",
      preset_applied_ok: "已应用预设「{name}」：启用 {on} 项，禁用 {off} 项。",
      preset_applied_missing: "已应用预设「{name}」（启用 {on} 项，跳过 {miss} 个本地不存在的 VPK）。",
      preset_deleted_ok: "已删除预设。",
      preset_select_first: "请先在下拉框中选择一个预设。",
      preset_confirm_del: "确定要删除预设「{name}」吗？",
      preset_name_empty: "请输入预设名称。",
      badge_idle: "就绪",
      badge_running: "执行中...",
      lbl_srv: "服务端目录",
      lbl_client: "客户端目录",
      lbl_lib: "按需地图库",
      lbl_steamcmd: "SteamCMD 目录",
      ph_srv: "选择 L4D2 服务端 left4dead2 目录...",
      ph_client: "选择客户端 left4dead2 目录...",
      ph_lib: "选择按需软连接地图库目录...",
      ph_steamcmd: "可选：选择 steamcmd.exe 所在目录...",
      btn_browse: "浏览",
      lbl_acc: "Steam 账号",
      btn_qr_login: "扫码登录",
      btn_logout: "退出/注销",
      mode_ondemand: "按需加载模式 (秒启, 投票时挂载)",
      mode_full: "未开启按需模式",
      btn_check: "读取订阅 / 检测更新",
      btn_download: "下载 / 更新",
      btn_index: "重建索引",
      btn_stop: "中止任务",
      btn_enable: "开启按需加载模式",
      btn_disable: "关闭按需加载模式",
      btn_report: "查看同步报告",
      search_ph: "关键词 / 工坊 ID / 链接...",
      btn_search: "搜索创意工坊",
      sub_title: "Steam 创意工坊订阅列表",
      stat_total: "共",
      stat_missing: "未下载",
      stat_update: "可更新",
      stat_checked: "已勾选",
      btn_sel_all: "全选",
      btn_sel_pending: "仅选未下载/需更新",
      btn_sel_none: "取消全选",
      btn_unsub_selected: "取消订阅选中",
      btn_del_manual: "删除选中手动项",
      sub_filter_ph: "筛选地图名称或工坊 ID...",
      flt_st_all: "全部状态",
      flt_st_ok: "已下载",
      flt_st_update: "可更新",
      flt_st_missing: "未下载",
      flt_st_checked: "已勾选",
      flt_src_all: "全部来源",
      flt_src_client: "客户端工坊",
      flt_src_cache: "离线缓存",
      flt_src_manual: "手动添加",
      flt_src_sub: "仅账号订阅",
      flt_match_fmt: "显示 {m} / {t} 项",
      flt_empty_title: "没有符合筛选条件的地图",
      flt_empty_desc: "尝试清空关键词或重置状态、来源筛选条件",
      no_unsub_sel: "请先在列表中勾选至少一个要取消订阅的地图。",
      confirm_unsub_sel: "确定要从 Steam 账号取消订阅已勾选的 {n} 个创意工坊地图吗？\n\n取消订阅后将自动删除本地已下载的对应地图文件（手动添加列表中的地图将保留）。",
      ws_unsub_clean_ok: "已取消订阅 {n} 项并清理本地文件（释放 {size}）。",
      sub_auth_qr_unsub: "立即扫码登录并取消订阅",
      col_idx: "#",
      col_chk: "选",
      col_wid: "工坊 ID",
      col_title: "战役 / Mod 名称",
      col_size: "大小",
      col_status: "状态",
      col_source: "来源",
      empty_title: "暂无地图订阅数据",
      empty_desc: "点击上方「读取订阅 / 检测更新」加载账号订阅，或切换到「创意工坊浏览」搜索并添加地图",
      log_title: "运行日志",
      btn_copy_log: "复制",
      btn_clear: "清空日志",
      btn_collapse: "折叠",
      btn_expand: "展开",
      no_acc: "未登录 / 未检测到本地 Steam 账号",
      no_selection: "请先在列表中勾选至少一个需要下载或更新的地图。",
      already_up_to_date: "所选 {n} 个条目本地均已下载且为最新版本，无需重复下载。",
      dl_skipped_ok: "已自动跳过 {skip} 个已最新条目，开始下载/更新 {n} 项。",
      no_manual_sel: "请先在列表中勾选要删除的「手动添加」条目。",
      del_manual_ok: "已从 workshop_sources.txt 删除 {n} 个手动条目。",
      need_paths: "请先设置「服务端目录」和「按需地图库」路径。",
      need_lib: "请先设置「按需地图库」路径。",
      confirm_title: "确认操作",
      confirm_enable: "将从客户端目录与缓存建立软连接到按需地图库（不改变客户端 addons 文件夹），并将服务端 addons\\workshop 切换为按需挂载。\n\n请确保已关闭 srcds.exe，确认继续？",
      confirm_disable: "将关闭服务端按需加载模式并清理服务端 workshop 挂载点（不会改变客户端 addons 文件夹）。\n\n请确保已关闭 srcds.exe，确认继续？",
      need_admin_title: "需要管理员权限",
      need_admin_symlink: "创建软连接需要管理员权限（或在 Windows 设置中开启「开发人员模式」）。\n\n是否立即以管理员身份重启本工具？",
      no_report: "尚未生成 _sync_report.txt，请先执行一次「重建索引」。",
      report_title: "同步与战役分组报告",
      btn_open_external: "用记事本打开",
      btn_close: "关闭",
      btn_cancel: "取消",
      btn_confirm: "确认继续",
      done_ok: "[完成] 任务执行成功（退出码 0）。",
      done_err: "[异常] 任务结束，退出码：{rc}。",
      stopped: "[已中止] 用户手动停止了当前任务。",
      st_missing: "未下载",
      st_update: "可更新",
      st_ok: "已下载",
      st_downloading: "下载中",
      st_connecting: "连接中",
      st_queued: "排队中",
      src_manual: "手动添加",
      src_sub: "订阅",
      src_client: "客户端工坊",
      src_addons: "客户端 addons",
      src_cache: "离线缓存",
      qr_title: "Steam 手机 App 扫码登录",
      qr_hint: "请使用手机 Steam App 扫描下方二维码确认登录",
      qr_loading: "正在向 Steam 获取登录二维码...",
      qr_waiting: "等待手机 Steam App 扫码并确认...",
      qr_ok: "登录成功！账号：{name}",
      qr_err: "扫码登录失败：{err}",
      logout_done: "已注销当前工具内 Steam 会话：{name}",
      logout_local: "当前为本机 Steam 客户端账号（请在 Steam 客户端切换），工具已取消默认选中。",
      search_empty: "未搜索到匹配的 L4D2 创意工坊条目。",
      search_added: "已添加 {n} 个创意工坊条目到手动列表。",
      copied_ok: "已复制到剪贴板。",
      copied_val: "已复制：{val}",
      copy_wid_tip: "复制工坊 ID（右键也可直接复制）",
      copy_title_tip: "复制名称（右键也可直接复制）",
      copy_maps_tip: "复制全部地图代码（右键单个关卡名可单独复制）",
      copy_single_map_tip: "右键复制关卡代码：{map}",
      copy_file_tip: "复制文件名（右键也可直接复制）",
      addons_installed: "已自动将 addons 安装/更新到服务端目录（{n} 个文件）。",
      // Workshop browser strings
      ws_search_ph: "搜索 Left 4 Dead 2 创意工坊（关键词 / 物品 ID / 链接）...",
      ws_btn_search: "搜索",
      ws_batch_sub: "订阅已选",
      ws_batch_add: "加入手动列表",
      ws_open_steam: "在 Steam 上查看",
      ws_filters_title: "筛选条件",
      ws_reset_filters: "重置",
      ws_opt_title: "选项",
      ws_opt_zh_tags: "标签中文化",
      ws_opt_id_mode: "物品 ID 搜索模式",
      ws_opt_only_maps: "仅看战役 / 地图",
      ws_sort_trend: "最热门",
      ws_sort_toprated: "最高评分",
      ws_sort_subs: "最多订阅",
      ws_sort_updated: "最新更新",
      ws_sort_recent: "最新发布",
      ws_days_1: "今天",
      ws_days_7: "本周",
      ws_days_90: "三个月",
      ws_days_180: "六个月",
      ws_days_365: "一年",
      ws_days_all: "全部时间",
      ws_empty_desc: "尝试更换关键词、放宽左侧标签筛选条件或调整时间范围",
      ws_prev: "上一页",
      ws_next: "下一页",
      ws_page_lbl: "页码",
      ws_total_fmt: "共 {n} 项",
      ws_votes_fmt: "{n} 个评价",
      ws_not_rated: "评价不足",
      ws_author_prefix: "创作者: ",
      ws_added_badge: "✓ 已在列表",
      ws_sub_badge: "★ 已订阅",
      ws_card_sub: "+ 订阅",
      ws_card_subbed: "✓ 已订阅",
      ws_card_busy: "处理中...",
      ws_detail_loading: "正在加载创意工坊详情与高清媒体画廊...",
      ws_detail_sub: "+ 订阅（同步至 Steam 账号）",
      ws_detail_subbed: "✓ 已订阅（点击取消订阅）",
      ws_detail_add: "+ 添加到按需列表",
      ws_detail_added: "✓ 已在列表 (点击移出)",
      ws_detail_dl: "立即下载",
      ws_open_steam_item: "在 Steam 创意工坊查看原页",
      ws_creator: "创作者",
      ws_stat_views: "不重复访客",
      ws_stat_subs: "当前订阅者",
      ws_stat_favs: "当前收藏数",
      ws_kv_size: "文件大小",
      ws_kv_created: "发布于",
      ws_kv_updated: "最后更新",
      ws_tags_lbl: "标签（点击可筛选）",
      ws_req_items: "必需物品 / 关联分卷",
      ws_sub_all_req: "全部订阅",
      ws_add_all_req: "全部加入列表",
      ws_desc_title: "作品简介",
      ws_no_desc: "作者未填写作品介绍。",
      ws_watch_ext: "在浏览器观看视频 ↗",
      ws_dl_started: "已开始下载：{title}（请在管理页日志查看进度）",
      ws_sub_ok: "已成功订阅 {n} 个创意工坊物品！",
      ws_unsub_ok: "已取消订阅 {n} 个创意工坊物品。",
      ws_sub_err: "订阅操作失败：{err}",
      sub_auth_title: "需要 Steam 云端订阅授权",
      sub_auth_desc: "主页当前显示的账号仅从本机 Steam 客户端文件夹只读扫描（用于检测本地已有订阅），工具无法直接读取本机 Steam 的受保护登录凭据。\n\n使用手机 Steam App 扫码授权一次后，工具会自动保存登录状态，之后即可在创意工坊直接一键订阅 / 取消订阅。",
      sub_auth_client: "在 Steam 客户端打开",
      sub_auth_qr: "立即扫码登录并订阅",
      acc_tag_qr: "已登录",
      acc_tag_local: "本机只读",
      ws_auth_ok: "✓ {name} · 可订阅",
      ws_auth_need: "扫码授权订阅",
    },
    en: {
      title: "L4D2 Workshop & Map Manager · Server",
      subtitle: "On-Demand Cold Loader · Zero-Space Symlinks · Offline Workshop Sync",
      title_client: "L4D2 Workshop & Map Manager · Client",
      subtitle_client: "Grouped Campaign Toggle · VPK Conflict Detector · Presets · A2S Sync",
      mode_tab_server: "Server",
      mode_tab_client: "Client",
      nav_client: "VPK Addons",
      nav_manager: "Subscriptions & Library",
      nav_manager_client: "Subscriptions",
      nav_workshop: "Workshop Browser",
      scope_all: "All Items (Maps+Mods)",
      scope_maps: "Campaigns Only",
      cat_all: "All Categories",
      cat_campaign: "Campaign",
      cat_all_mods: "All Mods (Non-Map)",
      cat_weapon: "Weapon / Item",
      cat_survivor: "Survivor / Infected",
      cat_sound: "Sound / Music",
      cat_ui: "UI / Script",
      cat_mod: "Other Mod",
      need_client_or_lib: "Please configure Client Dir or Map Library path first.",
      cli_rescan: "Rescan VPKs",
      cli_open_dir: "Open addons",
      cli_launch_game: "Launch L4D2",
      cli_a2s_label: "Server Addr (A2S)",
      cli_a2s_sync: "Query & Match",
      cli_a2s_connect: "Match & Connect",
      cli_a2s_auto: "Auto-listen",
      cli_a2s_sec: "s",
      cli_a2s_interval_tip: "Custom A2S poll interval (1-60s)",
      cli_a2s_reconnect: "Auto-reconnect",
      cli_a2s_reconnect_tip: "Hot-reload & auto-reconnect when server switches to a custom campaign",
      cli_a2s_idle: "A2S Idle",
      cli_a2s_idle_map: "Idle · {map}",
      cli_a2s_listening: "Listening · {map}",
      cli_a2s_listening_wait: "Listening to server...",
      cli_a2s_fail: "A2S query failed: {err}",
      cli_a2s_matched: "Server '{srv}' map {map} -> Enabled group: {titles}",
      cli_a2s_official: "Server '{srv}' on official/unmatched map ({map}) -> All campaigns disabled",
      cli_hot_reloaded_tag: " (Hot-reloaded running L4D2)",
      cli_a2s_reconnected_tag: " (Reloaded & reconnecting)",
      dl_mode_http: "HTTP Multi-Thread",
      dl_mode_steamcmd: "SteamCMD First",
      dl_threads_unit: "Threads",
      dl_mode_tip: "Download engine: HTTP Multi-Thread (recommended: 1-16 threads + resume + system proxy) or SteamCMD First (fallback: L4D2 uses single-thread legacy UGC)",
      dl_threads_tip: "Custom HTTP Range concurrency threads (1-16, default 8)",
      dl_prog_connecting: "Connecting...",
      dl_prog_done: "Done",
      dl_prog_failed: "Failed",
      dl_prog_stopped: "Stopped · Resume saved",
      dl_prog_resumed: "Resume",
      dl_prog_eta: "ETA {s}",
      dl_prog_elapsed: "{s}s",
      cli_preset_label: "Preset",
      cli_preset_empty: "— No Presets —",
      cli_preset_apply: "Apply",
      cli_preset_save: "Save Preset",
      cli_preset_del: "Delete",
      cli_keep_mods: "Keep non-map Mods enabled when switching campaigns",
      cli_table_title: "Local VPK Addons (addonlist.txt)",
      cli_stat_groups: "Campaigns",
      cli_stat_mods: "Mods",
      cli_stat_enabled: "Enabled",
      cli_no_conflict: "✓ No Conflicts",
      cli_conflict_badge: "⚠ {n} Conflicts",
      cli_view_grouped: "Grouped",
      cli_view_flat: "Flat VPKs",
      cli_enable_sel: "Enable",
      cli_disable_sel: "Disable",
      cli_batch_btn: "Batch",
      cli_st_partial: "Partial",
      cli_select_first: "Please check at least one item in the list first.",
      cli_solo_btn: "Solo",
      cli_solo_tip: "Enable only this campaign and disable all other campaigns (keep Mods)",
      cli_detail_btn: "Details",
      cli_detail_tip: "Open Steam Workshop detail gallery & description",
      cli_size_tip: "Total {total} · Enabled {enabled}",
      cli_disable_maps: "Disable All Campaigns",
      cli_enable_all: "Enable All",
      cli_disable_all: "Disable All",
      cli_filter_ph: "Search title, map name, Workshop ID, filename...",
      cli_st_all: "All States",
      cli_st_on: "Enabled",
      cli_st_off: "Disabled",
      cli_st_conflict: "Conflicted",
      cli_col_toggle: "State",
      cli_col_cat: "Category",
      cli_col_title: "Campaign / Mod Title",
      cli_col_maps: "Maps / File & Conflicts",
      cli_empty_title: "No Client VPKs Found",
      cli_empty_desc: "Verify the client left4dead2 directory above, or switch to Workshop Browser to subscribe and download.",
      cli_flt_empty_title: "No Matching Local VPKs",
      cli_flt_empty_desc: "Try clearing the search query or resetting category/state filters.",
      cli_parts_fmt: "{n} parts",
      cli_applied_toast: "Updated addonlist.txt: {on} enabled, {off} disabled.",
      client_bad_dir: "Valid client left4dead2\\addons directory not found. Please check the path.",
      conflict_modal_title: "Enabled VPK File Conflict Inspector",
      conflict_tab_all: "All Conflicts",
      conflict_tab_mod: "Mod Conflicts",
      conflict_tab_camp: "Campaign Overlaps",
      conflict_camp_tip_fmt: "{n} pairs of enabled campaigns share overlapping assets. Disable unused campaigns or enable only your active campaign.",
      conflict_shown_fmt: "Showing top {s} / {t} conflict pairs ({a} enabled VPKs involved)",
      conflict_files_fmt: "{n} overlapping files",
      conflict_disable_btn: "Disable",
      conflict_none_msg: "No file-override conflicts detected among currently enabled VPKs!",
      conflict_kind_mod: "Mod Conflict",
      conflict_kind_camp: "Campaign Overlap",
      conflict_item_badge: "⚠ {n} conflicts",
      preset_modal_title: "Save Current Enabled Loadout as Preset",
      preset_modal_desc: "Enter a name to save the {n} enabled VPK(s). Keeping an existing name overwrites it; a new name creates a new preset.",
      preset_name_ph: "e.g. Clean Co-op / Core Mods Only / Fun Pack...",
      preset_saved_ok: "Saved preset '{name}'.",
      preset_updated_ok: "Updated preset '{name}'.",
      preset_applied_ok: "Applied preset '{name}': {on} enabled, {off} disabled.",
      preset_applied_missing: "Applied preset '{name}' ({on} enabled, {miss} missing local VPKs skipped).",
      preset_deleted_ok: "Preset deleted.",
      preset_select_first: "Please select a preset from the dropdown first.",
      preset_confirm_del: "Delete preset '{name}'?",
      preset_name_empty: "Please enter a preset name.",
      badge_idle: "Ready",
      badge_running: "Running...",
      lbl_srv: "Server Dir",
      lbl_client: "Client Dir",
      lbl_lib: "Map Library",
      lbl_steamcmd: "SteamCMD Dir",
      ph_srv: "Select L4D2 server left4dead2 folder...",
      ph_client: "Select client left4dead2 folder...",
      ph_lib: "Select on-demand symlink map library...",
      ph_steamcmd: "Optional: folder containing steamcmd.exe...",
      btn_browse: "Browse",
      lbl_acc: "Steam Account",
      btn_qr_login: "QR Login",
      btn_logout: "Logout",
      mode_ondemand: "On-Demand Mode (Instant Boot, Mount on Vote)",
      mode_full: "On-Demand Mode Disabled",
      btn_check: "Load Subscriptions / Check Updates",
      btn_download: "Download / Update",
      btn_index: "Rebuild Index",
      btn_stop: "Stop Task",
      btn_enable: "Enable On-Demand Mode",
      btn_disable: "Disable On-Demand Mode",
      btn_report: "View Sync Report",
      search_ph: "Keyword / Workshop ID / URL...",
      btn_search: "Search Workshop",
      sub_title: "Steam Workshop Subscriptions",
      stat_total: "Total",
      stat_missing: "Missing",
      stat_update: "Update",
      stat_checked: "Checked",
      btn_sel_all: "Select All",
      btn_sel_pending: "Select Pending",
      btn_sel_none: "Clear",
      btn_unsub_selected: "Unsubscribe Selected",
      btn_del_manual: "Delete Manual",
      sub_filter_ph: "Filter map name or Workshop ID...",
      flt_st_all: "All Status",
      flt_st_ok: "Downloaded",
      flt_st_update: "Update",
      flt_st_missing: "Missing",
      flt_st_checked: "Checked",
      flt_src_all: "All Sources",
      flt_src_client: "Client Workshop",
      flt_src_cache: "Offline Cache",
      flt_src_manual: "Manual",
      flt_src_sub: "Subscribed Only",
      flt_match_fmt: "Showing {m} / {t}",
      flt_empty_title: "No Matching Maps",
      flt_empty_desc: "Try clearing the filter keyword or resetting status/source filters.",
      no_unsub_sel: "Please check at least one map in the list to unsubscribe.",
      confirm_unsub_sel: "Unsubscribe {n} checked Workshop item(s) from your Steam account?\n\nDownloaded local files for these items will be automatically deleted (manually added items are kept).",
      ws_unsub_clean_ok: "Unsubscribed {n} item(s) and freed {size} locally.",
      sub_auth_qr_unsub: "QR Login & Unsubscribe",
      col_idx: "#",
      col_chk: "Sel",
      col_wid: "Workshop ID",
      col_title: "Campaign / Mod Title",
      col_size: "Size",
      col_status: "Status",
      col_source: "Source",
      empty_title: "No Workshop Maps Loaded",
      empty_desc: "Click \"Load Subscriptions / Check Updates\" or switch to \"Workshop Browser\" to discover and add maps.",
      log_title: "Console Output",
      btn_copy_log: "Copy",
      btn_clear: "Clear Log",
      btn_collapse: "Collapse",
      btn_expand: "Expand",
      no_acc: "Not signed in / No local Steam account",
      no_selection: "Please check at least one map to download or update.",
      already_up_to_date: "All {n} selected item(s) are already downloaded and up to date.",
      dl_skipped_ok: "Skipped {skip} up-to-date item(s); downloading {n} pending item(s).",
      no_manual_sel: "Please check at least one manually added item to delete.",
      del_manual_ok: "Removed {n} manual item(s) from workshop_sources.txt.",
      need_paths: "Please configure Server Dir and Map Library first.",
      need_lib: "Please configure Map Library path first.",
      confirm_title: "Confirm Action",
      confirm_enable: "This will index maps via zero-space symlinks (without modifying client addons) and switch server addons\\workshop to on-demand mounting.\n\nMake sure srcds.exe is closed. Continue?",
      confirm_disable: "This will disable on-demand mode and clear the server workshop mount (client addons will not be touched).\n\nMake sure srcds.exe is closed. Continue?",
      need_admin_title: "Administrator Privileges Required",
      need_admin_symlink: "Creating symlinks requires Administrator privileges (or Windows Developer Mode).\n\nRestart this tool as Administrator now?",
      no_report: "_sync_report.txt not found yet. Please run Rebuild Index first.",
      report_title: "Sync & Campaign Grouping Report",
      btn_open_external: "Open in Editor",
      btn_close: "Close",
      btn_cancel: "Cancel",
      btn_confirm: "Continue",
      done_ok: "[DONE] Task finished successfully (exit code 0).",
      done_err: "[ERROR] Task exited with code {rc}.",
      stopped: "[STOPPED] Task cancelled by user.",
      st_missing: "Missing",
      st_update: "Update",
      st_ok: "Downloaded",
      st_downloading: "Downloading",
      st_connecting: "Connecting",
      st_queued: "Queued",
      src_manual: "Manual",
      src_sub: "Subscribed",
      src_client: "Client Workshop",
      src_addons: "Client addons",
      src_cache: "Offline Cache",
      qr_title: "Steam Mobile App QR Login",
      qr_hint: "Scan the QR code below with the Steam Mobile App to sign in",
      qr_loading: "Requesting QR code from Steam...",
      qr_waiting: "Waiting for Steam Mobile App confirmation...",
      qr_ok: "Signed in as: {name}",
      qr_err: "QR login failed: {err}",
      logout_done: "Signed out of saved Steam session: {name}",
      logout_local: "Local Steam client account selected (switch via Steam client). Cleared default selection.",
      search_empty: "No matching L4D2 Workshop items found.",
      search_added: "Added {n} Workshop item(s) to manual list.",
      copied_ok: "Copied to clipboard.",
      copied_val: "Copied: {val}",
      copy_wid_tip: "Copy Workshop ID (or right-click cell)",
      copy_title_tip: "Copy title (or right-click cell)",
      copy_maps_tip: "Copy all map codes (right-click a map code to copy just that map)",
      copy_single_map_tip: "Right-click to copy map: {map}",
      copy_file_tip: "Copy filename (or right-click cell)",
      addons_installed: "Installed/updated addons into server directory ({n} files).",
      // Workshop browser strings
      ws_search_ph: "Search Left 4 Dead 2 Workshop (keyword / item ID / URL)...",
      ws_btn_search: "Search",
      ws_batch_sub: "Subscribe Selected",
      ws_batch_add: "Add to Manual List",
      ws_open_steam: "View on Steam",
      ws_filters_title: "Filters",
      ws_reset_filters: "Reset",
      ws_opt_title: "Options",
      ws_opt_zh_tags: "Chinese Tags",
      ws_opt_id_mode: "Item ID Search Mode",
      ws_opt_only_maps: "Campaigns / Maps Only",
      ws_sort_trend: "Most Popular",
      ws_sort_toprated: "Top Rated",
      ws_sort_subs: "Most Subscribed",
      ws_sort_updated: "Last Updated",
      ws_sort_recent: "Most Recent",
      ws_days_1: "Today",
      ws_days_7: "One Week",
      ws_days_90: "Three Months",
      ws_days_180: "Six Months",
      ws_days_365: "One Year",
      ws_days_all: "All Time",
      ws_empty_desc: "Try adjusting your search keywords, tag filters, or timeframe.",
      ws_prev: "Previous",
      ws_next: "Next",
      ws_page_lbl: "Page",
      ws_total_fmt: "{n} items",
      ws_votes_fmt: "{n} ratings",
      ws_not_rated: "Not enough ratings",
      ws_author_prefix: "By ",
      ws_added_badge: "✓ In List",
      ws_sub_badge: "★ Subscribed",
      ws_card_sub: "+ Subscribe",
      ws_card_subbed: "✓ Subscribed",
      ws_card_busy: "Working...",
      ws_detail_loading: "Loading Workshop details & media gallery...",
      ws_detail_sub: "+ Subscribe (Sync to Steam)",
      ws_detail_subbed: "✓ Subscribed (Click to Unsubscribe)",
      ws_detail_add: "+ Add to Map List",
      ws_detail_added: "✓ In List (Click to Remove)",
      ws_detail_dl: "Download Now",
      ws_open_steam_item: "Open on Steam Workshop",
      ws_creator: "Creator",
      ws_stat_views: "Unique Visitors",
      ws_stat_subs: "Subscribers",
      ws_stat_favs: "Favorites",
      ws_kv_size: "File Size",
      ws_kv_created: "Posted",
      ws_kv_updated: "Updated",
      ws_tags_lbl: "Tags (click to filter)",
      ws_req_items: "Required Items / Parts",
      ws_sub_all_req: "Subscribe All",
      ws_add_all_req: "Add All",
      ws_desc_title: "Description",
      ws_no_desc: "No description provided.",
      ws_watch_ext: "Watch in Browser ↗",
      ws_dl_started: "Started download: {title} (check log in Manager tab)",
      ws_sub_ok: "Subscribed to {n} Workshop item(s)!",
      ws_unsub_ok: "Unsubscribed from {n} Workshop item(s).",
      ws_sub_err: "Subscription failed: {err}",
      sub_auth_title: "Steam Cloud Subscription Auth Required",
      sub_auth_desc: "The account shown on the main tab is read-only from your local Steam folder (used to detect local subscriptions). For security, this tool cannot extract credentials from the local Steam client.\n\nSign in once with Steam Mobile App QR code and your session will be remembered for one-click Workshop subscribing.",
      sub_auth_client: "Open in Steam Client",
      sub_auth_qr: "QR Login & Subscribe",
      acc_tag_qr: "Signed In",
      acc_tag_local: "Local Only",
      ws_auth_ok: "✓ {name} · Ready",
      ws_auth_need: "QR Auth to Subscribe",
    },
  };

  const state = {
    appMode: "server", // "server" | "client"
    view: "manager", // "client" | "manager" | "workshop"
    lang: "zh",
    theme: "light",
    logCollapsed: false,
    running: false,
    coldMode: false,
    isMaximized: false,
    accounts: [],
    activeAccountId: "",
    subScope: "all", // "all" | "maps"
    items: [],
    manualWids: new Set(),
    subscribedWids: new Set(),
    subscribingWids: new Set(),
    pendingSubRequest: null,
    checkedWids: new Set(),
    downloadingWids: new Set(),
    downloadQueueOrder: new Map(),
    activeDownloadWid: "",
    activeDownloadState: "",
    activeDownloadPct: 0,
    dlBatchCompletedCount: 0,
    subFilterQuery: "",
    subFilterStatus: "all",
    subFilterCategory: "all",
    subFilterSource: "all",
    sortCol: "",
    sortDesc: false,
    confirmResolver: null,
    // Client Addon Manager state
    cliLoadedOnce: false,
    cliDirty: false,
    cliRefreshTimer: null,
    cliScanning: false,
    cliItems: [],
    cliGroups: [],
    cliConflicts: { pair_count: 0, shown_count: 0, mod_conflict_count: 0, campaign_overlap_count: 0, addon_count: 0, pairs: [] },
    cliStats: { total: 0, campaigns: 0, campaign_groups: 0, mods: 0, enabled: 0, conflicts: 0, conflicted_addons: 0 },
    cliPresets: [],
    cliGroupView: true,
    cliExpandedGroups: new Set(),
    cliCheckedKeys: new Set(),
    cliVisibleCheckKeys: [],
    cliLastCheckIdx: -1,
    cliFilterQuery: "",
    cliFilterCat: "all",
    cliFilterState: "all",
    cliSortCol: "",
    cliSortDesc: false,
    cliKeepMods: true,
    cliA2sAddr: "127.0.0.1:27015",
    cliA2sAuto: false,
    cliA2sInterval: 1,
    cliA2sReconnect: true,
    cliA2sBusy: false,
    cliA2sTimer: null,
    cliA2sTimerGen: 0,
    cliA2sStatusKind: "idle", // "idle" | "listening" | "err"
    cliA2sStatusText: "",
    cliA2sLastMap: "",
    cliA2sLastErr: "",
    dlMode: "http",
    dlThreads: 8,
    logProgressEls: new Map(),
    conflictModalTab: "all",
    conflictModalFilterKey: "",
    // Workshop browser state
    tagGroups: [],
    tagZhLookup: {},
    wsLoadedOnce: false,
    wsLoading: false,
    wsReqSeq: 0,
    wsDetailReqSeq: 0,
    wsQuery: "",
    wsSort: "trend",
    wsDays: 7,
    wsPage: 1,
    wsTotalPages: 1,
    wsTotalCount: 0,
    wsBrowseUrl: "https://steamcommunity.com/app/550/workshop/",
    wsZhTags: true,
    wsIdMode: false,
    wsSelectedTags: new Set(["Campaigns"]),
    wsCollapsedGroups: new Set(["survivors", "infected", "weapons", "items"]),
    wsItems: [],
    wsSelectedWids: new Set(),
    wsDetail: null,
    wsMediaIdx: 0,
  };

  const $ = (id) => document.getElementById(id);

  function tr(key, vars) {
    const dict = I18N[state.lang] || I18N.zh;
    let s = dict[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        s = s.replace(`{${k}}`, String(v));
      }
    }
    return s;
  }

  function api() {
    return window.pywebview && window.pywebview.api;
  }

  function formatSize(bytes) {
    if (!bytes || bytes <= 0) return "-";
    const mb = bytes / 1048576;
    return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(1)} MB`;
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString();
  }

  function formatDate(ts) {
    if (!ts || ts <= 0) return "-";
    const d = new Date(ts * 1000);
    const pad = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function translateTag(tagId) {
    if (state.wsZhTags && state.tagZhLookup[tagId]) {
      return state.tagZhLookup[tagId];
    }
    return tagId;
  }

  function renderStarsHtml(rating) {
    const r = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    let out = "";
    for (let i = 1; i <= 5; i++) {
      out += `<span class="${i <= r ? "ws-star-on" : "ws-star-off"}">★</span>`;
    }
    return out;
  }

  function isWidInLocalList(wid) {
    const w = String(wid);
    return state.manualWids.has(w) || state.items.some((it) => String(it.wid) === w);
  }

  const COPY_ICON_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
  const CHECK_ICON_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  function copyText(text, customMsg = "") {
    if (!text) return;
    const toastMsg = customMsg || tr("copied_ok");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(toastMsg, "ok")).catch(() => fallbackCopy(text, toastMsg));
    } else {
      fallbackCopy(text, toastMsg);
    }
  }

  function fallbackCopy(text, toastMsg = "") {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(toastMsg || tr("copied_ok"), "ok");
  }

  function copyCellValue(text, btnEl = null) {
    const val = String(text || "").trim();
    if (!val) return;
    const preview = val.length > 44 ? `${val.slice(0, 44)}…` : val;
    copyText(val, tr("copied_val", { val: preview }));
    if (btnEl) {
      btnEl.classList.add("copied");
      btnEl.innerHTML = CHECK_ICON_SVG;
      if (btnEl._copyResetTimer) clearTimeout(btnEl._copyResetTimer);
      btnEl._copyResetTimer = setTimeout(() => {
        btnEl.classList.remove("copied");
        btnEl.innerHTML = COPY_ICON_SVG;
        btnEl._copyResetTimer = null;
      }, 900);
    }
  }

  function makeCellCopyBtn(value, tip, floating = true) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cell-copy-btn${floating ? " floating" : ""}`;
    btn.innerHTML = COPY_ICON_SVG;
    btn.title = tip || "";
    btn.setAttribute("aria-label", tip || "Copy");
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      copyCellValue(value, btn);
    });
    return btn;
  }

  function attachCellCopy(td, value, tip, addFloatingBtn = true) {
    const val = String(value || "").trim();
    if (!val) return;
    td.dataset.copyText = val;
    if (addFloatingBtn) {
      td.classList.add("cell-copyable");
      td.appendChild(makeCellCopyBtn(val, tip, true));
    }
  }

  function appendMapTokens(containerEl, maps, maxShow = 6) {
    const shown = maps.slice(0, maxShow);
    shown.forEach((mName, idx) => {
      if (idx > 0) containerEl.appendChild(document.createTextNode(", "));
      const tok = document.createElement("span");
      tok.className = "cli-map-token";
      tok.textContent = mName;
      tok.dataset.copyText = mName;
      tok.title = tr("copy_single_map_tip", { map: mName });
      containerEl.appendChild(tok);
    });
    if (maps.length > maxShow) {
      containerEl.appendChild(document.createTextNode(` (+${maps.length - maxShow})`));
    }
  }

  function showToast(msg, type = "ok") {
    const stack = $("toast-stack");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  // =========================================================================
  // Safe Steam BBCode -> HTML Renderer
  // =========================================================================

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderBBCode(raw) {
    const text = String(raw || "").trim();
    if (!text) return `<span style="color:var(--text-muted);">${escapeHtml(tr("ws_no_desc"))}</span>`;

    let html = escapeHtml(text);
    html = html.replace(/\[hr\]\[\/hr\]|\[hr\]/gi, '<hr style="border:none;border-top:1px solid var(--divider);margin:10px 0;"/>');
    html = html.replace(/\[h[1-3]\]([\s\S]*?)\[\/h[1-3]\]/gi, "<h4>$1</h4>");
    html = html.replace(/\[b\]([\s\S]*?)\[\/b\]/gi, "<strong>$1</strong>");
    html = html.replace(/\[i\]([\s\S]*?)\[\/i\]/gi, "<em>$1</em>");
    html = html.replace(/\[u\]([\s\S]*?)\[\/u\]/gi, "<u>$1</u>");
    html = html.replace(/\[strike\]([\s\S]*?)\[\/strike\]/gi, "<del>$1</del>");
    html = html.replace(/\[quote(?:=[^\]]+)?\]([\s\S]*?)\[\/quote\]/gi, "<blockquote>$1</blockquote>");
    html = html.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, '<pre class="mono" style="background:var(--surface-card);padding:8px 10px;border-radius:7px;overflow-x:auto;">$1</pre>');
    html = html.replace(/\[img\](https?:\/\/[^\[\s]+)\[\/img\]/gi, '<img src="$1" loading="lazy" alt="Image"/>');
    html = html.replace(/\[url=(https?:\/\/[^\]]+)\]([\s\S]*?)\[\/url\]/gi, '<a data-ext-url="$1">$2</a>');
    html = html.replace(/\[url\](https?:\/\/[^\[]+)\[\/url\]/gi, '<a data-ext-url="$1">$1</a>');
    html = html.replace(/\[olist\]|\[\/olist\]|\[list\]|\[\/list\]/gi, "");
    html = html.replace(/\[\*\]/g, "• ");
    // Strip any leftover unknown tags cleanly
    html = html.replace(/\[\/?(?:spoiler|noparse|table|tr|th|td|previewyoutube=[^\]]+)\]/gi, "");
    // Bare image URLs on their own lines (e.g. steamusercontent / akamai avif/png/jpg)
    html = html.replace(
      /(^|\s)(https?:\/\/[^\s<"]+\.(?:png|jpe?g|gif|webp|avif)(?:\?[^\s<"]*)?)/gi,
      '$1<img src="$2" loading="lazy" alt="Preview"/>'
    );
    html = html.replace(/\r?\n/g, "<br/>");
    return html;
  }

  // =========================================================================
  // Modals, Lightbox & Confirm Dialog
  // =========================================================================

  let modalZCounter = 120;

  function openModal(id) {
    const m = $(id);
    if (!m) return;
    modalZCounter += 2;
    m.style.zIndex = String(modalZCounter);
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
  }

  function closeModal(id) {
    const m = $(id);
    if (!m) return;
    m.classList.remove("open");
    m.setAttribute("aria-hidden", "true");
    if (id === "modal-qr" && api()) {
      api().cancel_qr_login();
    }
    if (id === "modal-ws-detail") {
      // Stop any playing video iframe cleanly
      $("ws-stage").innerHTML = "";
    }
  }

  function openLightbox(url) {
    if (!url) return;
    $("lightbox-img").src = url;
    const lb = $("modal-lightbox");
    lb.classList.add("open");
    lb.setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    const lb = $("modal-lightbox");
    lb.classList.remove("open");
    lb.setAttribute("aria-hidden", "true");
    $("lightbox-img").src = "";
  }

  function showConfirm(message, titleKey = "confirm_title") {
    return new Promise((resolve) => {
      state.confirmResolver = resolve;
      $("confirm-title").textContent = tr(titleKey);
      $("confirm-message").textContent = message;
      openModal("modal-confirm");
    });
  }

  function resolveConfirm(ans) {
    closeModal("modal-confirm");
    if (state.confirmResolver) {
      const fn = state.confirmResolver;
      state.confirmResolver = null;
      fn(ans);
    }
  }

  function translateCategory(cat) {
    const key = `cat_${cat || "mod"}`;
    const dict = I18N[state.lang] || I18N.zh;
    return dict[key] || tr("cat_mod");
  }

  // =========================================================================
  // View Switcher (Client <-> Manager <-> Workshop Browser) & App Mode
  // =========================================================================

  function applyAppModeUI() {
    const isClient = state.appMode === "client";
    document.body.classList.toggle("mode-client", isClient);
    document.body.classList.toggle("mode-server", !isClient);
    const btnSrv = $("mode-btn-server");
    const btnCli = $("mode-btn-client");
    if (btnSrv) btnSrv.classList.toggle("active", !isClient);
    if (btnCli) btnCli.classList.toggle("active", isClient);
    const titleEl = document.querySelector(".brand-title");
    const subEl = document.querySelector(".brand-subtitle");
    if (titleEl) titleEl.textContent = tr(isClient ? "title_client" : "title");
    if (subEl) subEl.textContent = tr(isClient ? "subtitle_client" : "subtitle");
    const mgrLbl = $("tab-manager-label");
    if (mgrLbl) mgrLbl.textContent = tr(isClient ? "nav_manager_client" : "nav_manager");
    updateSubScopeUI();
  }

  async function switchAppMode(newMode, persist = true) {
    const target = newMode === "client" ? "client" : "server";
    const changed = state.appMode !== target;
    state.appMode = target;

    if (target === "client") {
      state.subScope = "all";
    } else if (changed) {
      state.subScope = "maps";
    }
    applyAppModeUI();
    renderTable();

    if (persist && api()) {
      const res = await api().set_app_mode(target);
      if (res && typeof res.cold_mode === "boolean") {
        state.coldMode = res.cold_mode;
        updateModeUI();
      }
    }

    // Smoothly align current view with the active mode
    if (target === "server" && state.view === "client") {
      switchView("manager");
    } else if (target === "client" && (changed && state.view === "manager")) {
      switchView("client");
    } else if (target === "client" && state.view === "client" && !state.cliLoadedOnce) {
      refreshClientAddons();
    }

    // Update Workshop default Campaigns filter when user hasn't loaded Workshop yet
    if (!state.wsLoadedOnce) {
      if (target === "client") {
        state.wsSelectedTags = new Set();
        state.wsCollapsedGroups = new Set();
      } else {
        state.wsSelectedTags = new Set(["Campaigns"]);
        state.wsCollapsedGroups = new Set(["survivors", "infected", "weapons", "items"]);
      }
      renderTagSidebar();
    }
  }

  function updateSubScopeUI() {
    const isAll = state.subScope === "all";
    const btnAll = $("btn-scope-all");
    const btnMaps = $("btn-scope-maps");
    if (btnAll) btnAll.classList.toggle("active", isAll);
    if (btnMaps) btnMaps.classList.toggle("active", !isAll);
    const catWrap = $("sub-filter-cat-wrap");
    if (catWrap) catWrap.classList.toggle("hidden", !isAll);
    if (!isAll && state.subFilterCategory !== "all") {
      state.subFilterCategory = "all";
      const selCat = $("sel-filter-category");
      if (selCat) selCat.value = "all";
    }
  }

  function switchView(view) {
    if (view !== "client" && view !== "workshop") view = "manager";
    state.view = view;
    $("tab-client").classList.toggle("active", state.view === "client");
    $("tab-manager").classList.toggle("active", state.view === "manager");
    $("tab-workshop").classList.toggle("active", state.view === "workshop");
    $("view-client").classList.toggle("hidden", state.view !== "client");
    $("view-manager").classList.toggle("hidden", state.view !== "manager");
    $("view-workshop").classList.toggle("hidden", state.view !== "workshop");

    if (state.view === "client" && (!state.cliLoadedOnce || state.cliDirty)) {
      refreshClientAddons();
    } else if (state.view === "workshop" && !state.wsLoadedOnce) {
      fetchWorkshopBrowse(1);
    }
  }

  // =========================================================================
  // Theme, Language & Visual Sync
  // =========================================================================

  function applyTheme(theme, persist = false) {
    state.theme = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", state.theme);
    const btnTheme = $("btn-toggle-theme");
    if (btnTheme) {
      btnTheme.textContent = state.theme === "dark" ? "☀" : "☾";
      btnTheme.title = state.theme === "dark" ? "Warm Alabaster (Light)" : "Obsidian Studio (Dark)";
    }
    if (persist && api()) {
      api().save_ui_prefs(state.theme, state.lang, state.logCollapsed);
    }
  }

  function applyLang(lang, persist = false) {
    state.lang = lang === "en" ? "en" : "zh";
    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
    const btnLang = $("btn-toggle-lang");
    if (btnLang) {
      btnLang.textContent = state.lang === "zh" ? "EN" : "中文";
      btnLang.title = state.lang === "zh" ? "Switch to English" : "切换为中文";
    }

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (k) el.textContent = tr(k);
    });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
      const k = el.getAttribute("data-i18n-ph");
      if (k) el.setAttribute("placeholder", tr(k));
    });

    applyAppModeUI();
    updateRunningUI();
    updateModeUI();
    renderAccounts();
    renderTable();
    renderClientPresets();
    updateA2sStatusUI();
    updateDownloadPrefsUI();
    renderClientTable();
    if ($("modal-conflicts").classList.contains("open")) {
      renderConflictModal();
    }
    updateLogCollapseUI();
    renderTagSidebar();
    renderWorkshopGrid();
    updateWorkshopTotalBadge();
    if (state.wsDetail && $("modal-ws-detail").classList.contains("open")) {
      renderWorkshopDetailModal(state.wsDetail);
    }
    if (persist && api()) {
      api().save_ui_prefs(state.theme, state.lang, state.logCollapsed);
    }
  }

  function updateRunningUI() {
    const badge = $("status-badge");
    if (badge) {
      badge.classList.toggle("hidden", !state.running);
      badge.classList.toggle("running", state.running);
    }
    const txt = $("status-badge-text");
    if (txt) txt.textContent = tr("badge_running");

    ["btn-check", "btn-download", "btn-index", "btn-enable", "btn-disable"].forEach((id) => {
      const el = $(id);
      if (el) el.disabled = state.running;
    });
    $("btn-stop").disabled = !state.running;
  }

  function updateModeUI() {
    const pill = $("mode-pill");
    pill.classList.toggle("enabled", state.coldMode);
    $("mode-pill-text").textContent = tr(state.coldMode ? "mode_ondemand" : "mode_full");
  }

  function updateLogCollapseUI() {
    const card = $("terminal-card");
    card.classList.toggle("collapsed", state.logCollapsed);
    $("btn-toggle-log").textContent = tr(state.logCollapsed ? "btn_expand" : "btn_collapse");
  }

  function syncPathInputs(cfg) {
    if (!cfg) return;
    const map = [
      ["inp-srv", cfg.left4dead2_dir || ""],
      ["inp-client", cfg.client_left4dead2_dir || ""],
      ["inp-client-view", cfg.client_left4dead2_dir || ""],
      ["inp-lib", cfg.library_root || ""],
      ["inp-steamcmd", cfg.steamcmd_exe || ""],
    ];
    for (const [id, val] of map) {
      const el = $(id);
      if (!el) continue;
      el.value = val;
      el.title = val;
    }
  }

  function renderAccounts() {
    const sel = $("sel-account");
    sel.innerHTML = "";
    if (!state.accounts || state.accounts.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = tr("no_acc");
      sel.appendChild(opt);
      updateWorkshopAuthPill();
      return;
    }
    for (const acc of state.accounts) {
      const opt = document.createElement("option");
      const aid = String(acc.account_id || acc.steamid64 || "");
      const name = acc.persona_name || acc.account_name || aid;
      const isQr = acc.source === "qr";
      opt.value = aid;
      opt.textContent = isQr
        ? `✓ ${name} (${aid}) · ${tr("acc_tag_qr")}`
        : `${name} (${aid}) · ${tr("acc_tag_local")}`;
      if (aid === state.activeAccountId) opt.selected = true;
      sel.appendChild(opt);
    }
    if (!state.activeAccountId && state.accounts.length > 0) {
      state.activeAccountId = String(state.accounts[0].account_id || "");
    }
    updateWorkshopAuthPill();
  }

  function updateWorkshopAuthPill() {
    const pill = $("ws-auth-pill");
    if (!pill) return;
    const active = (state.accounts || []).find(
      (a) => String(a.account_id || a.steamid64 || "") === String(state.activeAccountId)
    );
    if (active && active.source === "qr") {
      const name = active.persona_name || active.account_name || active.account_id;
      pill.className = "btn btn-sm btn-success-soft";
      pill.textContent = tr("ws_auth_ok", { name });
    } else {
      pill.className = "btn btn-sm btn-accent-soft";
      pill.textContent = tr("ws_auth_need");
    }
  }

  // =========================================================================
  // Subscription Table Rendering & Sorting
  // =========================================================================

  function translateSource(item) {
    const raw = String(item.local_source || "");
    const isManual = Boolean(item.manual) || raw.includes("手动");
    if (state.lang === "en") {
      if (raw === "手动添加") return { text: tr("src_manual"), manual: true };
      if (raw === "仅账号订阅") return { text: tr("src_sub"), manual: false };
      if (raw === "客户端工坊") return { text: isManual ? `${tr("src_client")} · ${tr("src_manual")}` : tr("src_client"), manual: isManual };
      if (raw === "客户端 addons") return { text: isManual ? `${tr("src_addons")} · ${tr("src_manual")}` : tr("src_addons"), manual: isManual };
      if (raw === "离线缓存") return { text: isManual ? `${tr("src_cache")} · ${tr("src_manual")}` : tr("src_cache"), manual: isManual };
      return { text: raw || tr("src_sub"), manual: isManual };
    }
    if (raw === "仅账号订阅") return { text: tr("src_sub"), manual: false };
    if (isManual && raw && !raw.includes("手动")) {
      return { text: `${raw} · 手动`, manual: true };
    }
    return { text: raw || tr("src_sub"), manual: isManual };
  }

  function getSubScopeItems() {
    if (state.subScope === "maps") {
      return state.items.filter((it) => String(it.category || "campaign") === "campaign");
    }
    return state.items;
  }

  function hasActiveSubFilter() {
    return Boolean(
      state.subFilterQuery.trim() ||
      state.subFilterStatus !== "all" ||
      (state.subScope === "all" && state.subFilterCategory !== "all") ||
      state.subFilterSource !== "all"
    );
  }

  function getFilteredSubItems() {
    const q = state.subFilterQuery.trim().toLowerCase();
    const stFlt = state.subFilterStatus;
    const catFlt = state.subScope === "maps" ? "all" : state.subFilterCategory;
    const srcFlt = state.subFilterSource;

    return getSubScopeItems().filter((it) => {
      const wid = String(it.wid);
      if (q) {
        const title = String(it.title || "").toLowerCase();
        if (!title.includes(q) && !wid.includes(q)) return false;
      }
      if (stFlt !== "all") {
        if (stFlt === "checked") {
          if (!state.checkedWids.has(wid)) return false;
        } else if ((it.status || "ok") !== stFlt) {
          return false;
        }
      }
      if (catFlt !== "all") {
        const cat = String(it.category || "campaign");
        if (catFlt === "all_mods") {
          if (cat === "campaign") return false;
        } else if (cat !== catFlt) {
          return false;
        }
      }
      if (srcFlt !== "all") {
        const rawSrc = String(it.local_source || "");
        const isManual = Boolean(it.manual) || rawSrc.includes("手动");
        if (srcFlt === "client" && rawSrc !== "客户端工坊" && rawSrc !== "客户端 addons") return false;
        if (srcFlt === "cache" && rawSrc !== "离线缓存") return false;
        if (srcFlt === "manual" && !isManual && rawSrc !== "客户端 addons") return false;
        if (srcFlt === "sub_only" && rawSrc !== "仅账号订阅") return false;
      }
      return true;
    });
  }

  function renderTable() {
    const tbody = $("sub-tbody");
    const empty = $("empty-state");
    tbody.innerHTML = "";

    const scoped = getSubScopeItems();
    let cntMissing = 0;
    let cntUpdate = 0;
    let cntChecked = 0;
    for (const it of scoped) {
      if (it.status === "missing") cntMissing++;
      else if (it.status === "update") cntUpdate++;
      if (state.checkedWids.has(String(it.wid))) cntChecked++;
    }

    const filtered = getFilteredSubItems();
    if (state.downloadingWids.size > 0 || state.activeDownloadWid) {
      const rankOf = (wid) => {
        if (wid === state.activeDownloadWid && state.downloadingWids.has(wid)) return 0;
        if (state.downloadingWids.has(wid)) return 1;
        return 2;
      };
      filtered.sort((a, b) => {
        const wa = String(a.wid);
        const wb = String(b.wid);
        const ra = rankOf(wa);
        const rb = rankOf(wb);
        if (ra !== rb) return ra - rb;
        if (ra === 1) {
          const qa = state.downloadQueueOrder.has(wa) ? state.downloadQueueOrder.get(wa) : Number.MAX_SAFE_INTEGER;
          const qb = state.downloadQueueOrder.has(wb) ? state.downloadQueueOrder.get(wb) : Number.MAX_SAFE_INTEGER;
          if (qa !== qb) return qa - qb;
        }
        return 0;
      });
    }
    const activeFilter = hasActiveSubFilter();

    $("btn-clear-sub-filter").classList.toggle("hidden", !state.subFilterQuery.trim());
    $("btn-reset-sub-filter").classList.toggle("hidden", !activeFilter);
    const matchHint = $("sub-filter-count");
    if (activeFilter && scoped.length > 0) {
      matchHint.textContent = tr("flt_match_fmt", { m: filtered.length, t: scoped.length });
      matchHint.classList.remove("hidden");
    } else {
      matchHint.classList.add("hidden");
    }

    if (!filtered.length) {
      empty.classList.remove("hidden");
      $("empty-state-title").textContent = tr(activeFilter && scoped.length ? "flt_empty_title" : "empty_title");
      $("empty-state-desc").textContent = tr(activeFilter && scoped.length ? "flt_empty_desc" : "empty_desc");
    } else {
      empty.classList.add("hidden");
      const frag = document.createDocumentFragment();
      filtered.forEach((it, index) => {
        const wid = String(it.wid);
        const isChecked = state.checkedWids.has(wid);
        const isActiveDl = state.activeDownloadWid === wid && state.downloadingWids.has(wid);
        const isQueuedDl = !isActiveDl && state.downloadingWids.has(wid);
        const st = isActiveDl ? "downloading" : isQueuedDl ? "queued" : (it.status || "ok");

        const trEl = document.createElement("tr");
        if (isChecked) trEl.className = "checked";
        trEl.dataset.wid = wid;

        let stText =
          st === "missing" ? tr("st_missing")
            : st === "update" ? tr("st_update")
            : st === "queued" ? tr("st_queued")
            : tr("st_ok");
        if (st === "downloading") {
          if (state.activeDownloadState === "connecting") {
            stText = tr("st_connecting");
          } else if (state.activeDownloadPct > 0) {
            stText = `${Math.round(state.activeDownloadPct)}%`;
          } else {
            stText = tr("st_downloading");
          }
        }

        const srcInfo = translateSource(it);

        const tdIdx = document.createElement("td");
        tdIdx.className = "col-center col-idx-cell mono";
        tdIdx.textContent = String(index + 1);

        const tdChk = document.createElement("td");
        tdChk.className = "col-center";
        const box = document.createElement("span");
        box.className = `chk-box${isChecked ? " on" : ""}`;
        box.innerHTML = isChecked
          ? '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 6.5 4.8 9.2 10 3.2"></polyline></svg>'
          : "";
        tdChk.appendChild(box);

        const tdWid = document.createElement("td");
        tdWid.className = "col-center col-wid-cell mono";
        tdWid.textContent = wid;
        tdWid.title = wid;
        attachCellCopy(tdWid, wid, tr("copy_wid_tip"), true);

        const tdCat = document.createElement("td");
        tdCat.className = "col-center";
        const catKey = String(it.category || "campaign");
        const catBadge = document.createElement("span");
        catBadge.className = `badge-cat ${catKey}`;
        catBadge.textContent = translateCategory(catKey);
        tdCat.appendChild(catBadge);

        const tdTitle = document.createElement("td");
        tdTitle.className = "col-title-cell";
        const titleStr = it.title || wid;
        tdTitle.textContent = titleStr;
        tdTitle.title = titleStr;
        attachCellCopy(tdTitle, titleStr, tr("copy_title_tip"), true);

        const tdSize = document.createElement("td");
        tdSize.className = "col-right col-size-cell mono";
        tdSize.textContent = formatSize(it.size);

        const tdStatus = document.createElement("td");
        tdStatus.className = "col-center";
        const stBadge = document.createElement("span");
        stBadge.className = `badge-status ${st}`;
        stBadge.textContent = stText;
        tdStatus.appendChild(stBadge);

        const tdSource = document.createElement("td");
        tdSource.className = "col-center";
        const srcBadge = document.createElement("span");
        srcBadge.className = `badge-source${srcInfo.manual ? " manual" : ""}`;
        srcBadge.textContent = srcInfo.text;
        tdSource.appendChild(srcBadge);

        trEl.append(tdIdx, tdChk, tdWid, tdCat, tdTitle, tdSize, tdStatus, tdSource);
        frag.appendChild(trEl);
      });
      tbody.appendChild(frag);
    }

    $("stat-total").textContent = String(scoped.length);
    $("stat-missing").textContent = String(cntMissing);
    $("stat-update").textContent = String(cntUpdate);
    $("stat-checked").textContent = String(cntChecked);

    $("sub-chip-total").classList.toggle("active", state.subFilterStatus === "all" && state.subFilterCategory === "all" && state.subFilterSource === "all" && !state.subFilterQuery.trim());
    $("sub-chip-missing").classList.toggle("active", state.subFilterStatus === "missing");
    $("sub-chip-update").classList.toggle("active", state.subFilterStatus === "update");
    $("sub-chip-checked").classList.toggle("active", state.subFilterStatus === "checked");

    ["idx", "chk", "wid", "category", "title", "size", "status", "source"].forEach((col) => {
      const ind = $(`sort-${col}`);
      if (!ind) return;
      ind.textContent = state.sortCol === col ? (state.sortDesc ? "↓" : "↑") : "";
    });
  }

  function sortByColumn(col) {
    if (!state.items.length) return;
    if (state.sortCol === col) {
      state.sortDesc = !state.sortDesc;
    } else {
      state.sortCol = col;
      state.sortDesc = false;
    }
    const dir = state.sortDesc ? -1 : 1;
    if (col === "idx") {
      state.items.reverse();
    } else if (col === "chk") {
      state.items.sort((a, b) => ((state.checkedWids.has(String(b.wid)) ? 1 : 0) - (state.checkedWids.has(String(a.wid)) ? 1 : 0)) * dir);
    } else if (col === "wid") {
      state.items.sort((a, b) => (Number(a.wid) - Number(b.wid)) * dir);
    } else if (col === "category") {
      const catOrder = { campaign: 0, weapon: 1, survivor: 2, sound: 3, ui: 4, mod: 5 };
      state.items.sort((a, b) => ((catOrder[a.category] ?? 9) - (catOrder[b.category] ?? 9)) * dir);
    } else if (col === "title") {
      state.items.sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" }) * dir);
    } else if (col === "size") {
      state.items.sort((a, b) => ((Number(a.size) || 0) - (Number(b.size) || 0)) * dir);
    } else if (col === "status") {
      const order = { missing: 0, update: 1, ok: 2 };
      state.items.sort((a, b) => ((order[a.status] ?? 9) - (order[b.status] ?? 9)) * dir);
    } else if (col === "source") {
      state.items.sort((a, b) => String(a.local_source || "").localeCompare(String(b.local_source || "")) * dir);
    }
    renderTable();
  }

  // =========================================================================
  // Workshop Browser: Sidebar, Sorting, Cards, Pagination & Rich Detail Modal
  // =========================================================================

  function renderTagSidebar() {
    const host = $("ws-tag-groups-container");
    if (!host) return;
    host.innerHTML = "";
    $("ws-opt-only-maps").checked = state.wsSelectedTags.has("Campaigns");
    $("ws-opt-zh-tags").checked = state.wsZhTags;
    $("ws-opt-id-mode").checked = state.wsIdMode;

    for (const grp of state.tagGroups) {
      const sec = document.createElement("div");
      const isCollapsed = state.wsCollapsedGroups.has(grp.key);
      sec.className = `ws-filter-section${isCollapsed ? " collapsed" : ""}`;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ws-filter-heading";
      const grpTitle = state.wsZhTags ? `${grp.zh} · ${grp.en}` : grp.en;
      btn.innerHTML = `<span>${escapeHtml(grpTitle)}</span><span>${isCollapsed ? "▸" : "▾"}</span>`;
      btn.addEventListener("click", () => {
        if (state.wsCollapsedGroups.has(grp.key)) state.wsCollapsedGroups.delete(grp.key);
        else state.wsCollapsedGroups.add(grp.key);
        renderTagSidebar();
      });

      const list = document.createElement("div");
      list.className = "ws-filter-list";
      for (const tag of grp.tags) {
        const checked = state.wsSelectedTags.has(tag.id);
        const lbl = document.createElement("label");
        lbl.className = `ws-check-item${checked ? " active" : ""}`;
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = checked;
        cb.addEventListener("change", () => {
          if (cb.checked) state.wsSelectedTags.add(tag.id);
          else state.wsSelectedTags.delete(tag.id);
          renderTagSidebar();
          fetchWorkshopBrowse(1);
        });
        const span = document.createElement("span");
        span.textContent = state.wsZhTags ? tag.zh : tag.en;
        lbl.append(cb, span);
        list.appendChild(lbl);
      }

      sec.append(btn, list);
      host.appendChild(sec);
    }
  }

  function updateWorkshopTotalBadge() {
    $("ws-total-chip").textContent = tr("ws_total_fmt", { n: formatNumber(state.wsTotalCount) });
    const showDays = state.wsSort === "trend" || state.wsSort === "toprated";
    $("ws-days-wrap").classList.toggle("hidden", !showDays);
    const hasSel = state.wsSelectedWids.size > 0;
    $("ws-btn-batch-sub").classList.toggle("hidden", !hasSel);
    $("ws-btn-batch-add").classList.toggle("hidden", !hasSel);
    $("ws-sel-count-sub").textContent = String(state.wsSelectedWids.size);
    $("ws-sel-count").textContent = String(state.wsSelectedWids.size);
    $("ws-prev-page").disabled = state.wsLoading || state.wsPage <= 1;
    $("ws-next-page").disabled = state.wsLoading || state.wsPage >= state.wsTotalPages;
    $("ws-page-input").value = String(state.wsPage);
    $("ws-total-pages").textContent = String(state.wsTotalPages);
  }

  function renderWorkshopSkeletons() {
    const grid = $("ws-grid");
    $("ws-empty").classList.add("hidden");
    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 12; i++) {
      const card = document.createElement("div");
      card.className = "ws-skeleton-card";
      card.innerHTML =
        '<div class="ws-skel-box" style="aspect-ratio:16/10;"></div>' +
        '<div style="padding:10px;display:flex;flex-direction:column;gap:7px;">' +
        '<div class="ws-skel-box" style="height:10px;width:48%;border-radius:4px;"></div>' +
        '<div class="ws-skel-box" style="height:13px;width:88%;border-radius:4px;"></div>' +
        '<div class="ws-skel-box" style="height:10px;width:62%;border-radius:4px;"></div>' +
        "</div>";
      frag.appendChild(card);
    }
    grid.appendChild(frag);
  }

  function renderWorkshopGrid() {
    if (state.wsLoading) {
      renderWorkshopSkeletons();
      return;
    }
    const grid = $("ws-grid");
    const empty = $("ws-empty");
    grid.innerHTML = "";

    if (!state.wsItems.length) {
      empty.classList.remove("hidden");
      updateWorkshopTotalBadge();
      return;
    }
    empty.classList.add("hidden");

    const frag = document.createDocumentFragment();
    for (const item of state.wsItems) {
      const wid = String(item.wid);
      const isSelected = state.wsSelectedWids.has(wid);
      const isSubbed = state.subscribedWids.has(wid);
      const isSubBusy = state.subscribingWids.has(wid);
      const inList = isWidInLocalList(wid);

      const card = document.createElement("article");
      card.className = `ws-card${isSelected ? " selected" : ""}`;
      card.dataset.wid = wid;

      const tagsHtml = (item.tags || []).slice(0, 3)
        .map((t) => `<span class="ws-overlay-tag">${escapeHtml(translateTag(t))}</span>`)
        .join("");

      const votesText = item.total_votes > 0
        ? tr("ws_votes_fmt", { n: formatNumber(item.total_votes) })
        : tr("ws_not_rated");

      const previewSrc = item.preview_url
        ? (item.preview_url.includes("?") ? item.preview_url : `${item.preview_url}?imw=512&imh=320&ima=fit&impolicy=Letterbox&imcolor=%23000000&letterbox=true`)
        : "";

      const leftBadgeHtml = isSubbed
        ? `<span class="ws-sub-pill">${escapeHtml(tr("ws_sub_badge"))}</span>`
        : (inList ? `<span class="ws-added-pill">${escapeHtml(tr("ws_added_badge"))}</span>` : "<span></span>");

      const subBtnText = isSubBusy
        ? tr("ws_card_busy")
        : (isSubbed ? tr("ws_card_subbed") : tr("ws_card_sub"));

      card.innerHTML = `
        <div class="ws-card-thumb">
          ${previewSrc ? `<img src="${escapeHtml(previewSrc)}" loading="lazy" alt="" />` : ""}
          <div class="ws-card-top-badges">
            ${leftBadgeHtml}
            <button type="button" class="ws-card-sel-btn" data-toggle-wid="${escapeHtml(wid)}" title="Select">
              ${isSelected ? "✓" : "+"}
            </button>
          </div>
          <div class="ws-card-overlay">
            <div class="ws-overlay-tags">${tagsHtml}</div>
            <div class="ws-overlay-meta">
              <span class="tabular">${escapeHtml(votesText)}</span>
              <span>🔍</span>
            </div>
          </div>
        </div>
        <div class="ws-card-info">
          <div class="ws-stars-row">
            <div class="ws-stars">${renderStarsHtml(item.star_rating)}</div>
            <span class="ws-votes-mini tabular">${item.total_votes > 0 ? formatNumber(item.total_votes) : ""}</span>
          </div>
          <div class="ws-card-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
          <div class="ws-card-foot">
            <span class="ws-card-author" title="${escapeHtml(item.author)}">${escapeHtml(tr("ws_author_prefix") + (item.author || "-"))}</span>
            <span class="mono" style="flex-shrink:0;">${escapeHtml(formatSize(item.size))}</span>
          </div>
          <div class="ws-card-sub-bar">
            <button type="button" class="ws-card-sub-btn${isSubbed ? " subscribed" : ""}" data-sub-wid="${escapeHtml(wid)}" ${isSubBusy ? "disabled" : ""}>
              ${escapeHtml(subBtnText)}
            </button>
          </div>
        </div>
      `;

      const selBtn = card.querySelector("[data-toggle-wid]");
      selBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (state.wsSelectedWids.has(wid)) state.wsSelectedWids.delete(wid);
        else state.wsSelectedWids.add(wid);
        renderWorkshopGrid();
      });

      const subBtn = card.querySelector("[data-sub-wid]");
      subBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        requestWorkshopSubscribe([wid], isSubbed);
      });

      card.addEventListener("click", () => openWorkshopDetail(wid));
      frag.appendChild(card);
    }
    grid.appendChild(frag);
    updateWorkshopTotalBadge();
  }

  function fetchWorkshopBrowse(page = 1) {
    if (!api()) return;
    state.wsLoadedOnce = true;
    state.wsLoading = true;
    state.wsPage = Math.max(1, Number(page) || 1);
    state.wsQuery = $("ws-search-input").value.trim();
    $("ws-clear-search").classList.toggle("hidden", !state.wsQuery);
    state.wsReqSeq += 1;

    renderWorkshopSkeletons();
    updateWorkshopTotalBadge();
    $("ws-grid-scroll").scrollTop = 0;

    api().browse_workshop({
      req_id: state.wsReqSeq,
      query: state.wsQuery,
      sort: state.wsSort,
      days: state.wsDays,
      tags: Array.from(state.wsSelectedTags),
      page: state.wsPage,
      id_mode: state.wsIdMode,
    });
  }

  function openWorkshopDetail(wid) {
    if (!api()) return;
    state.wsDetailReqSeq += 1;
    state.wsDetail = null;
    state.wsMediaIdx = 0;

    const previewItem = state.wsItems.find((x) => String(x.wid) === String(wid));
    $("ws-detail-title").textContent = previewItem ? previewItem.title : `Workshop #${wid}`;
    $("ws-detail-wid-copy").textContent = `ID: ${wid}`;
    $("ws-detail-loading").classList.remove("hidden");
    $("ws-detail-content").classList.add("hidden");
    openModal("modal-ws-detail");

    api().get_workshop_detail(String(wid), state.wsDetailReqSeq);
  }

  function renderStageMedia(detail, idx, autoPlayVideo = false) {
    const media = detail.media || [];
    const stage = $("ws-stage");
    stage.innerHTML = "";
    if (!media.length) {
      stage.innerHTML = '<div style="color:#9A958C;font-size:12.5px;">No Preview Media</div>';
      return;
    }

    const safeIdx = ((idx % media.length) + media.length) % media.length;
    state.wsMediaIdx = safeIdx;
    const item = media[safeIdx];

    if (item.type === "video") {
      if (autoPlayVideo) {
        const ifr = document.createElement("iframe");
        ifr.src = item.embed_url;
        ifr.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
        ifr.allowFullscreen = true;
        stage.appendChild(ifr);
      } else {
        const cover = document.createElement("div");
        cover.className = "ws-video-cover";
        cover.innerHTML = `<img src="${escapeHtml(item.thumb)}" alt="Video Thumbnail" /><div class="ws-video-play-btn"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><polygon points="8 5 19 12 8 19 8 5"></polygon></svg></div>`;
        cover.addEventListener("click", () => renderStageMedia(detail, safeIdx, true));
        stage.appendChild(cover);
      }

      const extBtn = document.createElement("button");
      extBtn.type = "button";
      extBtn.className = "ws-stage-ext-video";
      extBtn.textContent = tr("ws_watch_ext");
      extBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (api()) api().open_external_url(item.watch_url);
      });
      stage.appendChild(extBtn);
    } else {
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = detail.title || "";
      img.addEventListener("click", () => openLightbox(item.url));
      stage.appendChild(img);
    }

    if (media.length > 1) {
      const prev = document.createElement("button");
      prev.type = "button";
      prev.className = "ws-stage-nav prev";
      prev.textContent = "‹";
      prev.addEventListener("click", (ev) => {
        ev.stopPropagation();
        renderStageMedia(detail, safeIdx - 1, false);
        highlightActiveThumb();
      });

      const next = document.createElement("button");
      next.type = "button";
      next.className = "ws-stage-nav next";
      next.textContent = "›";
      next.addEventListener("click", (ev) => {
        ev.stopPropagation();
        renderStageMedia(detail, safeIdx + 1, false);
        highlightActiveThumb();
      });

      const counter = document.createElement("span");
      counter.className = "ws-stage-counter mono";
      counter.textContent = `${safeIdx + 1} / ${media.length}`;

      stage.append(prev, next, counter);
    }
  }

  function highlightActiveThumb() {
    document.querySelectorAll("#ws-thumbs-strip .ws-thumb-item").forEach((el, i) => {
      el.classList.toggle("active", i === state.wsMediaIdx);
    });
  }

  function updateDetailAddButton(detail) {
    const wid = String(detail.wid);
    const subBtn = $("ws-detail-btn-sub");
    const isSubbed = state.subscribedWids.has(wid);
    const isSubBusy = state.subscribingWids.has(wid);
    subBtn.disabled = isSubBusy;
    if (isSubBusy) {
      subBtn.className = "btn btn-neutral btn-subscribe-hero";
      subBtn.textContent = tr("ws_card_busy");
    } else if (isSubbed) {
      subBtn.className = "btn btn-neutral btn-subscribe-hero";
      subBtn.textContent = tr("ws_detail_subbed");
    } else {
      subBtn.className = "btn btn-success-soft btn-subscribe-hero";
      subBtn.textContent = tr("ws_detail_sub");
    }

    const btn = $("ws-detail-btn-add");
    const inList = isWidInLocalList(detail.wid);
    btn.className = inList ? "btn btn-success-soft" : "btn btn-primary";
    btn.textContent = tr(inList ? "ws_detail_added" : "ws_detail_add");
  }

  function requestWorkshopSubscribe(wids, unsubscribe = false) {
    if (!api()) return;
    const clean = (wids || []).map(String).filter((w) => /^\d+$/.test(w));
    if (!clean.length) return;
    clean.forEach((w) => state.subscribingWids.add(w));
    renderWorkshopGrid();
    if (state.wsDetail && $("modal-ws-detail").classList.contains("open")) {
      updateDetailAddButton(state.wsDetail);
    }
    const accId = state.activeAccountId || $("sel-account").value || "";
    api().subscribe_workshop(accId, clean, Boolean(unsubscribe));
  }

  function renderWorkshopDetailModal(detail) {
    state.wsDetail = detail;
    $("ws-detail-loading").classList.add("hidden");
    $("ws-detail-content").classList.remove("hidden");

    $("ws-detail-title").textContent = detail.title || detail.wid;
    $("ws-detail-wid-copy").textContent = `ID: ${detail.wid}`;

    // Gallery
    renderStageMedia(detail, state.wsMediaIdx, false);
    const strip = $("ws-thumbs-strip");
    strip.innerHTML = "";
    const media = detail.media || [];
    media.forEach((m, idx) => {
      const th = document.createElement("div");
      th.className = `ws-thumb-item${idx === state.wsMediaIdx ? " active" : ""}`;
      th.innerHTML = `<img src="${escapeHtml(m.thumb || m.url)}" loading="lazy" alt="" />${m.type === "video" ? '<div class="ws-thumb-play">▶</div>' : ""}`;
      th.addEventListener("click", () => {
        renderStageMedia(detail, idx, false);
        highlightActiveThumb();
      });
      strip.appendChild(th);
    });

    // Rating
    $("ws-detail-stars").innerHTML = renderStarsHtml(detail.star_rating);
    $("ws-detail-votes").textContent = detail.total_votes > 0
      ? tr("ws_votes_fmt", { n: formatNumber(detail.total_votes) })
      : (detail.ratings_text || tr("ws_not_rated"));

    // Action button
    updateDetailAddButton(detail);

    // Creator
    const av = $("ws-detail-avatar");
    const authorName = detail.author || detail.creator || "-";
    $("ws-detail-author").textContent = authorName;
    if (detail.author_avatar) {
      av.innerHTML = `<img src="${escapeHtml(detail.author_avatar)}" alt="" />`;
    } else {
      av.textContent = String(authorName).slice(0, 1).toUpperCase();
    }

    // Stats & Dates
    $("ws-stat-views").textContent = formatNumber(detail.views);
    $("ws-stat-subs").textContent = formatNumber(detail.subscriptions);
    $("ws-stat-favs").textContent = formatNumber(detail.favorited);
    $("ws-kv-size").textContent = formatSize(detail.size);
    $("ws-kv-created").textContent = formatDate(detail.time_created);
    $("ws-kv-updated").textContent = formatDate(detail.time_updated);

    // Clickable Tag Chips
    const tagsEl = $("ws-detail-tags");
    tagsEl.innerHTML = "";
    (detail.tags || []).forEach((t) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "ws-tag-chip";
      chip.textContent = translateTag(t);
      chip.addEventListener("click", () => {
        state.wsSelectedTags = new Set([t]);
        closeModal("modal-ws-detail");
        switchView("workshop");
        renderTagSidebar();
        fetchWorkshopBrowse(1);
      });
      tagsEl.appendChild(chip);
    });

    // Required items
    const reqBox = $("ws-detail-req-box");
    const reqList = $("ws-detail-req-list");
    const reqItems = detail.required_items || [];
    if (reqItems.length > 0) {
      reqBox.classList.remove("hidden");
      reqList.innerHTML = "";
      reqItems.forEach((ri) => {
        const row = document.createElement("div");
        row.className = "ws-req-item";
        row.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">• ${escapeHtml(ri.title)}</span><span class="mono" style="color:var(--text-muted);font-size:11px;">${escapeHtml(ri.wid)}</span>`;
        row.style.cursor = "pointer";
        row.addEventListener("click", () => openWorkshopDetail(ri.wid));
        reqList.appendChild(row);
      });
    } else {
      reqBox.classList.add("hidden");
    }

    // Description BBCode
    const descEl = $("ws-detail-desc");
    descEl.innerHTML = renderBBCode(detail.description);
    descEl.querySelectorAll("a[data-ext-url]").forEach((a) => {
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        if (api()) api().open_external_url(a.getAttribute("data-ext-url"));
      });
    });
    descEl.querySelectorAll("img").forEach((img) => {
      img.style.cursor = "zoom-in";
      img.addEventListener("click", () => openLightbox(img.src));
    });
  }

  async function addWorkshopItemsToList(itemsToAdd) {
    if (!api() || !itemsToAdd.length) return;
    const res = await api().add_manual_items(itemsToAdd);
    const existing = new Set(state.items.map((it) => String(it.wid)));
    for (const r of itemsToAdd) {
      const wid = String(r.wid);
      state.manualWids.add(wid);
      if (!existing.has(wid)) {
        state.items.unshift({
          wid,
          title: r.title || wid,
          size: r.size || 0,
          time_updated: r.time_updated || 0,
          status: "missing",
          reason: "未下载",
          local_source: "手动添加",
          subscribed: false,
          manual: true,
        });
        state.checkedWids.add(wid);
      }
    }
    renderTable();
    renderWorkshopGrid();
    const added = res ? res.added : itemsToAdd.length;
    const msg = tr("search_added", { n: added });
    appendLogs([`[完成] ${msg}`]);
    showToast(msg, "ok");
  }

  // =========================================================================
  // Client VPK & addonlist.txt Manager (Groups, Conflicts, Presets, A2S)
  // =========================================================================

  function applyClientScanPayload(res) {
    if (!res) return;
    if (!res.ok) {
      if (res.error_key) showToast(tr(res.error_key), "warn");
      state.cliItems = [];
      state.cliGroups = [];
      state.cliConflicts = { pair_count: 0, shown_count: 0, mod_conflict_count: 0, campaign_overlap_count: 0, addon_count: 0, pairs: [] };
      state.cliStats = { total: 0, campaigns: 0, campaign_groups: 0, mods: 0, enabled: 0, conflicts: 0, conflicted_addons: 0 };
      renderClientTable();
      return;
    }
    state.cliLoadedOnce = true;
    state.cliDirty = false;
    state.cliItems = Array.isArray(res.items) ? res.items : [];
    state.cliGroups = Array.isArray(res.groups) ? res.groups : [];
    state.cliConflicts = res.conflicts || { pair_count: 0, shown_count: 0, mod_conflict_count: 0, campaign_overlap_count: 0, addon_count: 0, pairs: [] };
    state.cliStats = res.stats || { total: 0, campaigns: 0, campaign_groups: 0, mods: 0, enabled: 0, conflicts: 0, conflicted_addons: 0 };

    const validKeys = new Set();
    state.cliGroups.forEach((g) => validKeys.add(`g:${g.key}`));
    state.cliItems.forEach((it) => validKeys.add(`v:${it.rel_key}`));
    state.cliCheckedKeys.forEach((k) => {
      if (!validKeys.has(k)) state.cliCheckedKeys.delete(k);
    });

    renderClientTable();
    if ($("modal-conflicts").classList.contains("open")) {
      renderConflictModal();
    }
  }

  async function refreshClientAddons(showNotice = false) {
    if (!api() || state.cliScanning) return;
    state.cliScanning = true;
    try {
      const res = await api().scan_client_addons();
      applyClientScanPayload(res);
      if (showNotice && res && res.ok) {
        showToast(
          tr("cli_applied_toast", {
            on: res.stats ? res.stats.enabled : 0,
            off: res.stats ? Math.max(0, res.stats.total - res.stats.enabled) : 0,
          }),
          "ok"
        );
      }
    } finally {
      state.cliScanning = false;
    }
  }

  function clampA2sInterval(val) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return 1;
    return Math.max(1, Math.min(60, n));
  }

  function persistClientPrefsNow() {
    if (!api()) return;
    api().save_client_prefs({
      server_addr: state.cliA2sAddr,
      keep_mods: state.cliKeepMods,
      auto_listen: state.cliA2sAuto,
      poll_interval_sec: state.cliA2sInterval,
      auto_reconnect: state.cliA2sReconnect,
      group_view: state.cliGroupView,
      sub_scope: state.subScope,
    });
  }

  function renderClientPresets(selectedId) {
    const sel = $("sel-client-preset");
    if (!sel) return;
    const prev = selectedId !== undefined ? selectedId : sel.value;
    sel.innerHTML = "";
    if (!state.cliPresets || !state.cliPresets.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = tr("cli_preset_empty");
      sel.appendChild(opt);
      return;
    }
    for (const p of state.cliPresets) {
      const opt = document.createElement("option");
      opt.value = p.id;
      const cnt = Array.isArray(p.enabled_keys) ? p.enabled_keys.length : 0;
      opt.textContent = `${p.name} (${cnt})`;
      if (p.id === prev) opt.selected = true;
      sel.appendChild(opt);
    }
  }

  function updateA2sStatusUI() {
    const pill = $("a2s-status-pill");
    const txt = $("a2s-status-text");
    const lblAuto = $("lbl-a2s-auto");
    const inpInterval = $("inp-a2s-interval");
    const lblReconnect = $("lbl-a2s-reconnect");
    const chkReconnect = $("chk-a2s-reconnect");
    if (!pill || !txt) return;
    let kind = state.cliA2sStatusKind;
    let text = "";
    if (kind === "err" && state.cliA2sLastErr) {
      text = tr("cli_a2s_fail", { err: state.cliA2sLastErr });
    } else if (state.cliA2sAuto) {
      kind = "listening";
      text = state.cliA2sLastMap
        ? tr("cli_a2s_listening", { map: state.cliA2sLastMap })
        : tr("cli_a2s_listening_wait");
    } else {
      kind = "idle";
      text = state.cliA2sLastMap
        ? tr("cli_a2s_idle_map", { map: state.cliA2sLastMap })
        : tr("cli_a2s_idle");
    }
    state.cliA2sStatusKind = kind;
    state.cliA2sStatusText = text;
    pill.className = `a2s-status-pill${kind !== "idle" ? ` ${kind}` : ""}`;
    txt.textContent = text;
    if (lblAuto) lblAuto.classList.toggle("active", state.cliA2sAuto);
    const chk = $("chk-a2s-auto");
    if (chk) chk.checked = state.cliA2sAuto;
    if (inpInterval) {
      if (document.activeElement !== inpInterval) {
        inpInterval.value = String(clampA2sInterval(state.cliA2sInterval));
      }
      inpInterval.title = tr("cli_a2s_interval_tip");
    }
    if (lblReconnect) {
      lblReconnect.classList.toggle("active", state.cliA2sReconnect);
      lblReconnect.title = tr("cli_a2s_reconnect_tip");
    }
    if (chkReconnect) chkReconnect.checked = state.cliA2sReconnect;
  }

  function stopA2sAutoTimer() {
    state.cliA2sTimerGen = (state.cliA2sTimerGen || 0) + 1;
    if (state.cliA2sTimer) {
      clearTimeout(state.cliA2sTimer);
      state.cliA2sTimer = null;
    }
  }

  function scheduleNextA2sTick(gen, delayMs) {
    if (!state.cliA2sAuto || gen !== state.cliA2sTimerGen) return;
    const wait = delayMs !== undefined ? delayMs : clampA2sInterval(state.cliA2sInterval) * 1000;
    state.cliA2sTimer = setTimeout(async () => {
      state.cliA2sTimer = null;
      if (!state.cliA2sAuto || gen !== state.cliA2sTimerGen) return;
      await runA2sSync(false, true);
      scheduleNextA2sTick(gen);
    }, wait);
  }

  function startA2sAutoTimer(immediate = false) {
    stopA2sAutoTimer();
    if (!state.cliA2sAuto) return;
    const gen = state.cliA2sTimerGen;
    state.cliA2sStatusKind = "listening";
    state.cliA2sLastErr = "";
    updateA2sStatusUI();
    scheduleNextA2sTick(gen, immediate ? 50 : clampA2sInterval(state.cliA2sInterval) * 1000);
  }

  async function runA2sSync(connectAfter = false, silent = false) {
    if (!api()) return;
    if (silent && (state.cliA2sBusy || !state.cliA2sAuto)) return;
    const addr = ($("inp-a2s-addr").value || "").trim();
    state.cliA2sAddr = addr;
    if (!addr) {
      if (!silent) showToast(tr("cli_a2s_fail", { err: "Empty address" }), "warn");
      return;
    }
    state.cliA2sBusy = true;
    try {
      const res = await api().sync_client_a2s(
        addr,
        state.cliKeepMods,
        Boolean(connectAfter),
        Boolean(silent),
        Boolean(state.cliA2sReconnect)
      );
      if (!res) return;
      if (silent && !state.cliA2sAuto) return;
      if (!res.ok) {
        const err = res.a2s_error || (res.error_key ? tr(res.error_key) : "Error");
        if (!silent) {
          state.cliA2sStatusKind = "err";
          state.cliA2sLastErr = err;
          updateA2sStatusUI();
          showToast(tr("cli_a2s_fail", { err }), "err");
        }
        return;
      }
      state.cliA2sLastErr = "";
      state.cliA2sLastMap = String(res.map_name || "");
      state.cliA2sStatusKind = state.cliA2sAuto ? "listening" : "idle";
      if (res.unchanged) {
        updateA2sStatusUI();
        return;
      }
      if (silent && res.addons_changed === false) {
        updateA2sStatusUI();
        return;
      }
      applyClientScanPayload(res);
      updateA2sStatusUI();
      const titles = (res.matched_titles || []).join(", ");
      const baseMsg = titles
        ? tr("cli_a2s_matched", { srv: res.server_name || addr, map: res.map_name || "", titles })
        : tr("cli_a2s_official", { srv: res.server_name || addr, map: res.map_name || "" });
      const tag = res.auto_reconnected
        ? tr("cli_a2s_reconnected_tag")
        : (res.hot_reloaded ? tr("cli_hot_reloaded_tag") : "");
      const msg = `${baseMsg}${tag}`;
      if (!silent || res.auto_reconnected || res.hot_reloaded || res.addons_changed) {
        showToast(msg, "ok");
      }
    } finally {
      state.cliA2sBusy = false;
    }
  }

  function hasActiveClientFilter() {
    return Boolean(
      state.cliFilterQuery.trim() ||
      state.cliFilterCat !== "all" ||
      state.cliFilterState !== "all"
    );
  }

  function updateClientViewModeUI() {
    $("btn-cli-grouped").classList.toggle("active", state.cliGroupView);
    $("btn-cli-flat").classList.toggle("active", !state.cliGroupView);
  }

  function renderClientStatsAndConflicts() {
    const st = state.cliStats || {};
    $("cli-stat-total").textContent = String(st.total || 0);
    $("cli-stat-groups").textContent = String(st.campaign_groups || 0);
    $("cli-stat-mods").textContent = String(st.mods || 0);
    $("cli-stat-enabled").textContent = String(st.enabled || 0);

    // Compute total & enabled disk footprint for hover tooltip
    let totalBytes = 0;
    let enabledBytes = 0;
    for (const it of state.cliItems) {
      const sz = Number(it.size || 0);
      totalBytes += sz;
      if (it.enabled) enabledBytes += sz;
    }
    const sizeTip = tr("cli_size_tip", { total: formatSize(totalBytes), enabled: formatSize(enabledBytes) });
    $("cli-chip-total").title = sizeTip;
    $("cli-chip-enabled").title = sizeTip;

    // Sync active highlight ring on clickable stat filter chips
    const noFlt = !hasActiveClientFilter();
    $("cli-chip-total").classList.toggle("active", noFlt);
    $("cli-chip-groups").classList.toggle("active", state.cliFilterCat === "campaign");
    $("cli-chip-mods").classList.toggle("active", state.cliFilterCat === "all_mods");
    $("cli-chip-enabled").classList.toggle("active", state.cliFilterState === "enabled");
    $("cli-stat-sel-pill").classList.toggle("active", state.cliFilterState === "checked");

    const c = state.cliConflicts || {};
    const pairs = Number(c.pair_count || 0);
    const modPairs = Number(c.mod_conflict_count || 0);
    const chip = $("btn-client-conflicts");
    const txt = $("cli-stat-conflicts-text");
    if (pairs > 0) {
      chip.className = `stat-chip conflict-chip ${modPairs > 0 ? "danger" : "warn"}`;
      txt.textContent = tr("cli_conflict_badge", { n: pairs });
    } else {
      chip.className = "stat-chip conflict-chip ok";
      txt.textContent = tr("cli_no_conflict");
    }
  }

  function makeClientStatusBadge(mode) {
    const sp = document.createElement("span");
    if (mode === "on") {
      sp.className = "badge-status ok";
      sp.textContent = tr("cli_st_on");
    } else if (mode === "partial") {
      sp.className = "badge-status update";
      sp.textContent = tr("cli_st_partial");
    } else {
      sp.className = "badge-status missing";
      sp.textContent = tr("cli_st_off");
    }
    return sp;
  }

  function makeChkBoxEl(checked) {
    const box = document.createElement("span");
    box.className = `chk-box${checked ? " on" : ""}`;
    box.innerHTML = checked
      ? '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 6.5 4.8 9.2 10 3.2"></polyline></svg>'
      : "";
    return box;
  }

  function updateClientSelectionUI() {
    const cnt = state.cliCheckedKeys.size;
    const pill = $("cli-stat-sel-pill");
    const cntEl = $("cli-stat-checked");
    if (cntEl) cntEl.textContent = String(cnt);
    if (pill) pill.classList.toggle("hidden", cnt === 0);

    const btnEn = $("btn-cli-enable-sel");
    const btnDis = $("btn-cli-disable-sel");
    if (btnEn) {
      btnEn.disabled = cnt === 0;
      btnEn.textContent = cnt > 0 ? `${tr("cli_enable_sel")} (${cnt})` : tr("cli_enable_sel");
    }
    if (btnDis) {
      btnDis.disabled = cnt === 0;
      btnDis.textContent = cnt > 0 ? `${tr("cli_disable_sel")} (${cnt})` : tr("cli_disable_sel");
    }

    const allChk = $("cli-chk-all");
    if (allChk) {
      const vis = state.cliVisibleCheckKeys || [];
      const allSelected = vis.length > 0 && vis.every((k) => state.cliCheckedKeys.has(k));
      allChk.className = `chk-box${allSelected ? " on" : ""}`;
      allChk.innerHTML = allSelected
        ? '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 6.5 4.8 9.2 10 3.2"></polyline></svg>'
        : "";
    }
  }

  function toggleClientRowCheck(ck, shiftKey) {
    const vis = state.cliVisibleCheckKeys || [];
    const idx = vis.indexOf(ck);
    if (shiftKey && state.cliLastCheckIdx >= 0 && idx >= 0) {
      const targetChecked = !state.cliCheckedKeys.has(ck);
      const lo = Math.min(state.cliLastCheckIdx, idx);
      const hi = Math.max(state.cliLastCheckIdx, idx);
      for (let i = lo; i <= hi; i++) {
        if (targetChecked) state.cliCheckedKeys.add(vis[i]);
        else state.cliCheckedKeys.delete(vis[i]);
      }
    } else {
      if (state.cliCheckedKeys.has(ck)) state.cliCheckedKeys.delete(ck);
      else state.cliCheckedKeys.add(ck);
    }
    if (idx >= 0) state.cliLastCheckIdx = idx;
    renderClientTable();
  }

  async function applyClientSelectionEnabled(enabled) {
    if (!api()) return;
    if (!state.cliCheckedKeys.size) {
      showToast(tr("cli_select_first"), "warn");
      return;
    }
    const groupsByKey = new Map();
    for (const g of state.cliGroups) groupsByKey.set(g.key, g);

    const updates = {};
    state.cliCheckedKeys.forEach((ck) => {
      if (ck.startsWith("g:")) {
        const g = groupsByKey.get(ck.slice(2));
        if (g && Array.isArray(g.rel_keys)) {
          g.rel_keys.forEach((rk) => {
            updates[rk] = Boolean(enabled);
          });
        }
      } else if (ck.startsWith("v:")) {
        updates[ck.slice(2)] = Boolean(enabled);
      }
    });

    if (!Object.keys(updates).length) return;
    const res = await api().set_client_addon_states(updates);
    applyClientScanPayload(res);
    if (res && res.ok) {
      showToast(tr("cli_applied_toast", { on: res.applied_enabled, off: res.applied_disabled }), "ok");
    }
  }

  function renderClientTable() {
    const tbody = $("cli-tbody");
    const empty = $("cli-empty-state");
    if (!tbody || !empty) return;
    tbody.innerHTML = "";
    renderClientStatsAndConflicts();
    updateClientViewModeUI();

    const q = state.cliFilterQuery.trim().toLowerCase();
    const catFlt = state.cliFilterCat;
    const stFlt = state.cliFilterState;
    const activeFilter = hasActiveClientFilter();

    $("btn-clear-cli-filter").classList.toggle("hidden", !q);
    $("btn-reset-cli-filter").classList.toggle("hidden", !activeFilter);

    // Build rows according to Grouped View vs Flat View
    const itemsByRel = new Map();
    for (const it of state.cliItems) itemsByRel.set(it.rel_key, it);

    const displayUnits = [];
    if (state.cliGroupView) {
      const groupedRels = new Set();
      for (const g of state.cliGroups) {
        const members = (g.rel_keys || []).map((rk) => itemsByRel.get(rk)).filter(Boolean);
        members.forEach((m) => groupedRels.add(m.rel_key));
        const totalConflicts = members.reduce((acc, m) => acc + Number(m.conflict_count || 0), 0);
        const anyConflict = members.some((m) => Number(m.conflict_count || 0) > 0);
        const anyEnabled = members.some((m) => Boolean(m.enabled));
        const allEnabled = members.length > 0 && members.every((m) => Boolean(m.enabled));
        const groupWids = Array.from(new Set(members.map((m) => String(m.wid || "").trim()).filter(Boolean)));
        displayUnits.push({
          kind: "group",
          checkKey: `g:${g.key}`,
          group: g,
          members,
          wids: groupWids,
          primaryWid: groupWids[0] || "",
          category: "campaign",
          title: g.title,
          maps: g.maps || [],
          size: g.total_size || 0,
          enabled: allEnabled,
          partial: anyEnabled && !allEnabled,
          anyEnabled,
          conflictCount: totalConflicts,
          anyConflict,
          haystack: `${g.title} ${g.mission_name || ""} ${(g.maps || []).join(" ")} ${members.map((m) => `${m.title} ${m.wid} ${m.filename} ${m.author}`).join(" ")}`.toLowerCase(),
        });
      }
      for (const it of state.cliItems) {
        if (groupedRels.has(it.rel_key)) continue;
        const w = String(it.wid || "").trim();
        displayUnits.push({
          kind: "vpk",
          checkKey: `v:${it.rel_key}`,
          item: it,
          wids: w ? [w] : [],
          primaryWid: w,
          category: it.category || "mod",
          title: it.title,
          maps: it.maps || [],
          size: it.size || 0,
          enabled: Boolean(it.enabled),
          partial: false,
          anyEnabled: Boolean(it.enabled),
          conflictCount: Number(it.conflict_count || 0),
          anyConflict: Number(it.conflict_count || 0) > 0,
          haystack: `${it.title} ${it.addon_title || ""} ${it.wid || ""} ${it.filename || ""} ${it.author || ""} ${(it.maps || []).join(" ")}`.toLowerCase(),
        });
      }
    } else {
      for (const it of state.cliItems) {
        const w = String(it.wid || "").trim();
        displayUnits.push({
          kind: "vpk",
          checkKey: `v:${it.rel_key}`,
          item: it,
          wids: w ? [w] : [],
          primaryWid: w,
          category: it.category || "mod",
          title: it.title,
          maps: it.maps || [],
          size: it.size || 0,
          enabled: Boolean(it.enabled),
          partial: false,
          anyEnabled: Boolean(it.enabled),
          conflictCount: Number(it.conflict_count || 0),
          anyConflict: Number(it.conflict_count || 0) > 0,
          haystack: `${it.title} ${it.group_title || ""} ${it.addon_title || ""} ${it.wid || ""} ${it.filename || ""} ${it.author || ""} ${(it.maps || []).join(" ")}`.toLowerCase(),
        });
      }
    }

    const filtered = displayUnits.filter((u) => {
      if (catFlt === "all_mods") {
        if (u.category === "campaign") return false;
      } else if (catFlt !== "all" && u.category !== catFlt) {
        return false;
      }
      if (stFlt === "enabled" && !u.anyEnabled) return false;
      if (stFlt === "disabled" && u.enabled) return false;
      if (stFlt === "checked" && !state.cliCheckedKeys.has(u.checkKey)) return false;
      if (stFlt === "conflict" && !u.anyConflict) return false;
      if (q && !u.haystack.includes(q)) return false;
      return true;
    });

    // Apply column sort when user clicked a Client table header
    if (state.cliSortCol) {
      const dir = state.cliSortDesc ? -1 : 1;
      const catRank = { campaign: 0, weapon: 1, survivor: 2, sound: 3, ui: 4, mod: 5 };
      const stRank = (u) => (u.enabled ? 0 : (u.partial ? 1 : 2));
      if (state.cliSortCol === "idx") {
        if (state.cliSortDesc) filtered.reverse();
      } else if (state.cliSortCol === "state") {
        filtered.sort((a, b) => (stRank(a) - stRank(b)) * dir || a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
      } else if (state.cliSortCol === "wid") {
        filtered.sort((a, b) => {
          const na = Number(a.primaryWid || 0);
          const nb = Number(b.primaryWid || 0);
          if (na !== nb) return (na - nb) * dir;
          return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
        });
      } else if (state.cliSortCol === "cat") {
        filtered.sort((a, b) => ((catRank[a.category] ?? 9) - (catRank[b.category] ?? 9)) * dir || a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
      } else if (state.cliSortCol === "title") {
        filtered.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }) * dir);
      } else if (state.cliSortCol === "size") {
        filtered.sort((a, b) => ((Number(a.size) || 0) - (Number(b.size) || 0)) * dir);
      }
    }

    ["idx", "state", "wid", "cat", "title", "size"].forEach((col) => {
      const ind = $(`cli-sort-${col}`);
      if (ind) ind.textContent = state.cliSortCol === col ? (state.cliSortDesc ? "↓" : "↑") : "";
    });

    state.cliVisibleCheckKeys = filtered.map((u) => u.checkKey);

    const matchHint = $("cli-filter-count");
    if (activeFilter && displayUnits.length > 0) {
      matchHint.textContent = tr("flt_match_fmt", { m: filtered.length, t: displayUnits.length });
      matchHint.classList.remove("hidden");
    } else {
      matchHint.classList.add("hidden");
    }

    if (!filtered.length) {
      empty.classList.remove("hidden");
      $("cli-empty-title").textContent = tr(activeFilter && displayUnits.length ? "cli_flt_empty_title" : "cli_empty_title");
      $("cli-empty-desc").textContent = tr(activeFilter && displayUnits.length ? "cli_flt_empty_desc" : "cli_empty_desc");
      updateClientSelectionUI();
      return;
    }
    empty.classList.add("hidden");

    const frag = document.createDocumentFragment();
    filtered.forEach((u, rowIndex) => {
      const isChecked = state.cliCheckedKeys.has(u.checkKey);
      const trEl = document.createElement("tr");
      trEl.className = `${isChecked ? "checked " : ""}${u.anyEnabled ? "" : "cli-row-off"}`.trim();

      const doToggleUnit = async () => {
        if (!api()) return;
        if (u.kind === "group") {
          const targetOn = !u.enabled;
          const res = await api().toggle_client_group(u.group.key, targetOn);
          applyClientScanPayload(res);
        } else {
          const targetOn = !u.item.enabled;
          const res = await api().set_client_addon_states({ [u.item.rel_key]: targetOn });
          applyClientScanPayload(res);
        }
      };

      trEl.addEventListener("click", (ev) => {
        if (ev.target.closest("button")) return;
        toggleClientRowCheck(u.checkKey, ev.shiftKey);
      });

      trEl.addEventListener("dblclick", (ev) => {
        if (ev.target.closest("button")) return;
        doToggleUnit();
      });

      // Col 1: Index (#)
      const tdIdx = document.createElement("td");
      tdIdx.className = "col-center col-idx-cell mono";
      tdIdx.textContent = String(rowIndex + 1);

      // Col 2: Select Checkbox
      const tdChk = document.createElement("td");
      tdChk.className = "col-center";
      tdChk.appendChild(makeChkBoxEl(isChecked));

      // Col 3: Workshop ID (clean single ID like Server table; full list in tooltip & expanded rows)
      const tdWid = document.createElement("td");
      tdWid.className = "col-center col-wid-cell mono";
      if (u.primaryWid) {
        tdWid.textContent = u.primaryWid;
        tdWid.title = u.wids && u.wids.length > 1 ? u.wids.join(", ") : u.primaryWid;
        attachCellCopy(tdWid, u.primaryWid, tr("copy_wid_tip"), true);
      } else {
        tdWid.textContent = "—";
        tdWid.style.color = "var(--text-muted)";
      }

      // Col 4: Category badge
      const tdCat = document.createElement("td");
      tdCat.className = "col-center";
      const catBadge = document.createElement("span");
      catBadge.className = `badge-cat ${u.category}`;
      catBadge.textContent = translateCategory(u.category);
      tdCat.appendChild(catBadge);

      // Col 8 (appended at end): Pure Status Badge (已启用 / 部分启用 / 已禁用)
      const tdStatus = document.createElement("td");
      tdStatus.className = "col-center";
      const stMode = u.enabled ? "on" : (u.partial ? "partial" : "off");
      tdStatus.appendChild(makeClientStatusBadge(stMode));

      // Col 5: Title + Multi-part Group Expander + Hover "Solo" Button
      const tdTitle = document.createElement("td");
      const wrap = document.createElement("div");
      wrap.className = "cli-title-wrap";
      const titleSpan = document.createElement("span");
      titleSpan.className = "cli-title-text";
      titleSpan.textContent = u.title;
      titleSpan.title = u.title;
      wrap.appendChild(titleSpan);

      if (u.kind === "group" && u.members.length > 1) {
        const isExp = state.cliExpandedGroups.has(u.group.key);
        const expBtn = document.createElement("button");
        expBtn.type = "button";
        expBtn.className = "group-expand-btn";
        expBtn.textContent = `${tr("cli_parts_fmt", { n: u.members.length })} ${isExp ? "▾" : "▸"}`;
        expBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (state.cliExpandedGroups.has(u.group.key)) state.cliExpandedGroups.delete(u.group.key);
          else state.cliExpandedGroups.add(u.group.key);
          renderClientTable();
        });
        wrap.appendChild(expBtn);
      } else if (u.kind === "vpk" && u.item.group_size > 1 && u.item.group_title) {
        const tag = document.createElement("span");
        tag.className = "badge-source";
        tag.textContent = u.item.group_title;
        tag.title = u.item.group_title;
        wrap.appendChild(tag);
      }

      const rowActions = document.createElement("span");
      rowActions.className = "cli-row-actions";

      if (u.category === "campaign") {
        const soloBtn = document.createElement("button");
        soloBtn.type = "button";
        soloBtn.className = "cli-solo-btn";
        soloBtn.textContent = tr("cli_solo_btn");
        soloBtn.title = tr("cli_solo_tip");
        soloBtn.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          if (!api()) return;
          const relKeys = u.kind === "vpk" ? [u.item.rel_key] : [];
          const grpKeys = u.kind === "group" ? [u.group.key] : [];
          const res = await api().enable_only_client_campaigns(relKeys, grpKeys, state.cliKeepMods);
          applyClientScanPayload(res);
          if (res && res.ok) {
            showToast(tr("cli_applied_toast", { on: res.applied_enabled, off: res.applied_disabled }), "ok");
          }
        });
        rowActions.appendChild(soloBtn);
      }

      const primaryWid = u.kind === "vpk"
        ? (u.item.wid || "")
        : ((u.members.find((m) => m.wid) || {}).wid || "");
      if (primaryWid) {
        const detBtn = document.createElement("button");
        detBtn.type = "button";
        detBtn.className = "cli-detail-btn";
        detBtn.textContent = tr("cli_detail_btn");
        detBtn.title = tr("cli_detail_tip");
        detBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openWorkshopDetail(primaryWid);
        });
        rowActions.appendChild(detBtn);
      }

      if (u.title) {
        tdTitle.dataset.copyText = u.title;
        rowActions.appendChild(makeCellCopyBtn(u.title, tr("copy_title_tip"), false));
      }

      if (rowActions.childNodes.length > 0) {
        wrap.appendChild(rowActions);
      }
      tdTitle.appendChild(wrap);

      // Col 6: Maps / Filename + Conflict Pill
      const tdMaps = document.createElement("td");
      const mWrap = document.createElement("div");
      mWrap.className = "cli-maps-cell";
      const mText = document.createElement("span");
      mText.className = "cli-maps-text mono";
      let mapsCopyVal = "";
      let mapsCopyTip = "";
      if (u.maps.length > 0) {
        appendMapTokens(mText, u.maps, 6);
        mapsCopyVal = u.maps.join(", ");
        mapsCopyTip = tr("copy_maps_tip");
      } else if (u.kind === "vpk") {
        const info = u.item.rel_key || u.item.filename;
        mText.textContent = info;
        mText.title = info;
        mapsCopyVal = info;
        mapsCopyTip = tr("copy_file_tip");
      } else {
        mText.textContent = u.group.mission_name || "";
        mapsCopyVal = u.group.mission_name || "";
        mapsCopyTip = tr("copy_maps_tip");
      }
      mWrap.appendChild(mText);

      if (u.anyConflict) {
        const cTag = document.createElement("button");
        cTag.type = "button";
        cTag.className = "conflict-inline-tag";
        const firstConflictKey = u.kind === "group"
          ? ((u.members.find((m) => m.conflict_count > 0) || {}).rel_key || "")
          : u.item.rel_key;
        const cPartners = u.kind === "group"
          ? u.members.reduce((acc, m) => acc + Number(m.conflicts_with_total || 0), 0)
          : Number(u.item.conflicts_with_total || 1);
        cTag.textContent = tr("conflict_item_badge", { n: cPartners || 1 });
        cTag.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openConflictModal(firstConflictKey);
        });
        mWrap.appendChild(cTag);
      }
      tdMaps.appendChild(mWrap);
      if (mapsCopyVal) {
        attachCellCopy(tdMaps, mapsCopyVal, mapsCopyTip, true);
      }

      // Col 7: Size
      const tdSize = document.createElement("td");
      tdSize.className = "col-right col-size-cell mono";
      tdSize.textContent = formatSize(u.size);

      trEl.append(tdIdx, tdChk, tdWid, tdCat, tdTitle, tdMaps, tdSize, tdStatus);
      frag.appendChild(trEl);

      // Render expanded member VPK rows inside multi-part campaign
      if (u.kind === "group" && u.members.length > 1 && state.cliExpandedGroups.has(u.group.key)) {
        for (const m of u.members) {
          const childKey = `v:${m.rel_key}`;
          const childChecked = state.cliCheckedKeys.has(childKey);
          const ctr = document.createElement("tr");
          ctr.className = `child-vpk-row${childChecked ? " checked" : ""}${m.enabled ? "" : " cli-row-off"}`;

          ctr.addEventListener("click", (ev) => {
            if (ev.target.closest("button")) return;
            if (state.cliCheckedKeys.has(childKey)) state.cliCheckedKeys.delete(childKey);
            else state.cliCheckedKeys.add(childKey);
            renderClientTable();
          });

          ctr.addEventListener("dblclick", async (ev) => {
            if (ev.target.closest("button") || !api()) return;
            const res = await api().set_client_addon_states({ [m.rel_key]: !m.enabled });
            applyClientScanPayload(res);
          });

          const cIdx = document.createElement("td");
          const cChk = document.createElement("td");
          cChk.className = "col-center";
          cChk.appendChild(makeChkBoxEl(childChecked));

          const cStatus = document.createElement("td");
          cStatus.className = "col-center";
          cStatus.appendChild(makeClientStatusBadge(m.enabled ? "on" : "off"));

          const cWid = document.createElement("td");
          cWid.className = "col-center col-wid-cell mono";
          if (m.wid) {
            cWid.textContent = String(m.wid);
            cWid.title = String(m.wid);
            attachCellCopy(cWid, String(m.wid), tr("copy_wid_tip"), true);
          } else {
            cWid.textContent = "—";
            cWid.style.color = "var(--text-muted)";
          }

          const cCat = document.createElement("td");
          cCat.className = "col-center";
          const srcPill = document.createElement("span");
          srcPill.className = "badge-source mono";
          srcPill.textContent = "VPK";
          cCat.appendChild(srcPill);

          const cTitle = document.createElement("td");
          const cWrap = document.createElement("div");
          cWrap.className = "cli-title-wrap";
          cWrap.innerHTML = `<div class="child-indent"><span style="color:var(--text-muted);">↳</span><span class="cli-title-text" title="${escapeHtml(m.title)}">${escapeHtml(m.title)}</span></div>`;
          const cAct = document.createElement("span");
          cAct.className = "cli-row-actions";
          if (m.wid) {
            const cDet = document.createElement("button");
            cDet.type = "button";
            cDet.className = "cli-detail-btn";
            cDet.textContent = tr("cli_detail_btn");
            cDet.title = tr("cli_detail_tip");
            cDet.addEventListener("click", (ev) => {
              ev.stopPropagation();
              openWorkshopDetail(m.wid);
            });
            cAct.appendChild(cDet);
          }
          if (m.title) {
            cTitle.dataset.copyText = m.title;
            cAct.appendChild(makeCellCopyBtn(m.title, tr("copy_title_tip"), false));
          }
          if (cAct.childNodes.length > 0) {
            cWrap.appendChild(cAct);
          }
          cTitle.appendChild(cWrap);

          const cMaps = document.createElement("td");
          const cmWrap = document.createElement("div");
          cmWrap.className = "cli-maps-cell";
          const cmText = document.createElement("span");
          cmText.className = "cli-maps-text mono";
          let cmCopyVal = "";
          let cmCopyTip = "";
          if (m.maps.length) {
            appendMapTokens(cmText, m.maps, 8);
            cmCopyVal = m.maps.join(", ");
            cmCopyTip = tr("copy_maps_tip");
          } else {
            cmText.textContent = m.rel_key;
            cmText.title = m.rel_key;
            cmCopyVal = m.rel_key;
            cmCopyTip = tr("copy_file_tip");
          }
          cmWrap.appendChild(cmText);
          if (m.conflict_count > 0) {
            const ct = document.createElement("button");
            ct.type = "button";
            ct.className = "conflict-inline-tag";
            ct.textContent = tr("conflict_item_badge", { n: m.conflicts_with_total || 1 });
            ct.addEventListener("click", (ev) => {
              ev.stopPropagation();
              openConflictModal(m.rel_key);
            });
            cmWrap.appendChild(ct);
          }
          cMaps.appendChild(cmWrap);
          if (cmCopyVal) {
            attachCellCopy(cMaps, cmCopyVal, cmCopyTip, true);
          }

          const cSize = document.createElement("td");
          cSize.className = "col-right col-size-cell mono";
          cSize.textContent = formatSize(m.size);

          ctr.append(cIdx, cChk, cWid, cCat, cTitle, cMaps, cSize, cStatus);
          frag.appendChild(ctr);
        }
      }
    });
    tbody.appendChild(frag);
    updateClientSelectionUI();
  }

  // =========================================================================
  // Adaptive & Manual Draggable Table Column Resizer (with Double-Click AutoFit)
  // =========================================================================

  let lastColResizeTime = 0;
  let _measureCtx = null;

  function measureIntrinsicCellWidth(el) {
    if (!el) return 0;
    if (!_measureCtx) {
      const cv = document.createElement("canvas");
      _measureCtx = cv.getContext("2d");
    }
    const cs = window.getComputedStyle(el);
    _measureCtx.font = cs.font || `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    return _measureCtx.measureText((el.textContent || "").trim()).width;
  }

  function initResizableTable(tableId) {
    const table = $(tableId);
    if (!table) return;
    const cols = Array.from(table.querySelectorAll("colgroup col"));
    const ths = Array.from(table.querySelectorAll("thead th"));
    if (cols.length !== ths.length || cols.length < 2) return;

    const storageKey = `l4d2_col_widths_${tableId}`;
    const flexIdx = cols.findIndex((c) => c.getAttribute("data-flex") === "1");

    // Restore saved widths safely (never lock the flexible column so it stays responsive)
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
      if (saved && typeof saved === "object") {
        cols.forEach((col, i) => {
          if (i === flexIdx) return;
          const k = col.getAttribute("data-col-key");
          const w = Number(saved[k]);
          const minW = Number(col.getAttribute("data-min-w") || 48);
          if (k && Number.isFinite(w) && w >= minW && w <= 760) {
            col.style.width = `${Math.round(w)}px`;
          }
        });
      }
    } catch (_err) {
      // Ignore storage errors
    }

    const persistWidths = () => {
      try {
        const out = {};
        cols.forEach((col, i) => {
          if (i === flexIdx) return;
          const k = col.getAttribute("data-col-key");
          if (k && col.style.width && col.style.width.endsWith("px")) {
            out[k] = parseInt(col.style.width, 10);
          }
        });
        localStorage.setItem(storageKey, JSON.stringify(out));
      } catch (_err) {
        // Ignore storage errors
      }
    };

    const getMaxAllowedWidth = (targetIdx) => {
      const tableW = table.getBoundingClientRect().width || 960;
      let otherFixed = 0;
      cols.forEach((c, i) => {
        if (i === targetIdx) return;
        if (i === flexIdx) {
          otherFixed += Number(c.getAttribute("data-min-w") || 140);
        } else {
          otherFixed += ths[i].getBoundingClientRect().width || Number(c.getAttribute("data-min-w") || 48);
        }
      });
      return Math.max(Number(cols[targetIdx].getAttribute("data-min-w") || 48), Math.floor(tableW - otherFixed));
    };

    const autoFitColumn = (idx) => {
      const targetIdx = idx === flexIdx ? idx + 1 : idx;
      if (targetIdx >= cols.length) return;
      const col = cols[targetIdx];
      const th = ths[targetIdx];
      const minW = Number(col.getAttribute("data-min-w") || 44);

      // Measure header intrinsic width cleanly (never use current stretched th.scrollWidth!)
      const thLabel = th.querySelector("span:not(.col-resizer)");
      let maxW = thLabel ? Math.ceil(measureIntrinsicCellWidth(thLabel)) + 30 : minW;

      const rows = table.querySelectorAll("tbody tr");
      const sampleLimit = Math.min(rows.length, 200);
      for (let r = 0; r < sampleLimit; r++) {
        const cell = rows[r].children[targetIdx];
        if (!cell) continue;
        const textEl = cell.querySelector(".cli-title-text, .cli-maps-text, .badge-status, .badge-cat, .badge-source") || cell;
        let w = Math.ceil(measureIntrinsicCellWidth(textEl)) + 26;
        if (cell.querySelector(".group-expand-btn")) w += 76;
        if (cell.querySelector(".cli-solo-btn")) w += 64;
        if (cell.querySelector(".conflict-inline-tag")) w += 74;
        if (cell.querySelector(".child-indent")) w += 26;
        if (w > maxW) maxW = w;
      }

      const maxAllowed = Math.min(620, getMaxAllowedWidth(targetIdx));
      const clamped = Math.max(minW, Math.min(maxAllowed, maxW));
      col.style.width = `${clamped}px`;
      persistWidths();
    };

    ths.forEach((th, idx) => {
      if (idx === ths.length - 1) return;
      const handle = document.createElement("span");
      handle.className = "col-resizer";
      handle.title = "Drag to resize · Double-click to auto-fit";

      handle.addEventListener("click", (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
      });

      handle.addEventListener("dblclick", (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        lastColResizeTime = Date.now();
        autoFitColumn(idx);
      });

      handle.addEventListener("mousedown", (ev) => {
        if (ev.button !== 0) return;
        ev.stopPropagation();
        ev.preventDefault();

        const startX = ev.clientX;
        const isFlexCol = idx === flexIdx;
        const targetIdx = isFlexCol ? idx + 1 : idx;
        const col = cols[targetIdx];
        const startW = ths[targetIdx].getBoundingClientRect().width;
        const minW = Number(col.getAttribute("data-min-w") || 44);
        const maxW = Math.min(720, getMaxAllowedWidth(targetIdx));

        col.style.width = `${Math.round(startW)}px`;
        handle.classList.add("active");
        document.body.classList.add("col-resizing");

        const onMove = (mev) => {
          const delta = mev.clientX - startX;
          const raw = Math.round(startW + (isFlexCol ? -delta : delta));
          const nextW = Math.max(minW, Math.min(maxW, raw));
          col.style.width = `${nextW}px`;
        };

        const onUp = () => {
          lastColResizeTime = Date.now();
          handle.classList.remove("active");
          document.body.classList.remove("col-resizing");
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
          persistWidths();
        };

        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      });

      th.appendChild(handle);
    });
  }

  function openConflictModal(filterRelKey = "") {
    state.conflictModalFilterKey = filterRelKey || "";
    const c = state.cliConflicts || {};
    if (!filterRelKey && Number(c.mod_conflict_count || 0) > 0) {
      state.conflictModalTab = "mod_conflict";
    } else {
      state.conflictModalTab = "all";
    }
    renderConflictModal();
    openModal("modal-conflicts");
  }

  function renderConflictModal() {
    const c = state.cliConflicts || {};
    const allPairs = Array.isArray(c.pairs) ? c.pairs : [];
    const totalPairs = Number(c.pair_count || 0);
    const campPairs = Number(c.campaign_overlap_count || 0);
    const addonCnt = Number(c.addon_count || 0);

    $("conflict-modal-badge").textContent = String(totalPairs);

    const tipBar = $("conflict-camp-tip");
    if (campPairs > 0) {
      $("conflict-camp-tip-text").textContent = tr("conflict_camp_tip_fmt", { n: campPairs });
      tipBar.classList.remove("hidden");
    } else {
      tipBar.classList.add("hidden");
    }

    document.querySelectorAll("[data-conflict-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-conflict-tab") === state.conflictModalTab);
    });

    let pairs = allPairs;
    if (state.conflictModalFilterKey) {
      const fk = state.conflictModalFilterKey;
      pairs = pairs.filter((p) => p.a_key === fk || p.b_key === fk);
    }
    if (state.conflictModalTab !== "all") {
      pairs = pairs.filter((p) => p.kind === state.conflictModalTab);
    }

    $("conflict-shown-hint").textContent = totalPairs > 0
      ? tr("conflict_shown_fmt", { s: pairs.length, t: totalPairs, a: addonCnt })
      : "";

    const listEl = $("conflict-list");
    listEl.innerHTML = "";
    if (!pairs.length) {
      listEl.innerHTML = `<div class="conflict-empty">${escapeHtml(tr("conflict_none_msg"))}</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const p of pairs) {
      const card = document.createElement("div");
      card.className = `conflict-card ${p.kind || ""}`;

      const kindLabel = p.kind === "mod_conflict" ? tr("conflict_kind_mod") : tr("conflict_kind_camp");
      const kindCls = p.kind === "mod_conflict" ? "conflict-inline-tag" : "stat-chip warn";
      const filesHtml = (p.sample_files || []).map((f) => escapeHtml(f)).join("<br/>") +
        (p.overlap_count > (p.sample_files || []).length ? `<br/>... (+${p.overlap_count - p.sample_files.length})` : "");

      card.innerHTML = `
        <div class="conflict-card-head">
          <div class="conflict-pair-names">
            <span class="${kindCls}" style="cursor:default;">${escapeHtml(kindLabel)}</span>
            <span class="badge-cat ${escapeHtml(p.a_category || "mod")}">${escapeHtml(translateCategory(p.a_category))}</span>
            <span>${escapeHtml(p.a_title)}</span>
            <span style="color:var(--text-muted);">⇄</span>
            <span class="badge-cat ${escapeHtml(p.b_category || "mod")}">${escapeHtml(translateCategory(p.b_category))}</span>
            <span>${escapeHtml(p.b_title)}</span>
          </div>
          <div class="btn-group">
            <span class="stat-chip mono">${escapeHtml(tr("conflict_files_fmt", { n: p.overlap_count }))}</span>
            <button type="button" class="btn btn-sm btn-danger-soft" data-dis-key="${escapeHtml(p.a_key)}" title="${escapeHtml(p.a_title)}">${escapeHtml(tr("conflict_disable_btn"))} A</button>
            <button type="button" class="btn btn-sm btn-danger-soft" data-dis-key="${escapeHtml(p.b_key)}" title="${escapeHtml(p.b_title)}">${escapeHtml(tr("conflict_disable_btn"))} B</button>
          </div>
        </div>
        <div class="conflict-files-box mono">${filesHtml}</div>
      `;

      card.querySelectorAll("[data-dis-key]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!api()) return;
          const rk = btn.getAttribute("data-dis-key");
          const res = await api().set_client_addon_states({ [rk]: false });
          applyClientScanPayload(res);
        });
      });

      frag.appendChild(card);
    }
    listEl.appendChild(frag);
  }

  // =========================================================================
  // Terminal Log Stream with Soft Semantic Highlighting
  // =========================================================================

  function classifyLogLine(line) {
    const t = line.trim();
    if (!t) return "log-info";
    if (t.startsWith("> ")) return "log-cmd";
    if (/^下载通道:|^Download engine:/i.test(t)) return "log-info";
    if (/\[(错误|异常|ERR|ERROR|权限不足)\]|失败|failed/i.test(t)) return "log-err";
    if (/\[(警告|WARN|已中止|STOPPED)\]|可更新|有更新/i.test(t)) return "log-warn";
    if (/\[(完成|DONE|插件|账号)\]|成功|已最新|OK\b/i.test(t)) return "log-ok";
    return "log-info";
  }

  function clampDownloadThreads(val) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return 8;
    return Math.max(1, Math.min(16, n));
  }

  function updateDownloadPrefsUI() {
    const sel = $("sel-dl-mode");
    const inp = $("inp-dl-threads");
    const pill = $("dl-pref-pill");
    if (sel) {
      sel.value = state.dlMode === "steamcmd" ? "steamcmd" : "http";
      sel.title = tr("dl_mode_tip");
    }
    if (inp) {
      if (document.activeElement !== inp) {
        inp.value = String(clampDownloadThreads(state.dlThreads));
      }
      inp.title = tr("dl_threads_tip");
    }
    if (pill) {
      pill.title = tr("dl_mode_tip");
    }
  }

  async function persistDownloadPrefsNow() {
    const sel = $("sel-dl-mode");
    const inp = $("inp-dl-threads");
    if (sel) state.dlMode = sel.value === "steamcmd" ? "steamcmd" : "http";
    if (inp) {
      state.dlThreads = clampDownloadThreads(inp.value);
      inp.value = String(state.dlThreads);
    }
    if (!api()) return;
    return api().save_download_prefs(state.dlMode, state.dlThreads);
  }

  function formatEtaShort(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}m${rem < 10 ? "0" : ""}${rem}s`;
  }

  function formatSpeedShort(bps) {
    const v = Number(bps) || 0;
    if (v >= 1048576) return `${(v / 1048576).toFixed(2)} MB/s`;
    if (v >= 1024) return `${(v / 1024).toFixed(0)} KB/s`;
    return `${Math.round(v)} B/s`;
  }

  function upsertDownloadProgressRow(p) {
    if (!p || !p.wid) return;
    const out = $("terminal-output");
    if (!out) return;
    const wid = String(p.wid);
    let rec = state.logProgressEls.get(wid);
    if (!rec || !rec.row.isConnected) {
      const row = document.createElement("div");
      row.className = "log-progress-row";
      row.dataset.progressWid = wid;

      const label = document.createElement("span");
      label.className = "log-prog-label";

      const track = document.createElement("div");
      track.className = "log-prog-track";
      track.setAttribute("aria-hidden", "true");
      const fill = document.createElement("div");
      fill.className = "log-prog-fill";
      track.appendChild(fill);

      const pctEl = document.createElement("span");
      pctEl.className = "log-prog-pct";

      const metaEl = document.createElement("span");
      metaEl.className = "log-prog-meta";

      const tagEl = document.createElement("span");
      tagEl.className = "log-prog-tag";

      row.append(label, track, pctEl, metaEl, tagEl);
      out.appendChild(row);
      while (out.childNodes.length > 2500) {
        out.removeChild(out.firstChild);
      }
      rec = { row, label, fill, pctEl, metaEl, tagEl, state: "", labelKey: "" };
      state.logProgressEls.set(wid, rec);
    }

    const st = String(p.state || "downloading");
    const totalBytes = Number(p.total) || 0;
    const doneBytes = Number(p.done) || 0;
    const isIndeterminate = st === "connecting" || (st === "downloading" && totalBytes <= 0);
    rec.state = st;
    const nextCls = `log-progress-row is-${st}${isIndeterminate ? " is-indeterminate" : ""}`;
    if (rec.row.className !== nextCls) {
      rec.row.className = nextCls;
    }

    // Left label: (idx/total) [wid] title (only rebuild DOM when metadata changes)
    const titleStr = String(p.title || wid);
    const labelKey = `${p.idx || ""}/${p.total_items || ""}|${titleStr}|${p.target || ""}`;
    if (rec.labelKey !== labelKey) {
      rec.labelKey = labelKey;
      rec.label.textContent = "";
      if (p.idx && p.total_items) {
        const idxSpan = document.createElement("span");
        idxSpan.className = "log-prog-idx";
        idxSpan.textContent = `(${p.idx}/${p.total_items})`;
        rec.label.appendChild(idxSpan);
      }
      const widSpan = document.createElement("span");
      widSpan.className = "log-prog-wid";
      widSpan.textContent = `[${wid}]`;
      rec.label.appendChild(widSpan);
      rec.label.appendChild(document.createTextNode(titleStr));
      rec.label.title = p.target ? `[${wid}] ${titleStr} -> ${p.target}` : `[${wid}] ${titleStr}`;
    }

    const pct = st === "done" ? 100 : Math.max(0, Math.min(100, Number(p.pct) || 0));
    rec.fill.style.width = isIndeterminate ? "0%" : `${pct.toFixed(1)}%`;
    rec.pctEl.textContent = isIndeterminate ? "..." : `${pct.toFixed(1)}%`;

    const doneMb = (doneBytes / 1048576).toFixed(1);
    const totalMb = (totalBytes / 1048576).toFixed(1);
    const note = String(p.note || "").trim();

    if (st === "done") {
      const parts = [`${doneMb} MB`, tr("dl_prog_elapsed", { s: (Number(p.elapsed_sec) || 0).toFixed(1) })];
      if (note) parts.push(note);
      else parts.push(tr("dl_prog_done"));
      rec.metaEl.textContent = parts.join(" · ");
    } else if (st === "error") {
      const parts = [];
      if (Number(p.total) > 0) parts.push(`${doneMb}/${totalMb} MB`);
      parts.push(note || tr("dl_prog_failed"));
      rec.metaEl.textContent = parts.join(" · ");
    } else if (st === "connecting" && Number(p.done) <= 0) {
      rec.metaEl.textContent = note || tr("dl_prog_connecting");
    } else {
      const parts = [];
      if (Number(p.total) > 0) parts.push(`${doneMb}/${totalMb} MB`);
      else parts.push(`${doneMb} MB`);
      if (Number(p.speed_bps) > 0) parts.push(formatSpeedShort(p.speed_bps));
      if (Number(p.eta_sec) > 0) parts.push(tr("dl_prog_eta", { s: formatEtaShort(p.eta_sec) }));
      if (note) parts.push(note);
      rec.metaEl.textContent = parts.join(" · ");
    }

    const eng = p.engine === "steamcmd" ? "SteamCMD" : `HTTP·${Math.max(1, Number(p.threads) || 1)}T`;
    rec.tagEl.textContent = p.resumed && p.engine !== "steamcmd" ? `${eng}·${tr("dl_prog_resumed")}` : eng;

    const nearBottom = out.scrollHeight - out.scrollTop - out.clientHeight < 64;
    if (nearBottom) {
      out.scrollTop = out.scrollHeight;
    }
  }

  function appendLogs(lines) {
    const out = $("terminal-output");
    const frag = document.createDocumentFragment();
    const list = Array.isArray(lines) ? lines : [String(lines)];
    for (const raw of list) {
      const parts = String(raw).split(/\r?\n/);
      for (let i = 0; i < parts.length; i++) {
        const text = parts[i];
        if (i === parts.length - 1 && text === "") continue;
        const span = document.createElement("span");
        span.className = `log-line ${classifyLogLine(text)}`;
        span.textContent = text;
        frag.appendChild(span);
      }
    }
    out.appendChild(frag);
    while (out.childNodes.length > 2500) {
      out.removeChild(out.firstChild);
    }
    out.scrollTop = out.scrollHeight;
  }

  function mapTargetToLocalSource(target, fallback = "") {
    const t = String(target || "").trim().toLowerCase();
    if (t === "addons\\workshop" || t === "addons/workshop") return "客户端工坊";
    if (t === "addons") return "客户端 addons";
    if (t === "_workshop_cache") return "离线缓存";
    return fallback;
  }

  function applyCurrentSubSort() {
    if (!state.items.length) return;
    if (!state.sortCol) {
      const order = { missing: 0, update: 1, ok: 2 };
      state.items.sort((a, b) => {
        const oa = order[a.status] ?? 9;
        const ob = order[b.status] ?? 9;
        if (oa !== ob) return oa - ob;
        const ta = String(a.title || "").toLowerCase();
        const tb = String(b.title || "").toLowerCase();
        return ta < tb ? -1 : ta > tb ? 1 : 0;
      });
      return;
    }
    const col = state.sortCol;
    const dir = state.sortDesc ? -1 : 1;
    if (col === "chk") {
      state.items.sort((a, b) => ((state.checkedWids.has(String(b.wid)) ? 1 : 0) - (state.checkedWids.has(String(a.wid)) ? 1 : 0)) * dir);
    } else if (col === "status") {
      const order = { missing: 0, update: 1, ok: 2 };
      state.items.sort((a, b) => ((order[a.status] ?? 9) - (order[b.status] ?? 9)) * dir);
    } else if (col === "source") {
      state.items.sort((a, b) => String(a.local_source || "").localeCompare(String(b.local_source || "")) * dir);
    } else if (col === "size") {
      state.items.sort((a, b) => ((Number(a.size) || 0) - (Number(b.size) || 0)) * dir);
    }
  }

  function syncDownloadProgressToList(p) {
    if (!p || !p.wid) return;
    const wid = String(p.wid);
    const st = String(p.state || "downloading");
    const doneBytes = Number(p.done) || 0;
    const totalBytes = Number(p.total) || 0;
    const pct = st === "done" ? 100 : Math.max(0, Math.min(100, Number(p.pct) || 0));

    if (st === "done") {
      const it = state.items.find((x) => String(x.wid) === wid);
      const hadActive = state.activeDownloadWid === wid;
      const wasDownloading = state.downloadingWids.has(wid);
      const wasChecked = state.checkedWids.has(wid);
      const wasPending = it && (it.status !== "ok" || Boolean(it.missing_preview));

      if (hadActive) {
        state.activeDownloadWid = "";
        state.activeDownloadState = "";
        state.activeDownloadPct = 0;
      }
      state.downloadingWids.delete(wid);
      state.checkedWids.delete(wid);

      let changed = hadActive || wasDownloading || wasChecked;
      if (it) {
        if (it.status !== "ok") {
          it.status = "ok";
          changed = true;
        }
        if (it.missing_preview) {
          it.missing_preview = false;
          changed = true;
        }
        if (doneBytes > 0 && Number(it.size || 0) !== doneBytes) {
          it.size = doneBytes;
          changed = true;
        }
        const newSrc = mapTargetToLocalSource(p.target, it.local_source || "");
        if (newSrc && it.local_source !== newSrc) {
          it.local_source = newSrc;
          changed = true;
        }
      }

      if (wasPending || wasDownloading) {
        state.dlBatchCompletedCount++;
        state.cliDirty = true;
        if (state.view === "client") {
          if (state.cliRefreshTimer) clearTimeout(state.cliRefreshTimer);
          state.cliRefreshTimer = setTimeout(() => {
            state.cliRefreshTimer = null;
            if (state.cliDirty && !state.cliScanning) {
              refreshClientAddons();
            }
          }, 1800);
        }
      }

      if (changed) {
        const scrollEl = $("table-scroll");
        const prevScroll = scrollEl ? scrollEl.scrollTop : 0;
        applyCurrentSubSort();
        renderTable();
        if (scrollEl) scrollEl.scrollTop = prevScroll;
      }
      return;
    }

    if (st === "error") {
      const hadActive = state.activeDownloadWid === wid;
      const wasDownloading = state.downloadingWids.has(wid);
      if (hadActive) {
        state.activeDownloadWid = "";
        state.activeDownloadState = "";
        state.activeDownloadPct = 0;
      }
      state.downloadingWids.delete(wid);
      if (hadActive || wasDownloading) {
        const scrollEl = $("table-scroll");
        const prevScroll = scrollEl ? scrollEl.scrollTop : 0;
        renderTable();
        if (scrollEl) scrollEl.scrollTop = prevScroll;
      }
      return;
    }

    const prevActive = state.activeDownloadWid;
    const prevActiveSt = state.activeDownloadState;
    state.activeDownloadWid = wid;
    state.activeDownloadState = st;
    state.activeDownloadPct = totalBytes > 0 ? pct : 0;
    state.downloadingWids.add(wid);

    const badgeText =
      st === "connecting" ? tr("st_connecting")
        : (totalBytes > 0 && pct > 0) ? `${Math.round(pct)}%`
        : tr("st_downloading");

    if (prevActive !== wid) {
      const scrollEl = $("table-scroll");
      const prevScroll = scrollEl ? scrollEl.scrollTop : 0;
      renderTable();
      if (scrollEl) scrollEl.scrollTop = prevScroll;
    } else if (prevActiveSt !== st || st === "downloading") {
      const badgeEl = document.querySelector(`#sub-tbody tr[data-wid="${wid}"] .badge-status`);
      if (badgeEl && badgeEl.textContent !== badgeText) {
        badgeEl.textContent = badgeText;
      }
    }
  }

  // =========================================================================
  // Backend Event Dispatcher (pushed via window.evaluate_js)
  // =========================================================================

  window.__onBackendEvent = async function (eventName, payload) {
    switch (eventName) {
      case "win_state": {
        updateMaxIcon(Boolean(payload.maximized));
        break;
      }
      case "log":
        appendLogs(payload.lines || []);
        break;
      case "download_progress":
        upsertDownloadProgressRow(payload);
        syncDownloadProgressToList(payload);
        break;
      case "task_state":
        state.running = Boolean(payload.running);
        if (state.running) {
          // New task run: start a fresh per-map progress bar map (keep prior finished bars in scrollback)
          state.logProgressEls = new Map();
          state.activeDownloadWid = "";
          state.activeDownloadState = "";
          state.activeDownloadPct = 0;
          state.dlBatchCompletedCount = 0;
        }
        if (typeof payload.cold_mode === "boolean") {
          state.coldMode = payload.cold_mode;
          updateModeUI();
        }
        if (!state.running && (state.downloadingWids.size > 0 || state.activeDownloadWid)) {
          state.downloadingWids.clear();
          state.downloadQueueOrder.clear();
          state.activeDownloadWid = "";
          state.activeDownloadState = "";
          state.activeDownloadPct = 0;
          renderTable();
        }
        updateRunningUI();
        break;
      case "subscriptions":
        state.items = Array.isArray(payload.items) ? payload.items : [];
        state.checkedWids = new Set(
          getSubScopeItems()
            .filter((it) => it.status === "missing" || it.status === "update")
            .map((it) => String(it.wid))
        );
        state.downloadingWids.clear();
        state.downloadQueueOrder.clear();
        state.activeDownloadWid = "";
        state.activeDownloadState = "";
        state.activeDownloadPct = 0;
        renderTable();
        if (state.wsItems.length) renderWorkshopGrid();
        break;
      case "task_done": {
        const completedInBatch = state.dlBatchCompletedCount;
        state.running = false;
        state.downloadingWids.clear();
        state.downloadQueueOrder.clear();
        state.activeDownloadWid = "";
        state.activeDownloadState = "";
        state.activeDownloadPct = 0;
        if (typeof payload.cold_mode === "boolean") {
          state.coldMode = payload.cold_mode;
          updateModeUI();
        }
        updateRunningUI();
        renderTable();
        if (payload.was_stopped) {
          for (const rec of state.logProgressEls.values()) {
            if (rec.state === "downloading" || rec.state === "connecting") {
              rec.state = "error";
              rec.row.className = "log-progress-row is-error";
              rec.metaEl.textContent = tr("dl_prog_stopped");
            }
          }
          if (payload.kind === "download" && state.cliLoadedOnce && (completedInBatch > 0 || state.cliDirty)) {
            refreshClientAddons();
          }
          appendLogs([tr("stopped")]);
          showToast(tr("stopped"), "warn");
        } else if (payload.rc === 0) {
          appendLogs([tr("done_ok")]);
          if (payload.kind === "download") {
            const accId = $("sel-account").value || "";
            api().check_subscriptions(accId, true);
            if (state.cliLoadedOnce) refreshClientAddons();
          } else if (payload.kind === "check_subs" && state.cliLoadedOnce) {
            // Refresh client addons to pick up newly cached Steam Workshop titles/tags
            refreshClientAddons();
          }
        } else if (payload.rc === 2) {
          for (const rec of state.logProgressEls.values()) {
            if (rec.state === "downloading" || rec.state === "connecting") {
              rec.state = "error";
              rec.row.className = "log-progress-row is-error";
            }
          }
          appendLogs([tr("done_err", { rc: payload.rc })]);
          const ok = await showConfirm(tr("need_admin_symlink"), "need_admin_title");
          if (ok) api().relaunch_as_admin();
        } else {
          for (const rec of state.logProgressEls.values()) {
            if (rec.state === "downloading" || rec.state === "connecting") {
              rec.state = "error";
              rec.row.className = "log-progress-row is-error";
            }
          }
          appendLogs([tr("done_err", { rc: payload.rc })]);
          showToast(tr("done_err", { rc: payload.rc }), "err");
          if (payload.kind === "download" && completedInBatch > 0) {
            const accId = $("sel-account").value || "";
            api().check_subscriptions(accId, true);
            if (state.cliLoadedOnce) refreshClientAddons();
          }
        }
        break;
      }
      case "qr_ready":
      case "qr_refresh": {
        const img = $("qr-img");
        img.src = payload.data_uri;
        img.classList.remove("hidden");
        $("qr-spinner").classList.add("hidden");
        const st = $("qr-status");
        st.className = "qr-status";
        st.textContent = tr("qr_waiting");
        break;
      }
      case "qr_success": {
        const st = $("qr-status");
        st.className = "qr-status ok";
        st.textContent = tr("qr_ok", { name: payload.display_name || "" });
        if (Array.isArray(payload.accounts)) {
          state.accounts = payload.accounts;
          state.activeAccountId = String(payload.active_account_id || "");
          renderAccounts();
        }
        if (Array.isArray(payload.subscribed_wids)) {
          state.subscribedWids = new Set(payload.subscribed_wids.map(String));
          renderWorkshopGrid();
        }
        showToast(tr("qr_ok", { name: payload.display_name || "" }), "ok");
        setTimeout(() => {
          closeModal("modal-qr");
          if (state.pendingSubRequest) {
            const req = state.pendingSubRequest;
            state.pendingSubRequest = null;
            requestWorkshopSubscribe(req.wids, req.unsubscribe);
          }
        }, 700);
        break;
      }
      case "qr_error": {
        $("qr-spinner").classList.add("hidden");
        const st = $("qr-status");
        st.className = "qr-status err";
        st.textContent = tr("qr_err", { err: payload.error || "" });
        break;
      }
      case "ws_browse_done": {
        if (payload.req_id && payload.req_id !== state.wsReqSeq) return;
        state.wsLoading = false;
        state.wsItems = Array.isArray(payload.items) ? payload.items : [];
        state.wsPage = Number(payload.current_page) || 1;
        state.wsTotalPages = Math.max(1, Number(payload.total_pages) || 1);
        state.wsTotalCount = Number(payload.total_count) || state.wsItems.length;
        if (payload.browse_url) state.wsBrowseUrl = payload.browse_url;
        renderWorkshopGrid();
        break;
      }
      case "ws_browse_error": {
        if (payload.req_id && payload.req_id !== state.wsReqSeq) return;
        state.wsLoading = false;
        state.wsItems = [];
        renderWorkshopGrid();
        showToast(payload.error || "Workshop fetch failed", "err");
        appendLogs([`[Workshop Error] ${payload.error || ""}`]);
        break;
      }
      case "ws_detail_done": {
        if (payload.req_id && payload.req_id !== state.wsDetailReqSeq) return;
        renderWorkshopDetailModal(payload);
        break;
      }
      case "ws_detail_error": {
        if (payload.req_id && payload.req_id !== state.wsDetailReqSeq) return;
        closeModal("modal-ws-detail");
        showToast(payload.error || "Failed to load detail", "err");
        break;
      }
      case "ws_subscribe_done": {
        const allTouched = [
          ...(payload.wids || []),
          ...(payload.succeeded || []),
          ...((payload.failed || []).map((f) => f.wid)),
        ].map(String);
        allTouched.forEach((w) => state.subscribingWids.delete(w));

        if (payload.need_qr_login) {
          state.pendingSubRequest = {
            wids: (payload.wids || []).map(String),
            unsubscribe: Boolean(payload.unsubscribe),
          };
          $("btn-sub-qr-now").textContent = tr(payload.unsubscribe ? "sub_auth_qr_unsub" : "sub_auth_qr");
          renderWorkshopGrid();
          if (state.wsDetail && $("modal-ws-detail").classList.contains("open")) {
            updateDetailAddButton(state.wsDetail);
          }
          openModal("modal-sub-auth");
          break;
        }

        if (Array.isArray(payload.subscribed_wids)) {
          state.subscribedWids = new Set(payload.subscribed_wids.map(String));
        }
        const okList = Array.isArray(payload.succeeded) ? payload.succeeded : [];
        if (okList.length > 0) {
          const okSet = new Set(okList.map(String));
          okList.forEach((w) => {
            if (payload.unsubscribe) state.subscribedWids.delete(String(w));
            else state.subscribedWids.add(String(w));
          });
          if (payload.unsubscribe) {
            const delSet = new Set((payload.deleted_wids || []).map(String));
            state.items = state.items.filter((it) => {
              const wid = String(it.wid);
              if (delSet.has(wid)) return false;
              if (okSet.has(wid) && it.local_source === "仅账号订阅") return false;
              return true;
            });
            state.items.forEach((it) => {
              if (okSet.has(String(it.wid))) {
                it.subscribed = false;
              }
            });
            okList.forEach((w) => state.checkedWids.delete(String(w)));
            renderTable();
          }
          if (payload.unsubscribe && Number(payload.deleted_files || 0) > 0) {
            showToast(tr("ws_unsub_clean_ok", { n: okList.length, size: formatSize(payload.freed_bytes || 0) }), "ok");
            if (state.cliLoadedOnce) refreshClientAddons();
          } else {
            showToast(tr(payload.unsubscribe ? "ws_unsub_ok" : "ws_sub_ok", { n: okList.length }), "ok");
          }
        } else {
          const err = payload.error || ((payload.failed && payload.failed[0] && payload.failed[0].error) || "Unknown error");
          showToast(tr("ws_sub_err", { err }), "err");
        }
        renderWorkshopGrid();
        if (state.wsDetail && $("modal-ws-detail").classList.contains("open")) {
          updateDetailAddButton(state.wsDetail);
        }
        break;
      }
    }
  };

  // =========================================================================
  // Path Persistence Helper
  // =========================================================================

  let saveTimer = null;

  async function persistPathsNow() {
    if (!api()) return;
    const res = await api().save_paths(
      $("inp-srv").value.trim(),
      $("inp-client").value.trim(),
      $("inp-lib").value.trim(),
      $("inp-steamcmd").value.trim()
    );
    if (!res) return;
    syncPathInputs(res.cfg);
    state.coldMode = Boolean(res.cold_mode);
    updateModeUI();
    if (Array.isArray(res.accounts)) {
      state.accounts = res.accounts;
      state.activeAccountId = String(res.active_account_id || state.activeAccountId || "");
      renderAccounts();
    }
    if (res.addons_copied && res.addons_copied > 0) {
      showToast(tr("addons_installed", { n: res.addons_copied }), "ok");
    }
  }

  function scheduleSavePaths() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(persistPathsNow, 260);
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================

  function bindEvents() {
    // Top Header App Mode Switcher (Server <-> Client)
    $("mode-btn-server").addEventListener("click", () => switchAppMode("server", true));
    $("mode-btn-client").addEventListener("click", () => switchAppMode("client", true));

    // View Switcher Tabs
    $("tab-client").addEventListener("click", () => switchView("client"));
    $("tab-manager").addEventListener("click", () => switchView("manager"));
    $("tab-workshop").addEventListener("click", () => switchView("workshop"));

    // Subscription Scan Scope Switcher (All Items vs Campaigns Only - instant filter!)
    $("btn-scope-all").addEventListener("click", () => {
      if (state.subScope === "all") return;
      state.subScope = "all";
      updateSubScopeUI();
      persistClientPrefsNow();
      renderTable();
    });
    $("btn-scope-maps").addEventListener("click", () => {
      if (state.subScope === "maps") return;
      state.subScope = "maps";
      updateSubScopeUI();
      persistClientPrefsNow();
      renderTable();
    });

    // Client View: Path Sync, Rescan, Open Folder, Launch L4D2
    $("inp-client-view").addEventListener("input", () => {
      $("inp-client").value = $("inp-client-view").value;
      $("inp-client-view").title = $("inp-client-view").value;
      scheduleSavePaths();
    });
    $("inp-client-view").addEventListener("blur", async () => {
      $("inp-client").value = $("inp-client-view").value;
      await persistPathsNow();
      refreshClientAddons();
    });
    $("inp-client-view").addEventListener("keydown", async (ev) => {
      if (ev.key === "Enter") {
        $("inp-client").value = $("inp-client-view").value;
        await persistPathsNow();
        refreshClientAddons();
      }
    });
    $("btn-client-rescan").addEventListener("click", async () => {
      await persistPathsNow();
      refreshClientAddons(true);
    });
    $("btn-client-open-dir").addEventListener("click", async () => {
      if (!api()) return;
      const res = await api().open_client_addons_dir();
      if (res && !res.ok && res.error_key) showToast(tr(res.error_key), "warn");
    });
    $("btn-client-launch-game").addEventListener("click", () => api() && api().launch_l4d2());

    // Client View: A2S Server Sync & Auto-Listen
    $("inp-a2s-addr").addEventListener("blur", () => {
      state.cliA2sAddr = $("inp-a2s-addr").value.trim();
      persistClientPrefsNow();
    });
    $("inp-a2s-addr").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") runA2sSync(false, false);
    });
    $("btn-a2s-sync").addEventListener("click", () => runA2sSync(false, false));
    $("btn-a2s-connect").addEventListener("click", () => runA2sSync(true, false));
    $("chk-a2s-auto").addEventListener("change", (ev) => {
      state.cliA2sAuto = Boolean(ev.target.checked);
      persistClientPrefsNow();
      if (state.cliA2sAuto) {
        updateA2sStatusUI();
        runA2sSync(false, false).finally(() => {
          if (state.cliA2sAuto) startA2sAutoTimer(false);
        });
      } else {
        stopA2sAutoTimer();
        state.cliA2sStatusKind = "idle";
        state.cliA2sLastErr = "";
        updateA2sStatusUI();
      }
    });
    const commitA2sInterval = () => {
      const inp = $("inp-a2s-interval");
      if (!inp) return;
      const nextVal = clampA2sInterval(inp.value);
      inp.value = String(nextVal);
      if (nextVal !== state.cliA2sInterval) {
        state.cliA2sInterval = nextVal;
        persistClientPrefsNow();
        if (state.cliA2sAuto) startA2sAutoTimer(false);
      }
    };
    $("inp-a2s-interval").addEventListener("change", commitA2sInterval);
    $("inp-a2s-interval").addEventListener("blur", commitA2sInterval);
    $("inp-a2s-interval").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        commitA2sInterval();
        ev.target.blur();
      }
    });
    $("chk-a2s-reconnect").addEventListener("change", (ev) => {
      state.cliA2sReconnect = Boolean(ev.target.checked);
      updateA2sStatusUI();
      persistClientPrefsNow();
    });

    // Client View: Keep Non-Map Mods Option
    $("chk-client-keep-mods").addEventListener("change", (ev) => {
      state.cliKeepMods = Boolean(ev.target.checked);
      persistClientPrefsNow();
    });

    // Client View: Presets CRUD
    $("btn-preset-apply").addEventListener("click", async () => {
      if (!api()) return;
      const pid = $("sel-client-preset").value;
      if (!pid) {
        showToast(tr("preset_select_first"), "warn");
        return;
      }
      const res = await api().apply_client_preset(pid);
      applyClientScanPayload(res);
      if (res && res.ok) {
        const msg = Number(res.missing_count || 0) > 0
          ? tr("preset_applied_missing", { name: res.preset_name, on: res.applied_enabled, miss: res.missing_count })
          : tr("preset_applied_ok", { name: res.preset_name, on: res.applied_enabled, off: res.applied_disabled });
        showToast(msg, "ok");
      }
    });

    $("btn-preset-save").addEventListener("click", () => {
      const enCnt = (state.cliStats && state.cliStats.enabled) || 0;
      $("preset-modal-desc").textContent = tr("preset_modal_desc", { n: enCnt });
      const curPid = $("sel-client-preset").value;
      const curPreset = curPid ? state.cliPresets.find((x) => x.id === curPid) : null;
      const inp = $("inp-preset-name");
      inp.value = curPreset ? curPreset.name : "";
      openModal("modal-preset");
      setTimeout(() => {
        inp.focus();
        if (inp.value) inp.select();
      }, 60);
    });

    const submitSavePreset = async () => {
      if (!api()) return;
      const name = ($("inp-preset-name").value || "").trim();
      if (!name) {
        showToast(tr("preset_name_empty"), "warn");
        return;
      }
      const existing = state.cliPresets.find(
        (x) => String(x.name || "").trim().toLowerCase() === name.toLowerCase()
      );
      const res = await api().save_client_preset(name, existing ? existing.id : "");
      if (res && res.ok) {
        state.cliPresets = Array.isArray(res.presets) ? res.presets : [];
        renderClientPresets(res.preset_id);
        closeModal("modal-preset");
        showToast(tr(existing ? "preset_updated_ok" : "preset_saved_ok", { name }), "ok");
      } else if (res && res.error_key) {
        showToast(tr(res.error_key), "warn");
      }
    };
    $("btn-preset-confirm").addEventListener("click", submitSavePreset);
    $("inp-preset-name").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") submitSavePreset();
    });

    $("btn-preset-del").addEventListener("click", async () => {
      if (!api()) return;
      const pid = $("sel-client-preset").value;
      if (!pid) {
        showToast(tr("preset_select_first"), "warn");
        return;
      }
      const p = state.cliPresets.find((x) => x.id === pid);
      const ok = await showConfirm(tr("preset_confirm_del", { name: p ? p.name : pid }));
      if (!ok) return;
      const res = await api().delete_client_preset(pid);
      if (res && res.ok) {
        state.cliPresets = Array.isArray(res.presets) ? res.presets : [];
        renderClientPresets();
        showToast(tr("preset_deleted_ok"), "ok");
      }
    });

    // Client View: Grouped / Flat View Mode & Bulk Actions
    $("btn-cli-grouped").addEventListener("click", () => {
      if (state.cliGroupView) return;
      state.cliGroupView = true;
      persistClientPrefsNow();
      renderClientTable();
    });
    $("btn-cli-flat").addEventListener("click", () => {
      if (!state.cliGroupView) return;
      state.cliGroupView = false;
      persistClientPrefsNow();
      renderClientTable();
    });

    $("btn-cli-enable-sel").addEventListener("click", () => applyClientSelectionEnabled(true));
    $("btn-cli-disable-sel").addEventListener("click", () => applyClientSelectionEnabled(false));

    $("cli-th-chk").addEventListener("click", () => {
      if (Date.now() - lastColResizeTime < 180) return;
      const vis = state.cliVisibleCheckKeys || [];
      if (!vis.length) return;
      const allSelected = vis.every((k) => state.cliCheckedKeys.has(k));
      if (allSelected) {
        vis.forEach((k) => state.cliCheckedKeys.delete(k));
      } else {
        vis.forEach((k) => state.cliCheckedKeys.add(k));
      }
      renderClientTable();
    });

    // Client View: Clickable Stat Filter Chips (toggle filter + sync dropdowns)
    const setCliCatFilter = (cat) => {
      state.cliFilterCat = cat;
      $("sel-cli-cat").value = cat;
      renderClientTable();
    };
    const setCliStateFilter = (st) => {
      state.cliFilterState = st;
      $("sel-cli-state").value = st;
      renderClientTable();
    };

    $("cli-chip-total").addEventListener("click", () => {
      state.cliFilterQuery = "";
      state.cliFilterCat = "all";
      state.cliFilterState = "all";
      $("inp-cli-filter").value = "";
      $("sel-cli-cat").value = "all";
      $("sel-cli-state").value = "all";
      renderClientTable();
    });
    $("cli-chip-groups").addEventListener("click", () => {
      setCliCatFilter(state.cliFilterCat === "campaign" ? "all" : "campaign");
    });
    $("cli-chip-mods").addEventListener("click", () => {
      setCliCatFilter(state.cliFilterCat === "all_mods" ? "all" : "all_mods");
    });
    $("cli-chip-enabled").addEventListener("click", () => {
      setCliStateFilter(state.cliFilterState === "enabled" ? "all" : "enabled");
    });
    $("cli-stat-sel-pill").addEventListener("click", () => {
      setCliStateFilter(state.cliFilterState === "checked" ? "all" : "checked");
    });

    // Client View: Column Header Sorting
    document.querySelectorAll("thead th[data-cli-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        if (Date.now() - lastColResizeTime < 180) return;
        const col = th.getAttribute("data-cli-sort");
        if (state.cliSortCol === col) {
          state.cliSortDesc = !state.cliSortDesc;
        } else {
          state.cliSortCol = col;
          state.cliSortDesc = col === "size"; // Default largest first when sorting by size
        }
        renderClientTable();
      });
    });

    // Client View: Conflict Pill & Modal Controls
    $("btn-client-conflicts").addEventListener("click", () => openConflictModal(""));
    document.querySelectorAll("[data-conflict-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.conflictModalTab = btn.getAttribute("data-conflict-tab") || "all";
        state.conflictModalFilterKey = "";
        renderConflictModal();
      });
    });
    $("btn-conflict-disable-camps").addEventListener("click", async () => {
      if (!api()) return;
      const res = await api().disable_all_client_campaigns(state.cliKeepMods);
      applyClientScanPayload(res);
      if (res && res.ok) {
        showToast(tr("cli_applied_toast", { on: res.applied_enabled, off: res.applied_disabled }), "ok");
      }
    });

    // Client View: Filter Bar

    $("inp-cli-filter").addEventListener("input", (ev) => {
      state.cliFilterQuery = ev.target.value;
      renderClientTable();
    });
    $("btn-clear-cli-filter").addEventListener("click", () => {
      state.cliFilterQuery = "";
      $("inp-cli-filter").value = "";
      renderClientTable();
    });
    $("sel-cli-cat").addEventListener("change", (ev) => {
      state.cliFilterCat = ev.target.value;
      renderClientTable();
    });
    $("sel-cli-state").addEventListener("change", (ev) => {
      state.cliFilterState = ev.target.value;
      renderClientTable();
    });
    $("btn-reset-cli-filter").addEventListener("click", () => {
      state.cliFilterQuery = "";
      state.cliFilterCat = "all";
      state.cliFilterState = "all";
      $("inp-cli-filter").value = "";
      $("sel-cli-cat").value = "all";
      $("sel-cli-state").value = "all";
      renderClientTable();
    });

    // Native Win32 Frameless Window Drag (entire top bar except interactive buttons/inputs)
    const isHeaderInteractive = (target) =>
      Boolean(target && target.closest("button, a, input, select, textarea, label"));

    $("app-header").addEventListener("mousedown", (ev) => {
      if (ev.button !== 0 || ev.detail > 1) return;
      if (isHeaderInteractive(ev.target)) return;
      ev.preventDefault();
      if (api()) api().win_start_drag();
    });

    // Window controls
    $("btn-win-min").addEventListener("click", () => api() && api().win_minimize());
    $("btn-win-max").addEventListener("click", async () => {
      if (!api()) return;
      const res = await api().win_toggle_maximize();
      if (res) updateMaxIcon(Boolean(res.maximized));
    });
    $("app-header").addEventListener("dblclick", async (ev) => {
      if (isHeaderInteractive(ev.target)) return;
      if (!api()) return;
      const res = await api().win_toggle_maximize();
      if (res) updateMaxIcon(Boolean(res.maximized));
    });
    $("btn-win-close").addEventListener("click", async () => {
      stopA2sAutoTimer();
      await persistPathsNow();
      if (api()) api().win_close();
    });

    // Compact single-click Language & Theme toggles
    $("btn-toggle-lang").addEventListener("click", () => applyLang(state.lang === "zh" ? "en" : "zh", true));
    $("btn-toggle-theme").addEventListener("click", () => applyTheme(state.theme === "light" ? "dark" : "light", true));

    // Path inputs & native browse dialogs
    ["inp-srv", "inp-client", "inp-lib", "inp-steamcmd"].forEach((id) => {
      const el = $(id);
      el.addEventListener("blur", persistPathsNow);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          el.blur();
          persistPathsNow();
        }
      });
      el.addEventListener("input", () => {
        el.title = el.value;
        scheduleSavePaths();
      });
    });

    document.querySelectorAll("[data-browse]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!api()) return;
        const kind = btn.getAttribute("data-browse");
        const res = await api().browse_path(kind);
        if (!res || res.cancelled) return;
        syncPathInputs(res.cfg);
        state.coldMode = Boolean(res.cold_mode);
        updateModeUI();
        if (Array.isArray(res.accounts)) {
          state.accounts = res.accounts;
          state.activeAccountId = String(res.active_account_id || state.activeAccountId || "");
          renderAccounts();
        }
        if (res.addons_copied && res.addons_copied > 0) {
          showToast(tr("addons_installed", { n: res.addons_copied }), "ok");
        }
        if (kind === "client" && (state.view === "client" || state.cliLoadedOnce)) {
          refreshClientAddons();
        }
      });
    });

    // Steam Account controls
    $("sel-account").addEventListener("change", async () => {
      state.activeAccountId = $("sel-account").value;
      updateWorkshopAuthPill();
      if (api()) {
        const res = await api().select_account(state.activeAccountId);
        if (res && Array.isArray(res.subscribed_wids)) {
          state.subscribedWids = new Set(res.subscribed_wids.map(String));
          if (state.wsItems.length) renderWorkshopGrid();
        }
      }
    });

    const openQrModalFlow = () => {
      if (!api()) return;
      $("qr-img").classList.add("hidden");
      $("qr-spinner").classList.remove("hidden");
      const st = $("qr-status");
      st.className = "qr-status";
      st.textContent = tr("qr_loading");
      openModal("modal-qr");
      api().start_qr_login();
    };

    $("btn-qr-login").addEventListener("click", openQrModalFlow);
    $("ws-auth-pill").addEventListener("click", openQrModalFlow);

    $("btn-logout").addEventListener("click", async () => {
      if (!api()) return;
      const aid = $("sel-account").value || "";
      const res = await api().logout_account(aid);
      if (!res) return;
      if (Array.isArray(res.accounts)) {
        state.accounts = res.accounts;
        state.activeAccountId = String(res.active_account_id || "");
        renderAccounts();
      }
      if (res.kind === "qr") {
        const msg = tr("logout_done", { name: res.name || aid });
        appendLogs([`[账号] ${msg}`]);
        showToast(msg, "ok");
      } else if (res.kind === "local") {
        const msg = tr("logout_local");
        appendLogs([`[账号] ${msg}`]);
        showToast(msg, "warn");
      }
    });

    // Download engine & custom thread count controls
    const commitDownloadThreads = () => {
      const inp = $("inp-dl-threads");
      if (!inp) return;
      const nextVal = clampDownloadThreads(inp.value);
      inp.value = String(nextVal);
      if (nextVal !== state.dlThreads) {
        state.dlThreads = nextVal;
        persistDownloadPrefsNow();
      }
    };
    $("sel-dl-mode").addEventListener("change", (ev) => {
      state.dlMode = ev.target.value === "steamcmd" ? "steamcmd" : "http";
      updateDownloadPrefsUI();
      persistDownloadPrefsNow();
    });
    $("inp-dl-threads").addEventListener("change", commitDownloadThreads);
    $("inp-dl-threads").addEventListener("blur", commitDownloadThreads);
    $("inp-dl-threads").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        commitDownloadThreads();
        ev.target.blur();
      }
    });

    // Primary task buttons
    $("btn-check").addEventListener("click", async () => {
      await persistPathsNow();
      if (!$("inp-lib").value.trim() && !$("inp-client").value.trim()) {
        showToast(tr("need_client_or_lib"), "warn");
        return;
      }
      // Always fetch full metadata once so All <-> Campaigns-only toggle is 0ms instant
      const res = await api().check_subscriptions($("sel-account").value || "", true);
      if (res && !res.ok && res.error_key) showToast(tr(res.error_key), "warn");
    });

    $("btn-download").addEventListener("click", async () => {
      await persistPathsNow();
      await persistDownloadPrefsNow();
      if (!$("inp-lib").value.trim() && !$("inp-client").value.trim()) {
        showToast(tr("need_client_or_lib"), "warn");
        return;
      }
      const checkedItems = getSubScopeItems().filter((it) => state.checkedWids.has(String(it.wid)));
      if (!checkedItems.length) {
        showToast(tr("no_selection"), "warn");
        return;
      }
      const pendingItems = checkedItems.filter(
        (it) => it.status === "missing" || it.status === "update" || Boolean(it.missing_preview)
      );
      const skippedCnt = checkedItems.length - pendingItems.length;
      if (!pendingItems.length) {
        const msg = tr("already_up_to_date", { n: checkedItems.length });
        appendLogs([`[跳过] ${msg}`]);
        showToast(msg, "ok");
        return;
      }
      if (skippedCnt > 0) {
        const skipMsg = tr("dl_skipped_ok", { skip: skippedCnt, n: pendingItems.length });
        appendLogs([`[跳过] ${skipMsg}`]);
        showToast(skipMsg, "ok");
      }
      const selected = pendingItems.map((it) => String(it.wid));
      const accId = $("sel-account").value || "";
      state.downloadingWids = new Set(selected);
      state.downloadQueueOrder = new Map(selected.map((w, idx) => [w, idx]));
      renderTable();
      const scrollEl = $("table-scroll");
      if (scrollEl) scrollEl.scrollTop = 0;
      const res = await api().download_selected(selected, accId);
      if (res && !res.ok) {
        state.downloadingWids.clear();
        state.downloadQueueOrder.clear();
        renderTable();
        if (res.error_key) showToast(tr(res.error_key), "warn");
      }
    });

    $("btn-index").addEventListener("click", async () => {
      await persistPathsNow();
      if (!$("inp-srv").value.trim() || !$("inp-lib").value.trim()) {
        showToast(tr("need_paths"), "warn");
        return;
      }
      const res = await api().rebuild_index();
      if (res && !res.ok && res.error_key) showToast(tr(res.error_key), "warn");
    });

    $("btn-stop").addEventListener("click", () => api() && api().stop_task());

    $("btn-enable").addEventListener("click", async () => {
      await persistPathsNow();
      if (!$("inp-srv").value.trim() || !$("inp-lib").value.trim()) {
        showToast(tr("need_paths"), "warn");
        return;
      }
      const ok = await showConfirm(tr("confirm_enable"));
      if (ok) api().enable_cold_mode();
    });

    $("btn-disable").addEventListener("click", async () => {
      await persistPathsNow();
      if (!$("inp-srv").value.trim() || !$("inp-lib").value.trim()) {
        showToast(tr("need_paths"), "warn");
        return;
      }
      const ok = await showConfirm(tr("confirm_disable"));
      if (ok) api().disable_cold_mode();
    });

    $("btn-report").addEventListener("click", async () => {
      await persistPathsNow();
      if (!$("inp-lib").value.trim()) {
        showToast(tr("need_lib"), "warn");
        return;
      }
      const res = await api().get_sync_report();
      if (!res || !res.exists) {
        showToast(tr("no_report"), "warn");
        return;
      }
      $("report-content").textContent = res.content || "";
      openModal("modal-report");
    });

    $("btn-report-open-ext").addEventListener("click", () => api() && api().open_sync_report_external());

    // Quick Search from Manager Tab -> Opens Workshop Browser Tab directly
    const jumpToWorkshopSearch = (srcInputId = "inp-search") => {
      const el = $(srcInputId);
      const q = el ? el.value.trim() : "";
      $("ws-search-input").value = q;
      switchView("workshop");
      fetchWorkshopBrowse(1);
    };
    $("btn-search").addEventListener("click", () => jumpToWorkshopSearch("inp-search"));
    $("inp-search").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") jumpToWorkshopSearch("inp-search");
    });
    if ($("btn-search-cli")) {
      $("btn-search-cli").addEventListener("click", () => jumpToWorkshopSearch("inp-search-cli"));
    }
    if ($("inp-search-cli")) {
      $("inp-search-cli").addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") jumpToWorkshopSearch("inp-search-cli");
      });
    }

    // Workshop Browser Controls
    $("ws-btn-go").addEventListener("click", () => fetchWorkshopBrowse(1));
    $("ws-search-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") fetchWorkshopBrowse(1);
    });
    $("ws-search-input").addEventListener("input", () => {
      $("ws-clear-search").classList.toggle("hidden", !$("ws-search-input").value.trim());
    });
    $("ws-clear-search").addEventListener("click", () => {
      $("ws-search-input").value = "";
      $("ws-clear-search").classList.add("hidden");
      fetchWorkshopBrowse(1);
    });

    $("ws-btn-open-steam").addEventListener("click", () => {
      if (api()) api().open_external_url(state.wsBrowseUrl || "https://steamcommunity.com/app/550/workshop/");
    });

    $("ws-btn-batch-sub").addEventListener("click", () => {
      const wids = Array.from(state.wsSelectedWids);
      if (!wids.length) return;
      requestWorkshopSubscribe(wids, false);
      state.wsSelectedWids.clear();
      renderWorkshopGrid();
    });

    $("ws-btn-batch-add").addEventListener("click", async () => {
      const chosen = state.wsItems.filter((it) => state.wsSelectedWids.has(String(it.wid)));
      if (!chosen.length) return;
      await addWorkshopItemsToList(chosen);
      state.wsSelectedWids.clear();
      renderWorkshopGrid();
    });

    $("ws-opt-zh-tags").addEventListener("change", (ev) => {
      state.wsZhTags = ev.target.checked;
      renderTagSidebar();
      renderWorkshopGrid();
      if (state.wsDetail && $("modal-ws-detail").classList.contains("open")) {
        renderWorkshopDetailModal(state.wsDetail);
      }
    });

    $("ws-opt-id-mode").addEventListener("change", (ev) => {
      state.wsIdMode = ev.target.checked;
    });

    $("ws-opt-only-maps").addEventListener("change", (ev) => {
      if (ev.target.checked) state.wsSelectedTags.add("Campaigns");
      else state.wsSelectedTags.delete("Campaigns");
      renderTagSidebar();
      fetchWorkshopBrowse(1);
    });

    $("ws-btn-reset-filters").addEventListener("click", () => {
      state.wsSelectedTags.clear();
      state.wsIdMode = false;
      $("ws-search-input").value = "";
      $("ws-clear-search").classList.add("hidden");
      renderTagSidebar();
      fetchWorkshopBrowse(1);
    });

    document.querySelectorAll("[data-ws-sort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.wsSort = btn.getAttribute("data-ws-sort");
        document.querySelectorAll("[data-ws-sort]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        updateWorkshopTotalBadge();
        fetchWorkshopBrowse(1);
      });
    });

    $("ws-days-select").addEventListener("change", (ev) => {
      state.wsDays = Number(ev.target.value);
      fetchWorkshopBrowse(1);
    });

    $("ws-prev-page").addEventListener("click", () => {
      if (state.wsPage > 1) fetchWorkshopBrowse(state.wsPage - 1);
    });
    $("ws-next-page").addEventListener("click", () => {
      if (state.wsPage < state.wsTotalPages) fetchWorkshopBrowse(state.wsPage + 1);
    });
    $("ws-page-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        const p = Math.max(1, Math.min(state.wsTotalPages, parseInt($("ws-page-input").value, 10) || 1));
        fetchWorkshopBrowse(p);
      }
    });

    // Workshop Detail Modal Actions
    $("ws-detail-wid-copy").addEventListener("click", () => {
      if (state.wsDetail) copyText(String(state.wsDetail.wid));
    });

    $("ws-detail-btn-steam").addEventListener("click", () => {
      if (state.wsDetail && api()) api().open_external_url(state.wsDetail.steam_url);
    });

    $("ws-detail-btn-sub").addEventListener("click", () => {
      if (!state.wsDetail) return;
      const wid = String(state.wsDetail.wid);
      const isSubbed = state.subscribedWids.has(wid);
      requestWorkshopSubscribe([wid], isSubbed);
    });

    $("ws-detail-btn-add").addEventListener("click", async () => {
      if (!state.wsDetail || !api()) return;
      const wid = String(state.wsDetail.wid);
      if (isWidInLocalList(wid) && state.manualWids.has(wid)) {
        await api().delete_manual_items([wid]);
        state.manualWids.delete(wid);
        state.items = state.items.filter((it) => !(String(it.wid) === wid && it.local_source === "手动添加"));
        state.checkedWids.delete(wid);
        renderTable();
        renderWorkshopGrid();
        updateDetailAddButton(state.wsDetail);
        showToast(tr("del_manual_ok", { n: 1 }), "ok");
      } else {
        await addWorkshopItemsToList([state.wsDetail]);
        updateDetailAddButton(state.wsDetail);
      }
    });

    $("ws-detail-btn-dl").addEventListener("click", async () => {
      if (!state.wsDetail || !api()) return;
      await persistPathsNow();
      await persistDownloadPrefsNow();
      if (!$("inp-lib").value.trim() && !$("inp-client").value.trim()) {
        showToast(tr("need_client_or_lib"), "warn");
        return;
      }
      const d = state.wsDetail;
      const existing = state.items.find((it) => String(it.wid) === String(d.wid));
      if (existing && existing.status === "ok" && !existing.missing_preview) {
        showToast(tr("already_up_to_date", { n: 1 }), "ok");
        return;
      }
      if (!isWidInLocalList(d.wid)) {
        await addWorkshopItemsToList([d]);
      }
      const accId = $("sel-account").value || "";
      state.downloadingWids = new Set([String(d.wid)]);
      state.downloadQueueOrder = new Map([[String(d.wid), 0]]);
      renderTable();
      const scrollEl = $("table-scroll");
      if (scrollEl) scrollEl.scrollTop = 0;
      const res = await api().download_selected([String(d.wid)], accId);
      if (res && res.ok) {
        showToast(tr("ws_dl_started", { title: d.title || d.wid }), "ok");
        closeModal("modal-ws-detail");
        switchView("manager");
      } else {
        state.downloadingWids.clear();
        state.downloadQueueOrder.clear();
        renderTable();
        if (res && res.error_key) showToast(tr(res.error_key), "warn");
      }
    });

    $("ws-btn-sub-req").addEventListener("click", () => {
      if (!state.wsDetail || !state.wsDetail.required_items) return;
      const wids = state.wsDetail.required_items.map((x) => String(x.wid));
      requestWorkshopSubscribe(wids, false);
    });

    $("ws-btn-add-req").addEventListener("click", async () => {
      if (!state.wsDetail || !state.wsDetail.required_items) return;
      await addWorkshopItemsToList(state.wsDetail.required_items);
    });

    // Subscribe auth modal buttons
    $("btn-sub-qr-now").addEventListener("click", () => {
      closeModal("modal-sub-auth");
      openQrModalFlow();
    });

    $("btn-sub-open-client").addEventListener("click", () => {
      closeModal("modal-sub-auth");
      const req = state.pendingSubRequest;
      state.pendingSubRequest = null;
      if (req && req.wids && req.wids.length && api()) {
        api().open_steam_client_item(req.wids[0]);
      }
    });

    // Lightbox close
    $("lightbox-close").addEventListener("click", closeLightbox);
    $("modal-lightbox").addEventListener("click", (ev) => {
      if (ev.target === $("modal-lightbox")) closeLightbox();
    });

    // Subscription Table row click, header sort & bulk selection
    $("sub-tbody").addEventListener("click", (ev) => {
      if (ev.target.closest("button")) return;
      const row = ev.target.closest("tr[data-wid]");
      if (!row) return;
      const wid = row.dataset.wid;
      if (state.checkedWids.has(wid)) state.checkedWids.delete(wid);
      else state.checkedWids.add(wid);
      renderTable();
    });

    // Silent Right-Click Copy on Copyable Cells & Map Tokens (no redundant single-item context menu)
    const handleTableContextCopy = (ev) => {
      const copyEl = ev.target.closest("[data-copy-text]");
      if (!copyEl) return;
      const val = (copyEl.getAttribute("data-copy-text") || "").trim();
      if (!val) return;
      ev.preventDefault();
      const td = copyEl.closest("td");
      const btn = td ? td.querySelector(".cell-copy-btn") : null;
      copyCellValue(val, btn);
    };
    $("sub-tbody").addEventListener("contextmenu", handleTableContextCopy);
    $("cli-tbody").addEventListener("contextmenu", handleTableContextCopy);

    document.querySelectorAll("thead th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        if (Date.now() - lastColResizeTime < 180) return;
        sortByColumn(th.getAttribute("data-sort"));
      });
    });

    // Subscription Table Clickable Stat Filter Chips
    const setSubStatusFilter = (st) => {
      state.subFilterStatus = st;
      $("sel-filter-status").value = st;
      renderTable();
    };
    $("sub-chip-total").addEventListener("click", () => {
      state.subFilterQuery = "";
      state.subFilterStatus = "all";
      state.subFilterCategory = "all";
      state.subFilterSource = "all";
      $("inp-sub-filter").value = "";
      $("sel-filter-status").value = "all";
      $("sel-filter-category").value = "all";
      $("sel-filter-source").value = "all";
      renderTable();
    });
    $("sub-chip-missing").addEventListener("click", () => {
      setSubStatusFilter(state.subFilterStatus === "missing" ? "all" : "missing");
    });
    $("sub-chip-update").addEventListener("click", () => {
      setSubStatusFilter(state.subFilterStatus === "update" ? "all" : "update");
    });
    $("sub-chip-checked").addEventListener("click", () => {
      setSubStatusFilter(state.subFilterStatus === "checked" ? "all" : "checked");
    });

    // Subscription Table Inline Filter Bar
    $("inp-sub-filter").addEventListener("input", (ev) => {
      state.subFilterQuery = ev.target.value;
      renderTable();
    });
    $("btn-clear-sub-filter").addEventListener("click", () => {
      state.subFilterQuery = "";
      $("inp-sub-filter").value = "";
      renderTable();
    });
    $("sel-filter-status").addEventListener("change", (ev) => {
      state.subFilterStatus = ev.target.value;
      renderTable();
    });
    $("sel-filter-category").addEventListener("change", (ev) => {
      state.subFilterCategory = ev.target.value;
      renderTable();
    });
    $("sel-filter-source").addEventListener("change", (ev) => {
      state.subFilterSource = ev.target.value;
      renderTable();
    });
    $("btn-reset-sub-filter").addEventListener("click", () => {
      state.subFilterQuery = "";
      state.subFilterStatus = "all";
      state.subFilterCategory = "all";
      state.subFilterSource = "all";
      $("inp-sub-filter").value = "";
      $("sel-filter-status").value = "all";
      $("sel-filter-category").value = "all";
      $("sel-filter-source").value = "all";
      renderTable();
    });

    $("btn-sel-all").addEventListener("click", () => {
      const visible = getFilteredSubItems();
      visible.forEach((it) => state.checkedWids.add(String(it.wid)));
      renderTable();
    });

    $("btn-sel-none").addEventListener("click", () => {
      if (hasActiveSubFilter()) {
        getFilteredSubItems().forEach((it) => state.checkedWids.delete(String(it.wid)));
      } else {
        state.checkedWids.clear();
      }
      renderTable();
    });

    $("btn-unsub-selected").addEventListener("click", async () => {
      const targets = getSubScopeItems()
        .map((it) => String(it.wid))
        .filter((wid) => state.checkedWids.has(wid));
      if (!targets.length) {
        showToast(tr("no_unsub_sel"), "warn");
        return;
      }
      const ok = await showConfirm(tr("confirm_unsub_sel", { n: targets.length }));
      if (!ok) return;
      requestWorkshopSubscribe(targets, true);
    });

    $("btn-del-manual").addEventListener("click", async () => {
      const targets = getSubScopeItems()
        .filter(
          (it) =>
            state.checkedWids.has(String(it.wid)) &&
            (Boolean(it.manual) || String(it.local_source || "").includes("手动"))
        )
        .map((it) => String(it.wid));
      if (!targets.length) {
        showToast(tr("no_manual_sel"), "warn");
        return;
      }
      const res = await api().delete_manual_items(targets);
      const tset = new Set(targets);
      targets.forEach((w) => state.manualWids.delete(w));
      state.items = state.items.filter((it) => !(tset.has(String(it.wid)) && it.local_source === "手动添加"));
      state.items.forEach((it) => {
        if (tset.has(String(it.wid))) it.manual = false;
      });
      targets.forEach((w) => state.checkedWids.delete(w));
      renderTable();
      if (state.wsItems.length) renderWorkshopGrid();
      const removed = res ? res.removed : targets.length;
      const msg = tr("del_manual_ok", { n: removed });
      appendLogs([`[完成] ${msg}`]);
      showToast(msg, "ok");
    });

    // Terminal controls
    $("btn-clear-log").addEventListener("click", () => {
      $("terminal-output").innerHTML = "";
      state.logProgressEls = new Map();
    });
    $("btn-copy-log").addEventListener("click", () => copyText($("terminal-output").innerText || ""));
    $("btn-toggle-log").addEventListener("click", () => {
      state.logCollapsed = !state.logCollapsed;
      updateLogCollapseUI();
      if (api()) api().save_ui_prefs(state.theme, state.lang, state.logCollapsed);
    });

    // Modal closing
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });
    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (ev) => {
        if (ev.target === overlay && overlay.id !== "modal-confirm") {
          closeModal(overlay.id);
        }
      });
    });

    $("btn-confirm-ok").addEventListener("click", () => resolveConfirm(true));
    $("btn-confirm-cancel").addEventListener("click", () => resolveConfirm(false));
    $("btn-confirm-x").addEventListener("click", () => resolveConfirm(false));

    window.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if ($("modal-lightbox").classList.contains("open")) {
          closeLightbox();
        } else if ($("modal-confirm").classList.contains("open")) {
          resolveConfirm(false);
        } else {
          const openIds = ["modal-qr", "modal-sub-auth", "modal-ws-detail", "modal-report", "modal-conflicts", "modal-preset"].filter(
            (id) => $(id) && $(id).classList.contains("open")
          );
          if (openIds.length) {
            openIds.sort((a, b) => (parseInt($(b).style.zIndex || "0", 10) - parseInt($(a).style.zIndex || "0", 10)));
            closeModal(openIds[0]);
          }
        }
      } else if ($("modal-ws-detail").classList.contains("open") && state.wsDetail) {
        if (ev.key === "ArrowLeft") {
          renderStageMedia(state.wsDetail, state.wsMediaIdx - 1, false);
          highlightActiveThumb();
        } else if (ev.key === "ArrowRight") {
          renderStageMedia(state.wsDetail, state.wsMediaIdx + 1, false);
          highlightActiveThumb();
        }
      }
    });
  }

  function updateMaxIcon(isMax) {
    state.isMaximized = isMax;
    const svg = $("icon-max");
    if (!svg) return;
    if (isMax) {
      svg.innerHTML = '<rect x="1.8" y="3.4" width="6.8" height="6.8" rx="1"></rect><path d="M3.6 3.4V2.2a1 1 0 0 1 1-1h5.2a1 1 0 0 1 1 1v5.2a1 1 0 0 1-1 1H8.6"></path>';
    } else {
      svg.innerHTML = '<rect x="2" y="2" width="8" height="8" rx="1.2"></rect>';
    }
  }

  // =========================================================================
  // Bootstrap on pywebviewready
  // =========================================================================

  async function initApp() {
    if (!api()) return;
    const data = await api().get_initial_state();
    if (!data) return;
    state.appMode = data.app_mode === "client" ? "client" : "server";
    state.coldMode = Boolean(data.cold_mode);
    state.running = Boolean(data.running);
    state.accounts = Array.isArray(data.accounts) ? data.accounts : [];
    state.activeAccountId = String(data.active_account_id || "");
    state.logCollapsed = Boolean(data.ui_cfg && data.ui_cfg.log_collapsed);
    state.tagGroups = Array.isArray(data.tag_groups) ? data.tag_groups : [];
    state.manualWids = new Set((data.manual_wids || []).map(String));
    state.subscribedWids = new Set((data.subscribed_wids || []).map(String));

    // Hydrate client config & presets
    const ccfg = data.client_cfg || {};
    state.cliA2sAddr = String(ccfg.server_addr || "127.0.0.1:27015");
    state.cliKeepMods = ccfg.keep_mods !== undefined ? Boolean(ccfg.keep_mods) : true;
    state.cliA2sAuto = Boolean(ccfg.auto_listen);
    state.cliA2sInterval = clampA2sInterval(ccfg.poll_interval_sec !== undefined ? ccfg.poll_interval_sec : 1);
    state.cliA2sReconnect = ccfg.auto_reconnect !== undefined ? Boolean(ccfg.auto_reconnect) : true;
    state.dlMode = data.download_mode === "steamcmd" ? "steamcmd" : "http";
    state.dlThreads = clampDownloadThreads(data.download_threads !== undefined ? data.download_threads : 8);
    state.cliGroupView = true;
    state.subScope = state.appMode === "client" ? "all" : (ccfg.sub_scope === "all" ? "all" : "maps");
    state.cliPresets = Array.isArray(data.presets) ? data.presets : [];

    $("inp-a2s-addr").value = state.cliA2sAddr;
    $("chk-client-keep-mods").checked = state.cliKeepMods;
    $("chk-a2s-auto").checked = state.cliA2sAuto;
    $("inp-a2s-interval").value = String(state.cliA2sInterval);
    $("chk-a2s-reconnect").checked = state.cliA2sReconnect;
    updateDownloadPrefsUI();

    // In client mode, let Workshop Browser show ALL categories by default (not locked to Campaigns)
    if (state.appMode === "client") {
      state.wsSelectedTags = new Set();
      state.wsCollapsedGroups = new Set();
    }

    state.tagZhLookup = {};
    for (const grp of state.tagGroups) {
      for (const t of grp.tags || []) {
        state.tagZhLookup[t.id] = t.zh;
      }
    }

    syncPathInputs(data.cfg || {});
    applyTheme((data.ui_cfg && data.ui_cfg.theme) || "light", false);
    applyLang((data.ui_cfg && data.ui_cfg.lang) || "zh", false);
    updateMaxIcon(Boolean(data.is_maximized));
    renderTagSidebar();

    if (state.appMode === "client") {
      switchView("client");
    } else {
      switchView("manager");
    }

    updateA2sStatusUI();
    if (state.cliA2sAuto) {
      startA2sAutoTimer(true);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    initResizableTable("cli-data-table");
    initResizableTable("sub-data-table");
    if (window.pywebview && window.pywebview.api) {
      initApp();
    } else {
      window.addEventListener("pywebviewready", initApp, { once: true });
    }
  });
})();
