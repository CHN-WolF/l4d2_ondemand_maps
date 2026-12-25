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
      nav_manager: "订阅与按需管理",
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
      cli_preset_empty: "— 暂无预设 —",
      cli_preset_apply: "应用预设",
      cli_preset_save: "保存预设",
      cli_preset_del: "删除",
      cli_keep_mods: "切图时保持非地图 Mod 启用",
      cli_stat_groups: "战役",
      cli_stat_mods: "Mod",
      cli_stat_enabled: "已启用",
      cli_no_conflict: "✓ 无冲突",
      cli_conflict_badge: "⚠ 冲突 {n} 处",
      cli_view_grouped: "按战役成组",
      cli_view_flat: "逐个 VPK",
      cli_st_partial: "部分启用",
      cli_select_first: "请先在列表中勾选至少一个条目。",
      cli_solo_btn: "只启此图",
      cli_solo_tip: "仅启用此战役，自动禁用其他三方战役（保留常驻 Mod）",
      cli_insp_empty_title: "选择一项查看详情",
      cli_insp_empty_desc: "点击左侧列表任意战役或 Mod，在此查看封面、关卡代码、冲突并快捷启停",
      cli_insp_enable: "启用此项",
      cli_insp_disable: "停用此项",
      cli_insp_enable_camp: "启用此战役",
      cli_insp_disable_camp: "停用此战役",
      cli_insp_open_ws: "查看完整创意工坊详情",
      cli_insp_conflict_fmt: "⚠ 与 {n} 项存在文件重叠",
      cli_insp_inspect: "排查 →",
      cli_insp_maps_hdr: "包含关卡 ({n}) · 点击复制",
      cli_insp_copy_all: "复制全部",
      cli_insp_files_hdr: "VPK 文件 ({n})",
      cli_insp_copy_title: "复制战役 / Mod 名称",
      cli_insp_copy_wid: "点击复制工坊 ID",
      cli_insp_author: "作者：{author}",
      cli_insp_no_cover: "本地暂无封面图",
      cli_status_toggle_tip: "点击直接切换启用 / 禁用",
      cli_local_vpk_tag: "本地 VPK",
      cli_local_vpk_tip: "非工坊数字文件名（手动放置在 addons 根目录）：{file}",
      cli_insp_search_ws: "在创意工坊搜索同名作品",
      sub_insp_empty_title: "选择一项查看详情",
      sub_insp_empty_desc: "点击左侧列表任意工坊条目，在此预览封面、复制名称/ID 或快捷下载与管理",
      sub_insp_dl_now: "下载 / 更新",
      sub_insp_up_to_date: "本地已最新",
      sub_insp_updated_at: "最后更新：{date}",
      sub_insp_tags_hdr: "工坊标签",
      sub_insp_path_hdr: "本地文件路径",
      cli_size_tip: "总占用 {total} · 已启用 {enabled}",
      cli_disable_maps: "禁全部战役",
      cli_filter_ph: "搜索名称、地图代码、工坊 ID、文件名...",
      cli_st_all: "全部状态",
      cli_st_on: "已启用",
      cli_st_off: "已禁用",
      cli_st_conflict: "存在冲突",
      cli_col_cat: "分类",
      cli_col_title: "战役 / Mod 名称",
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
      btn_qr_login: "扫码登录",
      btn_logout: "退出/注销",
      mode_ondemand: "按需加载模式 (秒启, 投票时挂载)",
      mode_full: "未开启按需模式",
      btn_check: "同步订阅 / 检测更新",
      btn_download: "下载 / 更新",
      btn_index: "重建索引",
      btn_stop: "中止任务",
      btn_report: "查看同步报告",
      search_ph: "关键词 / 工坊 ID / 链接...",
      btn_search: "搜索创意工坊",
      sub_title: "Steam 创意工坊订阅列表",
      stat_total: "共",
      stat_ok: "已下载",
      stat_missing: "未下载",
      stat_update: "可更新",
      btn_unsub_selected: "取消订阅",
      btn_del_manual: "删除",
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
      no_unsub_only_local: "所选条目均未在 Steam 账号订阅（属于手动项或本地 addons），如需删除本地文件请点击「删除」。",
      confirm_unsub_sel: "确定要从 Steam 账号取消订阅已勾选的 {n} 个创意工坊地图吗？\n\n取消订阅后将自动删除本地对应的地图文件（手动添加列表中的条目将保留）。",
      confirm_unsub_sel_skip_local: "已勾选条目中有 {n} 个为 Steam 订阅项（已自动跳过 {skip} 个未订阅的手动/本地项）。\n\n确定从 Steam 账号取消订阅这 {n} 项并删除本地对应地图文件吗？",
      ws_unsub_clean_ok: "已取消订阅 {n} 项并清理本地文件（释放 {size}）。",
      sub_auth_qr_unsub: "立即扫码登录并取消订阅",
      no_del_sel: "请先在列表中勾选至少一个要删除的条目。",
      no_del_nothing_local: "所选条目均为未下载的纯订阅项，本地没有可删除的文件；如需退订请点击「取消订阅」。",
      confirm_del_local_title: "确认删除本地文件",
      del_local_ok: "已删除 {n} 项（清理 {files} 个本地文件，释放 {size}）。",
      del_local_manual_only_ok: "已移除 {n} 个手动添加条目。",
      col_idx: "#",
      col_wid: "工坊 ID",
      col_title: "战役 / Mod 名称",
      col_size: "大小",
      col_status: "状态",
      col_source: "来源",
      empty_title: "暂无地图订阅数据",
      empty_desc: "点击上方「同步订阅 / 检测更新」加载账号订阅，或切换到「创意工坊浏览」搜索并添加地图",
      log_title: "运行日志",
      btn_copy_log: "复制",
      btn_clear: "清空日志",
      btn_collapse: "折叠",
      btn_expand: "展开",
      no_acc: "未登录 / 未检测到本地 Steam 账号",
      no_selection: "请先在列表中勾选至少一个需要下载或更新的地图。",
      already_up_to_date: "所选 {n} 个条目本地均已下载且为最新版本，无需重复下载。",
      dl_skipped_ok: "已自动跳过 {skip} 个已最新条目，开始下载/更新 {n} 项。",
      del_manual_ok: "已从 workshop_sources.txt 删除 {n} 个手动条目。",
      need_paths: "请先设置「服务端目录」和「按需地图库」路径。",
      need_lib: "请先设置「按需地图库」路径。",
      confirm_title: "确认操作",
      confirm_enable: "将从客户端目录与缓存建立软连接到按需地图库（不改变客户端 addons 文件夹），并将服务端 addons\\workshop 切换为按需挂载。\n\n请确保已关闭 srcds.exe，确认继续？",
      confirm_disable: "将关闭服务端按需加载模式并清理服务端 workshop 挂载点（不会改变客户端 addons 文件夹）。\n\n请确保已关闭 srcds.exe，确认继续？",
      need_admin_title: "需要管理员权限",
      need_admin_symlink: "创建软连接需要管理员权限（或在 Windows 设置中开启「开发人员模式」）。\n\n是否立即以管理员身份重启本工具？",
      cross_drive_title: "无法跨盘创建零空间硬链接",
      cross_drive_msg: "检测到地图源文件与「按需地图库」不在同一个盘符（NTFS 硬链接无法跨盘，且服务端加载 0 KB 软连接会闪退）。\n\n请打开「设置」，将「按需地图库」路径改到与地图相同的盘符下，即可免管理员权限完成建库。\n\n是否立即打开设置？",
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
      src_manual_cache: "手动冷库",
      src_srv_addons: "服务端 addons",
      src_srv_ws: "服务端 workshop",
      sub_local_vpk_badge: "本地 VPK",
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
      ws_comments_tab: "评论",
      ws_comments_title: "玩家评论",
      ws_jump_comments: "跳至评论区",
      ws_comments_refresh: "刷新",
      ws_comments_post_steam: "前往 Steam 留言",
      ws_comments_loading: "正在加载评论...",
      ws_comments_empty: "暂无玩家评论。",
      ws_comments_disabled: "作者已关闭此物品的评论区。",
      ws_comments_retry: "重试",
      ws_comments_err_fmt: "评论加载失败：{err}",
      ws_comments_author_badge: "作者",
      ws_comments_pinned_badge: "置顶",
      ws_comments_range_fmt: "第 {from}–{to} 条 / 共 {total} 条",
      ws_comments_per_10: "10 条/页",
      ws_comments_per_20: "20 条/页",
      ws_comments_per_30: "30 条/页",
      ws_comments_spoiler_tip: "点击显示或隐藏剧透内容",
      ws_comments_card_tip: "{n} 条评论",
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
      // Global unified UI & Settings modal strings
      nav_my_library: "我的图库",
      header_acc_unset: "未登录",
      header_settings: "设置",
      cli_a2s_short: "A2S",
      cli_a2s_sync_short: "查服启图",
      cli_a2s_connect_short: "连服",
      cli_a2s_auto_short: "监听",
      cli_a2s_reconnect_short: "自动重连",
      cli_preset_apply_short: "应用",
      cli_preset_save_short: "保存",
      cli_lib_title: "我的图库 (本地 VPK + 工坊订阅)",
      cli_stat_pending: "未下载 / 更新",
      cli_rescan_short: "扫描本地",
      cli_sync_subs: "同步订阅 / 检测更新",
      btn_stop_short: "中止",
      cli_keep_mods_short: "切图保留 Mod",
      cli_st_pending: "未下载 / 可更新",
      cli_st_cloud_missing: "未下载",
      cli_upd_tag: "↑ 可更新",
      btn_report_short: "同步报告",
      cold_toggle_on: "按需冷加载",
      cold_toggle_off: "按需冷加载",
      scope_all_short: "全部",
      scope_maps_short: "仅战役",
      settings_modal_title: "环境目录、Steam 账号与下载设置",
      settings_sec_paths: "目录路径",
      settings_sec_acc: "Steam 账号与云端订阅授权",
      settings_sec_dl: "下载通道与并发线程",
      settings_dl_hint: "推荐 HTTP 多线程（支持 1～16 线程分片 + 断点续传 + 自动走系统代理）",
      btn_done_settings: "完成",
      cli_insp_dl_btn: "立即下载",
      cli_insp_update_btn: "更新此项",
      cli_engine_hint_fmt: "{engine} · {threads} 线程",
      cli_dl_none_pending: "当前没有未下载或可更新的条目（可先点击「同步订阅 / 检测更新」检查云端状态）。",
      cli_no_local_to_toggle: "已勾选条目均为未下载项，请先下载后再启用/禁用。",
      cli_no_wid_for_unsub: "已勾选条目中没有关联 Steam 工坊订阅的项目（纯本地 VPK 请使用「删除」）。",
      cli_no_del_target: "已勾选条目没有可删除的本地文件或手动记录。",
      terminal_summary_running: "任务执行中...",
      // 3-State Inspector Drawer strings
      insp_checked_one: "✓ 已勾选 1 项",
      insp_clear_sel: "✕ 取消勾选",
      insp_ov_cli_title: "我的图库概览",
      insp_ov_srv_title: "服务端订阅概览",
      insp_ov_status_ok: "本地正常",
      insp_ov_status_warn: "有待处理",
      insp_kpi_total_size: "总占用 · {n} VPK",
      insp_kpi_enabled_size: "已启用 · {n} 项",
      insp_kpi_camp_mod: "三方战役 / Mod",
      insp_kpi_pending: "未下载 / 可更新",
      insp_kpi_pending_val: "{n} 项",
      insp_kpi_srv_total: "当前范围订阅总数",
      insp_kpi_srv_size: "条目累计体积",
      insp_kpi_srv_ok: "本地已最新",
      insp_health_ok: "✓ 当前已启用 VPK 无文件冲突",
      insp_global_tools: "全局快捷工具",
      insp_disable_all_camps: "一键禁用全部三方战役（保留 Mod）",
      insp_srv_select_pending: "勾选全部待下载 / 更新 ({n})",
      insp_srv_cold_on: "按需冷加载：已开启",
      insp_srv_cold_off: "按需冷加载：未开启",
      cold_desc_on: "已开启 · 零空间软连接秒启，投票换图动态挂载",
      cold_desc_off: "未开启 · 当前为常规全量加载模式",
      insp_all_enable: "全部启用",
      insp_all_disable: "全部禁用",
      confirm_enable_all: "确定将本地全部 {n} 个 VPK（含所有三方战役与 Mod）一次性启用吗？\n\n注意：同时启用大量三方战役可能引起地图资源冲突。",
      confirm_disable_all: "确定将本地全部 {n} 个 VPK（含所有战役与 Mod）一次性禁用吗？",
      insp_srv_all_uptodate: "✓ 当前 {n} 项均为本地最新，无需下载",
      insp_srv_empty_hint: "点击右上角「同步订阅 / 检测更新」即可拉取账号工坊列表",
      insp_cli_tips_html: "<strong>快捷操作</strong><br/>• <b>单击行</b>：选中该项并在右侧查看详情<br/>• <b>点复选框 / Shift</b>：追加多选进入批量面板<br/>• <b>双击行</b>：快速切换启用 / 禁用<br/>• <b>右键名称 / ID</b>：直接复制，零干扰",
      insp_srv_tips_html: "<strong>快捷操作</strong><br/>• <b>单击行</b>：选中该项并在右侧查看详情<br/>• <b>点复选框 / Shift</b>：追加多选进入批量面板<br/>• <b>表头复选框</b>：一键全选 / 清空当前列表<br/>• <b>右键名称 / ID</b>：直接复制，零干扰",
      insp_batch_count: "已勾选 {n} 项",
      insp_batch_cli_meta: "{camps} 战役 · {mods} Mod · 共 {vpks} VPK · 总计 {size}",
      insp_batch_cli_status: "状态：{on} 已启用 / {off} 已禁用{pend}",
      insp_batch_pend_suffix: " / {n} 待下载更新",
      insp_batch_srv_meta: "共 {n} 个工坊条目 · 累计 {size}",
      insp_batch_srv_status: "状态：{ok} 已下载 / {upd} 可更新 / {miss} 未下载",
      insp_batch_dl_btn: "批量下载 / 更新 ({n})",
      insp_batch_en_btn: "批量启用 ({n})",
      insp_batch_dis_btn: "批量禁用 ({n})",
      insp_batch_unsub_btn: "批量取消订阅",
      insp_batch_del_btn: "批量删除",
      insp_batch_list_hdr: "已选清单（点 × 可单项移出）",
      insp_batch_more: "… 还有 {n} 项未展开",
      // Server Deployment Mode (Dedicated vs Client Reuse)
      settings_sec_deploy: "地图存储来源（部署模式）",
      settings_deploy_auto: "首启按本机环境自动推荐",
      deploy_dedicated_title: "独立服务器（无需客户端）",
      deploy_dedicated_desc: "适合云主机 / 独立开服机：仅填服务端与地图库，地图自动下载至地图库 _workshop_cache。",
      deploy_reuse_title: "同机复用客户端（零重复下载）",
      deploy_reuse_desc: "适合本机兼跑客户端 + 服务端：直接软连接复用本机客户端工坊地图，省去重复占盘。",
      btn_detect_client: "自动探测",
      settings_dedicated_note: "当前为独立服务器模式：无需安装 L4D2 客户端，所有工坊地图自动下载并缓存在按需地图库 _workshop_cache 目录（不影响切回客户端模式）。",
      detect_client_ok: "已自动探测到客户端目录：{path}",
      detect_client_fail: "未在本机自动探测到 Steam L4D2 客户端，请手动点击「浏览」选择。",
      // Server Console (Source RCON + Local Log Tailing)
      nav_console: "服务器控制台",
      rcon_btn_save_profile: "保存配置",
      rcon_btn_del_profile: "删除",
      rcon_pass_ph: "RCON 密码",
      rcon_pass_saved_ph: "已加密保存（留空沿用）",
      rcon_btn_detect: "探测本服",
      rcon_btn_connect: "连接",
      rcon_btn_connecting: "连接中...",
      rcon_btn_disconnect: "断开",
      rcon_state_disconnected: "未连接",
      rcon_state_connecting: "连接中...",
      rcon_state_connected: "已连接",
      rcon_state_auth_failed: "认证失败",
      rcon_state_error: "连接失败",
      rcon_tail_sm: "SM日志",
      rcon_tail_con: "console.log",
      rcon_prof_custom: "临时连接（未保存）",
      rcon_filter_all: "全部",
      rcon_filter_rcon: "RCON",
      rcon_filter_logs: "本地日志",
      rcon_autoscroll: "自动滚动",
      rcon_btn_clear: "清屏",
      rcon_empty_pw_banner: "检测到本机 server.cfg 未设置 rcon_password（为空时无法通过 RCON 连接）。",
      rcon_btn_setup_local: "一键设置密码",
      rcon_cmd_ph: "输入 SRCDS / SourceMod 命令（Enter 发送 · ↑↓ 历史 · Tab 补全）...",
      rcon_btn_send: "发送",
      rcon_welcome: "服务器控制台已就绪。支持本机与远程 Valve Source RCON 连接，以及本机 SourceMod / console.log 实时追踪。",
      rcon_sec_status: "服务器状态",
      rcon_ar_off: "手动",
      rcon_btn_refresh: "刷新",
      rcon_lbl_hostname: "服务器",
      rcon_lbl_map: "当前地图",
      rcon_lbl_players: "在线人数",
      rcon_lbl_mounted: "冷库挂载",
      rcon_mounted_none: "未挂载 / 空",
      rcon_sec_players: "在线玩家",
      rcon_show_bots: "显示BOT",
      rcon_hide_bots: "隐藏BOT",
      rcon_players_empty: "连接服务器后显示在线玩家",
      rcon_players_none: "当前无真人玩家在线",
      rcon_btn_kick: "踢出",
      rcon_btn_ban: "封禁",
      rcon_copy_sid_tip: "点击复制 SteamID",
      rcon_sec_maps: "快捷换图",
      rcon_btn_reload_catalog: "刷新列表",
      rcon_map_filter_ph: "搜索冷库或官方地图名...",
      rcon_btn_switch_map: "切图",
      rcon_grp_cold: "按需冷库战役",
      rcon_grp_official: "官方战役",
      rcon_no_maps: "无匹配地图",
      rcon_sec_quick_od: "按需冷加载",
      rcon_q_od_status: "冷库状态",
      rcon_q_od_reload: "重载图库",
      rcon_q_od_unload: "卸载冷库",
      rcon_q_od_plugin: "重载插件",
      rcon_sec_quick_ops: "服务器运维",
      rcon_q_plugins: "插件列表",
      rcon_q_od_force: "强制卸载",
      rcon_diff_easy: "简单 (Easy)",
      rcon_diff_normal: "普通 (Normal)",
      rcon_diff_hard: "高级 (Hard)",
      rcon_diff_impossible: "专家 (Impossible)",
      rcon_btn_diff: "改难度",
      rcon_say_ph: "全服公告 (say)...",
      rcon_btn_say: "广播",
      rcon_prof_title: "保存服务器配置",
      rcon_prof_name: "配置名称",
      rcon_prof_name_ph: "例如：本机服 / 腾讯云服",
      rcon_prof_addr: "服务器地址 (host:port)",
      rcon_prof_pass: "RCON 密码（Windows DPAPI 加密存储）",
      rcon_prof_pass_ph: "留空则保留原已存密码",
      rcon_prof_is_local: "本机服务器（允许实时追踪本地 SourceMod / console 日志）",
      rcon_prof_tail_sm: "连接后自动追踪 SourceMod 日志",
      rcon_prof_tail_con: "连接后自动追踪 console.log",
      rcon_prof_saved: "已保存服务器配置：{name}",
      rcon_prof_deleted: "已删除服务器配置",
      rcon_confirm_del_prof: "确定删除已保存的服务器配置「{name}」吗？",
      rcon_setup_title: "配置本机 server.cfg 的 RCON 密码",
      rcon_setup_desc: "将在本机 left4dead2/cfg/server.cfg 中写入 rcon_password（保留原有注释）。如服务器已在运行，请在服务端窗口执行 exec server.cfg 或重启后生效。",
      rcon_setup_pw_lbl: "新的 RCON 密码（请勿含引号或分号）",
      rcon_setup_apply: "写入 server.cfg",
      rcon_setup_ok: "已写入 rcon_password 到 {path}。请先在服务端执行 exec server.cfg 或重启服务器，再点击连接。",
      rcon_ban_dur_lbl: "封禁时长",
      rcon_ban_10m: "10 分钟",
      rcon_ban_30m: "30 分钟",
      rcon_ban_60m: "60 分钟",
      rcon_ban_1d: "1 天 (1440 分钟)",
      rcon_ban_7d: "7 天",
      rcon_ban_perm: "永久封禁 (0)",
      rcon_pact_reason_lbl: "原因（可选）",
      rcon_pact_reason_ph: "例如：挂机 / 违规",
      rcon_kick_title: "踢出玩家",
      rcon_ban_title: "封禁玩家",
      rcon_err_empty_pw: "请输入 RCON 密码，或先为本机服设置 rcon_password。",
      rcon_err_not_conn: "尚未连接到服务器 RCON。",
      rcon_err_no_local: "请先在顶部「设置」中配置本机服务端 left4dead2 目录。",
      rcon_detect_ok: "已探测到本机服 {addr}（来源：{src}），并自动读取 rcon_password。",
      rcon_detect_ok_nopw: "已探测到本机服 {addr}（来源：{src}），但 server.cfg 的 rcon_password 为空。",
      rcon_detect_fail: "未探测到本机服务端目录或运行中的 srcds 进程。",
      rcon_confirm_switch_map: "确定通过 RCON 切换服务器地图到 {map} 吗？\n\n执行命令：{cmd}",
      rcon_confirm_force_unload: "确定执行 sm_od_unload force 强制卸载当前冷库战役吗？\n\n若当前正在运行该三方图可能导致客户端断线。",
      rcon_switch_this_map: "▶ 服务器切到此图 ({map})",
      rcon_btn_switch_map_sent: "已发送切图命令：{cmd}",
      rcon_auth_warn: "RCON 密码认证失败，已立即停止（不会自动重试，避免触发 sv_rcon_banpenalty IP 封禁）。请核对密码或 server.cfg。",
    },
    en: {
      title: "L4D2 Workshop & Map Manager · Server",
      subtitle: "On-Demand Cold Loader · Zero-Space Symlinks · Offline Workshop Sync",
      title_client: "L4D2 Workshop & Map Manager · Client",
      subtitle_client: "Grouped Campaign Toggle · VPK Conflict Detector · Presets · A2S Sync",
      mode_tab_server: "Server",
      mode_tab_client: "Client",
      nav_manager: "Subscriptions & Library",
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
      cli_open_dir: "Addons Dir",
      cli_launch_game: "Launch L4D2",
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
      cli_preset_empty: "— No Presets —",
      cli_preset_apply: "Apply",
      cli_preset_save: "Save Preset",
      cli_preset_del: "Delete",
      cli_keep_mods: "Keep non-map Mods enabled when switching campaigns",
      cli_stat_groups: "Campaigns",
      cli_stat_mods: "Mods",
      cli_stat_enabled: "Enabled",
      cli_no_conflict: "✓ No Conflicts",
      cli_conflict_badge: "⚠ {n} Conflicts",
      cli_view_grouped: "Grouped",
      cli_view_flat: "Flat VPKs",
      cli_st_partial: "Partial",
      cli_select_first: "Please check at least one item in the list first.",
      cli_solo_btn: "Solo",
      cli_solo_tip: "Enable only this campaign and disable all other campaigns (keep Mods)",
      cli_insp_empty_title: "Select an Item",
      cli_insp_empty_desc: "Click any campaign or Mod on the left to inspect cover, map codes, conflicts, and toggle quickly.",
      cli_insp_enable: "Enable",
      cli_insp_disable: "Disable",
      cli_insp_enable_camp: "Enable Campaign",
      cli_insp_disable_camp: "Disable Campaign",
      cli_insp_open_ws: "View Full Workshop Details",
      cli_insp_conflict_fmt: "⚠ Overlaps with {n} item(s)",
      cli_insp_inspect: "Inspect →",
      cli_insp_maps_hdr: "Maps ({n}) · Click to Copy",
      cli_insp_copy_all: "Copy All",
      cli_insp_files_hdr: "VPK Files ({n})",
      cli_insp_copy_title: "Copy Campaign / Mod Title",
      cli_insp_copy_wid: "Click to Copy Workshop ID",
      cli_insp_author: "By {author}",
      cli_insp_no_cover: "No Local Preview",
      cli_status_toggle_tip: "Click to toggle Enabled / Disabled",
      cli_local_vpk_tag: "Local VPK",
      cli_local_vpk_tip: "Non-Workshop VPK in addons folder: {file}",
      cli_insp_search_ws: "Search on Workshop",
      sub_insp_empty_title: "Select an Item",
      sub_insp_empty_desc: "Click any Workshop item on the left to preview cover, copy title/ID, download, or manage.",
      sub_insp_dl_now: "Download / Update",
      sub_insp_up_to_date: "Up to Date",
      sub_insp_updated_at: "Updated: {date}",
      sub_insp_tags_hdr: "Workshop Tags",
      sub_insp_path_hdr: "Local File Path",
      cli_size_tip: "Total {total} · Enabled {enabled}",
      cli_disable_maps: "Disable All Campaigns",
      cli_filter_ph: "Search title, map name, Workshop ID, filename...",
      cli_st_all: "All States",
      cli_st_on: "Enabled",
      cli_st_off: "Disabled",
      cli_st_conflict: "Conflicted",
      cli_col_cat: "Category",
      cli_col_title: "Campaign / Mod Title",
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
      btn_qr_login: "QR Login",
      btn_logout: "Logout",
      mode_ondemand: "On-Demand Mode (Instant Boot, Mount on Vote)",
      mode_full: "On-Demand Mode Disabled",
      btn_check: "Sync / Check Updates",
      btn_download: "Download / Update",
      btn_index: "Rebuild Index",
      btn_stop: "Stop Task",
      btn_report: "View Sync Report",
      search_ph: "Keyword / Workshop ID / URL...",
      btn_search: "Search Workshop",
      sub_title: "Steam Workshop Subscriptions",
      stat_total: "Total",
      stat_ok: "Downloaded",
      stat_missing: "Missing",
      stat_update: "Update",
      btn_unsub_selected: "Unsubscribe",
      btn_del_manual: "Delete",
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
      no_unsub_only_local: "Selected items are not subscribed on Steam (manual/local addons only). Use \"Delete\" to remove local files.",
      confirm_unsub_sel: "Unsubscribe {n} checked Workshop item(s) from your Steam account?\n\nDownloaded local files for these items will be deleted automatically (manually added items are kept).",
      confirm_unsub_sel_skip_local: "{n} checked item(s) are Steam subscriptions ({skip} unsubscribed local/manual item(s) skipped).\n\nUnsubscribe these {n} item(s) and delete their local files?",
      ws_unsub_clean_ok: "Unsubscribed {n} item(s) and freed {size} locally.",
      sub_auth_qr_unsub: "QR Login & Unsubscribe",
      no_del_sel: "Please check at least one item in the list to delete.",
      no_del_nothing_local: "Selected items are undownloaded Steam subscriptions with no local files. Use \"Unsubscribe\" to remove them from your Steam account.",
      confirm_del_local_title: "Confirm Local Deletion",
      del_local_ok: "Deleted {n} item(s) ({files} local file(s), freed {size}).",
      del_local_manual_only_ok: "Removed {n} manual item(s).",
      col_idx: "#",
      col_wid: "Workshop ID",
      col_title: "Campaign / Mod Title",
      col_size: "Size",
      col_status: "Status",
      col_source: "Source",
      empty_title: "No Workshop Maps Loaded",
      empty_desc: "Click \"Sync / Check Updates\" above or switch to \"Workshop Browser\" to discover and add maps.",
      log_title: "Console Output",
      btn_copy_log: "Copy",
      btn_clear: "Clear Log",
      btn_collapse: "Collapse",
      btn_expand: "Expand",
      no_acc: "Not signed in / No local Steam account",
      no_selection: "Please check at least one map to download or update.",
      already_up_to_date: "All {n} selected item(s) are already downloaded and up to date.",
      dl_skipped_ok: "Skipped {skip} up-to-date item(s); downloading {n} pending item(s).",
      del_manual_ok: "Removed {n} manual item(s) from workshop_sources.txt.",
      need_paths: "Please configure Server Dir and Map Library first.",
      need_lib: "Please configure Map Library path first.",
      confirm_title: "Confirm Action",
      confirm_enable: "This will index maps via zero-space symlinks (without modifying client addons) and switch server addons\\workshop to on-demand mounting.\n\nMake sure srcds.exe is closed. Continue?",
      confirm_disable: "This will disable on-demand mode and clear the server workshop mount (client addons will not be touched).\n\nMake sure srcds.exe is closed. Continue?",
      need_admin_title: "Administrator Privileges Required",
      need_admin_symlink: "Creating symlinks requires Administrator privileges (or Windows Developer Mode).\n\nRestart this tool as Administrator now?",
      cross_drive_title: "Cross-Drive Hardlink Not Supported",
      cross_drive_msg: "Map source files and the On-Demand Map Library are on different drives (NTFS hardlinks cannot cross drives, and srcds.exe crashes on 0 KB symlinks).\n\nOpen Settings and place the On-Demand Map Library on the same drive as your map files — no Administrator privileges required.\n\nOpen Settings now?",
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
      src_manual_cache: "Manual Cache",
      src_srv_addons: "Server addons",
      src_srv_ws: "Server workshop",
      sub_local_vpk_badge: "Local VPK",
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
      ws_comments_tab: "Comments",
      ws_comments_title: "Comments",
      ws_jump_comments: "Jump to Comments",
      ws_comments_refresh: "Refresh",
      ws_comments_post_steam: "Post on Steam",
      ws_comments_loading: "Loading comments...",
      ws_comments_empty: "No comments yet.",
      ws_comments_disabled: "Comments are disabled for this item.",
      ws_comments_retry: "Retry",
      ws_comments_err_fmt: "Failed to load comments: {err}",
      ws_comments_author_badge: "Author",
      ws_comments_pinned_badge: "Pinned",
      ws_comments_range_fmt: "Showing {from}–{to} of {total}",
      ws_comments_per_10: "10 / page",
      ws_comments_per_20: "20 / page",
      ws_comments_per_30: "30 / page",
      ws_comments_spoiler_tip: "Click to reveal/hide spoiler",
      ws_comments_card_tip: "{n} comments",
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
      // Global unified UI & Settings modal strings
      nav_my_library: "My Library",
      header_acc_unset: "Sign In",
      header_settings: "Settings",
      cli_a2s_short: "A2S",
      cli_a2s_sync_short: "Sync Map",
      cli_a2s_connect_short: "Connect",
      cli_a2s_auto_short: "Watch",
      cli_a2s_reconnect_short: "Reconn",
      cli_preset_apply_short: "Apply",
      cli_preset_save_short: "Save",
      cli_lib_title: "My Library",
      cli_stat_pending: "Pending",
      cli_rescan_short: "Scan Local",
      cli_sync_subs: "Sync / Check Updates",
      btn_stop_short: "Stop",
      cli_keep_mods_short: "Keep Mods",
      cli_st_pending: "Undownloaded / Updates",
      cli_st_cloud_missing: "Not Downloaded",
      cli_upd_tag: "↑ Update",
      btn_report_short: "Report",
      cold_toggle_on: "On-Demand Cold",
      cold_toggle_off: "On-Demand Cold",
      scope_all_short: "All",
      scope_maps_short: "Campaigns",
      settings_modal_title: "Paths, Steam Account & Download Settings",
      settings_sec_paths: "Directories",
      settings_sec_acc: "Steam Account & Cloud Auth",
      settings_sec_dl: "Download Engine & Threads",
      settings_dl_hint: "HTTP Multi-Thread recommended (1-16 chunks, resume support & system proxy)",
      btn_done_settings: "Done",
      cli_insp_dl_btn: "Download Now",
      cli_insp_update_btn: "Update Now",
      cli_engine_hint_fmt: "{engine} · {threads}T",
      cli_dl_none_pending: "No items need downloading or updating (click 'Sync Subs / Updates' first).",
      cli_no_local_to_toggle: "Selected items are not downloaded yet. Download them first.",
      cli_no_wid_for_unsub: "No Steam-subscribed items in selection (use Delete for local VPKs).",
      cli_no_del_target: "No local files or manual items to delete in selection.",
      terminal_summary_running: "Running...",
      // 3-State Inspector Drawer strings
      insp_checked_one: "✓ 1 Item Selected",
      insp_clear_sel: "✕ Clear",
      insp_ov_cli_title: "My Library Overview",
      insp_ov_srv_title: "Subscriptions Overview",
      insp_ov_status_ok: "Healthy",
      insp_ov_status_warn: "Action Needed",
      insp_kpi_total_size: "Total · {n} VPKs",
      insp_kpi_enabled_size: "Enabled · {n}",
      insp_kpi_camp_mod: "Campaigns / Mods",
      insp_kpi_pending: "Undownloaded / Updates",
      insp_kpi_pending_val: "{n} items",
      insp_kpi_srv_total: "Scoped Subscriptions",
      insp_kpi_srv_size: "Combined Size",
      insp_kpi_srv_ok: "Up to Date",
      insp_health_ok: "✓ No conflicts among enabled VPKs",
      insp_global_tools: "Quick Actions",
      insp_disable_all_camps: "Disable All Campaigns (Keep Mods)",
      insp_srv_select_pending: "Select All Pending ({n})",
      insp_srv_cold_on: "On-Demand Cold Loader: ON",
      insp_srv_cold_off: "On-Demand Cold Loader: OFF",
      cold_desc_on: "Enabled · Zero-space symlinks & dynamic vote mount",
      cold_desc_off: "Disabled · Standard full-load mode",
      insp_all_enable: "Enable All",
      insp_all_disable: "Disable All",
      confirm_enable_all: "Enable all {n} local VPKs (campaigns & mods) at once?\n\nNote: Enabling many custom campaigns simultaneously may cause asset conflicts.",
      confirm_disable_all: "Disable all {n} local VPKs (campaigns & mods) at once?",
      insp_srv_all_uptodate: "✓ All {n} items are up to date locally",
      insp_srv_empty_hint: "Click 'Sync Subs / Check Updates' above to fetch your Workshop list",
      insp_cli_tips_html: "<strong>Quick Tips</strong><br/>• <b>Click row</b>: Select item & inspect details<br/>• <b>Checkbox / Shift</b>: Multi-select for batch actions<br/>• <b>Double-click row</b>: Quick enable / disable<br/>• <b>Right-click title / ID</b>: Instant copy",
      insp_srv_tips_html: "<strong>Quick Tips</strong><br/>• <b>Click row</b>: Select item & inspect details<br/>• <b>Checkbox / Shift</b>: Multi-select for batch actions<br/>• <b>Header checkbox</b>: Select / clear all visible<br/>• <b>Right-click title / ID</b>: Instant copy",
      insp_batch_count: "{n} Items Selected",
      insp_batch_cli_meta: "{camps} campaigns · {mods} mods · {vpks} VPKs · {size}",
      insp_batch_cli_status: "Status: {on} enabled / {off} disabled{pend}",
      insp_batch_pend_suffix: " / {n} pending",
      insp_batch_srv_meta: "{n} Workshop items · Total {size}",
      insp_batch_srv_status: "Status: {ok} downloaded / {upd} updates / {miss} missing",
      insp_batch_dl_btn: "Batch Download / Update ({n})",
      insp_batch_en_btn: "Enable ({n})",
      insp_batch_dis_btn: "Disable ({n})",
      insp_batch_unsub_btn: "Batch Unsubscribe",
      insp_batch_del_btn: "Batch Delete",
      insp_batch_list_hdr: "Selected Items (click × to remove)",
      insp_batch_more: "… and {n} more items",
      // Server Deployment Mode (Dedicated vs Client Reuse)
      settings_sec_deploy: "Map Storage Mode (Server Deployment)",
      settings_deploy_auto: "Auto-recommended on launch",
      deploy_dedicated_title: "Dedicated Server (No Client)",
      deploy_dedicated_desc: "For VPS / standalone hosts: only Server & Library paths needed; maps download to _workshop_cache.",
      deploy_reuse_title: "Co-located Client Reuse",
      deploy_reuse_desc: "For same-PC client + server: symlink maps from your Steam L4D2 client to avoid duplicate downloads.",
      btn_detect_client: "Detect",
      settings_dedicated_note: "Dedicated Server mode: no L4D2 client required. All Workshop maps download to <Library>/_workshop_cache (Client Mode remains unaffected).",
      detect_client_ok: "Detected L4D2 client directory: {path}",
      detect_client_fail: "Could not auto-detect Steam L4D2 client. Click Browse to locate it manually.",
      // Server Console (Source RCON + Local Log Tailing)
      nav_console: "Server Console",
      rcon_btn_save_profile: "Save Profile",
      rcon_btn_del_profile: "Delete",
      rcon_pass_ph: "RCON Password",
      rcon_pass_saved_ph: "Saved (encrypted, leave blank to reuse)",
      rcon_btn_detect: "Detect Local",
      rcon_btn_connect: "Connect",
      rcon_btn_connecting: "Connecting...",
      rcon_btn_disconnect: "Disconnect",
      rcon_state_disconnected: "Disconnected",
      rcon_state_connecting: "Connecting...",
      rcon_state_connected: "Connected",
      rcon_state_auth_failed: "Auth Failed",
      rcon_state_error: "Error",
      rcon_tail_sm: "SM Logs",
      rcon_tail_con: "console.log",
      rcon_prof_custom: "Ad-hoc (Unsaved)",
      rcon_filter_all: "All",
      rcon_filter_rcon: "RCON",
      rcon_filter_logs: "Local Logs",
      rcon_autoscroll: "Auto-scroll",
      rcon_btn_clear: "Clear",
      rcon_empty_pw_banner: "Local server.cfg has an empty rcon_password (RCON login is disabled until set).",
      rcon_btn_setup_local: "Set Password",
      rcon_cmd_ph: "Enter SRCDS / SourceMod command (Enter: send · ↑↓: history · Tab: complete)...",
      rcon_btn_send: "Send",
      rcon_welcome: "Server Console ready. Supports local & remote Valve Source RCON plus live local SourceMod / console.log tailing.",
      rcon_sec_status: "Server Status",
      rcon_ar_off: "Manual",
      rcon_btn_refresh: "Refresh",
      rcon_lbl_hostname: "Hostname",
      rcon_lbl_map: "Current Map",
      rcon_lbl_players: "Players",
      rcon_lbl_mounted: "Cold Mounted",
      rcon_mounted_none: "None / Empty",
      rcon_sec_players: "Online Players",
      rcon_show_bots: "Show Bots",
      rcon_hide_bots: "Hide Bots",
      rcon_players_empty: "Connect to view online players",
      rcon_players_none: "No human players online",
      rcon_btn_kick: "Kick",
      rcon_btn_ban: "Ban",
      rcon_copy_sid_tip: "Click to copy SteamID",
      rcon_sec_maps: "Quick Map Switch",
      rcon_btn_reload_catalog: "Reload List",
      rcon_map_filter_ph: "Filter cold or official maps...",
      rcon_btn_switch_map: "Switch",
      rcon_grp_cold: "On-Demand Cold Campaigns",
      rcon_grp_official: "Official Campaigns",
      rcon_no_maps: "No matching maps",
      rcon_sec_quick_od: "On-Demand Loader",
      rcon_q_od_status: "OD Status",
      rcon_q_od_reload: "Reload Index",
      rcon_q_od_unload: "Unload Cold",
      rcon_q_od_plugin: "Reload Plugin",
      rcon_sec_quick_ops: "Server Ops",
      rcon_q_plugins: "Plugins List",
      rcon_q_od_force: "Force Unload",
      rcon_diff_easy: "Easy",
      rcon_diff_normal: "Normal",
      rcon_diff_hard: "Advanced (Hard)",
      rcon_diff_impossible: "Expert (Impossible)",
      rcon_btn_diff: "Set Diff",
      rcon_say_ph: "Server broadcast (say)...",
      rcon_btn_say: "Say",
      rcon_prof_title: "Save Server Profile",
      rcon_prof_name: "Profile Name",
      rcon_prof_name_ph: "e.g. Local Server / Cloud VPS",
      rcon_prof_addr: "Server Address (host:port)",
      rcon_prof_pass: "RCON Password (encrypted via Windows DPAPI)",
      rcon_prof_pass_ph: "Leave blank to keep existing saved password",
      rcon_prof_is_local: "Local server (enable local SourceMod / console.log tailing)",
      rcon_prof_tail_sm: "Auto-tail SourceMod logs on connect",
      rcon_prof_tail_con: "Auto-tail console.log on connect",
      rcon_prof_saved: "Saved server profile: {name}",
      rcon_prof_deleted: "Deleted server profile",
      rcon_confirm_del_prof: "Delete saved server profile '{name}'?",
      rcon_setup_title: "Configure Local server.cfg RCON Password",
      rcon_setup_desc: "Writes rcon_password into left4dead2/cfg/server.cfg while preserving comments. If the server is running, run 'exec server.cfg' on the server console or restart it.",
      rcon_setup_pw_lbl: "New RCON Password (no quotes or semicolons)",
      rcon_setup_apply: "Write server.cfg",
      rcon_setup_ok: "Wrote rcon_password to {path}. Run 'exec server.cfg' or restart the server, then click Connect.",
      rcon_ban_dur_lbl: "Ban Duration",
      rcon_ban_10m: "10 minutes",
      rcon_ban_30m: "30 minutes",
      rcon_ban_60m: "60 minutes",
      rcon_ban_1d: "1 day (1440m)",
      rcon_ban_7d: "7 days",
      rcon_ban_perm: "Permanent (0)",
      rcon_pact_reason_lbl: "Reason (optional)",
      rcon_pact_reason_ph: "e.g. AFK / Griefing",
      rcon_kick_title: "Kick Player",
      rcon_ban_title: "Ban Player",
      rcon_err_empty_pw: "Please enter an RCON password or configure server.cfg first.",
      rcon_err_not_conn: "Not connected to an RCON server.",
      rcon_err_no_local: "Please set the local server left4dead2 directory in Settings first.",
      rcon_detect_ok: "Detected local server {addr} ({src}) and loaded rcon_password.",
      rcon_detect_ok_nopw: "Detected local server {addr} ({src}), but server.cfg rcon_password is empty.",
      rcon_detect_fail: "Could not detect local server directory or running srcds instance.",
      rcon_confirm_switch_map: "Switch server map to {map} via RCON?\n\nCommand: {cmd}",
      rcon_confirm_force_unload: "Run 'sm_od_unload force' to forcibly unmount the active cold campaign?\n\nThis may disconnect players if the campaign is currently in play.",
      rcon_switch_this_map: "▶ Switch Server to Map ({map})",
      rcon_btn_switch_map_sent: "Sent map switch command: {cmd}",
      rcon_auth_warn: "RCON authentication failed. Stopped immediately with zero retry to prevent sv_rcon_banpenalty IP ban.",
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
    serverReuseClient: false,
    isMaximized: false,
    accounts: [],
    activeAccountId: "",
    subScope: "all", // "all" | "maps"
    items: [], // Server mode subscription/local list
    clientSubItems: [], // Client mode cloud subscription/update list (isolated when serverReuseClient=false)
    serverItemsReuse: null, // boolean | null: serverReuseClient value when state.items was last scanned
    activeTaskMode: "", // "server" | "client" | ""
    manualWids: new Set(),
    subscribedWids: new Set(),
    subscribingWids: new Set(),
    pendingSubRequest: null,
    subSelectedWid: "",
    subLastCheckIdx: -1,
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
    cliRescanPending: false,
    cliRescanNotice: false,
    cliScanSeq: 0,
    modeReqSeq: 0,
    pathSaveSeq: 0,
    accountReqSeq: 0,
    a2sReqSeq: 0,
    taskSubmitting: false,
    cliItems: [],
    cliGroups: [],
    cliConflicts: { pair_count: 0, shown_count: 0, mod_conflict_count: 0, campaign_overlap_count: 0, addon_count: 0, pairs: [] },
    cliStats: { total: 0, campaigns: 0, campaign_groups: 0, mods: 0, enabled: 0, conflicts: 0, conflicted_addons: 0 },
    cliPresets: [],
    cliGroupView: true,
    cliExpandedGroups: new Set(),
    cliSelectedKey: "",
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
    dlThreads: 16,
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
    wsCommentsReqSeq: 0,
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
    wsSelectedMap: new Map(),
    wsDetail: null,
    wsMediaIdx: 0,
    wsComments: {
      wid: "",
      owner: "",
      contributors: [],
      extendedData: "",
      items: [],
      page: 1,
      pageSize: 10,
      total: 0,
      totalPages: 1,
      loading: false,
      loaded: false,
      disabled: false,
      error: "",
    },
    // Server Console (Source RCON + Local Log Tailing)
    rconConnected: false,
    rconStatusKind: "disconnected", // "disconnected" | "connecting" | "connected" | "auth_failed" | "error"
    rconSession: null,
    rconProfiles: [],
    rconActiveProfileId: "",
    rconHistory: [],
    rconHistoryIdx: -1,
    rconHistoryDraft: "",
    rconStatus: null,
    rconOndemand: null,
    rconAutoRefreshSec: 10,
    rconAutoRefreshTimer: null,
    rconTailSm: false,
    rconTailCon: false,
    rconHasLocalServer: false,
    rconLocalDetect: null,
    rconLocalBannerDismissed: false,
    rconAutoScroll: true,
    rconFilter: "all", // "all" | "rcon" | "logs"
    rconEntries: [],
    rconMapCatalog: { cold: [], official: [] },
    rconMapCatalogLoaded: false,
    rconShowBots: false,
    rconAcMatches: [],
    rconAcIdx: -1,
    rconPassDirty: false,
    rconPlayerAction: null,
    rconEditingProfileId: "",
    rconInitializedOnce: false,
  };

  const $ = (id) => document.getElementById(id);

  function tr(key, vars) {
    const dict = I18N[state.lang] || I18N.zh;
    let s = dict[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        const valStr = String(v);
        s = s.replaceAll(`{${k}}`, () => valStr);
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

  function getActiveSubItems() {
    return state.appMode === "client" ? state.clientSubItems : state.items;
  }

  function isDownloadVisibleInMode(viewMode) {
    if (!state.activeTaskMode) return true;
    if (state.serverReuseClient) return true;
    return state.activeTaskMode === viewMode;
  }

  function isWidInLocalList(wid) {
    const w = String(wid);
    return state.manualWids.has(w) || getActiveSubItems().some((it) => String(it.wid) === w);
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

  function safeHttpUrl(raw) {
    const text = String(raw || "").trim();
    if (!text) return "";
    try {
      const u = new URL(text);
      return (u.protocol === "http:" || u.protocol === "https:") ? u.href : "";
    } catch {
      return "";
    }
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function _appendPlainTextWithLinksAndLineBreaks(parent, text) {
    const imgUrlRe = /(https?:\/\/[^\s<>"']+\.(?:png|jpe?g|gif|webp|avif)(?:\?[^\s<>"']*)?)/gi;
    const lines = String(text || "").split(/\r?\n/);
    lines.forEach((line, lineIdx) => {
      if (lineIdx > 0) parent.appendChild(document.createElement("br"));
      let lastIdx = 0;
      imgUrlRe.lastIndex = 0;
      let m;
      while ((m = imgUrlRe.exec(line)) !== null) {
        if (m.index > lastIdx) {
          parent.appendChild(document.createTextNode(line.slice(lastIdx, m.index)));
        }
        const safeSrc = safeHttpUrl(m[1]);
        if (safeSrc) {
          const img = document.createElement("img");
          img.src = safeSrc;
          img.loading = "lazy";
          img.alt = "Preview";
          parent.appendChild(img);
        } else {
          parent.appendChild(document.createTextNode(m[1]));
        }
        lastIdx = m.index + m[0].length;
      }
      if (lastIdx < line.length) {
        parent.appendChild(document.createTextNode(line.slice(lastIdx)));
      }
    });
  }

  function renderBBCodeFragment(raw) {
    const frag = document.createDocumentFragment();
    const text = String(raw || "").trim();
    if (!text) {
      const sp = document.createElement("span");
      sp.style.color = "var(--text-muted)";
      sp.textContent = tr("ws_no_desc");
      frag.appendChild(sp);
      return frag;
    }

    // Tokenize Steam Workshop BBCode safely into DOM nodes without innerHTML injection
    const tagRe = /\[(hr|h[1-3]|b|i|u|strike|quote(?:=[^\]]*)?|code|img|url(?:=[^\]]*)?|olist|list|\*|\/h[1-3]|\/b|\/i|\/u|\/strike|\/quote|\/code|\/img|\/url|\/olist|\/list|\/hr|\/?(?:spoiler|noparse|table|tr|th|td|previewyoutube=[^\]]+))\]/gi;
    const stack = [{ tag: "root", node: frag }];
    let pos = 0;
    let m;

    const currentParent = () => stack[stack.length - 1].node;

    while ((m = tagRe.exec(text)) !== null) {
      if (m.index > pos) {
        const slice = text.slice(pos, m.index);
        if (currentParent().nodeName === "PRE") {
          currentParent().appendChild(document.createTextNode(slice));
        } else {
          _appendPlainTextWithLinksAndLineBreaks(currentParent(), slice);
        }
      }
      pos = m.index + m[0].length;
      const token = m[1];
      const lower = token.toLowerCase();

      if (lower === "hr") {
        const hr = document.createElement("hr");
        hr.style.cssText = "border:none;border-top:1px solid var(--divider);margin:10px 0;";
        currentParent().appendChild(hr);
        continue;
      }
      if (lower === "/hr" || lower === "olist" || lower === "/olist" || lower === "list" || lower === "/list" ||
          /^(?:\/?(?:spoiler|noparse|table|tr|th|td)|previewyoutube=)/i.test(token)) {
        continue;
      }
      if (lower === "*") {
        currentParent().appendChild(document.createTextNode("• "));
        continue;
      }

      // Self-contained [img]...[/img] and [url]...[/url]
      if (lower === "img") {
        const closeIdx = text.toLowerCase().indexOf("[/img]", pos);
        if (closeIdx !== -1) {
          const urlRaw = text.slice(pos, closeIdx).trim();
          const safeSrc = safeHttpUrl(urlRaw);
          if (safeSrc) {
            const img = document.createElement("img");
            img.src = safeSrc;
            img.loading = "lazy";
            img.alt = "Image";
            currentParent().appendChild(img);
          } else {
            currentParent().appendChild(document.createTextNode(urlRaw));
          }
          pos = closeIdx + 6;
          tagRe.lastIndex = pos;
          continue;
        }
      }

      if (lower === "url" || lower.startsWith("url=")) {
        const closeIdx = text.toLowerCase().indexOf("[/url]", pos);
        if (closeIdx !== -1) {
          const rawUrl = lower.startsWith("url=") ? token.slice(4).trim() : text.slice(pos, closeIdx).trim();
          const safeHref = safeHttpUrl(rawUrl);
          const innerText = text.slice(pos, closeIdx);
          if (safeHref) {
            const a = document.createElement("a");
            a.setAttribute("data-ext-url", safeHref);
            _appendPlainTextWithLinksAndLineBreaks(a, innerText.replace(/\[\/?(?:b|i|u|strike)\]/gi, ""));
            currentParent().appendChild(a);
          } else {
            _appendPlainTextWithLinksAndLineBreaks(currentParent(), innerText);
          }
          pos = closeIdx + 6;
          tagRe.lastIndex = pos;
          continue;
        }
      }

      if (lower.startsWith("/")) {
        const closeTag = lower.slice(1);
        for (let sIdx = stack.length - 1; sIdx >= 1; sIdx--) {
          if (stack[sIdx].tag === closeTag || (closeTag.startsWith("h") && stack[sIdx].tag === "h")) {
            stack.length = sIdx;
            break;
          }
        }
        continue;
      }

      // Opening inline/block formatting tags
      let el = null;
      let tagKey = lower;
      if (lower === "h1" || lower === "h2" || lower === "h3") {
        el = document.createElement("h4");
        tagKey = "h";
      } else if (lower === "b") {
        el = document.createElement("strong");
      } else if (lower === "i") {
        el = document.createElement("em");
      } else if (lower === "u") {
        el = document.createElement("u");
      } else if (lower === "strike") {
        el = document.createElement("del");
      } else if (lower === "quote" || lower.startsWith("quote=")) {
        el = document.createElement("blockquote");
        tagKey = "quote";
      } else if (lower === "code") {
        el = document.createElement("pre");
        el.className = "mono";
        el.style.cssText = "background:var(--surface-card);padding:8px 10px;border-radius:7px;overflow-x:auto;";
      }

      if (el) {
        currentParent().appendChild(el);
        stack.push({ tag: tagKey, node: el });
      }
    }

    if (pos < text.length) {
      const tail = text.slice(pos);
      if (currentParent().nodeName === "PRE") {
        currentParent().appendChild(document.createTextNode(tail));
      } else {
        _appendPlainTextWithLinksAndLineBreaks(currentParent(), tail);
      }
    }
    return frag;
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

  function closeModal(id, opts = {}) {
    const m = $(id);
    if (!m) return;
    m.classList.remove("open");
    m.setAttribute("aria-hidden", "true");
    if ((id === "modal-sub-auth" || id === "modal-qr") && !opts.preservePendingSub) {
      state.pendingSubRequest = null;
    }
    if (id === "modal-qr" && api()) {
      api().cancel_qr_login();
    }
    if (id === "modal-ws-detail") {
      // Stop any playing video iframe cleanly & cancel stale comment callbacks
      $("ws-stage").innerHTML = "";
      state.wsCommentsReqSeq += 1;
    }
    if (id === "modal-settings") {
      persistPathsNow();
      persistDownloadPrefsNow();
    }
  }

  function openLightbox(url) {
    const safe = safeHttpUrl(url);
    if (!safe) return;
    $("lightbox-img").src = safe;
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
    if (typeof state.confirmResolver === "function") {
      const prevResolve = state.confirmResolver;
      state.confirmResolver = null;
      prevResolve(false);
    }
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
    const homeLbl = $("tab-home-label");
    if (homeLbl) homeLbl.textContent = tr(isClient ? "nav_my_library" : "nav_manager");
    updateSubScopeUI();
    updateHeaderAccountPill();
    updateServerDeployModeUI();
  }

  function updateServerDeployModeUI() {
    const isClientApp = state.appMode === "client";
    const reuse = Boolean(state.serverReuseClient);
    const btnDed = $("btn-deploy-dedicated");
    const btnReuse = $("btn-deploy-reuse");
    if (btnDed) {
      btnDed.classList.toggle("active", !reuse);
      btnDed.setAttribute("aria-checked", String(!reuse));
    }
    if (btnReuse) {
      btnReuse.classList.toggle("active", reuse);
      btnReuse.setAttribute("aria-checked", String(reuse));
    }
    const clientField = $("path-field-client");
    if (clientField) {
      clientField.classList.toggle("hidden", !isClientApp && !reuse);
    }
    const dedNote = $("settings-dedicated-note");
    if (dedNote) {
      dedNote.classList.toggle("hidden", isClientApp || reuse);
    }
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
    if (target === "client") {
      renderClientTable();
    }

    if (persist && api()) {
      const seq = ++state.modeReqSeq;
      const res = await api().set_app_mode(target);
      if (seq !== state.modeReqSeq) return;
      if (res && typeof res.cold_mode === "boolean") {
        state.coldMode = res.cold_mode;
        updateModeUI();
      }
    }

    // Smoothly align current view with the active mode
    if (target === "server" && state.view === "client") {
      switchView("manager");
    } else if (target === "client" && state.view === "manager") {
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
    if (view === "home") {
      view = state.appMode === "client" ? "client" : "manager";
    }
    if (view !== "client" && view !== "workshop" && view !== "console") view = "manager";
    state.view = view;
    const isWs = state.view === "workshop";
    const isConsole = state.view === "console";
    const tabHome = $("tab-home");
    const tabWs = $("tab-workshop");
    const tabConsole = $("tab-console");
    if (tabHome) tabHome.classList.toggle("active", !isWs && !isConsole);
    if (tabWs) tabWs.classList.toggle("active", isWs);
    if (tabConsole) tabConsole.classList.toggle("active", isConsole);
    $("view-client").classList.toggle("hidden", state.view !== "client");
    $("view-manager").classList.toggle("hidden", state.view !== "manager");
    $("view-workshop").classList.toggle("hidden", !isWs);
    if ($("view-console")) $("view-console").classList.toggle("hidden", !isConsole);

    // Shared collapsible console is visible in both Client & Server views, hidden on Workshop & Server Console tabs
    const termCard = $("terminal-card");
    if (termCard) termCard.classList.toggle("hidden", isWs || isConsole);

    if (state.view === "client" && (!state.cliLoadedOnce || state.cliDirty)) {
      refreshClientAddons();
    } else if (state.view === "workshop" && !state.wsLoadedOnce) {
      fetchWorkshopBrowse(1);
    } else if (isConsole) {
      ensureRconConsoleReady();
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
    if ($("modal-preset") && $("modal-preset").classList.contains("open")) {
      const enCnt = (state.cliStats && state.cliStats.enabled) || 0;
      $("preset-modal-desc").textContent = tr("preset_modal_desc", { n: enCnt });
    }
    updateLogCollapseUI();
    renderTagSidebar();
    renderWorkshopGrid();
    updateWorkshopTotalBadge();
    if (state.wsDetail && $("modal-ws-detail").classList.contains("open")) {
      renderWorkshopDetailModal(state.wsDetail, { preserveComments: true });
    }
    renderRconProfiles();
    updateRconConnectionUI();
    renderRconStatusSidebar();
    renderRconMapSelect();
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

    const busy = Boolean(state.running || state.taskSubmitting);
    ["btn-check", "btn-download", "btn-index", "btn-toggle-cold", "btn-report", "btn-cli-sync-subs", "btn-cli-download"].forEach((id) => {
      const el = $(id);
      if (el) el.disabled = busy;
    });
    const wsDlBtn = $("ws-detail-btn-dl");
    if (wsDlBtn) {
      const hasNumericWid = Boolean(state.wsDetail && /^\d+$/.test(String(state.wsDetail.wid || "")));
      wsDlBtn.disabled = busy || !hasNumericWid;
    }
    document.querySelectorAll('[data-task-dl-btn="1"]').forEach((btn) => {
      btn.disabled = busy;
    });
    const btnStop = $("btn-stop");
    if (btnStop) {
      btnStop.classList.toggle("hidden", !state.running);
      btnStop.disabled = !state.running;
    }
    const btnCliStop = $("btn-cli-stop");
    if (btnCliStop) {
      btnCliStop.classList.toggle("hidden", !state.running);
      btnCliStop.disabled = !state.running;
    }
  }

  function updateModeUI() {
    const toggleBtn = $("btn-toggle-cold");
    if (toggleBtn) {
      toggleBtn.classList.toggle("enabled", state.coldMode);
      toggleBtn.title = tr(state.coldMode ? "mode_ondemand" : "mode_full");
    }
    const txt = $("cold-toggle-text");
    if (txt) {
      txt.textContent = tr(state.coldMode ? "cold_toggle_on" : "cold_toggle_off");
    }
    const pill = $("cold-status-pill");
    if (pill) {
      pill.classList.toggle("enabled", state.coldMode);
    }
    const desc = $("cold-status-desc");
    if (desc) {
      desc.textContent = tr(state.coldMode ? "cold_desc_on" : "cold_desc_off");
    }
  }

  function updateTerminalSummary(text) {
    const el = $("terminal-summary");
    if (!el) return;
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    el.textContent = clean ? `· ${clean}` : "";
    el.title = clean;
  }

  function updateLogCollapseUI() {
    const card = $("terminal-card");
    if (card) card.classList.toggle("collapsed", state.logCollapsed);
    const btn = $("btn-toggle-log");
    if (btn) btn.textContent = tr(state.logCollapsed ? "btn_expand" : "btn_collapse");
  }

  function syncPathInputs(cfg) {
    if (!cfg) return;
    const map = [
      ["inp-srv", cfg.left4dead2_dir || ""],
      ["inp-client", cfg.client_left4dead2_dir || ""],
      ["inp-lib", cfg.library_root || ""],
      ["inp-steamcmd", cfg.steamcmd_exe || ""],
    ];
    for (const [id, val] of map) {
      const el = $(id);
      if (!el || document.activeElement === el) continue;
      el.value = val;
      el.title = val;
    }
  }

  function updateHeaderAccountPill() {
    const btn = $("btn-open-settings");
    const nameEl = $("header-acc-name");
    const active = (state.accounts || []).find(
      (a) => String(a.account_id || a.steamid64 || "") === String(state.activeAccountId)
    );
    if (btn && nameEl) {
      if (active) {
        const displayName = active.persona_name || active.account_name || active.account_id;
        const isQr = active.source === "qr";
        nameEl.textContent = displayName;
        btn.classList.toggle("authed", isQr);
        btn.title = `${displayName} (${active.account_id || ""}) · ${tr(isQr ? "acc_tag_qr" : "acc_tag_local")}`;
      } else {
        nameEl.textContent = tr("header_acc_unset");
        btn.classList.remove("authed");
        btn.title = tr("settings_modal_title");
      }
    }
    const hintBtn = $("btn-srv-engine-hint");
    if (hintBtn) {
      const engLabel = state.dlMode === "steamcmd" ? "SteamCMD" : "HTTP";
      hintBtn.textContent = `⚙ ${tr("cli_engine_hint_fmt", { engine: engLabel, threads: clampDownloadThreads(state.dlThreads) })}`;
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
      updateHeaderAccountPill();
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
      state.activeAccountId = String(state.accounts[0].account_id || state.accounts[0].steamid64 || "");
    }
    updateWorkshopAuthPill();
    updateHeaderAccountPill();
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
      if (raw === "手动冷库") return { text: tr("src_manual_cache"), manual: true };
      if (raw === "服务端 addons") return { text: tr("src_srv_addons"), manual: isManual };
      if (raw === "服务端 workshop") return { text: tr("src_srv_ws"), manual: isManual };
      return { text: raw || tr("src_sub"), manual: isManual };
    }
    if (raw === "仅账号订阅") return { text: tr("src_sub"), manual: false };
    if (raw === "手动冷库" || raw === "服务端 addons" || raw === "服务端 workshop") {
      return { text: raw, manual: isManual };
    }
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
        const mapsHit = Array.isArray(it.maps) && it.maps.some((m) => String(m || "").toLowerCase().includes(q));
        if (!title.includes(q) && !wid.includes(q) && !mapsHit) return false;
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
        if (srcFlt === "cache" && rawSrc !== "离线缓存" && rawSrc !== "手动冷库") return false;
        if (srcFlt === "manual" && !isManual && rawSrc !== "客户端 addons" && rawSrc !== "服务端 addons" && rawSrc !== "服务端 workshop" && rawSrc !== "手动冷库") return false;
        if (srcFlt === "sub_only" && rawSrc !== "仅账号订阅") return false;
      }
      return true;
    });
  }

  function isSubItemSubscribed(it) {
    if (!it) return false;
    const wid = String(it.wid);
    if (!/^\d+$/.test(wid)) return false;
    if (typeof it.subscribed === "boolean") {
      return it.subscribed || state.subscribedWids.has(wid);
    }
    return state.subscribedWids.has(wid) || String(it.local_source || "") === "仅账号订阅";
  }

  function hasSubItemLocalFile(it) {
    if (!it) return false;
    const src = String(it.local_source || "");
    return (
      src === "客户端 addons" ||
      src === "客户端工坊" ||
      src === "离线缓存" ||
      src === "手动冷库" ||
      src === "服务端 addons" ||
      src === "服务端 workshop" ||
      Boolean(it.is_local_vpk) ||
      it.status === "ok" ||
      it.status === "update"
    );
  }

  async function unsubscribeSubItems(checkedItems) {
    if (!checkedItems || !checkedItems.length) {
      showToast(tr("no_unsub_sel"), "warn");
      return;
    }
    const subTargets = checkedItems.filter(isSubItemSubscribed).map((it) => String(it.wid));
    if (!subTargets.length) {
      showToast(tr("no_unsub_only_local"), "warn");
      return;
    }
    const skipCnt = checkedItems.length - subTargets.length;
    const msg = skipCnt > 0
      ? tr("confirm_unsub_sel_skip_local", { n: subTargets.length, skip: skipCnt })
      : tr("confirm_unsub_sel", { n: subTargets.length });
    const ok = await showConfirm(msg);
    if (!ok) return;
    requestWorkshopSubscribe(subTargets, true);
  }

  async function deleteSubItems(checkedItems) {
    if (!api() || !checkedItems || !checkedItems.length) {
      showToast(tr("no_del_sel"), "warn");
      return;
    }
    const actionable = checkedItems.filter((it) => {
      const isManual = Boolean(it.manual) || String(it.local_source || "").includes("手动") || state.manualWids.has(String(it.wid));
      return isManual || hasSubItemLocalFile(it);
    });
    if (!actionable.length) {
      showToast(tr("no_del_nothing_local"), "warn");
      return;
    }

    const localOnlyItems = actionable.filter((it) => !isSubItemSubscribed(it));
    const subLocalItems = actionable.filter((it) => isSubItemSubscribed(it));
    const fileItems = actionable.filter(hasSubItemLocalFile);
    const estBytes = fileItems.reduce((acc, it) => acc + (Number(it.size) || 0), 0);
    const sizeStr = estBytes > 0 ? formatSize(estBytes) : "";

    let confirmMsg = "";
    if (state.lang === "en") {
      const lines = [];
      if (localOnlyItems.length) {
        lines.push(`• Remove ${localOnlyItems.length} manual / local addons item(s) and delete their local VPK files.`);
      }
      if (subLocalItems.length) {
        lines.push(`• Delete local files for ${subLocalItems.length} Steam subscribed item(s) (status becomes Missing; Steam subscription is NOT cancelled).`);
      }
      if (sizeStr) lines.push(`\nEstimated disk space to free: ~${sizeStr}`);
      lines.push("\nContinue?");
      confirmMsg = lines.join("\n");
    } else {
      const lines = [];
      if (localOnlyItems.length) {
        lines.push(`• 彻底删除 ${localOnlyItems.length} 个手动添加 / 客户端 addons 条目及对应本地文件（VPK、封面、软连接等）。`);
      }
      if (subLocalItems.length) {
        lines.push(`• 仅清理 ${subLocalItems.length} 个已订阅条目的本地文件（状态切回「未下载」，不会取消 Steam 账号订阅；如需退订请用「取消订阅」）。`);
      }
      if (sizeStr) lines.push(`\n预计释放磁盘空间：约 ${sizeStr}`);
      lines.push("\n确认继续删除？");
      confirmMsg = lines.join("\n");
    }

    const ok = await showConfirm(confirmMsg, "confirm_del_local_title");
    if (!ok) return;

    const targets = actionable.map((it) => String(it.wid));
    const res = await api().delete_local_items(targets);
    const failedSet = new Set(((res && res.failed_wids) || []).map(String));
    const succeededTargets = targets.filter((w) => !failedSet.has(w));
    const tset = new Set(succeededTargets);
    succeededTargets.forEach((w) => {
      state.manualWids.delete(w);
      state.checkedWids.delete(w);
    });

    state.items = pruneDeletedWidsFromSubList(state.items, tset);
    state.clientSubItems = pruneDeletedWidsFromSubList(state.clientSubItems, tset);
    applyCurrentSubSort();
    renderTable();
    if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
    if (state.wsItems.length) renderWorkshopGrid();

    const delFiles = Number((res && res.deleted_files) || 0);
    const freedBytes = Number((res && res.freed_bytes) || 0);
    if (delFiles > 0) {
      state.cliDirty = true;
      if (state.cliLoadedOnce || state.view === "client") refreshClientAddons();
    }
    if (failedSet.size > 0) {
      const warnMsg = state.lang === "en"
        ? `${failedSet.size} item(s) could not be deleted (files may be locked by L4D2). Close the game and retry.`
        : `有 ${failedSet.size} 个条目因文件被占用未能删除（请先关闭 L4D2 后重试）。`;
      appendLogs([`[警告] ${warnMsg}`]);
      showToast(warnMsg, "warn");
    } else if (delFiles > 0) {
      const msg = tr("del_local_ok", { n: succeededTargets.length, files: delFiles, size: formatSize(freedBytes) });
      appendLogs([`[完成] ${msg}`]);
      showToast(msg, "ok");
    } else {
      const removed = Number((res && res.removed_manual) || succeededTargets.length);
      const msg = tr("del_local_manual_only_ok", { n: removed });
      appendLogs([`[完成] ${msg}`]);
      showToast(msg, "ok");
    }
  }

  function renderSubOverviewInspector(scoped) {
    const emptyEl = $("sub-insp-empty");
    const contentEl = $("sub-insp-content");
    if (!emptyEl || !contentEl) return;

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");
    contentEl.innerHTML = "";

    let totalBytes = 0;
    let cntMissing = 0;
    let cntUpdate = 0;
    let cntOk = 0;
    for (const it of scoped) {
      totalBytes += Number(it.size || 0);
      if (it.status === "missing") cntMissing++;
      else if (it.status === "update") cntUpdate++;
      else cntOk++;
    }
    const pendingTot = cntMissing + cntUpdate;

    // 1. Hero KPI Overview Card
    const hero = document.createElement("div");
    hero.className = "insp-overview-hero";
    const head = document.createElement("div");
    head.className = "insp-ov-head";
    head.innerHTML = `<h3 class="insp-ov-title">${escapeHtml(tr("insp_ov_srv_title"))}</h3><span class="badge-status ${pendingTot > 0 ? "update" : "ok"}">${escapeHtml(tr(pendingTot > 0 ? "insp_ov_status_warn" : "insp_ov_status_ok"))}</span>`;
    hero.appendChild(head);

    const kpiGrid = document.createElement("div");
    kpiGrid.className = "insp-kpi-grid tabular";

    const box1 = document.createElement("div");
    box1.className = "insp-kpi-box";
    box1.innerHTML = `<span class="insp-kpi-val mono">${scoped.length}</span><span class="insp-kpi-lbl">${escapeHtml(tr("insp_kpi_srv_total"))}</span>`;

    const box2 = document.createElement("div");
    box2.className = "insp-kpi-box";
    box2.innerHTML = `<span class="insp-kpi-val mono">${escapeHtml(formatSize(totalBytes))}</span><span class="insp-kpi-lbl">${escapeHtml(tr("insp_kpi_srv_size"))}</span>`;

    const box3 = document.createElement("button");
    box3.type = "button";
    box3.className = `insp-kpi-box${pendingTot > 0 ? " clickable" : ""}`;
    box3.innerHTML = `<span class="insp-kpi-val ${pendingTot > 0 ? "warn" : ""} mono">${escapeHtml(tr("insp_kpi_pending_val", { n: pendingTot }))}</span><span class="insp-kpi-lbl">${escapeHtml(tr("insp_kpi_pending"))}</span>`;
    if (pendingTot > 0) {
      box3.addEventListener("click", () => {
        scoped.forEach((it) => {
          if (it.status === "missing" || it.status === "update") state.checkedWids.add(String(it.wid));
        });
        renderTable();
      });
    }

    const box4 = document.createElement("div");
    box4.className = "insp-kpi-box";
    box4.innerHTML = `<span class="insp-kpi-val ok mono">${cntOk}</span><span class="insp-kpi-lbl">${escapeHtml(tr("insp_kpi_srv_ok"))}</span>`;

    kpiGrid.append(box1, box2, box3, box4);
    hero.appendChild(kpiGrid);
    contentEl.appendChild(hero);

    // 2. Cold Loader Status Banner
    const coldBanner = document.createElement("div");
    coldBanner.className = state.coldMode ? "insp-health-ok" : "cli-insp-conflict-box";
    if (!state.coldMode) {
      coldBanner.style.background = "var(--surface-subtle)";
      coldBanner.style.borderColor = "var(--card-border)";
      coldBanner.style.color = "var(--text-secondary)";
      coldBanner.style.cursor = "default";
    }
    coldBanner.innerHTML = `<span>${escapeHtml(tr(state.coldMode ? "insp_srv_cold_on" : "insp_srv_cold_off"))}</span><span class="mono" style="font-size:10.5px;">${escapeHtml(state.dlMode === "steamcmd" ? "SteamCMD" : `HTTP·${clampDownloadThreads(state.dlThreads)}T`)}</span>`;
    contentEl.appendChild(coldBanner);

    // 3. Global Quick Actions (Zero-Duplication: only screen-unique shortcuts)
    if (pendingTot > 0) {
      const actTitle = document.createElement("div");
      actTitle.className = "cli-insp-section-title";
      actTitle.textContent = tr("insp_global_tools");
      contentEl.appendChild(actTitle);

      const selPendBtn = document.createElement("button");
      selPendBtn.type = "button";
      selPendBtn.className = "btn btn-sm btn-primary";
      selPendBtn.style.width = "100%";
      selPendBtn.textContent = tr("insp_srv_select_pending", { n: pendingTot });
      selPendBtn.addEventListener("click", () => {
        state.checkedWids.clear();
        scoped.forEach((it) => {
          if (it.status === "missing" || it.status === "update") state.checkedWids.add(String(it.wid));
        });
        renderTable();
      });
      contentEl.appendChild(selPendBtn);
    } else {
      const statusCard = document.createElement("div");
      statusCard.className = "insp-health-ok";
      statusCard.style.background = "var(--surface-card)";
      statusCard.style.borderColor = scoped.length > 0 ? "var(--success-border)" : "var(--card-border)";
      statusCard.style.color = scoped.length > 0 ? "var(--success-text)" : "var(--text-muted)";
      statusCard.style.fontWeight = "500";
      statusCard.textContent = scoped.length > 0
        ? tr("insp_srv_all_uptodate", { n: scoped.length })
        : tr("insp_srv_empty_hint");
      contentEl.appendChild(statusCard);
    }

    // 4. Quick Tips Box
    const tips = document.createElement("div");
    tips.className = "insp-tips-box";
    tips.innerHTML = tr("insp_srv_tips_html");
    contentEl.appendChild(tips);
  }

  function renderSubBatchInspector(checkedItems) {
    const emptyEl = $("sub-insp-empty");
    const contentEl = $("sub-insp-content");
    if (!emptyEl || !contentEl) return;

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");
    contentEl.innerHTML = "";

    let totalBytes = 0;
    let cntOk = 0;
    let cntUpd = 0;
    let cntMiss = 0;
    const pendingItems = [];
    for (const it of checkedItems) {
      totalBytes += Number(it.size || 0);
      if (it.status === "missing") {
        cntMiss++;
        pendingItems.push(it);
      } else if (it.status === "update") {
        cntUpd++;
        pendingItems.push(it);
      } else {
        cntOk++;
        if (it.missing_preview) pendingItems.push(it);
      }
    }

    // 1. Batch Hero Card
    const hero = document.createElement("div");
    hero.className = "insp-batch-hero";
    const head = document.createElement("div");
    head.className = "insp-batch-head";
    const cntEl = document.createElement("span");
    cntEl.className = "insp-batch-count tabular";
    cntEl.textContent = tr("insp_batch_count", { n: checkedItems.length });
    const clrBtn = document.createElement("button");
    clrBtn.type = "button";
    clrBtn.className = "btn btn-sm btn-neutral";
    clrBtn.style.height = "24px";
    clrBtn.textContent = tr("insp_clear_sel");
    clrBtn.addEventListener("click", () => {
      state.checkedWids.clear();
      renderTable();
    });
    head.append(cntEl, clrBtn);

    const meta1 = document.createElement("div");
    meta1.className = "insp-batch-meta tabular";
    meta1.textContent = tr("insp_batch_srv_meta", { n: checkedItems.length, size: formatSize(totalBytes) });

    const meta2 = document.createElement("div");
    meta2.className = "insp-batch-meta tabular";
    meta2.textContent = tr("insp_batch_srv_status", { ok: cntOk, upd: cntUpd, miss: cntMiss });

    hero.append(head, meta1, meta2);
    contentEl.appendChild(hero);

    // 2. Primary Batch Download / Update CTA (if any pending)
    if (pendingItems.length > 0) {
      const dlBtn = document.createElement("button");
      dlBtn.type = "button";
      dlBtn.className = "btn btn-sm btn-primary";
      dlBtn.style.width = "100%";
      dlBtn.disabled = state.running;
      dlBtn.textContent = tr("insp_batch_dl_btn", { n: pendingItems.length });
      dlBtn.addEventListener("click", () => $("btn-download").click());
      contentEl.appendChild(dlBtn);
    }

    // 3. Batch Unsubscribe + Delete Row
    const manageRow = document.createElement("div");
    manageRow.className = "cli-insp-actions";
    const unsubBtn = document.createElement("button");
    unsubBtn.type = "button";
    unsubBtn.className = "btn btn-sm btn-danger-soft";
    unsubBtn.textContent = tr("insp_batch_unsub_btn");
    unsubBtn.addEventListener("click", () => unsubscribeSubItems(checkedItems));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-sm btn-danger-soft";
    delBtn.textContent = tr("insp_batch_del_btn");
    delBtn.addEventListener("click", () => deleteSubItems(checkedItems));
    manageRow.append(unsubBtn, delBtn);
    contentEl.appendChild(manageRow);

    // 4. Scrollable Selected Items List (with per-item × remove)
    const sec = document.createElement("div");
    sec.className = "cli-insp-section";
    const secHdr = document.createElement("div");
    secHdr.className = "cli-insp-section-hdr";
    const secTitle = document.createElement("span");
    secTitle.className = "cli-insp-section-title";
    secTitle.textContent = tr("insp_batch_list_hdr");
    secHdr.appendChild(secTitle);
    sec.appendChild(secHdr);

    const listEl = document.createElement("div");
    listEl.className = "insp-batch-list";
    const MAX_SHOW = 80;
    const shown = checkedItems.slice(0, MAX_SHOW);
    for (const it of shown) {
      const wid = String(it.wid);
      const row = document.createElement("div");
      row.className = "insp-batch-item";
      const nm = document.createElement("span");
      nm.className = "insp-batch-item-name";
      nm.textContent = it.title || wid;
      nm.title = it.title || wid;
      const sz = document.createElement("span");
      sz.className = "insp-batch-item-size mono";
      sz.textContent = formatSize(it.size);
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "insp-batch-rm";
      rm.title = tr("insp_clear_sel");
      rm.textContent = "×";
      rm.addEventListener("click", () => {
        state.checkedWids.delete(wid);
        renderTable();
      });
      row.append(nm, sz, rm);
      listEl.appendChild(row);
    }
    if (checkedItems.length > MAX_SHOW) {
      const more = document.createElement("div");
      more.className = "insp-batch-more";
      more.textContent = tr("insp_batch_more", { n: checkedItems.length - MAX_SHOW });
      listEl.appendChild(more);
    }
    sec.appendChild(listEl);
    contentEl.appendChild(sec);
  }

  function renderSubInspectorPanel(scoped) {
    const checkedItems = scoped.filter((it) => state.checkedWids.has(String(it.wid)));
    if (checkedItems.length === 0) {
      state.subSelectedWid = "";
      renderSubOverviewInspector(scoped);
    } else if (checkedItems.length === 1) {
      state.subSelectedWid = String(checkedItems[0].wid);
      renderSubInspector(checkedItems[0]);
    } else {
      state.subSelectedWid = "";
      renderSubBatchInspector(checkedItems);
    }
  }

  function renderSubInspector(it) {
    const emptyEl = $("sub-insp-empty");
    const contentEl = $("sub-insp-content");
    if (!emptyEl || !contentEl) return;

    if (!it) {
      emptyEl.classList.remove("hidden");
      contentEl.classList.add("hidden");
      contentEl.innerHTML = "";
      return;
    }

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");
    contentEl.innerHTML = "";

    // Top State Bar: 1 Item Checked + Quick Clear
    const stBar = document.createElement("div");
    stBar.className = "insp-state-bar";
    const stLbl = document.createElement("span");
    stLbl.textContent = tr("insp_checked_one");
    const stClr = document.createElement("button");
    stClr.type = "button";
    stClr.className = "insp-state-clear";
    stClr.textContent = tr("insp_clear_sel");
    stClr.addEventListener("click", () => {
      state.checkedWids.clear();
      renderTable();
    });
    stBar.append(stLbl, stClr);
    contentEl.appendChild(stBar);

    const wid = String(it.wid);
    const isNumericWid = /^\d+$/.test(wid);
    const titleStr = it.title || wid;
    const isSubbed = isSubItemSubscribed(it);
    const isManual = Boolean(it.manual) || String(it.local_source || "").includes("手动") || state.manualWids.has(wid);
    const hasLocal = hasSubItemLocalFile(it);
    const needsDl = isNumericWid && (it.status === "missing" || it.status === "update" || Boolean(it.missing_preview));
    const showSrvDl = isDownloadVisibleInMode("server");
    const isActiveDl = showSrvDl && state.activeDownloadWid === wid && state.downloadingWids.has(wid);
    const isQueuedDl = showSrvDl && !isActiveDl && state.downloadingWids.has(wid);
    const st = isActiveDl ? "downloading" : isQueuedDl ? "queued" : (it.status || "ok");
    const stText =
      st === "downloading" ? tr("st_downloading")
        : st === "queued" ? tr("st_queued")
        : st === "missing" ? tr("st_missing")
        : st === "update" ? tr("st_update")
        : tr("st_ok");
    const srcInfo = translateSource(it);

    // 1. Cover Banner
    const cover = document.createElement("div");
    cover.className = "cli-insp-cover";
    const addPlaceholder = () => {
      const ph = document.createElement("div");
      ph.className = "cli-insp-cover-placeholder";
      ph.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg><span>${escapeHtml(tr("cli_insp_no_cover"))}</span>`;
      cover.appendChild(ph);
    };
    if (it.preview_uri) {
      const img = document.createElement("img");
      img.src = it.preview_uri;
      img.alt = titleStr;
      img.addEventListener("error", () => {
        img.remove();
        addPlaceholder();
      });
      cover.appendChild(img);
    } else {
      addPlaceholder();
    }
    const coverOv = document.createElement("div");
    coverOv.className = "cli-insp-cover-overlay";
    coverOv.innerHTML = `<span>${escapeHtml(translateCategory(it.category || "campaign"))}</span><span class="mono">${escapeHtml(formatSize(it.size))}</span>`;
    cover.appendChild(coverOv);
    contentEl.appendChild(cover);

    // 2. Title + Copy Button + Meta
    const head = document.createElement("div");
    head.className = "cli-insp-head";

    const titleRow = document.createElement("div");
    titleRow.className = "cli-insp-title-row";
    const titleEl = document.createElement("h3");
    titleEl.className = "cli-insp-title";
    titleEl.textContent = titleStr;
    titleEl.title = titleStr;
    titleEl.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      copyCellValue(titleStr);
    });
    const titleCopyBtn = makeCellCopyBtn(titleStr, tr("cli_insp_copy_title"), false);
    titleCopyBtn.classList.add("cli-insp-title-copy");
    titleRow.append(titleEl, titleCopyBtn);
    head.appendChild(titleRow);

    if (it.time_updated) {
      const updEl = document.createElement("div");
      updEl.className = "cli-insp-meta-kv mono";
      updEl.textContent = tr("sub_insp_updated_at", { date: formatDate(it.time_updated) });
      head.appendChild(updEl);
    }

    const metaRow = document.createElement("div");
    metaRow.className = "cli-insp-meta-row";
    const stBadge = document.createElement("span");
    stBadge.className = `badge-status ${st}`;
    stBadge.textContent = stText;
    metaRow.appendChild(stBadge);

    const srcBadge = document.createElement("span");
    srcBadge.className = `badge-source${srcInfo.manual ? " manual" : ""}`;
    srcBadge.textContent = srcInfo.text;
    metaRow.appendChild(srcBadge);

    if (isNumericWid) {
      const widChip = document.createElement("button");
      widChip.type = "button";
      widChip.className = "cli-insp-wid-chip";
      widChip.title = tr("cli_insp_copy_wid");
      widChip.innerHTML = `<span>ID: ${escapeHtml(wid)}</span>${COPY_ICON_SVG}`;
      widChip.addEventListener("click", () => {
        copyCellValue(wid);
        widChip.classList.add("copied");
        setTimeout(() => widChip.classList.remove("copied"), 900);
      });
      metaRow.appendChild(widChip);
    } else if (it.filename) {
      const fnChip = document.createElement("button");
      fnChip.type = "button";
      fnChip.className = "cli-insp-wid-chip";
      fnChip.title = it.filename;
      fnChip.innerHTML = `<span>${escapeHtml(it.filename)}</span>${COPY_ICON_SVG}`;
      fnChip.addEventListener("click", () => {
        copyCellValue(it.filename);
        fnChip.classList.add("copied");
        setTimeout(() => fnChip.classList.remove("copied"), 900);
      });
      metaRow.appendChild(fnChip);
    }
    head.appendChild(metaRow);
    contentEl.appendChild(head);

    // 3. Actions: Download / Update + Workshop Details + Unsubscribe / Delete
    if (isNumericWid) {
      const dlBtn = document.createElement("button");
      dlBtn.type = "button";
      dlBtn.className = `btn btn-sm ${needsDl ? "btn-primary" : "btn-neutral"}`;
      dlBtn.style.width = "100%";
      if (needsDl) dlBtn.dataset.taskDlBtn = "1";
      dlBtn.disabled = state.running || state.taskSubmitting || !needsDl;
      dlBtn.textContent = needsDl ? tr("sub_insp_dl_now") : tr("sub_insp_up_to_date");
      dlBtn.addEventListener("click", async () => {
        if (!api() || state.running || state.taskSubmitting || !needsDl) return;
        state.taskSubmitting = true;
        updateRunningUI();
        try {
          await persistPathsNow();
          await persistDownloadPrefsNow();
          if (state.appMode === "server" && !state.serverReuseClient) {
            if (!$("inp-lib").value.trim()) {
              showToast(tr("need_lib"), "warn");
              return;
            }
          } else if (!$("inp-lib").value.trim() && !$("inp-client").value.trim()) {
            showToast(tr("need_client_or_lib"), "warn");
            return;
          }
          const accId = $("sel-account").value || "";
          const prevDl = new Set(state.downloadingWids);
          const prevOrder = new Map(state.downloadQueueOrder);
          state.downloadingWids = new Set([wid]);
          state.downloadQueueOrder = new Map([[wid, 0]]);
          renderTable();
          const res = await api().download_selected([wid], accId);
          if (res && !res.ok) {
            if (res.error_key === "busy") {
              state.downloadingWids = prevDl;
              state.downloadQueueOrder = prevOrder;
            } else {
              state.downloadingWids.clear();
              state.downloadQueueOrder.clear();
            }
            renderTable();
            if (res.error_key) showToast(tr(res.error_key), "warn");
          }
        } catch (err) {
          state.downloadingWids.clear();
          state.downloadQueueOrder.clear();
          renderTable();
          showToast(String((err && err.message) || err || "Error"), "err");
        } finally {
          state.taskSubmitting = false;
          updateRunningUI();
        }
      });
      contentEl.appendChild(dlBtn);

      const wsBtn = document.createElement("button");
      wsBtn.type = "button";
      wsBtn.className = "btn btn-sm btn-neutral";
      wsBtn.style.width = "100%";
      wsBtn.innerHTML = `<span>${escapeHtml(tr("cli_insp_open_ws"))}</span><span aria-hidden="true">↗</span>`;
      wsBtn.addEventListener("click", () => openWorkshopDetail(wid));
      contentEl.appendChild(wsBtn);
    }

    const canUnsub = isSubbed;
    const canDel = isManual || hasLocal;
    if (canUnsub || canDel) {
      const manageRow = document.createElement("div");
      manageRow.className = `cli-insp-actions${canUnsub && canDel ? "" : " single"}`;
      if (canUnsub) {
        const unsubBtn = document.createElement("button");
        unsubBtn.type = "button";
        unsubBtn.className = "btn btn-sm btn-danger-soft";
        unsubBtn.textContent = tr("btn_unsub_selected");
        unsubBtn.addEventListener("click", async () => {
          const ok = await showConfirm(tr("confirm_unsub_sel", { n: 1 }));
          if (!ok) return;
          requestWorkshopSubscribe([wid], true);
        });
        manageRow.appendChild(unsubBtn);
      }
      if (canDel) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-sm btn-danger-soft";
        delBtn.textContent = tr("btn_del_manual");
        delBtn.addEventListener("click", async () => {
          const sizeStr = hasLocal && Number(it.size) > 0 ? formatSize(it.size) : "";
          const msg = isSubbed
            ? (state.lang === "en"
              ? `Delete local files for "${titleStr}"${sizeStr ? ` (~${sizeStr})` : ""}?\n\nStatus will become Missing; your Steam subscription is NOT cancelled.`
              : `确定仅删除「${titleStr}」的本地文件${sizeStr ? `（约 ${sizeStr}）` : ""}吗？\n\n状态将切回「未下载」，不会取消 Steam 账号订阅。`)
            : (state.lang === "en"
              ? `Remove "${titleStr}" and delete its local files${sizeStr ? ` (~${sizeStr})` : ""}?`
              : `确定彻底删除「${titleStr}」及对应本地文件${sizeStr ? `（约 ${sizeStr}）` : ""}吗？`);
          const ok = await showConfirm(msg, "confirm_del_local_title");
          if (!ok) return;
          const res = await api().delete_local_items([wid]);
          const failedSet = new Set(((res && res.failed_wids) || []).map(String));
          if (failedSet.has(wid)) {
            const warnMsg = state.lang === "en"
              ? "Could not delete file (may be locked by L4D2). Close the game and retry."
              : "文件可能被 L4D2 占用未能删除（请先关闭游戏后重试）。";
            appendLogs([`[警告] ${warnMsg}`]);
            showToast(warnMsg, "warn");
            return;
          }
          state.manualWids.delete(wid);
          state.checkedWids.delete(wid);
          const delSet = new Set([wid]);
          state.items = pruneDeletedWidsFromSubList(state.items, delSet);
          state.clientSubItems = pruneDeletedWidsFromSubList(state.clientSubItems, delSet);
          applyCurrentSubSort();
          renderTable();
          if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
          if (state.wsItems.length) renderWorkshopGrid();
          const delFiles = Number((res && res.deleted_files) || 0);
          const freedBytes = Number((res && res.freed_bytes) || 0);
          if (delFiles > 0) {
            state.cliDirty = true;
            if (state.cliLoadedOnce || state.view === "client") refreshClientAddons();
            const doneMsg = tr("del_local_ok", { n: 1, files: delFiles, size: formatSize(freedBytes) });
            appendLogs([`[完成] ${doneMsg}`]);
            showToast(doneMsg, "ok");
          } else {
            const doneMsg = tr("del_local_manual_only_ok", { n: 1 });
            appendLogs([`[完成] ${doneMsg}`]);
            showToast(doneMsg, "ok");
          }
        });
        manageRow.appendChild(delBtn);
      }
      contentEl.appendChild(manageRow);
    }

    // 4. Maps Section (clickable one-click copy chips, matching Client inspector)
    let maps = Array.isArray(it.maps) ? it.maps.filter(Boolean) : [];
    if (!maps.length && isNumericWid && Array.isArray(state.cliItems) && state.cliItems.length) {
      const matched = state.cliItems.find((ci) => String(ci.wid || "") === wid && Array.isArray(ci.maps) && ci.maps.length);
      if (matched) maps = matched.maps.filter(Boolean);
    }
    if (maps.length > 0) {
      const mapSec = document.createElement("div");
      mapSec.className = "cli-insp-section";
      const mapHdr = document.createElement("div");
      mapHdr.className = "cli-insp-section-hdr";
      const mapTitle = document.createElement("span");
      mapTitle.className = "cli-insp-section-title";
      mapTitle.textContent = tr("cli_insp_maps_hdr", { n: maps.length });
      const copyAllBtn = document.createElement("button");
      copyAllBtn.type = "button";
      copyAllBtn.className = "cli-insp-mini-btn";
      copyAllBtn.textContent = tr("cli_insp_copy_all");
      copyAllBtn.addEventListener("click", () => copyCellValue(maps.join(", ")));
      mapHdr.append(mapTitle, copyAllBtn);
      mapSec.appendChild(mapHdr);

      const chipWrap = document.createElement("div");
      chipWrap.className = "cli-insp-map-chips";
      for (const mName of maps) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "cli-insp-map-chip";
        chip.title = tr("copy_single_map_tip", { map: mName });
        chip.innerHTML = `<span>${escapeHtml(mName)}</span>${COPY_ICON_SVG}`;
        chip.addEventListener("click", () => {
          copyCellValue(mName);
          chip.classList.add("copied");
          setTimeout(() => chip.classList.remove("copied"), 850);
        });
        chipWrap.appendChild(chip);
      }
      mapSec.appendChild(chipWrap);
      if (state.rconConnected && maps.length > 0) {
        const firstMap = String(maps[0]);
        const switchBtn = document.createElement("button");
        switchBtn.type = "button";
        switchBtn.className = "btn btn-sm btn-accent-soft";
        switchBtn.style.width = "100%";
        switchBtn.style.marginTop = "6px";
        switchBtn.textContent = tr("rcon_switch_this_map", { map: firstMap });
        switchBtn.addEventListener("click", async () => {
          if (!api() || !state.rconConnected) return;
          const cmdPreview = `sm_od_map ${firstMap}`;
          const ok = await showConfirm(tr("rcon_confirm_switch_map", { map: firstMap, cmd: cmdPreview }));
          if (!ok) return;
          const res = await api().rcon_quick_action("change_map", { map: firstMap, use_ondemand: true });
          if (res && res.ok) {
            showToast(tr("rcon_btn_switch_map_sent", { cmd: res.command || cmdPreview }), "ok");
          } else {
            showToast(String((res && res.error) || tr("rcon_err_not_conn")), "err");
          }
        });
        mapSec.appendChild(switchBtn);
      }
      contentEl.appendChild(mapSec);
    }

    // 5. Tags Section
    const tags = Array.isArray(it.tags) ? it.tags.filter(Boolean) : [];
    if (tags.length > 0) {
      const tagSec = document.createElement("div");
      tagSec.className = "cli-insp-section";
      const tagHdr = document.createElement("div");
      tagHdr.className = "cli-insp-section-hdr";
      const tagTitle = document.createElement("span");
      tagTitle.className = "cli-insp-section-title";
      tagTitle.textContent = tr("sub_insp_tags_hdr");
      tagHdr.appendChild(tagTitle);
      tagSec.appendChild(tagHdr);

      const chipWrap = document.createElement("div");
      chipWrap.className = "cli-insp-tag-chips";
      for (const tg of tags) {
        const sp = document.createElement("span");
        sp.className = "cli-insp-tag-chip";
        sp.textContent = translateTag(tg);
        chipWrap.appendChild(sp);
      }
      tagSec.appendChild(chipWrap);
      contentEl.appendChild(tagSec);
    }

    // 5. Local File Path (if downloaded)
    if (it.local_path) {
      const pathSec = document.createElement("div");
      pathSec.className = "cli-insp-section";
      const pathHdr = document.createElement("div");
      pathHdr.className = "cli-insp-section-hdr";
      const pathTitle = document.createElement("span");
      pathTitle.className = "cli-insp-section-title";
      pathTitle.textContent = tr("sub_insp_path_hdr");
      pathHdr.appendChild(pathTitle);
      pathSec.appendChild(pathHdr);

      const fRow = document.createElement("div");
      fRow.className = "cli-insp-file-row";
      const fLeft = document.createElement("div");
      fLeft.className = "cli-insp-file-left";
      const fName = document.createElement("span");
      fName.className = "cli-insp-file-name";
      fName.textContent = it.local_path;
      fName.title = it.local_path;
      fLeft.appendChild(fName);
      const fCopy = makeCellCopyBtn(it.local_path, tr("copy_file_tip"), false);
      fRow.append(fLeft, fCopy);
      pathSec.appendChild(fRow);
      contentEl.appendChild(pathSec);
    }
  }

  function renderTable() {
    const tbody = $("sub-tbody");
    const empty = $("empty-state");
    tbody.innerHTML = "";

    const scoped = getSubScopeItems();
    const validSubWids = new Set(scoped.map((it) => String(it.wid)));
    state.checkedWids.forEach((w) => {
      if (!validSubWids.has(w)) state.checkedWids.delete(w);
    });
    const checkedScoped = scoped.filter((it) => state.checkedWids.has(String(it.wid)));
    state.subSelectedWid = checkedScoped.length === 1 ? String(checkedScoped[0].wid) : "";

    let cntOk = 0;
    let cntMissing = 0;
    let cntUpdate = 0;
    for (const it of scoped) {
      if (it.status === "missing") cntMissing++;
      else if (it.status === "update") cntUpdate++;
      else cntOk++;
    }

    const filtered = getFilteredSubItems();
    const showSrvDl = isDownloadVisibleInMode("server");
    if (showSrvDl && (state.downloadingWids.size > 0 || state.activeDownloadWid)) {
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
      renderSubInspectorPanel(scoped);
    } else {
      empty.classList.add("hidden");
      const frag = document.createDocumentFragment();
      filtered.forEach((it, index) => {
        const wid = String(it.wid);
        const isChecked = state.checkedWids.has(wid);
        const isSelected = state.subSelectedWid === wid;
        const isActiveDl = showSrvDl && state.activeDownloadWid === wid && state.downloadingWids.has(wid);
        const isQueuedDl = showSrvDl && !isActiveDl && state.downloadingWids.has(wid);
        const st = isActiveDl ? "downloading" : isQueuedDl ? "queued" : (it.status || "ok");

        const trEl = document.createElement("tr");
        trEl.className = `${isChecked ? "checked " : ""}${isSelected ? "cli-insp-selected" : ""}`.trim();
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
        tdChk.className = "col-center cli-chk-cell";
        const box = document.createElement("span");
        box.className = `chk-box${isChecked ? " on" : ""}`;
        box.innerHTML = isChecked
          ? '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 6.5 4.8 9.2 10 3.2"></polyline></svg>'
          : "";
        tdChk.appendChild(box);

        const tdWid = document.createElement("td");
        tdWid.className = "col-center col-wid-cell mono";
        if (/^\d+$/.test(wid)) {
          tdWid.textContent = wid;
          tdWid.title = wid;
        } else {
          const b = document.createElement("span");
          b.className = "badge-source";
          b.textContent = tr("sub_local_vpk_badge");
          tdWid.appendChild(b);
          tdWid.title = it.filename || wid;
        }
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
      renderSubInspectorPanel(scoped);
    }

    $("stat-total").textContent = String(scoped.length);
    $("stat-ok").textContent = String(cntOk);
    $("stat-missing").textContent = String(cntMissing);
    $("stat-update").textContent = String(cntUpdate);

    const dlTxt = $("btn-download-text");
    if (dlTxt) {
      const pendingTot = cntMissing + cntUpdate;
      dlTxt.textContent = pendingTot > 0 ? `${tr("btn_download")} (${pendingTot})` : tr("btn_download");
    }

    const subChkAll = $("sub-chk-all");
    if (subChkAll) {
      const allVisChecked = filtered.length > 0 && filtered.every((it) => state.checkedWids.has(String(it.wid)));
      subChkAll.className = `chk-box${allVisChecked ? " on" : ""}`;
      subChkAll.innerHTML = allVisChecked
        ? '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 6.5 4.8 9.2 10 3.2"></polyline></svg>'
        : "";
    }

    $("sub-chip-total").classList.toggle("active", state.subFilterStatus === "all" && state.subFilterCategory === "all" && state.subFilterSource === "all" && !state.subFilterQuery.trim());
    $("sub-chip-ok").classList.toggle("active", state.subFilterStatus === "ok");
    $("sub-chip-missing").classList.toggle("active", state.subFilterStatus === "missing");
    $("sub-chip-update").classList.toggle("active", state.subFilterStatus === "update");

    ["idx", "wid", "category", "title", "size", "status", "source"].forEach((col) => {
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
    if (col === "idx") {
      state.items.reverse();
    } else {
      applyCurrentSubSort();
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

      const rawPreview = safeHttpUrl(item.preview_url);
      const previewSrc = rawPreview
        ? (rawPreview.includes("?") ? rawPreview : `${rawPreview}?imw=512&imh=320&ima=fit&impolicy=Letterbox&imcolor=%23000000&letterbox=true`)
        : "";

      const leftBadgeHtml = isSubbed
        ? `<span class="ws-sub-pill">${escapeHtml(tr("ws_sub_badge"))}</span>`
        : (inList ? `<span class="ws-added-pill">${escapeHtml(tr("ws_added_badge"))}</span>` : "<span></span>");

      const subBtnText = isSubBusy
        ? tr("ws_card_busy")
        : (isSubbed ? tr("ws_card_subbed") : tr("ws_card_sub"));

      const commentsBadgeHtml = Number(item.num_comments) > 0
        ? `<span class="ws-card-comments-mini" title="${escapeHtml(tr("ws_comments_card_tip", { n: formatNumber(item.num_comments) }))}"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>${escapeHtml(formatNumber(item.num_comments))}</span>`
        : "";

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
            <span class="ws-votes-mini tabular">
              ${item.total_votes > 0 ? `<span>${escapeHtml(formatNumber(item.total_votes))}</span>` : ""}
              ${commentsBadgeHtml}
            </span>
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
        if (state.wsSelectedWids.has(wid)) {
          state.wsSelectedWids.delete(wid);
          state.wsSelectedMap.delete(wid);
        } else {
          state.wsSelectedWids.add(wid);
          state.wsSelectedMap.set(wid, item);
        }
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

  function resetWorkshopCommentsState(wid = "") {
    state.wsComments = {
      wid: String(wid || ""),
      owner: "",
      contributors: [],
      extendedData: "",
      items: [],
      page: 1,
      pageSize: 10,
      total: 0,
      totalPages: 1,
      loading: false,
      loaded: false,
      disabled: false,
      error: "",
    };
  }

  function openWorkshopDetail(wid) {
    if (!api()) return;
    state.wsDetailReqSeq += 1;
    state.wsCommentsReqSeq += 1;
    state.wsDetail = null;
    state.wsMediaIdx = 0;
    resetWorkshopCommentsState(wid);

    const previewItem = state.wsItems.find((x) => String(x.wid) === String(wid));
    $("ws-detail-title").textContent = previewItem ? previewItem.title : `Workshop #${wid}`;
    $("ws-detail-wid-copy").textContent = `ID: ${wid}`;
    const hdrJump = $("ws-detail-jump-comments");
    if (hdrJump) hdrJump.classList.add("hidden");
    $("ws-detail-loading").classList.remove("hidden");
    $("ws-detail-content").classList.add("hidden");
    const detailBody = $("ws-detail-body");
    if (detailBody) detailBody.scrollTop = 0;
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
      const safeEmbed = safeHttpUrl(item.embed_url);
      const safeThumb = safeHttpUrl(item.thumb);
      const safeWatch = safeHttpUrl(item.watch_url);
      if (autoPlayVideo && safeEmbed) {
        const ifr = document.createElement("iframe");
        ifr.src = safeEmbed;
        ifr.referrerPolicy = "strict-origin-when-cross-origin";
        ifr.sandbox = "allow-scripts allow-same-origin allow-presentation";
        ifr.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
        ifr.allowFullscreen = true;
        stage.appendChild(ifr);
      } else {
        const cover = document.createElement("div");
        cover.className = "ws-video-cover";
        cover.innerHTML = `${safeThumb ? `<img src="${escapeHtml(safeThumb)}" alt="Video Thumbnail" />` : ""}<div class="ws-video-play-btn"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><polygon points="8 5 19 12 8 19 8 5"></polygon></svg></div>`;
        cover.addEventListener("click", () => renderStageMedia(detail, safeIdx, true));
        stage.appendChild(cover);
      }

      if (safeWatch) {
        const extBtn = document.createElement("button");
        extBtn.type = "button";
        extBtn.className = "ws-stage-ext-video";
        extBtn.textContent = tr("ws_watch_ext");
        extBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (api()) api().open_external_url(safeWatch);
        });
        stage.appendChild(extBtn);
      }
    } else {
      const safeImgUrl = safeHttpUrl(item.url);
      if (safeImgUrl) {
        const img = document.createElement("img");
        img.src = safeImgUrl;
        img.alt = detail.title || "";
        img.addEventListener("click", () => openLightbox(safeImgUrl));
        stage.appendChild(img);
      }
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
    const isManual = state.manualWids.has(wid);
    const inList = isWidInLocalList(wid);
    if (isManual) {
      btn.disabled = false;
      btn.className = "btn btn-success-soft";
      btn.textContent = tr("ws_detail_added");
    } else if (inList) {
      btn.disabled = true;
      btn.className = "btn btn-neutral";
      btn.textContent = tr("ws_sub_badge");
    } else {
      btn.disabled = false;
      btn.className = "btn btn-primary";
      btn.textContent = tr("ws_detail_add");
    }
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

  function renderCommentNodesFragment(nodes, fallbackText = "") {
    const frag = document.createDocumentFragment();
    const list = Array.isArray(nodes) ? nodes : [];
    if (!list.length) {
      if (fallbackText) {
        _appendPlainTextWithLinksAndLineBreaks(frag, fallbackText);
      }
      return frag;
    }

    const buildInto = (parent, items) => {
      for (const n of items) {
        if (!n || typeof n !== "object") continue;
        const t = n.t;
        if (t === "text") {
          parent.appendChild(document.createTextNode(String(n.v || "")));
        } else if (t === "br") {
          parent.appendChild(document.createElement("br"));
        } else if (t === "link") {
          const safeHref = safeHttpUrl(n.href);
          const label = String(n.text || n.href || "");
          if (safeHref) {
            const a = document.createElement("a");
            a.setAttribute("data-ext-url", safeHref);
            a.title = safeHref;
            a.textContent = label || safeHref;
            a.addEventListener("click", (ev) => {
              ev.preventDefault();
              if (api()) api().open_external_url(safeHref);
            });
            parent.appendChild(a);
          } else if (label) {
            parent.appendChild(document.createTextNode(label));
          }
        } else if (t === "emoticon") {
          const safeSrc = safeHttpUrl(n.src);
          if (safeSrc) {
            const img = document.createElement("img");
            img.className = "ws-comment-emoticon";
            img.src = safeSrc;
            img.alt = String(n.alt || "");
            img.title = String(n.alt || "");
            img.loading = "lazy";
            parent.appendChild(img);
          } else if (n.alt) {
            parent.appendChild(document.createTextNode(String(n.alt)));
          }
        } else if (t === "img") {
          const safeSrc = safeHttpUrl(n.src);
          if (safeSrc) {
            const img = document.createElement("img");
            img.className = "ws-comment-img";
            img.src = safeSrc;
            img.alt = String(n.alt || "Image");
            img.loading = "lazy";
            img.addEventListener("click", () => openLightbox(safeSrc));
            parent.appendChild(img);
          }
        } else if (t === "quote") {
          const bq = document.createElement("blockquote");
          bq.className = "ws-comment-quote";
          if (n.author) {
            const qa = document.createElement("div");
            qa.className = "ws-comment-quote-author";
            qa.textContent = String(n.author);
            bq.appendChild(qa);
          }
          buildInto(bq, Array.isArray(n.children) ? n.children : []);
          parent.appendChild(bq);
        } else if (t === "spoiler") {
          const sp = document.createElement("span");
          sp.className = "ws-comment-spoiler";
          sp.title = tr("ws_comments_spoiler_tip");
          sp.addEventListener("click", () => sp.classList.toggle("revealed"));
          buildInto(sp, Array.isArray(n.children) ? n.children : []);
          parent.appendChild(sp);
        } else if (t === "code") {
          const pre = document.createElement("pre");
          pre.className = "ws-comment-code";
          buildInto(pre, Array.isArray(n.children) ? n.children : []);
          parent.appendChild(pre);
        } else if (t === "notice") {
          const div = document.createElement("div");
          div.className = "ws-comment-notice";
          buildInto(div, Array.isArray(n.children) ? n.children : []);
          parent.appendChild(div);
        } else if (t === "b" || t === "i" || t === "u" || t === "s") {
          const tagMap = { b: "strong", i: "em", u: "u", s: "del" };
          const el = document.createElement(tagMap[t]);
          buildInto(el, Array.isArray(n.children) ? n.children : []);
          parent.appendChild(el);
        }
      }
    };

    buildInto(frag, list);
    return frag;
  }

  function scrollToWorkshopComments() {
    const wrap = $("ws-detail-comments-wrap");
    if (wrap) {
      wrap.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function getWorkshopCommentsSteamUrl() {
    if (!state.wsDetail) return "";
    const base = safeHttpUrl(state.wsDetail.steam_url);
    if (!base) return "";
    const owner = String((state.wsComments && state.wsComments.owner) || state.wsDetail.comments_owner || state.wsDetail.creator || "").trim();
    const wid = String(state.wsDetail.wid || "").trim();
    if (/^\d+$/.test(owner) && /^\d+$/.test(wid)) {
      return `${base}#commentthread_PublishedFile_Public_${owner}_${wid}_area`;
    }
    return base;
  }

  function fetchWorkshopComments(page = 1, forceRefresh = false, scrollToSection = false) {
    if (!api() || !state.wsDetail) return;
    const wid = String(state.wsDetail.wid || "").trim();
    if (!/^\d+$/.test(wid)) return;

    const cs = state.wsComments;
    const effPage = Math.max(1, Number(page) || 1);
    const effCount = Math.max(1, Math.min(50, Number(cs.pageSize) || 10));
    state.wsCommentsReqSeq += 1;
    cs.wid = wid;
    cs.loading = true;
    cs.error = "";
    renderWorkshopComments();

    if (scrollToSection) {
      scrollToWorkshopComments();
    }

    api().get_workshop_comments({
      req_id: state.wsCommentsReqSeq,
      wid,
      owner: cs.owner || state.wsDetail.comments_owner || state.wsDetail.creator || "",
      page: effPage,
      count: effCount,
      contributors: cs.contributors || state.wsDetail.comments_contributors || [],
      extended_data: cs.extendedData || state.wsDetail.comments_extended_data || "",
      force_refresh: Boolean(forceRefresh),
    });
  }

  function renderWorkshopComments() {
    const cs = state.wsComments;
    const total = Math.max(0, Number(cs.total) || 0);
    const totalPages = Math.max(1, Number(cs.totalPages) || 1);
    const page = Math.max(1, Math.min(totalPages, Number(cs.page) || 1));
    const items = Array.isArray(cs.items) ? cs.items : [];

    // Header & Description quick-jump pills
    const hdrJump = $("ws-detail-jump-comments");
    const hdrCnt = $("ws-detail-header-comments-count");
    if (hdrJump && hdrCnt) {
      hdrJump.classList.toggle("hidden", !state.wsDetail);
      hdrCnt.textContent = formatNumber(total);
    }
    const descJump = $("ws-desc-jump-comments");
    const descCnt = $("ws-desc-comments-count");
    if (descJump && descCnt) {
      descJump.classList.toggle("hidden", !state.wsDetail);
      descCnt.textContent = `(${formatNumber(total)})`;
    }

    const badge = $("ws-comments-count-badge");
    if (badge) badge.textContent = formatNumber(total);

    const rangeEl = $("ws-comments-range");
    if (rangeEl) {
      if (total > 0 && items.length > 0 && !cs.disabled) {
        const fromIdx = (page - 1) * (Number(cs.pageSize) || 10) + 1;
        const toIdx = Math.min(total, fromIdx + items.length - 1);
        rangeEl.textContent = tr("ws_comments_range_fmt", {
          from: formatNumber(fromIdx),
          to: formatNumber(toIdx),
          total: formatNumber(total),
        });
      } else {
        rangeEl.textContent = "";
      }
    }

    const sizeSel = $("ws-comments-pagesize");
    if (sizeSel) {
      const wantVal = String(cs.pageSize || 10);
      if (["10", "20", "30"].includes(wantVal) && sizeSel.value !== wantVal) {
        sizeSel.value = wantVal;
      }
      sizeSel.disabled = cs.loading || cs.disabled;
    }

    const refreshBtn = $("ws-comments-refresh");
    if (refreshBtn) refreshBtn.disabled = cs.loading || !state.wsDetail;

    const loadEl = $("ws-comments-loading");
    const errEl = $("ws-comments-error");
    const errTxt = $("ws-comments-error-text");
    const emptyEl = $("ws-comments-empty");
    const listEl = $("ws-comments-list");
    const pagEl = $("ws-comments-pagination");

    if (loadEl) loadEl.classList.toggle("hidden", !(cs.loading && !items.length));
    if (errEl) {
      errEl.classList.toggle("hidden", !cs.error);
      if (cs.error && errTxt) {
        errTxt.textContent = tr("ws_comments_err_fmt", { err: cs.error });
      }
    }

    const showEmpty = !cs.loading && !cs.error && (cs.disabled || (cs.loaded && items.length === 0));
    if (emptyEl) {
      emptyEl.classList.toggle("hidden", !showEmpty);
      if (showEmpty) {
        emptyEl.textContent = tr(cs.disabled ? "ws_comments_disabled" : "ws_comments_empty");
      }
    }

    if (listEl) {
      listEl.classList.toggle("is-loading", Boolean(cs.loading && items.length > 0));
      listEl.replaceChildren();
      if (items.length > 0 && !cs.disabled) {
        const frag = document.createDocumentFragment();
        for (const c of items) {
          const card = document.createElement("article");
          card.className = `ws-comment-item${c.is_author ? " is-author" : ""}`;

          const authorName = String(c.author || "Steam User");
          const safeProfileUrl = safeHttpUrl(c.author_url);
          const safeAvatarUrl = safeHttpUrl(c.avatar);

          const avBtn = document.createElement("button");
          avBtn.type = "button";
          avBtn.className = `ws-comment-avatar${safeProfileUrl ? "" : " no-link"}`;
          if (safeProfileUrl) {
            avBtn.title = authorName;
            avBtn.addEventListener("click", () => {
              if (api()) api().open_external_url(safeProfileUrl);
            });
          }
          if (safeAvatarUrl) {
            const img = document.createElement("img");
            img.src = safeAvatarUrl;
            img.alt = "";
            img.loading = "lazy";
            avBtn.appendChild(img);
          } else {
            avBtn.textContent = authorName.slice(0, 1).toUpperCase();
          }

          const main = document.createElement("div");
          main.className = "ws-comment-main";

          const meta = document.createElement("div");
          meta.className = "ws-comment-meta";

          const authorRow = document.createElement("div");
          authorRow.className = "ws-comment-author-row";

          const nameBtn = document.createElement("button");
          nameBtn.type = "button";
          nameBtn.className = `ws-comment-author-name${safeProfileUrl ? "" : " no-link"}`;
          nameBtn.textContent = authorName;
          if (safeProfileUrl) {
            nameBtn.title = safeProfileUrl;
            nameBtn.addEventListener("click", () => {
              if (api()) api().open_external_url(safeProfileUrl);
            });
          }
          authorRow.appendChild(nameBtn);

          if (c.is_author) {
            const b = document.createElement("span");
            b.className = "ws-comment-badge author";
            b.textContent = tr("ws_comments_author_badge");
            authorRow.appendChild(b);
          }
          if (c.is_pinned) {
            const b = document.createElement("span");
            b.className = "ws-comment-badge pinned";
            b.textContent = tr("ws_comments_pinned_badge");
            authorRow.appendChild(b);
          }

          const timeEl = document.createElement("span");
          timeEl.className = "ws-comment-time mono tabular";
          const formattedTs = c.timestamp > 0 ? formatDate(c.timestamp) : (c.timestamp_text || "");
          timeEl.textContent = formattedTs;
          if (c.timestamp_title) timeEl.title = String(c.timestamp_title);

          meta.append(authorRow, timeEl);

          const bodyEl = document.createElement("div");
          bodyEl.className = "ws-comment-body";
          bodyEl.appendChild(renderCommentNodesFragment(c.nodes, c.text || ""));

          main.append(meta, bodyEl);
          card.append(avBtn, main);
          frag.appendChild(card);
        }
        listEl.appendChild(frag);
      }
    }

    if (pagEl) {
      const showPag = !cs.disabled && totalPages > 1;
      pagEl.classList.toggle("hidden", !showPag);
      if (showPag) {
        const prevBtn = $("ws-comments-prev");
        const nextBtn = $("ws-comments-next");
        const pageInp = $("ws-comments-page-input");
        const totalEl = $("ws-comments-total-pages");
        if (prevBtn) prevBtn.disabled = cs.loading || page <= 1;
        if (nextBtn) nextBtn.disabled = cs.loading || page >= totalPages;
        if (pageInp) {
          pageInp.value = String(page);
          pageInp.disabled = cs.loading;
        }
        if (totalEl) totalEl.textContent = String(totalPages);
      }
    }
  }

  function renderWorkshopDetailModal(detail, opts = {}) {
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

    // Description BBCode (safe DOM fragment)
    const descEl = $("ws-detail-desc");
    if (descEl) descEl.replaceChildren(renderBBCodeFragment(detail.description));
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

    // Workshop Comments initialization / re-render
    const wid = String(detail.wid || "");
    const shouldKeep = Boolean(opts.preserveComments && state.wsComments.wid === wid);
    if (!shouldKeep) {
      const cTotal = Math.max(0, Number(detail.comments_total ?? detail.num_comments ?? 0));
      const cSizeRaw = Number(detail.comments_pagesize) || 10;
      const cSize = [10, 20, 30].includes(cSizeRaw) ? cSizeRaw : 10;
      const cPages = cTotal > 0 ? Math.max(1, Math.ceil(cTotal / cSize)) : 1;
      const cItems = Array.isArray(detail.comments) ? detail.comments : [];
      state.wsComments = {
        wid,
        owner: String(detail.comments_owner || detail.creator || ""),
        contributors: Array.isArray(detail.comments_contributors) ? detail.comments_contributors : [],
        extendedData: String(detail.comments_extended_data || ""),
        items: cItems,
        page: 1,
        pageSize: cSize,
        total: cTotal,
        totalPages: cPages,
        loading: false,
        loaded: Boolean(detail.comments_loaded),
        disabled: Boolean(detail.comments_disabled),
        error: "",
      };
      renderWorkshopComments();
      // If filedetails HTML was rate-limited / lacked inline comments, auto-fetch via render API
      if (!state.wsComments.loaded && !state.wsComments.disabled && (state.wsComments.owner || /^\d+$/.test(wid))) {
        fetchWorkshopComments(1, false, false);
      }
    } else {
      renderWorkshopComments();
    }
  }

  async function addWorkshopItemsToList(itemsToAdd) {
    if (!api() || !itemsToAdd.length) return;
    const res = await api().add_manual_items(itemsToAdd);
    const upsertList = (arr, checkSet, isClientArr) => {
      const existing = new Set(arr.map((it) => String(it.wid)));
      for (const r of itemsToAdd) {
        const wid = String(r.wid);
        if (!existing.has(wid)) {
          arr.unshift({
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
          if (checkSet) checkSet.add(isClientArr ? `c:${wid}` : wid);
        }
      }
    };
    for (const r of itemsToAdd) state.manualWids.add(String(r.wid));
    if (state.appMode === "server" || state.serverReuseClient) {
      upsertList(state.items, state.checkedWids, false);
    }
    if (state.appMode === "client" || state.serverReuseClient) {
      upsertList(state.clientSubItems, state.cliCheckedKeys, true);
    }
    renderTable();
    if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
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
    state.cliItems = Array.isArray(res.items) ? res.items : [];
    state.cliGroups = Array.isArray(res.groups) ? res.groups : [];
    state.cliConflicts = res.conflicts || { pair_count: 0, shown_count: 0, mod_conflict_count: 0, campaign_overlap_count: 0, addon_count: 0, pairs: [] };
    state.cliStats = res.stats || { total: 0, campaigns: 0, campaign_groups: 0, mods: 0, enabled: 0, conflicts: 0, conflicted_addons: 0 };

    const validKeys = new Set();
    state.cliGroups.forEach((g) => validKeys.add(`g:${g.key}`));
    state.cliItems.forEach((it) => validKeys.add(`v:${it.rel_key}`));
    state.clientSubItems.forEach((it) => validKeys.add(`c:${String(it.wid)}`));
    state.cliCheckedKeys.forEach((k) => {
      if (!validKeys.has(k)) state.cliCheckedKeys.delete(k);
    });

    renderClientTable();
    if ($("modal-conflicts").classList.contains("open")) {
      renderConflictModal();
    }
  }

  async function refreshClientAddons(showNotice = false) {
    if (!api()) return;
    if (state.cliScanning) {
      state.cliRescanPending = true;
      state.cliRescanNotice = state.cliRescanNotice || Boolean(showNotice);
      return;
    }
    state.cliScanning = true;
    state.cliDirty = false;
    const seq = ++state.cliScanSeq;
    try {
      const res = await api().scan_client_addons();
      if (seq === state.cliScanSeq) {
        applyClientScanPayload(res);
      }
      if (showNotice && res && res.ok) {
        showToast(
          tr("cli_applied_toast", {
            on: res.stats ? res.stats.enabled : 0,
            off: res.stats ? Math.max(0, res.stats.total - res.stats.enabled) : 0,
          }),
          "ok"
        );
      }
    } catch (err) {
      showToast(String((err && err.message) || err || "Scan failed"), "err");
    } finally {
      state.cliScanning = false;
      if (state.cliRescanPending || state.cliDirty) {
        const nextNotice = state.cliRescanNotice;
        state.cliRescanPending = false;
        state.cliRescanNotice = false;
        state.cliDirty = false;
        refreshClientAddons(nextNotice);
      }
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
    pill.className = `a2s-status-pill compact${kind !== "idle" ? ` ${kind}` : ""}`;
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
      try {
        await runA2sSync(false, true);
      } catch (_) {
        /* keep auto-listener loop alive on transient errors */
      } finally {
        scheduleNextA2sTick(gen);
      }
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
    const seq = ++state.a2sReqSeq;
    try {
      const res = await api().sync_client_a2s(
        addr,
        state.cliKeepMods,
        Boolean(connectAfter),
        Boolean(silent),
        Boolean(state.cliA2sReconnect)
      );
      if (!res || seq !== state.a2sReqSeq) return;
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
    } catch (err) {
      if (!silent) {
        const msg = String((err && err.message) || err || "Error");
        state.cliA2sStatusKind = "err";
        state.cliA2sLastErr = msg;
        updateA2sStatusUI();
        showToast(tr("cli_a2s_fail", { err: msg }), "err");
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

  function buildClientDisplayUnits() {
    const itemsByRel = new Map();
    for (const it of state.cliItems) itemsByRel.set(it.rel_key, it);

    const subByWid = new Map();
    for (const sub of state.clientSubItems) {
      if (sub && sub.wid) subByWid.set(String(sub.wid), sub);
    }

    const coveredWids = new Set();
    const displayUnits = [];

    const enrichFromCloud = (wids) => {
      const matchedSubs = [];
      const pendingWids = [];
      let needsUpdate = false;
      let isSubscribed = false;
      let isManual = false;
      let cloudPreview = "";
      let timeUpdated = 0;
      const tagSet = new Set();

      for (const w of wids) {
        coveredWids.add(w);
        if (state.subscribedWids.has(w)) isSubscribed = true;
        if (state.manualWids.has(w)) isManual = true;
        const sub = subByWid.get(w);
        if (!sub) continue;
        matchedSubs.push(sub);
        if (isSubItemSubscribed(sub)) isSubscribed = true;
        if (Boolean(sub.manual) || String(sub.local_source || "").includes("手动")) isManual = true;
        if (sub.status === "update") {
          needsUpdate = true;
          pendingWids.push(w);
        }
        if (!cloudPreview && sub.preview_uri) cloudPreview = sub.preview_uri;
        if (Number(sub.time_updated || 0) > timeUpdated) timeUpdated = Number(sub.time_updated || 0);
        if (Array.isArray(sub.tags)) {
          sub.tags.forEach((t) => { if (t) tagSet.add(t); });
        }
      }
      return {
        matchedSubs,
        pendingWids,
        needsUpdate,
        isSubscribed,
        isManual,
        cloudPreview,
        timeUpdated,
        tags: Array.from(tagSet),
      };
    };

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
        const cloud = enrichFromCloud(groupWids);
        const localPreview = (members.find((m) => m.preview_uri) || {}).preview_uri || "";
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
          isCloudOnly: false,
          needsUpdate: cloud.needsUpdate,
          pendingWids: cloud.pendingWids,
          isSubscribed: cloud.isSubscribed,
          isManual: cloud.isManual,
          previewUri: localPreview || cloud.cloudPreview,
          timeUpdated: cloud.timeUpdated,
          tags: cloud.tags,
          subItem: cloud.matchedSubs[0] || null,
          haystack: `${g.title} ${g.mission_name || ""} ${(g.maps || []).join(" ")} ${members.map((m) => `${m.title} ${m.wid} ${m.filename} ${m.author}`).join(" ")}`.toLowerCase(),
        });
      }
      for (const it of state.cliItems) {
        if (groupedRels.has(it.rel_key)) continue;
        const w = String(it.wid || "").trim();
        const wids = w ? [w] : [];
        const cloud = enrichFromCloud(wids);
        displayUnits.push({
          kind: "vpk",
          checkKey: `v:${it.rel_key}`,
          item: it,
          wids,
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
          isCloudOnly: false,
          needsUpdate: cloud.needsUpdate,
          pendingWids: cloud.pendingWids,
          isSubscribed: cloud.isSubscribed,
          isManual: cloud.isManual,
          previewUri: it.preview_uri || cloud.cloudPreview,
          timeUpdated: cloud.timeUpdated,
          tags: cloud.tags,
          subItem: cloud.matchedSubs[0] || null,
          haystack: `${it.title} ${it.addon_title || ""} ${it.wid || ""} ${it.filename || ""} ${it.author || ""} ${(it.maps || []).join(" ")}`.toLowerCase(),
        });
      }
    } else {
      for (const it of state.cliItems) {
        const w = String(it.wid || "").trim();
        const wids = w ? [w] : [];
        const cloud = enrichFromCloud(wids);
        displayUnits.push({
          kind: "vpk",
          checkKey: `v:${it.rel_key}`,
          item: it,
          wids,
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
          isCloudOnly: false,
          needsUpdate: cloud.needsUpdate,
          pendingWids: cloud.pendingWids,
          isSubscribed: cloud.isSubscribed,
          isManual: cloud.isManual,
          previewUri: it.preview_uri || cloud.cloudPreview,
          timeUpdated: cloud.timeUpdated,
          tags: cloud.tags,
          subItem: cloud.matchedSubs[0] || null,
          haystack: `${it.title} ${it.group_title || ""} ${it.addon_title || ""} ${it.wid || ""} ${it.filename || ""} ${it.author || ""} ${(it.maps || []).join(" ")}`.toLowerCase(),
        });
      }
    }

    // Merge undownloaded / cloud-only Workshop subscriptions & manual additions into My Library
    let cloudOnlyCount = 0;
    for (const sub of state.clientSubItems) {
      const wid = String(sub.wid || "").trim();
      if (!wid || !/^\d+$/.test(wid) || coveredWids.has(wid)) continue;
      const isPendingCloud =
        sub.status === "missing" ||
        sub.status === "update" ||
        sub.local_source === "仅账号订阅" ||
        sub.local_source === "手动添加";
      if (!isPendingCloud) continue;
      cloudOnlyCount++;
      const isManual = Boolean(sub.manual) || String(sub.local_source || "").includes("手动") || state.manualWids.has(wid);
      displayUnits.push({
        kind: "cloud",
        checkKey: `c:${wid}`,
        subItem: sub,
        members: [],
        wids: [wid],
        primaryWid: wid,
        category: String(sub.category || "campaign"),
        title: sub.title || wid,
        maps: [],
        size: Number(sub.size || 0),
        enabled: false,
        partial: false,
        anyEnabled: false,
        conflictCount: 0,
        anyConflict: false,
        isCloudOnly: true,
        needsUpdate: false,
        pendingWids: [wid],
        isSubscribed: isSubItemSubscribed(sub),
        isManual,
        previewUri: sub.preview_uri || "",
        timeUpdated: Number(sub.time_updated || 0),
        tags: Array.isArray(sub.tags) ? sub.tags.filter(Boolean) : [],
        haystack: `${sub.title || ""} ${wid} ${(sub.tags || []).join(" ")}`.toLowerCase(),
      });
    }

    const pendingUnits = displayUnits.filter((u) => u.isCloudOnly || u.needsUpdate);
    return { displayUnits, cloudOnlyCount, pendingCount: pendingUnits.length };
  }

  function renderClientStatsAndConflicts(meta = null) {
    const st = state.cliStats || {};
    const cloudOnlyCount = meta ? meta.cloudOnlyCount : 0;
    const pendingCount = meta ? meta.pendingCount : 0;
    $("cli-stat-total").textContent = String((st.total || 0) + cloudOnlyCount);
    $("cli-stat-groups").textContent = String(st.campaign_groups || 0);
    $("cli-stat-mods").textContent = String(st.mods || 0);
    $("cli-stat-enabled").textContent = String(st.enabled || 0);
    const pendEl = $("cli-stat-pending");
    if (pendEl) pendEl.textContent = String(pendingCount);
    const cliDlTxt = $("btn-cli-download-text");
    if (cliDlTxt) {
      cliDlTxt.textContent = pendingCount > 0 ? `${tr("btn_download")} (${pendingCount})` : tr("btn_download");
    }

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
    const pendChip = $("cli-chip-pending");
    if (pendChip) pendChip.classList.toggle("active", state.cliFilterState === "pending");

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
    } else if (mode === "cloud") {
      sp.className = "badge-status cloud-missing";
      sp.textContent = tr("cli_st_cloud_missing");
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

  function selectSingleClientKey(ck) {
    if (state.cliCheckedKeys.size === 1 && state.cliCheckedKeys.has(ck)) {
      return;
    }
    state.cliCheckedKeys = new Set([ck]);
    const vis = state.cliVisibleCheckKeys || [];
    const idx = vis.indexOf(ck);
    if (idx >= 0) state.cliLastCheckIdx = idx;
    renderClientTable();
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

  function pruneDeletedWidsFromSubList(arr, deletedSet) {
    const out = [];
    for (const it of arr) {
      const wid = String(it.wid);
      if (!deletedSet.has(wid)) {
        out.push(it);
        continue;
      }
      if (isSubItemSubscribed(it)) {
        it.manual = false;
        it.status = "missing";
        it.local_source = "仅账号订阅";
        it.local_path = "";
        it.maps = [];
        it.missing_preview = false;
        out.push(it);
      }
    }
    return out;
  }

  async function unsubscribeClientUnits(units) {
    if (!units || !units.length) {
      showToast(tr("no_unsub_sel"), "warn");
      return;
    }
    const subTargets = [];
    let skippedUnits = 0;
    for (const u of units) {
      if (u.isSubscribed && u.wids && u.wids.length) {
        subTargets.push(...u.wids);
      } else {
        skippedUnits++;
      }
    }
    const uniq = Array.from(new Set(subTargets));
    if (!uniq.length) {
      showToast(tr("cli_no_wid_for_unsub"), "warn");
      return;
    }
    const msg = skippedUnits > 0
      ? tr("confirm_unsub_sel_skip_local", { n: uniq.length, skip: skippedUnits })
      : tr("confirm_unsub_sel", { n: uniq.length });
    const ok = await showConfirm(msg);
    if (!ok) return;
    requestWorkshopSubscribe(uniq, true);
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

    if (!Object.keys(updates).length) {
      showToast(tr("cli_no_local_to_toggle"), "warn");
      return;
    }
    const res = await api().set_client_addon_states(updates);
    applyClientScanPayload(res);
    if (res && res.ok) {
      showToast(tr("cli_applied_toast", { on: res.applied_enabled, off: res.applied_disabled }), "ok");
    }
  }

  async function startClientDownloadWids(wids) {
    if (!api() || state.running || state.taskSubmitting) return;
    const clean = Array.from(new Set((wids || []).map((w) => String(w || "").trim()).filter(Boolean)));
    if (!clean.length) return;
    state.taskSubmitting = true;
    updateRunningUI();
    try {
      await persistPathsNow();
      await persistDownloadPrefsNow();
      if (!$("inp-client").value.trim() && !$("inp-lib").value.trim()) {
        showToast(tr("need_client_or_lib"), "warn");
        openModal("modal-settings");
        return;
      }
      const accId = $("sel-account").value || "";
      const prevDl = new Set(state.downloadingWids);
      const prevOrder = new Map(state.downloadQueueOrder);
      state.downloadingWids = new Set(clean);
      state.downloadQueueOrder = new Map(clean.map((w, idx) => [w, idx]));
      renderTable();
      renderClientTable();
      const scrollEl = $("cli-table-scroll");
      if (scrollEl) scrollEl.scrollTop = 0;
      const res = await api().download_selected(clean, accId);
      if (res && !res.ok) {
        if (res.error_key === "busy") {
          state.downloadingWids = prevDl;
          state.downloadQueueOrder = prevOrder;
        } else {
          state.downloadingWids.clear();
          state.downloadQueueOrder.clear();
        }
        renderTable();
        renderClientTable();
        if (res.error_key) showToast(tr(res.error_key), "warn");
      }
    } catch (err) {
      state.downloadingWids.clear();
      state.downloadQueueOrder.clear();
      renderTable();
      renderClientTable();
      showToast(String((err && err.message) || err || "Error"), "err");
    } finally {
      state.taskSubmitting = false;
      updateRunningUI();
    }
  }

  async function deleteClientUnits(units) {
    if (!api() || !units || !units.length) return;
    const wsWids = [];
    const localOnlyRelKeys = [];
    let estBytes = 0;
    let subCount = 0;
    let localOnlyCount = 0;

    for (const u of units) {
      if (u.kind === "cloud") {
        if (u.isManual && u.primaryWid) {
          wsWids.push(u.primaryWid);
          localOnlyCount++;
        }
        continue;
      }
      const members = u.kind === "group" ? (u.members || []) : (u.item ? [u.item] : []);
      let unitHasWid = false;
      for (const m of members) {
        estBytes += Number(m.size || 0);
        const w = String(m.wid || "").trim();
        if (w) {
          wsWids.push(w);
          unitHasWid = true;
        } else if (m.rel_key) {
          localOnlyRelKeys.push(m.rel_key);
        }
      }
      if (u.isSubscribed && unitHasWid) subCount++;
      else localOnlyCount++;
    }

    const uniqWids = Array.from(new Set(wsWids));
    const uniqRelKeys = Array.from(new Set(localOnlyRelKeys));
    if (!uniqWids.length && !uniqRelKeys.length) {
      showToast(tr("cli_no_del_target"), "warn");
      return;
    }

    const sizeStr = estBytes > 0 ? formatSize(estBytes) : "";
    let confirmMsg = "";
    if (state.lang === "en") {
      const lines = [];
      if (localOnlyCount > 0) {
        lines.push(`• Permanently delete ${localOnlyCount} local / manual item(s) and their VPK files from disk.`);
      }
      if (subCount > 0) {
        lines.push(`• Delete local files for ${subCount} Steam-subscribed item(s) (status becomes Not Downloaded; Steam subscription is NOT cancelled).`);
      }
      if (sizeStr) lines.push(`\nEstimated disk space to free: ~${sizeStr}`);
      lines.push("\nContinue?");
      confirmMsg = lines.join("\n");
    } else {
      const lines = [];
      if (localOnlyCount > 0) {
        lines.push(`• 彻底删除 ${localOnlyCount} 个本地 VPK / 手动添加条目及对应文件。`);
      }
      if (subCount > 0) {
        lines.push(`• 仅清理 ${subCount} 个已订阅条目的本地文件（状态切回「未下载」，不会取消 Steam 账号订阅；如需退订请用「取消订阅」）。`);
      }
      if (sizeStr) lines.push(`\n预计释放磁盘空间：约 ${sizeStr}`);
      lines.push("\n确认继续删除？");
      confirmMsg = lines.join("\n");
    }

    const ok = await showConfirm(confirmMsg, "confirm_del_local_title");
    if (!ok) return;

    let totalDelFiles = 0;
    let totalFreed = 0;
    let failedCount = 0;
    const succeededWids = new Set();
    const failedWidsSet = new Set();
    const failedRelKeysSet = new Set();

    if (uniqWids.length) {
      const res = await api().delete_local_items(uniqWids);
      const failedList = (res && res.failed_wids) || [];
      for (const fw of failedList) failedWidsSet.add(String(fw));
      failedCount += failedList.length;
      totalDelFiles += Number((res && res.deleted_files) || 0);
      totalFreed += Number((res && res.freed_bytes) || 0);
      for (const w of uniqWids) {
        if (!failedWidsSet.has(w)) {
          succeededWids.add(w);
          state.manualWids.delete(w);
          state.checkedWids.delete(w);
        }
      }
    }

    if (uniqRelKeys.length) {
      const res2 = await api().delete_client_vpk_files(uniqRelKeys);
      const failedKeys = Array.isArray(res2 && res2.failed_keys) ? res2.failed_keys : [];
      for (const fk of failedKeys) failedRelKeysSet.add(String(fk));
      failedCount += failedKeys.length;
      totalDelFiles += Number((res2 && res2.deleted_files) || 0);
      totalFreed += Number((res2 && res2.freed_bytes) || 0);
    }

    let deletedUnitCount = 0;
    for (const u of units) {
      if (u.kind === "cloud") {
        if (u.isManual && u.primaryWid && !failedWidsSet.has(u.primaryWid)) {
          deletedUnitCount++;
          state.cliCheckedKeys.delete(u.checkKey);
        }
        continue;
      }
      const members = u.kind === "group" ? (u.members || []) : (u.item ? [u.item] : []);
      const anyFailed = members.some((m) => {
        const mw = String(m.wid || "").trim();
        return mw ? failedWidsSet.has(mw) : (m.rel_key && failedRelKeysSet.has(String(m.rel_key)));
      });
      if (!anyFailed) {
        deletedUnitCount++;
        state.cliCheckedKeys.delete(u.checkKey);
      }
    }

    // Update both cloud lists cleanly for succeeded wids
    if (succeededWids.size > 0) {
      state.clientSubItems = pruneDeletedWidsFromSubList(state.clientSubItems, succeededWids);
      state.items = pruneDeletedWidsFromSubList(state.items, succeededWids);
      applyCurrentSubSort();
      renderTable();
      if (state.wsItems.length) renderWorkshopGrid();
    }

    await refreshClientAddons();

    if (failedCount > 0) {
      const warnMsg = state.lang === "en"
        ? `${failedCount} item(s) could not be deleted (files may be locked by L4D2). Close the game and retry.`
        : `有 ${failedCount} 个文件因被 L4D2 占用未能删除（请先关闭游戏后重试）。`;
      appendLogs([`[警告] ${warnMsg}`]);
      showToast(warnMsg, "warn");
    } else if (totalDelFiles > 0) {
      const msg = tr("del_local_ok", { n: deletedUnitCount, files: totalDelFiles, size: formatSize(totalFreed) });
      appendLogs([`[完成] ${msg}`]);
      showToast(msg, "ok");
    } else {
      const msg = tr("del_local_manual_only_ok", { n: deletedUnitCount });
      appendLogs([`[完成] ${msg}`]);
      showToast(msg, "ok");
    }
  }

  function renderClientOverviewInspector(displayUnits, pendingCount) {
    const emptyEl = $("cli-insp-empty");
    const contentEl = $("cli-insp-content");
    if (!emptyEl || !contentEl) return;

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");
    contentEl.innerHTML = "";

    const st = state.cliStats || {};
    let totalBytes = 0;
    let enabledBytes = 0;
    for (const it of state.cliItems) {
      const sz = Number(it.size || 0);
      totalBytes += sz;
      if (it.enabled) enabledBytes += sz;
    }

    const c = state.cliConflicts || {};
    const conflictPairs = Number(c.pair_count || 0);
    const hasWarn = conflictPairs > 0 || pendingCount > 0;

    // 1. Overview Hero Card with 2x2 KPIs
    const hero = document.createElement("div");
    hero.className = "insp-overview-hero";
    const head = document.createElement("div");
    head.className = "insp-ov-head";
    head.innerHTML = `<h3 class="insp-ov-title">${escapeHtml(tr("insp_ov_cli_title"))}</h3><span class="badge-status ${hasWarn ? "update" : "ok"}">${escapeHtml(tr(hasWarn ? "insp_ov_status_warn" : "insp_ov_status_ok"))}</span>`;
    hero.appendChild(head);

    const kpiGrid = document.createElement("div");
    kpiGrid.className = "insp-kpi-grid tabular";

    const box1 = document.createElement("div");
    box1.className = "insp-kpi-box";
    box1.innerHTML = `<span class="insp-kpi-val mono">${escapeHtml(formatSize(totalBytes))}</span><span class="insp-kpi-lbl">${escapeHtml(tr("insp_kpi_total_size", { n: st.total || 0 }))}</span>`;

    const box2 = document.createElement("div");
    box2.className = "insp-kpi-box";
    box2.innerHTML = `<span class="insp-kpi-val ok mono">${escapeHtml(formatSize(enabledBytes))}</span><span class="insp-kpi-lbl">${escapeHtml(tr("insp_kpi_enabled_size", { n: st.enabled || 0 }))}</span>`;

    const box3 = document.createElement("div");
    box3.className = "insp-kpi-box";
    box3.innerHTML = `<span class="insp-kpi-val accent mono">${st.campaign_groups || 0} / ${st.mods || 0}</span><span class="insp-kpi-lbl">${escapeHtml(tr("insp_kpi_camp_mod"))}</span>`;

    const box4 = document.createElement("button");
    box4.type = "button";
    box4.className = `insp-kpi-box${pendingCount > 0 ? " clickable" : ""}`;
    box4.innerHTML = `<span class="insp-kpi-val ${pendingCount > 0 ? "warn" : ""} mono">${escapeHtml(tr("insp_kpi_pending_val", { n: pendingCount }))}</span><span class="insp-kpi-lbl">${escapeHtml(tr("insp_kpi_pending"))}</span>`;
    if (pendingCount > 0) {
      box4.addEventListener("click", () => {
        state.cliFilterState = "pending";
        $("sel-cli-state").value = "pending";
        renderClientTable();
      });
    }

    kpiGrid.append(box1, box2, box3, box4);
    hero.appendChild(kpiGrid);
    contentEl.appendChild(hero);

    // 2. Conflict Health Card
    if (conflictPairs > 0) {
      const confBtn = document.createElement("button");
      confBtn.type = "button";
      confBtn.className = "cli-insp-conflict-box";
      confBtn.innerHTML = `<span>${escapeHtml(tr("cli_conflict_badge", { n: conflictPairs }))}</span><span style="font-size:11px;text-decoration:underline;flex-shrink:0;">${escapeHtml(tr("cli_insp_inspect"))}</span>`;
      confBtn.addEventListener("click", () => openConflictModal(""));
      contentEl.appendChild(confBtn);
    } else {
      const okBar = document.createElement("div");
      okBar.className = "insp-health-ok";
      okBar.textContent = tr("insp_health_ok");
      contentEl.appendChild(okBar);
    }

    // 3. Global Quick Tools
    const secTitle = document.createElement("div");
    secTitle.className = "cli-insp-section-title";
    secTitle.textContent = tr("insp_global_tools");
    contentEl.appendChild(secTitle);

    const disAllBtn = document.createElement("button");
    disAllBtn.type = "button";
    disAllBtn.className = "btn btn-sm btn-accent-soft";
    disAllBtn.style.width = "100%";
    disAllBtn.textContent = tr("insp_disable_all_camps");
    disAllBtn.addEventListener("click", async () => {
      if (!api()) return;
      const res = await api().disable_all_client_campaigns(state.cliKeepMods);
      applyClientScanPayload(res);
      if (res && res.ok) {
        showToast(tr("cli_applied_toast", { on: res.applied_enabled, off: res.applied_disabled }), "ok");
      }
    });
    contentEl.appendChild(disAllBtn);

    const rowBtns = document.createElement("div");
    rowBtns.className = "cli-insp-actions";
    const enAllBtn = document.createElement("button");
    enAllBtn.type = "button";
    enAllBtn.className = "btn btn-sm btn-success-soft";
    enAllBtn.disabled = state.cliItems.length === 0;
    enAllBtn.textContent = tr("insp_all_enable");
    enAllBtn.addEventListener("click", async () => {
      if (!api() || !state.cliItems.length) return;
      const ok = await showConfirm(tr("confirm_enable_all", { n: state.cliItems.length }));
      if (!ok) return;
      const res = await api().set_all_client_addons(true);
      applyClientScanPayload(res);
      if (res && res.ok) {
        showToast(tr("cli_applied_toast", { on: res.applied_enabled, off: res.applied_disabled }), "ok");
      }
    });

    const disAllVpkBtn = document.createElement("button");
    disAllVpkBtn.type = "button";
    disAllVpkBtn.className = "btn btn-sm btn-danger-soft";
    disAllVpkBtn.disabled = state.cliItems.length === 0;
    disAllVpkBtn.textContent = tr("insp_all_disable");
    disAllVpkBtn.addEventListener("click", async () => {
      if (!api() || !state.cliItems.length) return;
      const ok = await showConfirm(tr("confirm_disable_all", { n: state.cliItems.length }));
      if (!ok) return;
      const res = await api().set_all_client_addons(false);
      applyClientScanPayload(res);
      if (res && res.ok) {
        showToast(tr("cli_applied_toast", { on: res.applied_enabled, off: res.applied_disabled }), "ok");
      }
    });
    rowBtns.append(enAllBtn, disAllVpkBtn);
    contentEl.appendChild(rowBtns);

    // 4. Quick Tips Box
    const tips = document.createElement("div");
    tips.className = "insp-tips-box";
    tips.innerHTML = tr("insp_cli_tips_html");
    contentEl.appendChild(tips);
  }

  function renderClientBatchInspector(checkedUnits) {
    const emptyEl = $("cli-insp-empty");
    const contentEl = $("cli-insp-content");
    if (!emptyEl || !contentEl) return;

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");
    contentEl.innerHTML = "";

    const coveredRelKeys = new Set();
    for (const u of checkedUnits) {
      if (u.kind === "group" && Array.isArray(u.members)) {
        for (const m of u.members) {
          if (m && m.rel_key) coveredRelKeys.add(String(m.rel_key));
        }
      }
    }
    const dedupUnits = checkedUnits.filter(
      (u) => !(u.kind === "vpk" && u.item && coveredRelKeys.has(String(u.item.rel_key)))
    );

    let totalBytes = 0;
    let camps = 0;
    let mods = 0;
    let vpks = 0;
    let cntOn = 0;
    let cntOff = 0;
    let cntLocal = 0;
    const pendingWidsSet = new Set();

    for (const u of dedupUnits) {
      totalBytes += Number(u.size || 0);
      if (u.category === "campaign") camps++;
      else mods++;
      if (!u.isCloudOnly) {
        cntLocal++;
        vpks += u.kind === "group" ? (u.members ? u.members.length : 1) : 1;
        if (u.anyEnabled) cntOn++;
        else cntOff++;
      }
      if (u.pendingWids && u.pendingWids.length) {
        u.pendingWids.forEach((w) => pendingWidsSet.add(w));
      }
    }
    const pendingWids = Array.from(pendingWidsSet);

    // 1. Warm Batch Hero Card
    const hero = document.createElement("div");
    hero.className = "insp-batch-hero";
    const head = document.createElement("div");
    head.className = "insp-batch-head";
    const cntEl = document.createElement("span");
    cntEl.className = "insp-batch-count tabular";
    cntEl.textContent = tr("insp_batch_count", { n: checkedUnits.length });
    const clrBtn = document.createElement("button");
    clrBtn.type = "button";
    clrBtn.className = "btn btn-sm btn-neutral";
    clrBtn.style.height = "24px";
    clrBtn.textContent = tr("insp_clear_sel");
    clrBtn.addEventListener("click", () => {
      state.cliCheckedKeys.clear();
      renderClientTable();
    });
    head.append(cntEl, clrBtn);

    const meta1 = document.createElement("div");
    meta1.className = "insp-batch-meta tabular";
    meta1.textContent = tr("insp_batch_cli_meta", {
      camps,
      mods,
      vpks,
      size: formatSize(totalBytes),
    });

    const meta2 = document.createElement("div");
    meta2.className = "insp-batch-meta tabular";
    meta2.textContent = tr("insp_batch_cli_status", {
      on: cntOn,
      off: cntOff,
      pend: pendingWids.length > 0 ? tr("insp_batch_pend_suffix", { n: pendingWids.length }) : "",
    });

    hero.append(head, meta1, meta2);
    contentEl.appendChild(hero);

    // 2. Primary Batch Download / Update CTA (when pending items exist)
    if (pendingWids.length > 0) {
      const dlBtn = document.createElement("button");
      dlBtn.type = "button";
      dlBtn.className = "btn btn-sm btn-primary";
      dlBtn.style.width = "100%";
      dlBtn.dataset.taskDlBtn = "1";
      dlBtn.disabled = state.running || state.taskSubmitting;
      dlBtn.textContent = tr("insp_batch_dl_btn", { n: pendingWids.length });
      dlBtn.addEventListener("click", () => startClientDownloadWids(pendingWids));
      contentEl.appendChild(dlBtn);
    }

    // 3. Batch Enable + Disable Row
    const toggleRow = document.createElement("div");
    toggleRow.className = "cli-insp-actions";
    const enBtn = document.createElement("button");
    enBtn.type = "button";
    enBtn.className = "btn btn-sm btn-success-soft";
    enBtn.disabled = cntLocal === 0;
    enBtn.textContent = tr("insp_batch_en_btn", { n: cntLocal || checkedUnits.length });
    enBtn.addEventListener("click", () => applyClientSelectionEnabled(true));

    const disBtn = document.createElement("button");
    disBtn.type = "button";
    disBtn.className = "btn btn-sm btn-danger-soft";
    disBtn.disabled = cntLocal === 0;
    disBtn.textContent = tr("insp_batch_dis_btn", { n: cntLocal || checkedUnits.length });
    disBtn.addEventListener("click", () => applyClientSelectionEnabled(false));
    toggleRow.append(enBtn, disBtn);
    contentEl.appendChild(toggleRow);

    // 4. Batch Unsubscribe + Delete Row
    const manageRow = document.createElement("div");
    manageRow.className = "cli-insp-actions";
    const unsubBtn = document.createElement("button");
    unsubBtn.type = "button";
    unsubBtn.className = "btn btn-sm btn-danger-soft";
    unsubBtn.textContent = tr("insp_batch_unsub_btn");
    unsubBtn.addEventListener("click", () => unsubscribeClientUnits(checkedUnits));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-sm btn-danger-soft";
    delBtn.textContent = tr("insp_batch_del_btn");
    delBtn.addEventListener("click", () => deleteClientUnits(checkedUnits));
    manageRow.append(unsubBtn, delBtn);
    contentEl.appendChild(manageRow);

    // 5. Scrollable Selected Items List (click × to remove single item)
    const sec = document.createElement("div");
    sec.className = "cli-insp-section";
    const secHdr = document.createElement("div");
    secHdr.className = "cli-insp-section-hdr";
    const secTitle = document.createElement("span");
    secTitle.className = "cli-insp-section-title";
    secTitle.textContent = tr("insp_batch_list_hdr");
    secHdr.appendChild(secTitle);
    sec.appendChild(secHdr);

    const listEl = document.createElement("div");
    listEl.className = "insp-batch-list";
    const MAX_SHOW = 80;
    const shown = checkedUnits.slice(0, MAX_SHOW);
    for (const u of shown) {
      const row = document.createElement("div");
      row.className = "insp-batch-item";
      const nm = document.createElement("span");
      nm.className = "insp-batch-item-name";
      const partTag = u.kind === "group" && u.members && u.members.length > 1
        ? ` (${tr("cli_parts_fmt", { n: u.members.length })})`
        : "";
      nm.textContent = `${u.title || ""}${partTag}`;
      nm.title = nm.textContent;
      const sz = document.createElement("span");
      sz.className = "insp-batch-item-size mono";
      sz.textContent = formatSize(u.size);
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "insp-batch-rm";
      rm.title = tr("insp_clear_sel");
      rm.textContent = "×";
      rm.addEventListener("click", () => {
        state.cliCheckedKeys.delete(u.checkKey);
        renderClientTable();
      });
      row.append(nm, sz, rm);
      listEl.appendChild(row);
    }
    if (checkedUnits.length > MAX_SHOW) {
      const more = document.createElement("div");
      more.className = "insp-batch-more";
      more.textContent = tr("insp_batch_more", { n: checkedUnits.length - MAX_SHOW });
      listEl.appendChild(more);
    }
    sec.appendChild(listEl);
    contentEl.appendChild(sec);
  }

  function renderClientInspectorPanel(displayUnits, allUnitByKey, pendingCount) {
    const checkedUnits = Array.from(state.cliCheckedKeys)
      .map((k) => allUnitByKey.get(k))
      .filter(Boolean);
    if (checkedUnits.length === 0) {
      state.cliSelectedKey = "";
      renderClientOverviewInspector(displayUnits, pendingCount);
    } else if (checkedUnits.length === 1) {
      state.cliSelectedKey = checkedUnits[0].checkKey;
      renderClientInspector(checkedUnits[0]);
    } else {
      state.cliSelectedKey = "";
      renderClientBatchInspector(checkedUnits);
    }
  }

  function renderClientInspector(u) {
    const emptyEl = $("cli-insp-empty");
    const contentEl = $("cli-insp-content");
    if (!emptyEl || !contentEl) return;

    if (!u) {
      emptyEl.classList.remove("hidden");
      contentEl.classList.add("hidden");
      contentEl.innerHTML = "";
      return;
    }

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");
    contentEl.innerHTML = "";

    // Top State Bar: 1 Item Checked + Quick Clear
    const stBar = document.createElement("div");
    stBar.className = "insp-state-bar";
    const stLbl = document.createElement("span");
    stLbl.textContent = tr("insp_checked_one");
    const stClr = document.createElement("button");
    stClr.type = "button";
    stClr.className = "insp-state-clear";
    stClr.textContent = tr("insp_clear_sel");
    stClr.addEventListener("click", () => {
      state.cliCheckedKeys.clear();
      renderClientTable();
    });
    stBar.append(stLbl, stClr);
    contentEl.appendChild(stBar);

    const members = u.kind === "group" ? (u.members || []) : (u.item ? [u.item] : []);
    const primaryWid = u.primaryWid || ((members.find((m) => m.wid) || {}).wid || "");
    const previewUri = u.previewUri || ((members.find((m) => m.preview_uri) || {}).preview_uri || "");
    const author = (members.find((m) => m.author) || {}).author || (u.subItem && u.subItem.creator) || "";

    // 1. Cover Banner
    const cover = document.createElement("div");
    cover.className = "cli-insp-cover";

    const addPlaceholder = () => {
      const ph = document.createElement("div");
      ph.className = "cli-insp-cover-placeholder";
      ph.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg><span>${escapeHtml(tr("cli_insp_no_cover"))}</span>`;
      cover.appendChild(ph);
    };

    if (previewUri) {
      const img = document.createElement("img");
      img.src = previewUri;
      img.alt = u.title || "";
      img.addEventListener("error", () => {
        img.remove();
        addPlaceholder();
      });
      cover.appendChild(img);
    } else {
      addPlaceholder();
    }

    const coverOv = document.createElement("div");
    coverOv.className = "cli-insp-cover-overlay";
    const metaParts = [translateCategory(u.category)];
    if (members.length > 1) metaParts.push(tr("cli_parts_fmt", { n: members.length }));
    coverOv.innerHTML = `<span>${escapeHtml(metaParts.join(" · "))}</span><span class="mono">${escapeHtml(formatSize(u.size))}</span>`;
    cover.appendChild(coverOv);
    contentEl.appendChild(cover);

    // 2. Title (Full multi-line + always-visible Copy button + right-click copy)
    const head = document.createElement("div");
    head.className = "cli-insp-head";

    const titleRow = document.createElement("div");
    titleRow.className = "cli-insp-title-row";
    const titleEl = document.createElement("h3");
    titleEl.className = "cli-insp-title";
    titleEl.textContent = u.title || "";
    titleEl.title = u.title || "";
    titleEl.addEventListener("contextmenu", (ev) => {
      if (!u.title) return;
      ev.preventDefault();
      copyCellValue(u.title);
    });
    const titleCopyBtn = makeCellCopyBtn(u.title || "", tr("cli_insp_copy_title"), false);
    titleCopyBtn.classList.add("cli-insp-title-copy");
    titleRow.append(titleEl, titleCopyBtn);
    head.appendChild(titleRow);

    if (author) {
      const authEl = document.createElement("div");
      authEl.className = "cli-insp-author";
      authEl.textContent = tr("cli_insp_author", { author });
      authEl.title = author;
      head.appendChild(authEl);
    }

    if (u.timeUpdated) {
      const updEl = document.createElement("div");
      updEl.className = "cli-insp-meta-kv mono";
      updEl.textContent = tr("sub_insp_updated_at", { date: formatDate(u.timeUpdated) });
      head.appendChild(updEl);
    }

    const metaRow = document.createElement("div");
    metaRow.className = "cli-insp-meta-row";
    const catBadge = document.createElement("span");
    catBadge.className = `badge-cat ${u.category}`;
    catBadge.textContent = translateCategory(u.category);
    metaRow.appendChild(catBadge);

    if (u.isCloudOnly) {
      metaRow.appendChild(makeClientStatusBadge("cloud"));
    } else {
      const stMode = u.enabled ? "on" : (u.partial ? "partial" : "off");
      metaRow.appendChild(makeClientStatusBadge(stMode));
      if (u.needsUpdate) {
        const updBadge = document.createElement("span");
        updBadge.className = "badge-status update";
        updBadge.textContent = tr("cli_upd_tag");
        metaRow.appendChild(updBadge);
      }
    }

    if (primaryWid) {
      const widChip = document.createElement("button");
      widChip.type = "button";
      widChip.className = "cli-insp-wid-chip";
      widChip.title = tr("cli_insp_copy_wid");
      widChip.innerHTML = `<span>ID: ${escapeHtml(primaryWid)}</span>${COPY_ICON_SVG}`;
      widChip.addEventListener("click", () => {
        copyCellValue(primaryWid);
        widChip.classList.add("copied");
        setTimeout(() => widChip.classList.remove("copied"), 900);
      });
      metaRow.appendChild(widChip);
    }
    head.appendChild(metaRow);
    contentEl.appendChild(head);

    // 3. Lifecycle Actions (Cloud-Only Download OR Local Update + Enable/Disable + Solo + Workshop + Unsub/Delete)
    if (u.isCloudOnly) {
      const dlBtn = document.createElement("button");
      dlBtn.type = "button";
      dlBtn.className = "btn btn-sm btn-primary";
      dlBtn.style.width = "100%";
      dlBtn.dataset.taskDlBtn = "1";
      dlBtn.disabled = state.running || state.taskSubmitting;
      dlBtn.textContent = tr("cli_insp_dl_btn");
      dlBtn.addEventListener("click", () => startClientDownloadWids(u.pendingWids));
      contentEl.appendChild(dlBtn);
    } else {
      if (u.needsUpdate && u.pendingWids && u.pendingWids.length) {
        const updBtn = document.createElement("button");
        updBtn.type = "button";
        updBtn.className = "btn btn-sm btn-primary";
        updBtn.style.width = "100%";
        updBtn.dataset.taskDlBtn = "1";
        updBtn.disabled = state.running || state.taskSubmitting;
        updBtn.textContent = tr("cli_insp_update_btn");
        updBtn.addEventListener("click", () => startClientDownloadWids(u.pendingWids));
        contentEl.appendChild(updBtn);
      }

      const actionsRow = document.createElement("div");
      actionsRow.className = `cli-insp-actions${u.category === "campaign" ? "" : " single"}`;

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      const isCamp = u.category === "campaign";
      toggleBtn.className = `btn btn-sm ${u.enabled ? "btn-danger-soft" : "btn-success-soft"}`;
      toggleBtn.textContent = u.enabled
        ? tr(isCamp ? "cli_insp_disable_camp" : "cli_insp_disable")
        : tr(isCamp ? "cli_insp_enable_camp" : "cli_insp_enable");
      toggleBtn.addEventListener("click", async () => {
        if (!api()) return;
        if (u.kind === "group") {
          const res = await api().toggle_client_group(u.group.key, !u.enabled);
          applyClientScanPayload(res);
        } else if (u.item) {
          const res = await api().set_client_addon_states({ [u.item.rel_key]: !u.item.enabled });
          applyClientScanPayload(res);
        }
      });
      actionsRow.appendChild(toggleBtn);

      if (isCamp) {
        const soloBtn = document.createElement("button");
        soloBtn.type = "button";
        soloBtn.className = "btn btn-sm btn-primary";
        soloBtn.textContent = tr("cli_solo_btn");
        soloBtn.title = tr("cli_solo_tip");
        soloBtn.addEventListener("click", async () => {
          if (!api()) return;
          const relKeys = u.kind === "vpk" && u.item ? [u.item.rel_key] : [];
          const grpKeys = u.kind === "group" && u.group ? [u.group.key] : [];
          const res = await api().enable_only_client_campaigns(relKeys, grpKeys, state.cliKeepMods);
          applyClientScanPayload(res);
          if (res && res.ok) {
            showToast(tr("cli_applied_toast", { on: res.applied_enabled, off: res.applied_disabled }), "ok");
          }
        });
        actionsRow.appendChild(soloBtn);
      }
      contentEl.appendChild(actionsRow);
    }

    if (primaryWid) {
      const wsBtn = document.createElement("button");
      wsBtn.type = "button";
      wsBtn.className = "btn btn-sm btn-neutral";
      wsBtn.style.width = "100%";
      wsBtn.innerHTML = `<span>${escapeHtml(tr("cli_insp_open_ws"))}</span><span aria-hidden="true">↗</span>`;
      wsBtn.addEventListener("click", () => openWorkshopDetail(primaryWid));
      contentEl.appendChild(wsBtn);
    } else if (u.title) {
      const searchBtn = document.createElement("button");
      searchBtn.type = "button";
      searchBtn.className = "btn btn-sm btn-neutral";
      searchBtn.style.width = "100%";
      searchBtn.innerHTML = `<span>${escapeHtml(tr("cli_insp_search_ws"))}</span><span aria-hidden="true">↗</span>`;
      searchBtn.addEventListener("click", () => {
        const cleanQ = String(u.title || "")
          .replace(/^【[^】]+】\s*/, "")
          .replace(/\s*\([^)]*v\d[^)]*\)\s*/gi, " ")
          .trim() || u.title;
        $("ws-search-input").value = cleanQ;
        state.wsQuery = cleanQ;
        switchView("workshop");
        fetchWorkshopBrowse(1);
      });
      contentEl.appendChild(searchBtn);
    }

    // Secondary Management Row: Unsubscribe + Delete
    const canUnsub = Boolean(u.isSubscribed && u.wids && u.wids.length);
    const canDel = !u.isCloudOnly || Boolean(u.isManual);
    if (canUnsub || canDel) {
      const manageRow = document.createElement("div");
      manageRow.className = `cli-insp-actions${canUnsub && canDel ? "" : " single"}`;
      if (canUnsub) {
        const unsubBtn = document.createElement("button");
        unsubBtn.type = "button";
        unsubBtn.className = "btn btn-sm btn-danger-soft";
        unsubBtn.textContent = tr("btn_unsub_selected");
        unsubBtn.addEventListener("click", async () => {
          const ok = await showConfirm(tr("confirm_unsub_sel", { n: u.wids.length }));
          if (!ok) return;
          requestWorkshopSubscribe(u.wids, true);
        });
        manageRow.appendChild(unsubBtn);
      }
      if (canDel) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-sm btn-danger-soft";
        delBtn.textContent = tr("btn_del_manual");
        delBtn.addEventListener("click", () => deleteClientUnits([u]));
        manageRow.appendChild(delBtn);
      }
      contentEl.appendChild(manageRow);
    }

    // 4. Conflict Alert Box (if any conflicts)
    if (u.anyConflict) {
      const firstConflictKey = u.kind === "group"
        ? ((members.find((m) => m.conflict_count > 0) || {}).rel_key || "")
        : (u.item ? u.item.rel_key : "");
      const cPartners = u.kind === "group"
        ? members.reduce((acc, m) => acc + Number(m.conflicts_with_total || 0), 0)
        : Number((u.item && u.item.conflicts_with_total) || 1);
      const confBox = document.createElement("button");
      confBox.type = "button";
      confBox.className = "cli-insp-conflict-box";
      confBox.innerHTML = `<span>${escapeHtml(tr("cli_insp_conflict_fmt", { n: cPartners || 1 }))}</span><span style="font-size:11px;text-decoration:underline;flex-shrink:0;">${escapeHtml(tr("cli_insp_inspect"))}</span>`;
      confBox.addEventListener("click", () => openConflictModal(firstConflictKey));
      contentEl.appendChild(confBox);
    }

    // 5. Maps Section (clickable one-click copy chips)
    const maps = Array.isArray(u.maps) ? u.maps : [];
    if (maps.length > 0) {
      const mapSec = document.createElement("div");
      mapSec.className = "cli-insp-section";
      const mapHdr = document.createElement("div");
      mapHdr.className = "cli-insp-section-hdr";
      const mapTitle = document.createElement("span");
      mapTitle.className = "cli-insp-section-title";
      mapTitle.textContent = tr("cli_insp_maps_hdr", { n: maps.length });
      const copyAllBtn = document.createElement("button");
      copyAllBtn.type = "button";
      copyAllBtn.className = "cli-insp-mini-btn";
      copyAllBtn.textContent = tr("cli_insp_copy_all");
      copyAllBtn.addEventListener("click", () => copyCellValue(maps.join(", ")));
      mapHdr.append(mapTitle, copyAllBtn);
      mapSec.appendChild(mapHdr);

      const chipWrap = document.createElement("div");
      chipWrap.className = "cli-insp-map-chips";
      for (const mName of maps) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "cli-insp-map-chip";
        chip.title = tr("copy_single_map_tip", { map: mName });
        chip.innerHTML = `<span>${escapeHtml(mName)}</span>${COPY_ICON_SVG}`;
        chip.addEventListener("click", () => {
          copyCellValue(mName);
          chip.classList.add("copied");
          setTimeout(() => chip.classList.remove("copied"), 850);
        });
        chipWrap.appendChild(chip);
      }
      mapSec.appendChild(chipWrap);
      if (state.rconConnected && maps.length > 0) {
        const firstMap = String(maps[0]);
        const switchBtn = document.createElement("button");
        switchBtn.type = "button";
        switchBtn.className = "btn btn-sm btn-accent-soft";
        switchBtn.style.width = "100%";
        switchBtn.style.marginTop = "6px";
        switchBtn.textContent = tr("rcon_switch_this_map", { map: firstMap });
        switchBtn.addEventListener("click", async () => {
          if (!api() || !state.rconConnected) return;
          const cmdPreview = `sm_od_map ${firstMap}`;
          const ok = await showConfirm(tr("rcon_confirm_switch_map", { map: firstMap, cmd: cmdPreview }));
          if (!ok) return;
          const res = await api().rcon_quick_action("change_map", { map: firstMap, use_ondemand: true });
          if (res && res.ok) {
            showToast(tr("rcon_btn_switch_map_sent", { cmd: res.command || cmdPreview }), "ok");
          } else {
            showToast(String((res && res.error) || tr("rcon_err_not_conn")), "err");
          }
        });
        mapSec.appendChild(switchBtn);
      }
      contentEl.appendChild(mapSec);
    }

    // 6. Workshop Tags (for cloud items or tagged local items without map list)
    const tags = Array.isArray(u.tags) ? u.tags.filter(Boolean) : [];
    if (tags.length > 0 && (u.isCloudOnly || maps.length === 0)) {
      const tagSec = document.createElement("div");
      tagSec.className = "cli-insp-section";
      const tagHdr = document.createElement("div");
      tagHdr.className = "cli-insp-section-hdr";
      const tagTitle = document.createElement("span");
      tagTitle.className = "cli-insp-section-title";
      tagTitle.textContent = tr("sub_insp_tags_hdr");
      tagHdr.appendChild(tagTitle);
      tagSec.appendChild(tagHdr);

      const chipWrap = document.createElement("div");
      chipWrap.className = "cli-insp-tag-chips";
      for (const tg of tags) {
        const sp = document.createElement("span");
        sp.className = "cli-insp-tag-chip";
        sp.textContent = translateTag(tg);
        chipWrap.appendChild(sp);
      }
      tagSec.appendChild(chipWrap);
      contentEl.appendChild(tagSec);
    }

    // 7. VPK Files Section (click-to-copy filenames + individual part status)
    if (members.length > 0) {
      const fileSec = document.createElement("div");
      fileSec.className = "cli-insp-section";
      const fileHdr = document.createElement("div");
      fileHdr.className = "cli-insp-section-hdr";
      const fileTitle = document.createElement("span");
      fileTitle.className = "cli-insp-section-title";
      fileTitle.textContent = tr("cli_insp_files_hdr", { n: members.length });
      fileHdr.appendChild(fileTitle);
      fileSec.appendChild(fileHdr);

      const listEl = document.createElement("div");
      listEl.className = "cli-insp-file-list";
      for (const m of members) {
        const fRow = document.createElement("div");
        fRow.className = "cli-insp-file-row";
        const fLeft = document.createElement("div");
        fLeft.className = "cli-insp-file-left";
        const dot = document.createElement("span");
        dot.className = `cli-insp-file-dot${m.enabled ? " on" : ""}`;
        const fname = document.createElement("span");
        fname.className = "cli-insp-file-name";
        fname.textContent = m.rel_key || m.filename || "";
        fname.title = m.rel_key || m.filename || "";
        fLeft.append(dot, fname);

        const fSize = document.createElement("span");
        fSize.className = "cli-insp-file-size";
        fSize.textContent = formatSize(m.size);

        const fCopy = makeCellCopyBtn(m.rel_key || m.filename || "", tr("copy_file_tip"), false);
        fRow.append(fLeft, fSize, fCopy);
        listEl.appendChild(fRow);
      }
      fileSec.appendChild(listEl);
      contentEl.appendChild(fileSec);
    }
  }

  function renderClientTable() {
    const tbody = $("cli-tbody");
    const empty = $("cli-empty-state");
    if (!tbody || !empty) return;
    tbody.innerHTML = "";
    updateClientViewModeUI();

    const { displayUnits, cloudOnlyCount, pendingCount } = buildClientDisplayUnits();

    // Prune any stale/hidden selection keys (e.g. from collapsed groups, switched flat/group views, or finished downloads)
    const activeValidKeys = new Set();
    for (const u of displayUnits) {
      activeValidKeys.add(u.checkKey);
      if (u.kind === "group" && u.members && u.members.length > 1 && state.cliExpandedGroups.has(u.group.key)) {
        for (const m of u.members) activeValidKeys.add(`v:${m.rel_key}`);
      }
    }
    state.cliCheckedKeys.forEach((k) => {
      if (!activeValidKeys.has(k)) state.cliCheckedKeys.delete(k);
    });

    renderClientStatsAndConflicts({ cloudOnlyCount, pendingCount });

    const q = state.cliFilterQuery.trim().toLowerCase();
    const catFlt = state.cliFilterCat;
    const stFlt = state.cliFilterState;
    const activeFilter = hasActiveClientFilter();

    $("btn-clear-cli-filter").classList.toggle("hidden", !q);
    $("btn-reset-cli-filter").classList.toggle("hidden", !activeFilter);

    const filtered = displayUnits.filter((u) => {
      if (catFlt === "all_mods") {
        if (u.category === "campaign") return false;
      } else if (catFlt !== "all" && u.category !== catFlt) {
        return false;
      }
      if (stFlt === "enabled" && !u.anyEnabled) return false;
      if (stFlt === "disabled" && (u.enabled || u.isCloudOnly)) return false;
      if (stFlt === "pending" && !u.isCloudOnly && !u.needsUpdate) return false;
      if (stFlt === "checked" && !state.cliCheckedKeys.has(u.checkKey)) return false;
      if (stFlt === "conflict" && !u.anyConflict) return false;
      if (q && !u.haystack.includes(q)) return false;
      return true;
    });

    // Apply column sort when user clicked a Client table header
    if (state.cliSortCol) {
      const dir = state.cliSortDesc ? -1 : 1;
      const catRank = { campaign: 0, weapon: 1, survivor: 2, sound: 3, ui: 4, mod: 5 };
      const stRank = (u) => (u.isCloudOnly ? 3 : (u.needsUpdate ? 0 : (u.enabled ? 1 : (u.partial ? 2 : 4))));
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
    } else if (cloudOnlyCount > 0 || pendingCount > 0) {
      // Gently surface undownloaded & updatable items at the top when no custom sort is active
      const pendRank = (u) => (u.isCloudOnly ? 0 : (u.needsUpdate ? 1 : 2));
      filtered.sort((a, b) => pendRank(a) - pendRank(b));
    }

    // Pin active & queued download tasks to the very top of My Library in real time
    const showCliDl = isDownloadVisibleInMode("client");
    if (showCliDl && (state.downloadingWids.size > 0 || state.activeDownloadWid)) {
      const unitDlRank = (u) => {
        if (u.wids && u.wids.some((w) => w === state.activeDownloadWid && state.downloadingWids.has(w))) return 0;
        if (u.wids && u.wids.some((w) => state.downloadingWids.has(w))) return 1;
        return 2;
      };
      const unitQueuePos = (u) => {
        let best = Number.MAX_SAFE_INTEGER;
        for (const w of (u.wids || [])) {
          if (state.downloadQueueOrder.has(w)) {
            best = Math.min(best, state.downloadQueueOrder.get(w));
          }
        }
        return best;
      };
      filtered.sort((a, b) => {
        const ra = unitDlRank(a);
        const rb = unitDlRank(b);
        if (ra !== rb) return ra - rb;
        if (ra === 1) return unitQueuePos(a) - unitQueuePos(b);
        return 0;
      });
    }

    ["idx", "state", "wid", "cat", "title", "size"].forEach((col) => {
      const ind = $(`cli-sort-${col}`);
      if (ind) ind.textContent = state.cliSortCol === col ? (state.cliSortDesc ? "↓" : "↑") : "";
    });

    const visibleKeys = [];
    for (const u of filtered) {
      visibleKeys.push(u.checkKey);
      if (u.kind === "group" && u.members.length > 1 && state.cliExpandedGroups.has(u.group.key)) {
        for (const m of u.members) {
          visibleKeys.push(`v:${m.rel_key}`);
        }
      }
    }
    state.cliVisibleCheckKeys = visibleKeys;

    const matchHint = $("cli-filter-count");
    if (activeFilter && displayUnits.length > 0) {
      matchHint.textContent = tr("flt_match_fmt", { m: filtered.length, t: displayUnits.length });
      matchHint.classList.remove("hidden");
    } else {
      matchHint.classList.add("hidden");
    }

    // Build full lookup for all valid display & expanded member units (for strict 1:1 checkbox inspector)
    const clientSubByWid = new Map();
    for (const s of state.clientSubItems) {
      const sw = String(s.wid || "").trim();
      if (sw) clientSubByWid.set(sw, s);
    }
    const allUnitByKey = new Map();
    for (const u of displayUnits) {
      allUnitByKey.set(u.checkKey, u);
      if (u.kind === "group" && u.members && u.members.length > 1 && state.cliExpandedGroups.has(u.group.key)) {
        for (const m of u.members) {
          const mw = String(m.wid || "").trim();
          const sub = mw ? clientSubByWid.get(mw) : null;
          const mNeedUpd = Boolean(sub && (sub.status === "update" || sub.missing_preview));
          allUnitByKey.set(`v:${m.rel_key}`, {
            kind: "vpk",
            checkKey: `v:${m.rel_key}`,
            item: m,
            subItem: sub || null,
            wids: mw ? [mw] : [],
            primaryWid: mw,
            category: m.category || "campaign",
            title: m.title,
            maps: m.maps || [],
            size: m.size || 0,
            enabled: Boolean(m.enabled),
            partial: false,
            anyEnabled: Boolean(m.enabled),
            conflictCount: Number(m.conflict_count || 0),
            anyConflict: Number(m.conflict_count || 0) > 0,
            isCloudOnly: false,
            needsUpdate: mNeedUpd,
            pendingWids: mNeedUpd && mw ? [mw] : [],
            isSubscribed: Boolean(mw && state.subscribedWids.has(mw)),
            isManual: Boolean(mw && state.manualWids.has(mw)),
            previewUri: m.preview_uri || (sub && sub.preview_uri) || u.previewUri || "",
            timeUpdated: Number((sub && sub.time_updated) || m.time_updated || 0),
            tags: Array.isArray(sub && sub.tags) ? sub.tags.filter(Boolean) : [],
          });
        }
      }
    }

    // Strict 1:1 mapping: only highlight single-detail row when exactly 1 item is checked
    state.cliSelectedKey = state.cliCheckedKeys.size === 1
      ? Array.from(state.cliCheckedKeys)[0]
      : "";

    if (!filtered.length) {
      empty.classList.remove("hidden");
      $("cli-empty-title").textContent = tr(activeFilter && displayUnits.length ? "cli_flt_empty_title" : "cli_empty_title");
      $("cli-empty-desc").textContent = tr(activeFilter && displayUnits.length ? "cli_flt_empty_desc" : "cli_empty_desc");
      updateClientSelectionUI();
      renderClientInspectorPanel(displayUnits, allUnitByKey, pendingCount);
      return;
    }
    empty.classList.add("hidden");

    const frag = document.createDocumentFragment();
    filtered.forEach((u, rowIndex) => {
      const isChecked = state.cliCheckedKeys.has(u.checkKey);
      const isSelected = state.cliSelectedKey === u.checkKey;
      const isActiveDl = showCliDl && Boolean(u.wids && u.wids.some((w) => w === state.activeDownloadWid && state.downloadingWids.has(w)));
      const isQueuedDl = showCliDl && !isActiveDl && Boolean(u.wids && u.wids.some((w) => state.downloadingWids.has(w)));

      const trEl = document.createElement("tr");
      trEl.className = `${isChecked ? "checked " : ""}${isSelected ? "cli-insp-selected " : ""}${u.anyEnabled || u.isCloudOnly ? "" : "cli-row-off"}`.trim();
      trEl.dataset.cliKey = u.checkKey;
      if (u.wids && u.wids.length) {
        trEl.dataset.cliWids = u.wids.join(",");
      }

      const doToggleUnit = async () => {
        if (!api()) return;
        if (u.isCloudOnly) {
          startClientDownloadWids(u.pendingWids);
          return;
        }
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
        if (ev.target.closest(".cli-chk-cell") || ev.ctrlKey || ev.metaKey || ev.shiftKey) {
          toggleClientRowCheck(u.checkKey, ev.shiftKey);
          return;
        }
        selectSingleClientKey(u.checkKey);
      });

      trEl.addEventListener("dblclick", (ev) => {
        if (ev.target.closest("button") || ev.target.closest(".cli-chk-cell")) return;
        doToggleUnit();
      });

      // Col 1: Index (#)
      const tdIdx = document.createElement("td");
      tdIdx.className = "col-center col-idx-cell mono";
      tdIdx.textContent = String(rowIndex + 1);

      // Col 2: Select Checkbox
      const tdChk = document.createElement("td");
      tdChk.className = "col-center cli-chk-cell";
      tdChk.appendChild(makeChkBoxEl(isChecked));

      // Col 3: Workshop ID (or clear Local VPK badge for non-workshop addons\ files)
      const tdWid = document.createElement("td");
      tdWid.className = "col-center col-wid-cell mono";
      if (u.primaryWid) {
        tdWid.textContent = u.primaryWid;
        tdWid.title = u.wids && u.wids.length > 1 ? u.wids.join(", ") : u.primaryWid;
        attachCellCopy(tdWid, u.primaryWid, tr("copy_wid_tip"), true);
      } else {
        const fRef = u.kind === "vpk"
          ? (u.item && (u.item.filename || u.item.rel_key) || "")
          : ((u.members && u.members[0] && (u.members[0].filename || u.members[0].rel_key)) || "");
        const locTag = document.createElement("span");
        locTag.className = "badge-local-vpk";
        locTag.textContent = tr("cli_local_vpk_tag");
        locTag.title = tr("cli_local_vpk_tip", { file: fRef || u.title });
        tdWid.appendChild(locTag);
      }

      // Col 4: Category badge
      const tdCat = document.createElement("td");
      tdCat.className = "col-center";
      const catBadge = document.createElement("span");
      catBadge.className = `badge-cat ${u.category}`;
      catBadge.textContent = translateCategory(u.category);
      tdCat.appendChild(catBadge);

      // Col 5: Title + Multi-part Group Expander + Right-aligned Copy, Update & Conflict Pill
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

      const rightCluster = document.createElement("span");
      rightCluster.className = "cli-title-right";
      if (u.title) {
        tdTitle.dataset.copyText = u.title;
        const tCopy = makeCellCopyBtn(u.title, tr("copy_title_tip"), false);
        tCopy.classList.add("cli-title-copy-btn");
        rightCluster.appendChild(tCopy);
      }
      if (u.needsUpdate && !isActiveDl && !isQueuedDl && u.pendingWids && u.pendingWids.length) {
        const uTag = document.createElement("button");
        uTag.type = "button";
        uTag.className = "inline-upd-tag";
        uTag.textContent = tr("cli_upd_tag");
        uTag.title = tr("cli_insp_update_btn");
        uTag.addEventListener("click", (ev) => {
          ev.stopPropagation();
          startClientDownloadWids(u.pendingWids);
        });
        rightCluster.appendChild(uTag);
      }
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
        rightCluster.appendChild(cTag);
      }
      if (rightCluster.childNodes.length > 0) {
        wrap.appendChild(rightCluster);
      }
      tdTitle.appendChild(wrap);

      // Col 6: Size
      const tdSize = document.createElement("td");
      tdSize.className = "col-right col-size-cell mono";
      tdSize.textContent = formatSize(u.size);

      // Col 7: Status Badge (Downloading / Queued / Cloud Not-Downloaded / Enabled / Partial / Disabled)
      const tdStatus = document.createElement("td");
      tdStatus.className = "col-center";
      if (isActiveDl) {
        const dlBadge = document.createElement("span");
        dlBadge.className = "badge-status downloading";
        dlBadge.textContent = state.activeDownloadState === "connecting"
          ? tr("st_connecting")
          : state.activeDownloadPct > 0
            ? `${Math.round(state.activeDownloadPct)}%`
            : tr("st_downloading");
        tdStatus.appendChild(dlBadge);
      } else if (isQueuedDl) {
        const qBadge = document.createElement("span");
        qBadge.className = "badge-status queued";
        qBadge.textContent = tr("st_queued");
        tdStatus.appendChild(qBadge);
      } else if (u.isCloudOnly) {
        const cBadge = makeClientStatusBadge("cloud");
        cBadge.classList.add("cli-toggle-badge");
        cBadge.title = tr("cli_insp_dl_btn");
        cBadge.addEventListener("click", (ev) => {
          ev.stopPropagation();
          startClientDownloadWids(u.pendingWids);
        });
        tdStatus.appendChild(cBadge);
      } else {
        const stMode = u.enabled ? "on" : (u.partial ? "partial" : "off");
        const stBadge = makeClientStatusBadge(stMode);
        stBadge.classList.add("cli-toggle-badge");
        stBadge.title = tr("cli_status_toggle_tip");
        stBadge.addEventListener("click", (ev) => {
          ev.stopPropagation();
          doToggleUnit();
        });
        tdStatus.appendChild(stBadge);
      }

      trEl.append(tdIdx, tdChk, tdWid, tdCat, tdTitle, tdSize, tdStatus);
      frag.appendChild(trEl);

      // Render expanded member VPK rows inside multi-part campaign (7 columns)
      if (u.kind === "group" && u.members.length > 1 && state.cliExpandedGroups.has(u.group.key)) {
        for (const m of u.members) {
          const childKey = `v:${m.rel_key}`;
          const childChecked = state.cliCheckedKeys.has(childKey);
          const childSelected = state.cliSelectedKey === childKey;
          const ctr = document.createElement("tr");
          ctr.className = `child-vpk-row${childChecked ? " checked" : ""}${childSelected ? " cli-insp-selected" : ""}${m.enabled ? "" : " cli-row-off"}`;
          ctr.dataset.cliKey = childKey;

          const doToggleChild = async () => {
            if (!api()) return;
            const res = await api().set_client_addon_states({ [m.rel_key]: !m.enabled });
            applyClientScanPayload(res);
          };

          ctr.addEventListener("click", (ev) => {
            if (ev.target.closest("button")) return;
            if (ev.target.closest(".cli-chk-cell") || ev.ctrlKey || ev.metaKey || ev.shiftKey) {
              toggleClientRowCheck(childKey, ev.shiftKey);
              return;
            }
            selectSingleClientKey(childKey);
          });

          ctr.addEventListener("dblclick", (ev) => {
            if (ev.target.closest("button") || ev.target.closest(".cli-chk-cell")) return;
            doToggleChild();
          });

          const cIdx = document.createElement("td");
          const cChk = document.createElement("td");
          cChk.className = "col-center cli-chk-cell";
          cChk.appendChild(makeChkBoxEl(childChecked));

          const cWid = document.createElement("td");
          cWid.className = "col-center col-wid-cell mono";
          if (m.wid) {
            cWid.textContent = String(m.wid);
            cWid.title = String(m.wid);
            attachCellCopy(cWid, String(m.wid), tr("copy_wid_tip"), true);
          } else {
            const locTag = document.createElement("span");
            locTag.className = "badge-local-vpk";
            locTag.textContent = tr("cli_local_vpk_tag");
            locTag.title = tr("cli_local_vpk_tip", { file: m.filename || m.rel_key || "" });
            cWid.appendChild(locTag);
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
          const cRight = document.createElement("span");
          cRight.className = "cli-title-right";
          if (m.title) {
            cTitle.dataset.copyText = m.title;
            const cCopy = makeCellCopyBtn(m.title, tr("copy_title_tip"), false);
            cCopy.classList.add("cli-title-copy-btn");
            cRight.appendChild(cCopy);
          }
          if (m.conflict_count > 0) {
            const ct = document.createElement("button");
            ct.type = "button";
            ct.className = "conflict-inline-tag";
            ct.textContent = tr("conflict_item_badge", { n: m.conflicts_with_total || 1 });
            ct.addEventListener("click", (ev) => {
              ev.stopPropagation();
              openConflictModal(m.rel_key);
            });
            cRight.appendChild(ct);
          }
          if (cRight.childNodes.length > 0) {
            cWrap.appendChild(cRight);
          }
          cTitle.appendChild(cWrap);

          const cSize = document.createElement("td");
          cSize.className = "col-right col-size-cell mono";
          cSize.textContent = formatSize(m.size);

          const cStatus = document.createElement("td");
          cStatus.className = "col-center";
          const cstBadge = makeClientStatusBadge(m.enabled ? "on" : "off");
          cstBadge.classList.add("cli-toggle-badge");
          cstBadge.title = tr("cli_status_toggle_tip");
          cstBadge.addEventListener("click", (ev) => {
            ev.stopPropagation();
            doToggleChild();
          });
          cStatus.appendChild(cstBadge);

          ctr.append(cIdx, cChk, cWid, cCat, cTitle, cSize, cStatus);
          frag.appendChild(ctr);
        }
      }
    });
    tbody.appendChild(frag);
    updateClientSelectionUI();
    renderClientInspectorPanel(displayUnits, allUnitByKey, pendingCount);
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

    const storageKey = `l4d2_col_widths_v2_${tableId}`;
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
          window.removeEventListener("blur", onUp);
          persistWidths();
        };

        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
        window.addEventListener("blur", onUp);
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
        (p.overlap_count > (p.sample_files || []).length ? `<br/>... (+${p.overlap_count - (p.sample_files || []).length})` : "");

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
    if (!Number.isFinite(n)) return 16;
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
    updateHeaderAccountPill();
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

    const sumParts = [];
    if (p.idx && p.total_items) sumParts.push(`(${p.idx}/${p.total_items})`);
    sumParts.push(titleStr);
    sumParts.push(isIndeterminate ? "..." : `${pct.toFixed(0)}%`);
    if (Number(p.speed_bps) > 0 && st === "downloading") sumParts.push(formatSpeedShort(p.speed_bps));
    updateTerminalSummary(sumParts.join(" · "));

    const nearBottom = out.scrollHeight - out.scrollTop - out.clientHeight < 64;
    if (nearBottom) {
      out.scrollTop = out.scrollHeight;
    }
  }

  function appendLogs(lines) {
    const out = $("terminal-output");
    const frag = document.createDocumentFragment();
    const list = Array.isArray(lines) ? lines : [String(lines)];
    let lastNonEmpty = "";
    for (const raw of list) {
      const parts = String(raw).split(/\r?\n/);
      for (let i = 0; i < parts.length; i++) {
        const text = parts[i];
        if (i === parts.length - 1 && text === "") continue;
        if (text.trim()) lastNonEmpty = text.trim();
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
    if (lastNonEmpty) updateTerminalSummary(lastNonEmpty);
  }

  function mapTargetToLocalSource(target, fallback = "") {
    const t = String(target || "").trim().toLowerCase();
    if (t === "addons\\workshop" || t === "addons/workshop") return "客户端工坊";
    if (t === "addons") return "客户端 addons";
    if (t === "_workshop_cache") return "离线缓存";
    return fallback;
  }

  function compareSubItems(a, b, col, dir) {
    if (!col || col === "idx") {
      const order = { missing: 0, update: 1, ok: 2 };
      const oa = order[a.status] ?? 9;
      const ob = order[b.status] ?? 9;
      if (oa !== ob) return (oa - ob) * (col === "idx" ? dir : 1);
      const ta = String(a.title || "").toLowerCase();
      const tb = String(b.title || "").toLowerCase();
      const cmp = ta < tb ? -1 : ta > tb ? 1 : 0;
      return col === "idx" ? cmp * dir : cmp;
    }
    if (col === "wid") {
      const na = /^\d+$/.test(String(a.wid)) ? Number(a.wid) : Number.MAX_SAFE_INTEGER;
      const nb = /^\d+$/.test(String(b.wid)) ? Number(b.wid) : Number.MAX_SAFE_INTEGER;
      if (na !== nb) return (na - nb) * dir;
      return String(a.wid || "").localeCompare(String(b.wid || "")) * dir;
    }
    if (col === "category") {
      const catOrder = { campaign: 0, weapon: 1, survivor: 2, sound: 3, ui: 4, mod: 5 };
      return ((catOrder[a.category] ?? 9) - (catOrder[b.category] ?? 9)) * dir;
    }
    if (col === "title") {
      return String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" }) * dir;
    }
    if (col === "size") {
      return ((Number(a.size) || 0) - (Number(b.size) || 0)) * dir;
    }
    if (col === "status") {
      const order = { missing: 0, update: 1, ok: 2 };
      return ((order[a.status] ?? 9) - (order[b.status] ?? 9)) * dir;
    }
    if (col === "source") {
      return String(a.local_source || "").localeCompare(String(b.local_source || "")) * dir;
    }
    return 0;
  }

  function applyCurrentSubSort() {
    if (!state.items.length) return;
    const col = state.sortCol;
    const dir = state.sortDesc ? -1 : 1;
    state.items.sort((a, b) => compareSubItems(a, b, col, dir));
  }

  function syncDownloadProgressToList(p) {
    if (!p || !p.wid) return;
    const wid = String(p.wid);
    const st = String(p.state || "downloading");
    const doneBytes = Number(p.done) || 0;
    const totalBytes = Number(p.total) || 0;
    const pct = st === "done" ? 100 : Math.max(0, Math.min(100, Number(p.pct) || 0));

    const dlMode = p.task_mode || state.activeTaskMode || state.appMode;
    const dlReuse = typeof p.server_reuse_client === "boolean" ? p.server_reuse_client : state.serverReuseClient;
    const affectsServer = dlMode === "server" || dlReuse;
    const affectsClient = dlMode === "client" || dlReuse;

    if (st === "done") {
      const srvIt = affectsServer ? state.items.find((x) => String(x.wid) === wid) : null;
      const cliIt = affectsClient ? state.clientSubItems.find((x) => String(x.wid) === wid) : null;
      const hadActive = state.activeDownloadWid === wid;
      const wasDownloading = state.downloadingWids.has(wid);
      const wasChecked = (affectsServer && state.checkedWids.has(wid)) || (affectsClient && state.cliCheckedKeys.has(`c:${wid}`));
      const wasPending = Boolean(
        (srvIt && (srvIt.status !== "ok" || Boolean(srvIt.missing_preview))) ||
        (cliIt && (cliIt.status !== "ok" || Boolean(cliIt.missing_preview)))
      );

      if (hadActive) {
        state.activeDownloadWid = "";
        state.activeDownloadState = "";
        state.activeDownloadPct = 0;
      }
      state.downloadingWids.delete(wid);
      if (affectsServer) state.checkedWids.delete(wid);
      if (affectsClient) state.cliCheckedKeys.delete(`c:${wid}`);

      let changed = hadActive || wasDownloading || wasChecked;
      const applyDone = (it) => {
        if (!it) return;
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
      };
      applyDone(srvIt);
      applyDone(cliIt);

      if (wasPending || wasDownloading) {
        state.dlBatchCompletedCount++;
        if (affectsClient) {
          state.cliDirty = true;
          if (state.cliDirty) {
            state.cliDirty = false;
            if (state.view === "client" || state.cliLoadedOnce) {
              if (state.cliRefreshTimer) clearTimeout(state.cliRefreshTimer);
              state.cliRefreshTimer = setTimeout(() => {
                state.cliRefreshTimer = null;
                refreshClientAddons();
              }, 1800);
            }
          }
          if (state.cliScanning) {
            state.cliRescanPending = true;
          }
        }
      }

      if (changed) {
        const scrollEl = $("table-scroll");
        const prevScroll = scrollEl ? scrollEl.scrollTop : 0;
        const cliScrollEl = $("cli-table-scroll");
        const prevCliScroll = cliScrollEl ? cliScrollEl.scrollTop : 0;
        if (affectsServer) {
          applyCurrentSubSort();
          renderTable();
          if (scrollEl) scrollEl.scrollTop = prevScroll;
        }
        if (affectsClient && (state.appMode === "client" || state.cliLoadedOnce)) {
          renderClientTable();
          if (cliScrollEl) cliScrollEl.scrollTop = prevCliScroll;
        }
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
        const cliScrollEl = $("cli-table-scroll");
        const prevCliScroll = cliScrollEl ? cliScrollEl.scrollTop : 0;
        if (affectsServer) {
          renderTable();
          if (scrollEl) scrollEl.scrollTop = prevScroll;
        }
        if (affectsClient && (state.appMode === "client" || state.cliLoadedOnce)) {
          renderClientTable();
          if (cliScrollEl) cliScrollEl.scrollTop = prevCliScroll;
        }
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
      const cliScrollEl = $("cli-table-scroll");
      const prevCliScroll = cliScrollEl ? cliScrollEl.scrollTop : 0;
      if (affectsServer) {
        renderTable();
        if (scrollEl) scrollEl.scrollTop = prevScroll;
      }
      if (affectsClient && (state.appMode === "client" || state.cliLoadedOnce)) {
        renderClientTable();
        if (cliScrollEl) cliScrollEl.scrollTop = prevCliScroll;
      }
    } else if (prevActiveSt !== st || st === "downloading") {
      if (affectsServer) {
        const widSel = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(wid) : wid.replace(/"/g, '\\"');
        const badgeEl = document.querySelector(`#sub-tbody tr[data-wid="${widSel}"] .badge-status.downloading`);
        if (badgeEl && badgeEl.textContent !== badgeText) {
          badgeEl.textContent = badgeText;
        }
      }
      if (affectsClient) {
        document.querySelectorAll("#cli-tbody tr[data-cli-wids]").forEach((row) => {
          const list = (row.dataset.cliWids || "").split(",");
          if (list.includes(wid)) {
            const b = row.querySelector(".badge-status.downloading");
            if (b && b.textContent !== badgeText) b.textContent = badgeText;
          }
        });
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
          state.activeTaskMode = payload.task_mode || state.appMode;
          // New task run: start a fresh per-map progress bar map & auto-expand shared console
          state.logProgressEls = new Map();
          state.activeDownloadWid = "";
          state.activeDownloadState = "";
          state.activeDownloadPct = 0;
          state.dlBatchCompletedCount = 0;
          if (state.logCollapsed) {
            state.logCollapsed = false;
            updateLogCollapseUI();
          }
          updateTerminalSummary(tr("terminal_summary_running"));
        } else {
          state.activeTaskMode = "";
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
          if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
        }
        updateRunningUI();
        break;
      case "subscriptions": {
        const scanMode = payload.scan_mode || state.appMode;
        const scanReuse = typeof payload.server_reuse_client === "boolean"
          ? payload.server_reuse_client
          : state.serverReuseClient;
        const incoming = Array.isArray(payload.items) ? payload.items : [];
        if (Array.isArray(payload.subscribed_wids)) {
          state.subscribedWids = new Set(payload.subscribed_wids.map(String));
        }
        const updateServer = scanMode === "server" || scanReuse;
        const updateClient = scanMode === "client" || scanReuse;

        state.downloadingWids.clear();
        state.downloadQueueOrder.clear();
        state.activeDownloadWid = "";
        state.activeDownloadState = "";
        state.activeDownloadPct = 0;

        if (updateServer) {
          state.items = incoming.map((x) => ({ ...x }));
          state.serverItemsReuse = scanReuse;
          applyCurrentSubSort();
          state.checkedWids = new Set(
            getSubScopeItems()
              .filter((it) => it.status === "missing" || it.status === "update")
              .map((it) => String(it.wid))
          );
          renderTable();
        }
        if (updateClient) {
          state.clientSubItems = incoming
            .filter((x) => /^\d+$/.test(String(x.wid || "")))
            .map((x) => ({ ...x }));
          if (state.appMode === "client" || state.cliLoadedOnce) {
            const { displayUnits } = buildClientDisplayUnits();
            state.cliCheckedKeys = new Set(
              displayUnits
                .filter((u) => u.isCloudOnly || u.needsUpdate || (u.pendingWids && u.pendingWids.length > 0))
                .map((u) => u.checkKey)
            );
            renderClientTable();
          }
        }
        if (state.wsItems.length) renderWorkshopGrid();
        if (state.wsDetail && $("modal-ws-detail").classList.contains("open")) {
          updateDetailAddButton(state.wsDetail);
        }
        break;
      }
      case "task_done": {
        const completedInBatch = state.dlBatchCompletedCount;
        const doneMode = payload.task_mode || state.activeTaskMode || state.appMode;
        const doneReuse = typeof payload.server_reuse_client === "boolean"
          ? payload.server_reuse_client
          : state.serverReuseClient;
        state.running = false;
        state.activeTaskMode = "";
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
        if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
        if (payload.was_stopped) {
          for (const rec of state.logProgressEls.values()) {
            if (rec.state === "downloading" || rec.state === "connecting") {
              rec.state = "error";
              rec.row.className = "log-progress-row is-error";
              rec.metaEl.textContent = tr("dl_prog_stopped");
            }
          }
          if (payload.kind === "download" && (doneMode === "client" || doneReuse) && state.cliLoadedOnce && (completedInBatch > 0 || state.cliDirty)) {
            refreshClientAddons();
          }
          appendLogs([tr("stopped")]);
          showToast(tr("stopped"), "warn");
        } else if (payload.rc === 0) {
          appendLogs([tr("done_ok")]);
          if (payload.kind === "download") {
            if (doneMode === state.appMode || doneReuse) {
              const accId = $("sel-account").value || "";
              api().check_subscriptions(accId, true);
            }
            if ((doneMode === "client" || doneReuse) && state.cliLoadedOnce) refreshClientAddons();
          } else if (payload.kind === "check_subs" && (doneMode === "client" || doneReuse) && state.cliLoadedOnce) {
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
        } else if (payload.rc === 3) {
          for (const rec of state.logProgressEls.values()) {
            if (rec.state === "downloading" || rec.state === "connecting") {
              rec.state = "error";
              rec.row.className = "log-progress-row is-error";
            }
          }
          appendLogs([tr("done_err", { rc: payload.rc })]);
          const ok = await showConfirm(tr("cross_drive_msg"), "cross_drive_title");
          if (ok) openModal("modal-settings");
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
            if (doneMode === state.appMode || doneReuse) {
              const accId = $("sel-account").value || "";
              api().check_subscriptions(accId, true);
            }
            if ((doneMode === "client" || doneReuse) && state.cliLoadedOnce) refreshClientAddons();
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
      case "ws_comments_done": {
        if (payload.req_id && payload.req_id !== state.wsCommentsReqSeq) return;
        if (!state.wsDetail || String(state.wsDetail.wid) !== String(payload.wid || "")) return;
        const cs = state.wsComments;
        cs.wid = String(payload.wid || cs.wid);
        if (payload.owner) cs.owner = String(payload.owner);
        cs.items = Array.isArray(payload.items) ? payload.items : [];
        cs.total = Math.max(0, Number(payload.total_count) || 0);
        cs.page = Math.max(1, Number(payload.current_page) || 1);
        cs.totalPages = Math.max(1, Number(payload.total_pages) || 1);
        if (Number(payload.count) > 0) cs.pageSize = Number(payload.count);
        cs.disabled = Boolean(payload.disabled);
        cs.loaded = true;
        cs.loading = false;
        cs.error = "";
        state.wsDetail.comments_total = cs.total;
        state.wsDetail.num_comments = cs.total;
        renderWorkshopComments();
        break;
      }
      case "ws_comments_error": {
        if (payload.req_id && payload.req_id !== state.wsCommentsReqSeq) return;
        if (!state.wsDetail || String(state.wsDetail.wid) !== String(payload.wid || "")) return;
        state.wsComments.loading = false;
        state.wsComments.loaded = true;
        state.wsComments.error = String(payload.error || "Failed to load comments");
        renderWorkshopComments();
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
            const pruneUnsub = (arr) => {
              const kept = arr.filter((it) => {
                const wid = String(it.wid);
                if (delSet.has(wid)) return false;
                if (okSet.has(wid) && it.local_source === "仅账号订阅") return false;
                return true;
              });
              kept.forEach((it) => {
                if (okSet.has(String(it.wid))) it.subscribed = false;
              });
              return kept;
            };
            state.items = pruneUnsub(state.items);
            state.clientSubItems = pruneUnsub(state.clientSubItems);
            okList.forEach((w) => {
              state.checkedWids.delete(String(w));
              state.cliCheckedKeys.delete(`c:${String(w)}`);
            });
            renderTable();
            if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
          }
          if (payload.unsubscribe && Number(payload.deleted_files || 0) > 0) {
            state.cliDirty = true;
            showToast(tr("ws_unsub_clean_ok", { n: okList.length, size: formatSize(payload.freed_bytes || 0) }), "ok");
            if (state.cliLoadedOnce || state.view === "client") refreshClientAddons();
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

      case "rcon_state": {
        handleRconStateEvent(payload || {});
        break;
      }

      case "rcon_output": {
        handleRconOutputEvent(payload || {});
        break;
      }

      case "rcon_log": {
        handleRconLogEvent(payload || {});
        break;
      }

      case "rcon_status": {
        handleRconStatusEvent(payload || {});
        break;
      }
    }
  };

  // =========================================================================
  // Server Console (Valve Source RCON + Local Log Tailing + Live Ops)
  // =========================================================================

  const RCON_MAX_ENTRIES = 2000;
  const RCON_COMMANDS = [
    { cmd: "status", zh: "查看服务器与在线玩家状态", en: "Show server & connected players" },
    { cmd: "sm_od_status", zh: "查看按需冷加载当前挂载状态", en: "Show On-Demand cold loader status" },
    { cmd: "sm_od_map ", zh: "按需挂载并切换到指定冷库地图", en: "Mount & switch to cold map" },
    { cmd: "sm_od_reload", zh: "热重载冷库地图索引 ondemand_maps.cfg", en: "Reload ondemand_maps.cfg index" },
    { cmd: "sm_od_unload", zh: "安全卸载当前已挂载冷库地图", en: "Safely unmount active cold campaign" },
    { cmd: "sm_od_unload force", zh: "强制卸载当前冷库（无视在线玩家）", en: "Force unmount active cold campaign" },
    { cmd: "sm plugins list", zh: "列出全部已加载 SourceMod 插件", en: "List loaded SourceMod plugins" },
    { cmd: "sm plugins reload ", zh: "热重载指定 SourceMod 插件", en: "Reload a SourceMod plugin" },
    { cmd: "sm plugins load ", zh: "加载指定 SourceMod 插件", en: "Load a SourceMod plugin" },
    { cmd: "sm plugins unload ", zh: "卸载指定 SourceMod 插件", en: "Unload a SourceMod plugin" },
    { cmd: "sm plugins refresh", zh: "扫描并加载新增 SourceMod 插件", en: "Refresh new SourceMod plugins" },
    { cmd: "changelevel ", zh: "直接切换到指定地图（官方/已挂载）", en: "Change level directly" },
    { cmd: "map ", zh: "重启并加载指定地图", en: "Restart server onto map" },
    { cmd: "kickid ", zh: "按 userid 踢出玩家", en: "Kick player by userid" },
    { cmd: "sm_kick ", zh: "SourceMod 踢出玩家", en: "SourceMod kick player" },
    { cmd: "sm_ban ", zh: "SourceMod 封禁玩家 (#userid 分钟 原因)", en: "SourceMod ban player" },
    { cmd: "sm_unban ", zh: "解除指定 SteamID / IP 封禁", en: "Unban SteamID or IP" },
    { cmd: "sm_cvar ", zh: "读取或修改隐藏/受保护 ConVar", en: "Get or set a ConVar" },
    { cmd: "sm_cvar z_difficulty ", zh: "设置游戏难度 (Easy/Normal/Hard/Impossible)", en: "Set game difficulty" },
    { cmd: "mp_gamemode ", zh: "设置游戏模式 (coop/versus/survival)", en: "Set game mode" },
    { cmd: "exec server.cfg", zh: "重新执行 server.cfg 配置", en: "Re-execute server.cfg" },
    { cmd: "say ", zh: "向全服聊天框发送管理员公告", en: "Broadcast chat message to all players" },
    { cmd: "sm_csay ", zh: "向全服屏幕中央发送公告", en: "Center-screen broadcast" },
    { cmd: "sm_hsay ", zh: "向全服屏幕提示栏发送公告", en: "Hint-box broadcast" },
    { cmd: "update_addon_paths", zh: "刷新服务端 VPK 搜索路径", en: "Refresh server addon search paths" },
    { cmd: "mission_reload", zh: "重载战役任务定义文件", en: "Reload mission definitions" },
    { cmd: "sv_cheats ", zh: "开关作弊模式 (0/1)", en: "Toggle sv_cheats (0/1)" },
    { cmd: "director_stop", zh: "暂停 AI 导演刷怪", en: "Pause AI Director spawning" },
    { cmd: "director_start", zh: "恢复 AI 导演刷怪", en: "Resume AI Director spawning" },
    { cmd: "nb_delete_all", zh: "清除场上所有 AI 感染者与特感", en: "Delete all NextBot entities" },
    { cmd: "sm_slay ", zh: "处死指定玩家", en: "Slay a player" },
    { cmd: "sm_mute ", zh: "禁麦指定玩家", en: "Mute player voice" },
    { cmd: "sm_gag ", zh: "禁言指定玩家", en: "Gag player chat" },
    { cmd: "quit", zh: "关闭服务器进程（若有守护脚本将重启）", en: "Shut down SRCDS process" },
  ];

  function rconNowTimeStr() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function rconEntryMatchesFilter(entry) {
    const f = state.rconFilter || "all";
    if (f === "all") return true;
    const isLog = entry.kind === "sm" || entry.kind === "sm_err" || entry.kind === "console";
    return f === "logs" ? isLog : !isLog;
  }

  function buildRconLineElement(entry) {
    const row = document.createElement("div");
    const clsMap = {
      cmd: "is-cmd",
      resp: "is-resp",
      sys: "is-sys",
      err: "is-err",
      sm: "is-sm",
      sm_err: "is-sm-err",
      console: "is-con",
    };
    const tagMap = {
      cmd: "CMD",
      resp: "OUT",
      sys: "SYS",
      err: "ERR",
      sm: "SM",
      sm_err: "SM!",
      console: "CON",
    };
    row.className = `rcon-line ${clsMap[entry.kind] || "is-resp"}`;

    const tsEl = document.createElement("span");
    tsEl.className = "rcon-line-ts";
    tsEl.textContent = entry.ts || "";

    const tagEl = document.createElement("span");
    tagEl.className = "rcon-line-tag";
    tagEl.textContent = tagMap[entry.kind] || "OUT";

    const txtEl = document.createElement("span");
    txtEl.className = "rcon-line-text";
    txtEl.textContent = String(entry.text || "");

    row.append(tsEl, tagEl, txtEl);
    return row;
  }

  function appendRconEntries(newEntries) {
    if (!Array.isArray(newEntries) || !newEntries.length) return;
    const outEl = $("rcon-terminal-output");
    const ts = rconNowTimeStr();
    const frag = document.createDocumentFragment();

    for (const raw of newEntries) {
      const entry = {
        ts: raw.ts || ts,
        kind: raw.kind || "resp",
        text: String(raw.text || ""),
      };
      state.rconEntries.push(entry);
      if (outEl && rconEntryMatchesFilter(entry)) {
        frag.appendChild(buildRconLineElement(entry));
      }
    }

    if (state.rconEntries.length > RCON_MAX_ENTRIES) {
      state.rconEntries = state.rconEntries.slice(state.rconEntries.length - RCON_MAX_ENTRIES);
    }

    if (outEl && frag.childNodes.length) {
      outEl.appendChild(frag);
      while (outEl.childNodes.length > RCON_MAX_ENTRIES) {
        outEl.removeChild(outEl.firstChild);
      }
      if (state.rconAutoScroll) {
        outEl.scrollTop = outEl.scrollHeight;
      }
    }
  }

  function rerenderRconOutput() {
    const outEl = $("rcon-terminal-output");
    if (!outEl) return;
    outEl.textContent = "";
    const frag = document.createDocumentFragment();
    for (const entry of state.rconEntries) {
      if (rconEntryMatchesFilter(entry)) {
        frag.appendChild(buildRconLineElement(entry));
      }
    }
    outEl.appendChild(frag);
    if (state.rconAutoScroll) {
      outEl.scrollTop = outEl.scrollHeight;
    }
  }

  function hydrateRconState(rstate) {
    if (!rstate || typeof rstate !== "object") return;
    state.rconProfiles = Array.isArray(rstate.profiles) ? rstate.profiles : [];
    state.rconActiveProfileId = String(rstate.active_profile_id || "");
    state.rconHistory = Array.isArray(rstate.history) ? rstate.history.map(String) : [];
    state.rconAutoRefreshSec = [0, 5, 10, 30].includes(Number(rstate.auto_refresh_sec))
      ? Number(rstate.auto_refresh_sec)
      : 10;
    state.rconConnected = Boolean(rstate.connected);
    state.rconStatusKind = state.rconConnected ? "connected" : "disconnected";
    state.rconSession = rstate.session || null;
    state.rconHasLocalServer = Boolean(rstate.has_local_server);
    state.rconTailSm = Boolean(rstate.tail_sm);
    state.rconTailCon = Boolean(rstate.tail_con);

    if ($("sel-rcon-autorefresh")) {
      $("sel-rcon-autorefresh").value = String(state.rconAutoRefreshSec);
    }
    renderRconProfiles();
    selectRconProfile(state.rconActiveProfileId, false);
    updateRconConnectionUI();
  }

  function renderRconProfiles() {
    const sel = $("sel-rcon-profile");
    if (!sel) return;
    sel.textContent = "";

    const customOpt = document.createElement("option");
    customOpt.value = "";
    customOpt.textContent = tr("rcon_prof_custom");
    sel.appendChild(customOpt);

    for (const p of state.rconProfiles) {
      const opt = document.createElement("option");
      opt.value = String(p.id || "");
      opt.textContent = `${p.name || p.host} (${p.host}:${p.port})`;
      sel.appendChild(opt);
    }

    const exists = state.rconProfiles.some((p) => String(p.id) === state.rconActiveProfileId);
    sel.value = exists ? state.rconActiveProfileId : "";
    if ($("btn-rcon-del-profile")) {
      $("btn-rcon-del-profile").disabled = !sel.value;
    }
  }

  function selectRconProfile(profileId, persist = true) {
    const pid = String(profileId || "");
    const prof = state.rconProfiles.find((p) => String(p.id) === pid) || null;
    state.rconActiveProfileId = prof ? String(prof.id) : "";
    if ($("sel-rcon-profile")) $("sel-rcon-profile").value = state.rconActiveProfileId;
    if ($("btn-rcon-del-profile")) $("btn-rcon-del-profile").disabled = !prof;

    const addrEl = $("inp-rcon-addr");
    const passEl = $("inp-rcon-pass");
    if (prof) {
      const host = String(prof.host || "127.0.0.1");
      const port = Number(prof.port || 27015);
      if (addrEl) addrEl.value = host.includes(":") && !host.startsWith("[") ? `[${host}]:${port}` : `${host}:${port}`;
      if (passEl) {
        passEl.value = "";
        passEl.placeholder = prof.has_password ? tr("rcon_pass_saved_ph") : tr("rcon_pass_ph");
      }
      state.rconPassDirty = false;
      if (!state.rconConnected) {
        state.rconTailSm = Boolean(prof.is_local && state.rconHasLocalServer && prof.tail_sm_log);
        state.rconTailCon = Boolean(prof.is_local && state.rconHasLocalServer && prof.tail_console_log);
      }
    } else if (passEl) {
      passEl.placeholder = tr("rcon_pass_ph");
    }

    updateRconTailCheckboxes();
    if (persist && api()) {
      api().rcon_save_prefs(state.rconActiveProfileId, null);
    }
  }

  function updateRconTailCheckboxes() {
    const chkSm = $("chk-rcon-tail-sm");
    const chkCon = $("chk-rcon-tail-con");
    const lblSm = $("lbl-rcon-tail-sm");
    const lblCon = $("lbl-rcon-tail-con");
    const hasSrv = Boolean(state.rconHasLocalServer || ($("inp-srv") && $("inp-srv").value.trim()));
    if (chkSm) {
      chkSm.checked = Boolean(state.rconTailSm);
      chkSm.disabled = !hasSrv;
    }
    if (chkCon) {
      chkCon.checked = Boolean(state.rconTailCon);
      chkCon.disabled = !hasSrv;
    }
    if (lblSm) lblSm.classList.toggle("disabled", !hasSrv);
    if (lblCon) lblCon.classList.toggle("disabled", !hasSrv);
  }

  function updateRconConnectionUI() {
    const pill = $("rcon-status-pill");
    const pillText = $("rcon-status-text");
    const connBtn = $("btn-rcon-connect");
    const dot = $("tab-console-dot");
    const kind = state.rconStatusKind || "disconnected";
    const connected = Boolean(state.rconConnected);
    const connecting = kind === "connecting";

    if (dot) dot.classList.toggle("hidden", !connected);

    if (pill) {
      pill.classList.remove("connected", "connecting", "error");
      if (connected) pill.classList.add("connected");
      else if (connecting) pill.classList.add("connecting");
      else if (kind === "auth_failed" || kind === "error") pill.classList.add("error");
    }
    if (pillText) {
      if (connected) {
        const addr = (state.rconSession && state.rconSession.address) || "";
        pillText.textContent = addr ? `${tr("rcon_state_connected")} · ${addr}` : tr("rcon_state_connected");
      } else if (connecting) {
        pillText.textContent = tr("rcon_state_connecting");
      } else if (kind === "auth_failed") {
        pillText.textContent = tr("rcon_state_auth_failed");
      } else if (kind === "error") {
        pillText.textContent = tr("rcon_state_error");
      } else {
        pillText.textContent = tr("rcon_state_disconnected");
      }
    }

    if (connBtn) {
      connBtn.disabled = connecting;
      connBtn.classList.toggle("btn-primary", !connected);
      connBtn.classList.toggle("btn-danger-soft", connected);
      connBtn.textContent = connected
        ? tr("rcon_btn_disconnect")
        : (connecting ? tr("rcon_btn_connecting") : tr("rcon_btn_connect"));
    }

    const disableOps = !connected;
    [
      "btn-rcon-refresh-status",
      "btn-rcon-change-map",
      "btn-rcon-apply-diff",
      "btn-rcon-say",
      "btn-rcon-send",
    ].forEach((id) => {
      const el = $(id);
      if (el) el.disabled = disableOps;
    });
    document.querySelectorAll("[data-rcon-preset]").forEach((btn) => {
      btn.disabled = disableOps;
    });

    const passEl = $("inp-rcon-pass");
    const prof = state.rconProfiles.find((p) => String(p.id) === state.rconActiveProfileId);
    if (passEl && !state.rconPassDirty) {
      passEl.placeholder = prof && prof.has_password ? tr("rcon_pass_saved_ph") : tr("rcon_pass_ph");
    }

    updateRconTailCheckboxes();
  }

  function scheduleRconAutoRefresh() {
    if (state.rconAutoRefreshTimer) {
      clearInterval(state.rconAutoRefreshTimer);
      state.rconAutoRefreshTimer = null;
    }
    if (!state.rconConnected || !state.rconAutoRefreshSec || state.rconAutoRefreshSec <= 0) {
      return;
    }
    state.rconAutoRefreshTimer = setInterval(() => {
      if (state.rconConnected && api()) {
        api().rcon_refresh_status();
      }
    }, state.rconAutoRefreshSec * 1000);
  }

  function renderRconStatusSidebar() {
    const hostEl = $("rcon-stat-host");
    const mapEl = $("rcon-stat-map");
    const plyEl = $("rcon-stat-players");
    const mntEl = $("rcon-stat-mounted");
    const cntEl = $("rcon-players-count");
    const listEl = $("rcon-players-list");
    const botBtn = $("btn-rcon-toggle-bots");

    if (botBtn) {
      botBtn.textContent = state.rconShowBots ? tr("rcon_hide_bots") : tr("rcon_show_bots");
    }

    if (!state.rconConnected || !state.rconStatus) {
      if (hostEl) { hostEl.textContent = "—"; hostEl.title = ""; }
      if (mapEl) { mapEl.textContent = "—"; mapEl.title = ""; }
      if (plyEl) plyEl.textContent = "—";
      if (mntEl) { mntEl.textContent = "—"; mntEl.title = ""; }
      if (cntEl) cntEl.textContent = "0";
      if (listEl) {
        listEl.textContent = "";
        const empty = document.createElement("div");
        empty.className = "rcon-empty-hint";
        empty.textContent = tr("rcon_players_empty");
        listEl.appendChild(empty);
      }
      return;
    }

    const st = state.rconStatus;
    const od = state.rconOndemand || {};
    if (hostEl) {
      hostEl.textContent = st.hostname || "—";
      hostEl.title = st.hostname || "";
    }
    if (mapEl) {
      const mVal = st.map || od.current_map || "—";
      mapEl.textContent = mVal;
      mapEl.title = mVal;
    }
    if (plyEl) {
      const maxStr = st.max_players ? ` / ${st.max_players}` : "";
      plyEl.textContent = `${st.humans || 0} + ${st.bots || 0} BOT${maxStr}`;
    }
    if (mntEl) {
      const mountedStr = od.available
        ? (od.mounted_key || tr("rcon_mounted_none"))
        : "—";
      mntEl.textContent = mountedStr;
      mntEl.title = mountedStr;
    }

    const allPlayers = Array.isArray(st.players) ? st.players : [];
    const humans = allPlayers.filter((p) => !p.is_bot);
    const shown = state.rconShowBots ? allPlayers : humans;
    if (cntEl) cntEl.textContent = String(humans.length);

    if (!listEl) return;
    listEl.textContent = "";

    if (!shown.length) {
      const empty = document.createElement("div");
      empty.className = "rcon-empty-hint";
      empty.textContent = tr("rcon_players_none");
      listEl.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const p of shown) {
      const row = document.createElement("div");
      row.className = `rcon-player-row${p.is_bot ? " is-bot" : ""}`;

      const top = document.createElement("div");
      top.className = "rcon-player-top";

      const nm = document.createElement("span");
      nm.className = "rcon-player-name";
      nm.textContent = String(p.name || `#${p.userid}`);
      nm.title = String(p.name || "");

      const meta = document.createElement("span");
      meta.className = "rcon-player-meta mono";
      meta.textContent = p.is_bot
        ? `BOT #${p.userid}`
        : `#${p.userid} · ${p.ping || 0}ms${p.connected ? ` · ${p.connected}` : ""}`;

      top.append(nm, meta);
      row.appendChild(top);

      if (!p.is_bot) {
        const foot = document.createElement("div");
        foot.className = "rcon-player-foot";

        const sidBtn = document.createElement("button");
        sidBtn.type = "button";
        sidBtn.className = "rcon-player-sid mono";
        sidBtn.textContent = String(p.steamid || "");
        sidBtn.title = tr("rcon_copy_sid_tip");
        sidBtn.addEventListener("click", () => {
          if (p.steamid) copyText(String(p.steamid));
        });

        const acts = document.createElement("div");
        acts.className = "rcon-player-acts";

        const kickBtn = document.createElement("button");
        kickBtn.type = "button";
        kickBtn.className = "rcon-pbtn";
        kickBtn.textContent = tr("rcon_btn_kick");
        kickBtn.addEventListener("click", () => openRconPlayerActionModal("kick", p));

        const banBtn = document.createElement("button");
        banBtn.type = "button";
        banBtn.className = "rcon-pbtn danger";
        banBtn.textContent = tr("rcon_btn_ban");
        banBtn.addEventListener("click", () => openRconPlayerActionModal("ban", p));

        acts.append(kickBtn, banBtn);
        foot.append(sidBtn, acts);
        row.appendChild(foot);
      }

      frag.appendChild(row);
    }
    listEl.appendChild(frag);
  }

  function renderRconMapSelect() {
    const sel = $("sel-rcon-map");
    if (!sel) return;
    const prevVal = sel.value;
    const q = (($("inp-rcon-map-filter") && $("inp-rcon-map-filter").value) || "").trim().toLowerCase();
    sel.textContent = "";

    const cat = state.rconMapCatalog || { cold: [], official: [] };
    let count = 0;

    const addGroup = (label, items, isCold) => {
      const grp = document.createElement("optgroup");
      grp.label = label;
      let added = 0;
      for (const camp of items || []) {
        const campDisp = isCold
          ? String(camp.display || camp.key || "")
          : (state.lang === "en" ? String(camp.en || camp.zh || camp.key) : String(camp.zh || camp.en || camp.key));
        const chapters = Array.isArray(camp.chapters) ? camp.chapters : [];
        if (isCold) {
          const firstMap = String(camp.first_map || (chapters[0] && chapters[0].map) || "");
          const searchBlob = `${campDisp} ${camp.key || ""} ${chapters.map((c) => `${c.map} ${c.display}`).join(" ")}`.toLowerCase();
          if (q && !searchBlob.includes(q)) continue;
          if (firstMap) {
            const opt = document.createElement("option");
            opt.value = `od:${firstMap}`;
            opt.textContent = `${campDisp} (${firstMap})`;
            grp.appendChild(opt);
            added++;
            count++;
          }
          if (q && chapters.length > 1) {
            for (let i = 1; i < chapters.length; i++) {
              const ch = chapters[i];
              if (!`${ch.map} ${ch.display}`.toLowerCase().includes(q)) continue;
              const opt = document.createElement("option");
              opt.value = `od:${ch.map}`;
              opt.textContent = `  ↳ ${campDisp} · ${ch.display || ch.map} (${ch.map})`;
              grp.appendChild(opt);
              added++;
              count++;
            }
          }
        } else {
          const firstMap = String(chapters[0] || "");
          const searchBlob = `${campDisp} ${camp.en || ""} ${camp.zh || ""} ${chapters.join(" ")}`.toLowerCase();
          if (q && !searchBlob.includes(q)) continue;
          if (firstMap) {
            const opt = document.createElement("option");
            opt.value = `off:${firstMap}`;
            opt.textContent = `${campDisp} (${firstMap})`;
            grp.appendChild(opt);
            added++;
            count++;
          }
          if (q && chapters.length > 1) {
            for (let i = 1; i < chapters.length; i++) {
              const chMap = String(chapters[i]);
              if (!chMap.toLowerCase().includes(q)) continue;
              const opt = document.createElement("option");
              opt.value = `off:${chMap}`;
              opt.textContent = `  ↳ ${campDisp} (${chMap})`;
              grp.appendChild(opt);
              added++;
              count++;
            }
          }
        }
      }
      if (added > 0) sel.appendChild(grp);
    };

    addGroup(tr("rcon_grp_cold"), cat.cold, true);
    addGroup(tr("rcon_grp_official"), cat.official, false);

    if (count === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = tr("rcon_no_maps");
      sel.appendChild(opt);
    } else if (prevVal && Array.from(sel.options).some((o) => o.value === prevVal)) {
      sel.value = prevVal;
    }
  }

  async function refreshRconMapCatalog(silent = true) {
    if (!api()) return;
    try {
      const res = await api().rcon_get_map_catalog();
      if (res && res.ok) {
        state.rconMapCatalog = {
          cold: Array.isArray(res.cold) ? res.cold : [],
          official: Array.isArray(res.official) ? res.official : [],
        };
        state.rconMapCatalogLoaded = true;
        renderRconMapSelect();
        if (!silent) {
          showToast(`${tr("rcon_grp_cold")}: ${state.rconMapCatalog.cold.length}`, "ok");
        }
      }
    } catch (_err) {
      // ignore
    }
  }

  async function runLocalRconDetect(silent = false) {
    if (!api()) return;
    try {
      const res = await api().rcon_detect_local();
      state.rconLocalDetect = res || null;
      if (!res || !res.ok) {
        if (!silent) showToast(tr("rcon_detect_fail"), "warn");
        return;
      }
      state.rconHasLocalServer = true;
      updateRconTailCheckboxes();

      const addr = `${res.host || "127.0.0.1"}:${res.port || 27015}`;
      if (!silent || !$("inp-rcon-addr").value.trim()) {
        $("inp-rcon-addr").value = addr;
      }

      const banner = $("rcon-local-setup-banner");
      if (res.server_cfg_exists && !res.has_password) {
        if (banner && !state.rconLocalBannerDismissed) {
          banner.classList.remove("hidden");
        }
        if (!silent) {
          showToast(tr("rcon_detect_ok_nopw", { addr, src: res.port_source || "default" }), "warn");
        }
      } else {
        if (banner) banner.classList.add("hidden");
        if (!silent) {
          if (res.has_password && res.password) {
            $("inp-rcon-pass").value = res.password;
            state.rconPassDirty = true;
          }
          showToast(tr("rcon_detect_ok", { addr, src: res.port_source || "default" }), "ok");
        }
      }
    } catch (err) {
      if (!silent) showToast(String((err && err.message) || err || "Error"), "err");
    }
  }

  async function ensureRconConsoleReady() {
    if (!state.rconInitializedOnce) {
      state.rconInitializedOnce = true;
      if (!state.rconEntries.length) {
        appendRconEntries([{ kind: "sys", text: tr("rcon_welcome") }]);
      }
    }
    if (!state.rconMapCatalogLoaded) {
      refreshRconMapCatalog(true);
    }
    if (!state.rconLocalDetect) {
      runLocalRconDetect(true);
    }
    updateRconTailCheckboxes();
    const cmdInput = $("inp-rcon-cmd");
    if (cmdInput) setTimeout(() => cmdInput.focus(), 20);
  }

  function handleRconStateEvent(payload) {
    const st = String(payload.status || "disconnected");
    const prevConnected = state.rconConnected;
    state.rconStatusKind = st;
    state.rconConnected = Boolean(payload.connected);
    if (payload.session) state.rconSession = payload.session;
    if (typeof payload.tail_sm === "boolean") state.rconTailSm = payload.tail_sm;
    if (typeof payload.tail_con === "boolean") state.rconTailCon = payload.tail_con;

    if (st === "connected") {
      const addr = payload.address || (state.rconSession && state.rconSession.address) || "";
      appendRconEntries([{ kind: "sys", text: `Connected to ${addr}` }]);
      if ($("rcon-local-setup-banner")) $("rcon-local-setup-banner").classList.add("hidden");
      scheduleRconAutoRefresh();
    } else if (st === "auth_failed") {
      state.rconStatus = null;
      state.rconOndemand = null;
      scheduleRconAutoRefresh();
      appendRconEntries([{ kind: "err", text: payload.error || tr("rcon_auth_warn") }]);
      showToast(tr("rcon_auth_warn"), "err");
    } else if (st === "error") {
      state.rconStatus = null;
      state.rconOndemand = null;
      scheduleRconAutoRefresh();
      const msg = payload.error || tr("rcon_state_error");
      appendRconEntries([{ kind: "err", text: msg }]);
      showToast(msg, "err");
    } else if (st === "disconnected") {
      state.rconStatus = null;
      state.rconOndemand = null;
      scheduleRconAutoRefresh();
      if (prevConnected) {
        appendRconEntries([{
          kind: payload.error ? "err" : "sys",
          text: payload.error ? `Disconnected: ${payload.error}` : "Disconnected.",
        }]);
      }
    }

    updateRconConnectionUI();
    renderRconStatusSidebar();
    if (prevConnected !== state.rconConnected) {
      if (state.view === "manager") renderTable();
      else if (state.view === "client") renderClientTable();
    }
  }

  function handleRconOutputEvent(payload) {
    if (Array.isArray(payload.history)) {
      state.rconHistory = payload.history.map(String);
    }
    const entries = [];
    const cmd = String(payload.command || "");
    if (cmd) {
      const ms = typeof payload.elapsed_ms === "number" ? `  (${payload.elapsed_ms}ms)` : "";
      entries.push({ kind: "cmd", text: `> ${cmd}${ms}` });
    }
    if (payload.ok) {
      const out = String(payload.output || "").replace(/\r\n/g, "\n").replace(/\n+$/, "");
      if (out) {
        entries.push({ kind: "resp", text: out });
      }
    } else if (payload.error) {
      entries.push({ kind: "err", text: String(payload.error) });
    }
    appendRconEntries(entries);
  }

  function handleRconLogEvent(payload) {
    const rawList = Array.isArray(payload.entries) ? payload.entries : [];
    if (!rawList.length) return;
    const mapped = rawList.map((it) => {
      const src = String(it.source || "sm");
      const kind = src === "sm_err" ? "sm_err" : (src === "console" ? "console" : "sm");
      return { kind, text: String(it.text || "") };
    });
    appendRconEntries(mapped);
  }

  function handleRconStatusEvent(payload) {
    if (!payload || !payload.ok) return;
    if (payload.status) state.rconStatus = payload.status;
    if (payload.ondemand) state.rconOndemand = payload.ondemand;
    renderRconStatusSidebar();
  }

  async function sendRconCommandFromInput() {
    const inp = $("inp-rcon-cmd");
    if (!inp || !api()) return;
    const cmd = inp.value.trim();
    if (!cmd) return;
    closeRconAutocomplete();
    if (!state.rconConnected) {
      showToast(tr("rcon_err_not_conn"), "warn");
      return;
    }
    inp.value = "";
    state.rconHistoryIdx = -1;
    state.rconHistoryDraft = "";
    const res = await api().rcon_exec(cmd);
    if (res && !res.ok) {
      showToast(String(res.error || "Error"), "err");
    } else if (res && Array.isArray(res.history)) {
      state.rconHistory = res.history.map(String);
    }
  }

  function getRconAutocompleteMatches(rawVal) {
    const text = String(rawVal || "");
    const trimmed = text.trimStart();
    if (!trimmed) return [];
    const low = trimmed.toLowerCase();

    // Dynamic map completion for `sm_od_map <prefix>` or `changelevel <prefix>`
    const mapCmdMatch = trimmed.match(/^(sm_od_map|changelevel|map)\s+(\S*)$/i);
    if (mapCmdMatch) {
      const prefixCmd = mapCmdMatch[1];
      const mapPrefix = (mapCmdMatch[2] || "").toLowerCase();
      const cat = state.rconMapCatalog || { cold: [], official: [] };
      const out = [];
      const seen = new Set();
      for (const c of cat.cold || []) {
        for (const ch of c.chapters || []) {
          const m = String(ch.map || "");
          if (!m || seen.has(m)) continue;
          if (!mapPrefix || m.toLowerCase().includes(mapPrefix) || String(c.display || "").toLowerCase().includes(mapPrefix)) {
            seen.add(m);
            out.push({ cmd: `${prefixCmd} ${m}`, desc: `[Cold] ${c.display || c.key}` });
          }
        }
      }
      if (prefixCmd.toLowerCase() !== "sm_od_map") {
        for (const c of cat.official || []) {
          const label = state.lang === "en" ? (c.en || c.zh) : (c.zh || c.en);
          for (const m of c.chapters || []) {
            if (!m || seen.has(m)) continue;
            if (!mapPrefix || m.toLowerCase().includes(mapPrefix) || String(label || "").toLowerCase().includes(mapPrefix)) {
              seen.add(m);
              out.push({ cmd: `${prefixCmd} ${m}`, desc: label });
            }
          }
        }
      }
      return out.slice(0, 12);
    }

    const hits = [];
    for (const item of RCON_COMMANDS) {
      const cLow = item.cmd.toLowerCase();
      if (cLow.startsWith(low) || cLow.includes(low)) {
        hits.push({
          cmd: item.cmd,
          desc: state.lang === "en" ? item.en : item.zh,
          starts: cLow.startsWith(low) ? 0 : 1,
        });
      }
    }
    hits.sort((a, b) => a.starts - b.starts || a.cmd.localeCompare(b.cmd));
    return hits.slice(0, 10);
  }

  function renderRconAutocomplete() {
    const menu = $("rcon-autocomplete");
    const inp = $("inp-rcon-cmd");
    if (!menu || !inp) return;
    const matches = getRconAutocompleteMatches(inp.value);
    state.rconAcMatches = matches;
    if (!matches.length) {
      closeRconAutocomplete();
      return;
    }
    if (state.rconAcIdx < 0 || state.rconAcIdx >= matches.length) {
      state.rconAcIdx = 0;
    }
    menu.textContent = "";
    matches.forEach((m, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `rcon-ac-item${idx === state.rconAcIdx ? " active" : ""}`;
      btn.setAttribute("role", "option");

      const cSpan = document.createElement("span");
      cSpan.className = "rcon-ac-cmd mono";
      cSpan.textContent = m.cmd;

      const dSpan = document.createElement("span");
      dSpan.className = "rcon-ac-desc";
      dSpan.textContent = m.desc || "";

      btn.append(cSpan, dSpan);
      btn.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        acceptRconAutocomplete(idx);
      });
      menu.appendChild(btn);
    });
    menu.classList.remove("hidden");
  }

  function closeRconAutocomplete() {
    const menu = $("rcon-autocomplete");
    if (menu) {
      menu.classList.add("hidden");
      menu.textContent = "";
    }
    state.rconAcMatches = [];
    state.rconAcIdx = -1;
  }

  function acceptRconAutocomplete(idx) {
    const inp = $("inp-rcon-cmd");
    const m = state.rconAcMatches[idx];
    if (!inp || !m) return;
    inp.value = m.cmd;
    inp.focus();
    closeRconAutocomplete();
  }

  function openRconProfileModal() {
    const curProf = state.rconProfiles.find((p) => String(p.id) === state.rconActiveProfileId) || null;
    state.rconEditingProfileId = curProf ? String(curProf.id) : "";
    const curAddr = ($("inp-rcon-addr") && $("inp-rcon-addr").value.trim()) || "127.0.0.1:27015";
    const isLocalGuess = /^(127\.0\.0\.1|localhost|\[::1\]):/i.test(curAddr) || curAddr === "127.0.0.1" || curAddr === "localhost";

    $("inp-rcon-prof-name").value = curProf ? String(curProf.name || "") : (isLocalGuess ? (state.lang === "en" ? "Local Server" : "本机服务器") : curAddr);
    $("inp-rcon-prof-addr").value = curAddr;
    $("inp-rcon-prof-pass").value = state.rconPassDirty ? ($("inp-rcon-pass").value || "") : "";
    $("inp-rcon-prof-pass").placeholder = curProf && curProf.has_password ? tr("rcon_prof_pass_ph") : tr("rcon_pass_ph");
    $("chk-rcon-prof-local").checked = curProf ? Boolean(curProf.is_local) : isLocalGuess;
    $("chk-rcon-prof-sm").checked = curProf ? Boolean(curProf.tail_sm_log) : true;
    $("chk-rcon-prof-con").checked = curProf ? Boolean(curProf.tail_console_log) : false;
    openModal("modal-rcon-profile");
    setTimeout(() => $("inp-rcon-prof-name").focus(), 30);
  }

  function openRconPlayerActionModal(action, player) {
    state.rconPlayerAction = { action, player };
    const isBan = action === "ban";
    $("rcon-pact-title").textContent = isBan ? tr("rcon_ban_title") : tr("rcon_kick_title");
    $("rcon-pact-target").textContent = `${player.name || ""}  (#${player.userid} · ${player.steamid || ""})`;
    $("rcon-pact-dur-wrap").classList.toggle("hidden", !isBan);
    $("inp-rcon-pact-reason").value = "";
    openModal("modal-rcon-player-act");
    setTimeout(() => $("inp-rcon-pact-reason").focus(), 30);
  }

  function bindRconConsoleEvents() {
    const tabConsole = $("tab-console");
    if (tabConsole) tabConsole.addEventListener("click", () => switchView("console"));

    const selProf = $("sel-rcon-profile");
    if (selProf) {
      selProf.addEventListener("change", (ev) => selectRconProfile(ev.target.value, true));
    }

    const passInp = $("inp-rcon-pass");
    if (passInp) {
      passInp.addEventListener("input", () => {
        state.rconPassDirty = true;
      });
      passInp.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && !state.rconConnected) {
          $("btn-rcon-connect").click();
        }
      });
    }

    const eyeBtn = $("btn-rcon-pass-eye");
    if (eyeBtn && passInp) {
      eyeBtn.addEventListener("click", () => {
        passInp.type = passInp.type === "password" ? "text" : "password";
      });
    }

    const btnSaveProf = $("btn-rcon-save-profile");
    if (btnSaveProf) btnSaveProf.addEventListener("click", openRconProfileModal);

    const btnProfConfirm = $("btn-rcon-prof-confirm");
    if (btnProfConfirm) {
      btnProfConfirm.addEventListener("click", async () => {
        if (!api()) return;
        const addr = $("inp-rcon-prof-addr").value.trim();
        const name = $("inp-rcon-prof-name").value.trim();
        const pw = $("inp-rcon-prof-pass").value;
        const payload = {
          id: state.rconEditingProfileId || "",
          name,
          host: addr,
          is_local: $("chk-rcon-prof-local").checked,
          tail_sm_log: $("chk-rcon-prof-sm").checked,
          tail_console_log: $("chk-rcon-prof-con").checked,
        };
        if (pw !== "") payload.password = pw;
        const res = await api().rcon_save_profile(payload);
        if (!res || !res.ok) {
          showToast(String((res && res.error) || "Error"), "err");
          return;
        }
        if (res.store) {
          state.rconProfiles = Array.isArray(res.store.profiles) ? res.store.profiles : [];
          state.rconActiveProfileId = String(res.store.active_profile_id || "");
        }
        renderRconProfiles();
        selectRconProfile(state.rconActiveProfileId, false);
        closeModal("modal-rcon-profile");
        showToast(tr("rcon_prof_saved", { name: (res.profile && res.profile.name) || name || addr }), "ok");
      });
    }

    const btnDelProf = $("btn-rcon-del-profile");
    if (btnDelProf) {
      btnDelProf.addEventListener("click", async () => {
        if (!api() || !state.rconActiveProfileId) return;
        const prof = state.rconProfiles.find((p) => String(p.id) === state.rconActiveProfileId);
        const ok = await showConfirm(tr("rcon_confirm_del_prof", { name: (prof && prof.name) || state.rconActiveProfileId }));
        if (!ok) return;
        const res = await api().rcon_delete_profile(state.rconActiveProfileId);
        if (res && res.ok && res.store) {
          state.rconProfiles = Array.isArray(res.store.profiles) ? res.store.profiles : [];
          state.rconActiveProfileId = String(res.store.active_profile_id || "");
          renderRconProfiles();
          selectRconProfile(state.rconActiveProfileId, false);
          showToast(tr("rcon_prof_deleted"), "ok");
        }
      });
    }

    const btnDetect = $("btn-rcon-detect");
    if (btnDetect) btnDetect.addEventListener("click", () => runLocalRconDetect(false));

    const btnConnect = $("btn-rcon-connect");
    if (btnConnect) {
      btnConnect.addEventListener("click", async () => {
        if (!api()) return;
        if (state.rconConnected) {
          await api().rcon_disconnect();
          return;
        }
        const addr = ($("inp-rcon-addr").value || "").trim() || "127.0.0.1:27015";
        const rawPw = state.rconPassDirty ? $("inp-rcon-pass").value : "";
        const res = await api().rcon_connect({
          addr,
          password: rawPw,
          profile_id: state.rconActiveProfileId || "",
          tail_sm: Boolean($("chk-rcon-tail-sm") && $("chk-rcon-tail-sm").checked),
          tail_con: Boolean($("chk-rcon-tail-con") && $("chk-rcon-tail-con").checked),
        });
        if (res && !res.ok) {
          const errMsg = res.error === "empty_password" ? tr("rcon_err_empty_pw") : String(res.error || "Error");
          showToast(errMsg, "warn");
        }
      });
    }

    const onTailChange = async () => {
      if (!api()) return;
      const sm = Boolean($("chk-rcon-tail-sm") && $("chk-rcon-tail-sm").checked);
      const con = Boolean($("chk-rcon-tail-con") && $("chk-rcon-tail-con").checked);
      const res = await api().rcon_toggle_log_tail(sm, con);
      if (res && !res.ok) {
        if (res.error === "no_local_server_dir") showToast(tr("rcon_err_no_local"), "warn");
        state.rconTailSm = false;
        state.rconTailCon = false;
      } else if (res) {
        state.rconTailSm = Boolean(res.tail_sm);
        state.rconTailCon = Boolean(res.tail_con);
      }
      updateRconTailCheckboxes();
    };
    if ($("chk-rcon-tail-sm")) $("chk-rcon-tail-sm").addEventListener("change", onTailChange);
    if ($("chk-rcon-tail-con")) $("chk-rcon-tail-con").addEventListener("change", onTailChange);

    // Output filter segmented buttons
    document.querySelectorAll("[data-rcon-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.rconFilter = btn.getAttribute("data-rcon-filter") || "all";
        document.querySelectorAll("[data-rcon-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        rerenderRconOutput();
      });
    });

    if ($("chk-rcon-autoscroll")) {
      $("chk-rcon-autoscroll").addEventListener("change", (ev) => {
        state.rconAutoScroll = ev.target.checked;
        if (state.rconAutoScroll && $("rcon-terminal-output")) {
          $("rcon-terminal-output").scrollTop = $("rcon-terminal-output").scrollHeight;
        }
      });
    }

    if ($("btn-rcon-copy")) {
      $("btn-rcon-copy").addEventListener("click", () => {
        const text = state.rconEntries.filter(rconEntryMatchesFilter).map((e) => e.text).join("\n");
        copyText(text);
      });
    }

    if ($("btn-rcon-clear")) {
      $("btn-rcon-clear").addEventListener("click", () => {
        state.rconEntries = [];
        rerenderRconOutput();
      });
    }

    // Local server.cfg password setup banner & modal
    if ($("btn-rcon-dismiss-banner")) {
      $("btn-rcon-dismiss-banner").addEventListener("click", () => {
        state.rconLocalBannerDismissed = true;
        if ($("rcon-local-setup-banner")) $("rcon-local-setup-banner").classList.add("hidden");
      });
    }
    if ($("btn-rcon-setup-local")) {
      $("btn-rcon-setup-local").addEventListener("click", () => {
        $("inp-rcon-setup-pass").value = "";
        openModal("modal-rcon-local-setup");
        setTimeout(() => $("inp-rcon-setup-pass").focus(), 30);
      });
    }
    if ($("btn-rcon-setup-confirm")) {
      $("btn-rcon-setup-confirm").addEventListener("click", async () => {
        if (!api()) return;
        const pw = $("inp-rcon-setup-pass").value.trim();
        if (!pw) {
          showToast(tr("rcon_err_empty_pw"), "warn");
          return;
        }
        const res = await api().rcon_setup_local_password(pw);
        if (!res || !res.ok) {
          showToast(String((res && res.error) || "Error"), "err");
          return;
        }
        $("inp-rcon-pass").value = pw;
        state.rconPassDirty = true;
        if ($("rcon-local-setup-banner")) $("rcon-local-setup-banner").classList.add("hidden");
        closeModal("modal-rcon-local-setup");
        const msg = tr("rcon_setup_ok", { path: res.path || "cfg/server.cfg" });
        appendRconEntries([{ kind: "sys", text: msg }]);
        showToast(msg, "ok");
      });
    }

    // Command input, history (Up/Down), autocomplete (Tab)
    const cmdInp = $("inp-rcon-cmd");
    if (cmdInp) {
      cmdInp.addEventListener("input", () => {
        state.rconHistoryIdx = -1;
        state.rconAcIdx = 0;
        renderRconAutocomplete();
      });
      cmdInp.addEventListener("blur", () => {
        setTimeout(closeRconAutocomplete, 120);
      });
      cmdInp.addEventListener("keydown", (ev) => {
        const acOpen = state.rconAcMatches.length > 0 && !$("rcon-autocomplete").classList.contains("hidden");
        if (ev.key === "Tab" && acOpen) {
          ev.preventDefault();
          acceptRconAutocomplete(Math.max(0, state.rconAcIdx));
          return;
        }
        if (ev.key === "Escape" && acOpen) {
          ev.preventDefault();
          ev.stopPropagation();
          closeRconAutocomplete();
          return;
        }
        if (ev.key === "ArrowDown") {
          if (acOpen) {
            ev.preventDefault();
            state.rconAcIdx = (state.rconAcIdx + 1) % state.rconAcMatches.length;
            renderRconAutocomplete();
            return;
          }
          if (state.rconHistory.length && state.rconHistoryIdx >= 0) {
            ev.preventDefault();
            state.rconHistoryIdx++;
            if (state.rconHistoryIdx >= state.rconHistory.length) {
              state.rconHistoryIdx = -1;
              cmdInp.value = state.rconHistoryDraft;
            } else {
              cmdInp.value = state.rconHistory[state.rconHistoryIdx];
            }
          }
          return;
        }
        if (ev.key === "ArrowUp") {
          if (acOpen) {
            ev.preventDefault();
            state.rconAcIdx = (state.rconAcIdx - 1 + state.rconAcMatches.length) % state.rconAcMatches.length;
            renderRconAutocomplete();
            return;
          }
          if (state.rconHistory.length) {
            ev.preventDefault();
            if (state.rconHistoryIdx === -1) {
              state.rconHistoryDraft = cmdInp.value;
              state.rconHistoryIdx = state.rconHistory.length - 1;
            } else if (state.rconHistoryIdx > 0) {
              state.rconHistoryIdx--;
            }
            cmdInp.value = state.rconHistory[state.rconHistoryIdx] || "";
          }
          return;
        }
        if (ev.key === "Enter") {
          ev.preventDefault();
          sendRconCommandFromInput();
        }
      });
    }
    if ($("btn-rcon-send")) $("btn-rcon-send").addEventListener("click", sendRconCommandFromInput);

    // Sidebar status & auto-refresh
    if ($("btn-rcon-refresh-status")) {
      $("btn-rcon-refresh-status").addEventListener("click", () => {
        if (api() && state.rconConnected) api().rcon_refresh_status();
      });
    }
    if ($("sel-rcon-autorefresh")) {
      $("sel-rcon-autorefresh").addEventListener("change", (ev) => {
        const v = Number(ev.target.value);
        state.rconAutoRefreshSec = [0, 5, 10, 30].includes(v) ? v : 10;
        scheduleRconAutoRefresh();
        if (api()) api().rcon_save_prefs(null, state.rconAutoRefreshSec);
      });
    }
    if ($("btn-rcon-toggle-bots")) {
      $("btn-rcon-toggle-bots").addEventListener("click", () => {
        state.rconShowBots = !state.rconShowBots;
        renderRconStatusSidebar();
      });
    }

    // Player Kick / Ban modal confirm
    if ($("btn-rcon-pact-confirm")) {
      $("btn-rcon-pact-confirm").addEventListener("click", async () => {
        const ctx = state.rconPlayerAction;
        if (!ctx || !api() || !state.rconConnected) return;
        const reason = $("inp-rcon-pact-reason").value.trim();
        const params = { userid: ctx.player.userid, reason };
        if (ctx.action === "ban") {
          params.minutes = Number($("sel-rcon-ban-mins").value || 60);
        }
        const res = await api().rcon_quick_action(ctx.action, params);
        closeModal("modal-rcon-player-act");
        if (res && !res.ok) {
          showToast(String(res.error || "Error"), "err");
        }
      });
    }

    // Quick Map Switcher
    if ($("inp-rcon-map-filter")) {
      $("inp-rcon-map-filter").addEventListener("input", renderRconMapSelect);
    }
    if ($("btn-rcon-refresh-maps")) {
      $("btn-rcon-refresh-maps").addEventListener("click", () => refreshRconMapCatalog(false));
    }
    if ($("btn-rcon-change-map")) {
      $("btn-rcon-change-map").addEventListener("click", async () => {
        if (!api() || !state.rconConnected) return;
        const val = ($("sel-rcon-map") && $("sel-rcon-map").value) || "";
        if (!val) return;
        const useOd = val.startsWith("od:");
        const mapName = val.replace(/^(od|off):/, "");
        const cmdPreview = useOd ? `sm_od_map ${mapName}` : `changelevel ${mapName}`;
        const ok = await showConfirm(tr("rcon_confirm_switch_map", { map: mapName, cmd: cmdPreview }));
        if (!ok) return;
        const res = await api().rcon_quick_action("change_map", { map: mapName, use_ondemand: useOd });
        if (res && !res.ok) showToast(String(res.error || "Error"), "err");
      });
    }

    // Quick Command Presets
    document.querySelectorAll("[data-rcon-preset]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!api() || !state.rconConnected) return;
        const key = btn.getAttribute("data-rcon-preset");
        if (key === "sm_od_unload_force") {
          const ok = await showConfirm(tr("rcon_confirm_force_unload"));
          if (!ok) return;
        }
        const res = await api().rcon_quick_action("preset", { key });
        if (res && !res.ok) showToast(String(res.error || "Error"), "err");
      });
    });

    // Difficulty & Broadcast Say
    if ($("btn-rcon-apply-diff")) {
      $("btn-rcon-apply-diff").addEventListener("click", async () => {
        if (!api() || !state.rconConnected) return;
        const level = $("sel-rcon-diff").value;
        const res = await api().rcon_quick_action("difficulty", { level });
        if (res && !res.ok) showToast(String(res.error || "Error"), "err");
      });
    }
    const sendSay = async () => {
      if (!api() || !state.rconConnected) return;
      const inp = $("inp-rcon-say");
      const message = (inp && inp.value.trim()) || "";
      if (!message) return;
      const res = await api().rcon_quick_action("say", { message });
      if (res && res.ok) {
        inp.value = "";
      } else if (res && res.error) {
        showToast(String(res.error), "err");
      }
    };
    if ($("btn-rcon-say")) $("btn-rcon-say").addEventListener("click", sendSay);
    if ($("inp-rcon-say")) {
      $("inp-rcon-say").addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") sendSay();
      });
    }
  }

  // =========================================================================
  // Path Persistence Helper
  // =========================================================================

  let saveTimer = null;

  async function persistPathsNow() {
    if (!api()) return;
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const seq = ++state.pathSaveSeq;
    const res = await api().save_paths(
      $("inp-srv").value.trim(),
      $("inp-client").value.trim(),
      $("inp-lib").value.trim(),
      $("inp-steamcmd").value.trim(),
      state.serverReuseClient
    );
    if (!res || seq !== state.pathSaveSeq) return;
    syncPathInputs(res.cfg);
    if (typeof res.server_reuse_client === "boolean") {
      state.serverReuseClient = res.server_reuse_client;
      updateServerDeployModeUI();
    }
    state.coldMode = Boolean(res.cold_mode);
    updateModeUI();
    if (Array.isArray(res.accounts)) {
      state.accounts = res.accounts;
      state.activeAccountId = String(res.active_account_id || "");
      renderAccounts();
    }
    if (res.addons_copied && res.addons_copied > 0) {
      showToast(tr("addons_installed", { n: res.addons_copied }), "ok");
    }
    state.rconHasLocalServer = Boolean(res.cfg && String(res.cfg.left4dead2_dir || "").trim());
    state.rconMapCatalogLoaded = false;
    state.rconLocalDetect = null;
    updateRconTailCheckboxes();
    if (state.view === "console") {
      refreshRconMapCatalog(true);
      runLocalRconDetect(true);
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
    // Top Header App Mode Switcher (Server <-> Client) & Settings Modal Trigger
    $("mode-btn-server").addEventListener("click", () => switchAppMode("server", true));
    $("mode-btn-client").addEventListener("click", () => switchAppMode("client", true));
    $("btn-open-settings").addEventListener("click", () => openModal("modal-settings"));
    if ($("btn-srv-engine-hint")) {
      $("btn-srv-engine-hint").addEventListener("click", () => openModal("modal-settings"));
    }

    // Unified 2-Tab View Switcher (Home [My Library / Server Manager] <-> Workshop Browser)
    $("tab-home").addEventListener("click", () => switchView("home"));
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

    // Client View: Rescan, Sync Subscriptions, Download/Update, Stop, Open Folder, Launch L4D2
    $("btn-client-rescan").addEventListener("click", async () => {
      await persistPathsNow();
      refreshClientAddons(true);
    });
    $("btn-cli-sync-subs").addEventListener("click", async () => {
      if (!api() || state.running || state.taskSubmitting) return;
      state.taskSubmitting = true;
      updateRunningUI();
      try {
        await persistPathsNow();
        if (!$("inp-client").value.trim() && !$("inp-lib").value.trim()) {
          showToast(tr("need_client_or_lib"), "warn");
          openModal("modal-settings");
          return;
        }
        const res = await api().check_subscriptions($("sel-account").value || "", true);
        if (res && !res.ok && res.error_key) showToast(tr(res.error_key), "warn");
      } catch (err) {
        showToast(String((err && err.message) || err || "Error"), "err");
      } finally {
        state.taskSubmitting = false;
        updateRunningUI();
      }
    });
    $("btn-cli-download").addEventListener("click", async () => {
      if (!api() || state.running || state.taskSubmitting) return;
      const { displayUnits } = buildClientDisplayUnits();
      const subByWid = new Map();
      for (const s of state.clientSubItems) {
        const sw = String(s.wid || "").trim();
        if (sw) subByWid.set(sw, s);
      }
      const byKey = new Map();
      for (const u of displayUnits) {
        byKey.set(u.checkKey, u);
        if (u.kind === "group" && Array.isArray(u.members)) {
          for (const m of u.members) {
            const mw = String(m.wid || "").trim();
            const sub = mw ? subByWid.get(mw) : null;
            const mPend = (mw && sub && (sub.status === "update" || sub.missing_preview)) ? [mw] : [];
            byKey.set(`v:${m.rel_key}`, { pendingWids: mPend });
          }
        }
      }
      let targetWids = [];
      if (state.cliCheckedKeys.size > 0) {
        const checkedUnits = Array.from(state.cliCheckedKeys).map((k) => byKey.get(k)).filter(Boolean);
        for (const u of checkedUnits) {
          if (u.pendingWids && u.pendingWids.length) targetWids.push(...u.pendingWids);
        }
        targetWids = Array.from(new Set(targetWids));
        if (!targetWids.length) {
          showToast(tr("already_up_to_date", { n: checkedUnits.length }), "ok");
          return;
        }
      } else {
        for (const u of displayUnits) {
          if (u.pendingWids && u.pendingWids.length) targetWids.push(...u.pendingWids);
        }
        targetWids = Array.from(new Set(targetWids));
        if (!targetWids.length) {
          showToast(tr("cli_dl_none_pending"), "warn");
          return;
        }
      }
      await startClientDownloadWids(targetWids);
    });
    $("btn-cli-stop").addEventListener("click", () => api() && api().stop_task());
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
      state.cliCheckedKeys.clear();
      persistClientPrefsNow();
      renderClientTable();
    });
    $("btn-cli-flat").addEventListener("click", () => {
      if (!state.cliGroupView) return;
      state.cliGroupView = false;
      state.cliCheckedKeys.clear();
      persistClientPrefsNow();
      renderClientTable();
    });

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

    // Client View: Clickable Stat Filter Chips (clear previous checkmarks & select all matching items)
    const applyCliChipFilter = (cat, st, isTotalChip = false) => {
      const wasUnfiltered = !state.cliFilterQuery.trim() && state.cliFilterCat === "all" && state.cliFilterState === "all";
      const prevVis = state.cliVisibleCheckKeys || [];
      const wasAllChecked = prevVis.length > 0 && prevVis.every((k) => state.cliCheckedKeys.has(k));

      state.cliFilterQuery = "";
      state.cliFilterCat = cat;
      state.cliFilterState = st;
      $("inp-cli-filter").value = "";
      $("sel-cli-cat").value = cat;
      $("sel-cli-state").value = st;
      state.cliCheckedKeys.clear();
      renderClientTable();

      const nowVis = state.cliVisibleCheckKeys || [];
      if (isTotalChip) {
        if (!(wasUnfiltered && wasAllChecked)) {
          state.cliCheckedKeys = new Set(nowVis);
          renderClientTable();
        }
      } else if (cat !== "all" || st !== "all") {
        state.cliCheckedKeys = new Set(nowVis);
        renderClientTable();
      }
    };

    $("cli-chip-total").addEventListener("click", () => {
      applyCliChipFilter("all", "all", true);
    });
    $("cli-chip-groups").addEventListener("click", () => {
      const turningOff = state.cliFilterCat === "campaign" && state.cliFilterState === "all" && !state.cliFilterQuery.trim();
      applyCliChipFilter(turningOff ? "all" : "campaign", "all");
    });
    $("cli-chip-mods").addEventListener("click", () => {
      const turningOff = state.cliFilterCat === "all_mods" && state.cliFilterState === "all" && !state.cliFilterQuery.trim();
      applyCliChipFilter(turningOff ? "all" : "all_mods", "all");
    });
    $("cli-chip-enabled").addEventListener("click", () => {
      const turningOff = state.cliFilterState === "enabled" && state.cliFilterCat === "all" && !state.cliFilterQuery.trim();
      applyCliChipFilter("all", turningOff ? "all" : "enabled");
    });
    if ($("cli-chip-pending")) {
      $("cli-chip-pending").addEventListener("click", () => {
        const turningOff = state.cliFilterState === "pending" && state.cliFilterCat === "all" && !state.cliFilterQuery.trim();
        applyCliChipFilter("all", turningOff ? "all" : "pending");
      });
    }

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
      updateHeaderAccountPill();
      if (api()) {
        const seq = ++state.accountReqSeq;
        const res = await api().select_account(state.activeAccountId);
        if (seq !== state.accountReqSeq) return;
        if (res && Array.isArray(res.subscribed_wids)) {
          state.subscribedWids = new Set(res.subscribed_wids.map(String));
          if (state.wsItems.length) renderWorkshopGrid();
        }
      }
    });

    const openQrModalFlow = (preservePendingSub = false) => {
      if (!api()) return;
      if (!preservePendingSub) state.pendingSubRequest = null;
      $("qr-img").classList.add("hidden");
      $("qr-spinner").classList.remove("hidden");
      const st = $("qr-status");
      st.className = "qr-status";
      st.textContent = tr("qr_loading");
      openModal("modal-qr");
      api().start_qr_login();
    };

    $("btn-qr-login").addEventListener("click", () => openQrModalFlow(false));
    $("ws-auth-pill").addEventListener("click", () => openQrModalFlow(false));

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

    // Server Deployment Mode Cards (Dedicated Server vs Co-located Client Reuse) & Client Auto-Detect
    const btnDeployDed = $("btn-deploy-dedicated");
    const btnDeployReuse = $("btn-deploy-reuse");
    if (btnDeployDed) {
      btnDeployDed.addEventListener("click", async () => {
        if (!state.serverReuseClient) return;
        state.serverReuseClient = false;
        if (state.items.length > 0 && state.serverItemsReuse !== false) {
          state.items = [];
          state.checkedWids.clear();
          state.serverItemsReuse = null;
          renderTable();
        }
        updateServerDeployModeUI();
        await persistPathsNow();
      });
    }
    if (btnDeployReuse) {
      btnDeployReuse.addEventListener("click", async () => {
        if (state.serverReuseClient) return;
        state.serverReuseClient = true;
        if (state.items.length > 0 && state.serverItemsReuse !== true) {
          state.items = [];
          state.checkedWids.clear();
          state.serverItemsReuse = null;
          renderTable();
        }
        updateServerDeployModeUI();
        if (!$("inp-client").value.trim() && api() && api().detect_client_dir) {
          const det = await api().detect_client_dir();
          if (det && det.ok && det.path) {
            $("inp-client").value = det.path;
            $("inp-client").title = det.path;
            showToast(tr("detect_client_ok", { path: det.path }), "ok");
          }
        }
        await persistPathsNow();
      });
    }
    const btnDetectCli = $("btn-detect-client");
    if (btnDetectCli) {
      btnDetectCli.addEventListener("click", async () => {
        if (!api() || !api().detect_client_dir) return;
        const det = await api().detect_client_dir();
        if (det && det.ok && det.path) {
          $("inp-client").value = det.path;
          $("inp-client").title = det.path;
          await persistPathsNow();
          if (state.view === "client" || state.cliLoadedOnce) refreshClientAddons();
          showToast(tr("detect_client_ok", { path: det.path }), "ok");
        } else {
          showToast(tr("detect_client_fail"), "warn");
        }
      });
    }

    // Primary task buttons
    $("btn-check").addEventListener("click", async () => {
      if (!api() || state.running || state.taskSubmitting) return;
      state.taskSubmitting = true;
      updateRunningUI();
      try {
        await persistPathsNow();
        const dedicated = state.appMode === "server" && !state.serverReuseClient;
        if (dedicated) {
          if (!$("inp-lib").value.trim()) {
            showToast(tr("need_lib"), "warn");
            openModal("modal-settings");
            return;
          }
        } else if (!$("inp-lib").value.trim() && !$("inp-client").value.trim()) {
          showToast(tr("need_client_or_lib"), "warn");
          openModal("modal-settings");
          return;
        }
        // Always fetch full metadata once so All <-> Campaigns-only toggle is 0ms instant
        const res = await api().check_subscriptions($("sel-account").value || "", true);
        if (res && !res.ok && res.error_key) showToast(tr(res.error_key), "warn");
      } catch (err) {
        showToast(String((err && err.message) || err || "Error"), "err");
      } finally {
        state.taskSubmitting = false;
        updateRunningUI();
      }
    });

    $("btn-download").addEventListener("click", async () => {
      if (!api() || state.running || state.taskSubmitting) return;
      state.taskSubmitting = true;
      updateRunningUI();
      try {
        await persistPathsNow();
        await persistDownloadPrefsNow();
        const dedicated = state.appMode === "server" && !state.serverReuseClient;
        if (dedicated) {
          if (!$("inp-lib").value.trim()) {
            showToast(tr("need_lib"), "warn");
            openModal("modal-settings");
            return;
          }
        } else if (!$("inp-lib").value.trim() && !$("inp-client").value.trim()) {
          showToast(tr("need_client_or_lib"), "warn");
          openModal("modal-settings");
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
        const prevDl = new Set(state.downloadingWids);
        const prevOrder = new Map(state.downloadQueueOrder);
        state.downloadingWids = new Set(selected);
        state.downloadQueueOrder = new Map(selected.map((w, idx) => [w, idx]));
        renderTable();
        const scrollEl = $("table-scroll");
        if (scrollEl) scrollEl.scrollTop = 0;
        const res = await api().download_selected(selected, accId);
        if (res && !res.ok) {
          if (res.error_key === "busy") {
            state.downloadingWids = prevDl;
            state.downloadQueueOrder = prevOrder;
          } else {
            state.downloadingWids.clear();
            state.downloadQueueOrder.clear();
          }
          renderTable();
          if (res.error_key) showToast(tr(res.error_key), "warn");
        }
      } catch (err) {
        state.downloadingWids.clear();
        state.downloadQueueOrder.clear();
        renderTable();
        showToast(String((err && err.message) || err || "Error"), "err");
      } finally {
        state.taskSubmitting = false;
        updateRunningUI();
      }
    });

    $("btn-index").addEventListener("click", async () => {
      if (!api() || state.running || state.taskSubmitting) return;
      state.taskSubmitting = true;
      updateRunningUI();
      try {
        await persistPathsNow();
        if (!$("inp-srv").value.trim() || !$("inp-lib").value.trim()) {
          showToast(tr("need_paths"), "warn");
          return;
        }
        const res = await api().rebuild_index();
        if (res && !res.ok && res.error_key) showToast(tr(res.error_key), "warn");
      } catch (err) {
        showToast(String((err && err.message) || err || "Error"), "err");
      } finally {
        state.taskSubmitting = false;
        updateRunningUI();
      }
    });

    $("btn-stop").addEventListener("click", () => api() && api().stop_task());

    // 3-in-1 Server On-Demand Cold Loader Toggle Switch
    $("btn-toggle-cold").addEventListener("click", async () => {
      if (!api() || state.running || state.taskSubmitting) return;
      state.taskSubmitting = true;
      updateRunningUI();
      try {
        await persistPathsNow();
        if (!$("inp-srv").value.trim() || !$("inp-lib").value.trim()) {
          showToast(tr("need_paths"), "warn");
          openModal("modal-settings");
          return;
        }
        if (state.coldMode) {
          const ok = await showConfirm(tr("confirm_disable"));
          if (ok) await api().disable_cold_mode();
        } else {
          const ok = await showConfirm(tr("confirm_enable"));
          if (ok) await api().enable_cold_mode();
        }
      } catch (err) {
        showToast(String((err && err.message) || err || "Error"), "err");
      } finally {
        state.taskSubmitting = false;
        updateRunningUI();
      }
    });

    $("btn-report").addEventListener("click", async () => {
      if (!api() || state.running || state.taskSubmitting) return;
      state.taskSubmitting = true;
      updateRunningUI();
      try {
        await persistPathsNow();
        if (!$("inp-lib").value.trim()) {
          showToast(tr("need_lib"), "warn");
          openModal("modal-settings");
          return;
        }
        const res = await api().get_sync_report();
        if (!res || !res.exists) {
          showToast(tr("no_report"), "warn");
          return;
        }
        $("report-content").textContent = res.content || "";
        openModal("modal-report");
      } catch (err) {
        showToast(String((err && err.message) || err || "Error"), "err");
      } finally {
        state.taskSubmitting = false;
        updateRunningUI();
      }
    });

    $("btn-report-open-ext").addEventListener("click", () => api() && api().open_sync_report_external());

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
      state.wsSelectedMap.clear();
      renderWorkshopGrid();
    });

    $("ws-btn-batch-add").addEventListener("click", async () => {
      const chosen = [];
      const curByWid = new Map(state.wsItems.map((it) => [String(it.wid), it]));
      for (const wid of state.wsSelectedWids) {
        const item = curByWid.get(wid) || state.wsSelectedMap.get(wid);
        if (item) chosen.push(item);
      }
      if (!chosen.length) return;
      await addWorkshopItemsToList(chosen);
      state.wsSelectedWids.clear();
      state.wsSelectedMap.clear();
      renderWorkshopGrid();
    });

    $("ws-opt-zh-tags").addEventListener("change", (ev) => {
      state.wsZhTags = ev.target.checked;
      renderTagSidebar();
      renderWorkshopGrid();
      if (state.wsDetail && $("modal-ws-detail").classList.contains("open")) {
        renderWorkshopDetailModal(state.wsDetail, { preserveComments: true });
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

    $("ws-detail-jump-comments").addEventListener("click", scrollToWorkshopComments);
    $("ws-desc-jump-comments").addEventListener("click", scrollToWorkshopComments);

    $("ws-comments-pagesize").addEventListener("change", (ev) => {
      const sz = Math.max(10, Math.min(50, parseInt(ev.target.value, 10) || 10));
      state.wsComments.pageSize = sz;
      fetchWorkshopComments(1, false, true);
    });

    $("ws-comments-refresh").addEventListener("click", () => {
      fetchWorkshopComments(state.wsComments.page || 1, true, false);
    });

    $("ws-comments-retry").addEventListener("click", () => {
      fetchWorkshopComments(state.wsComments.page || 1, true, false);
    });

    const openCommentsOnSteam = () => {
      const url = getWorkshopCommentsSteamUrl();
      if (url && api()) api().open_external_url(url);
    };
    $("ws-comments-open-steam").addEventListener("click", openCommentsOnSteam);
    $("ws-comments-err-steam").addEventListener("click", openCommentsOnSteam);

    $("ws-comments-prev").addEventListener("click", () => {
      if (state.wsComments.page > 1 && !state.wsComments.loading) {
        fetchWorkshopComments(state.wsComments.page - 1, false, true);
      }
    });

    $("ws-comments-next").addEventListener("click", () => {
      if (state.wsComments.page < state.wsComments.totalPages && !state.wsComments.loading) {
        fetchWorkshopComments(state.wsComments.page + 1, false, true);
      }
    });

    $("ws-comments-page-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !state.wsComments.loading) {
        const p = Math.max(
          1,
          Math.min(state.wsComments.totalPages || 1, parseInt($("ws-comments-page-input").value, 10) || 1)
        );
        fetchWorkshopComments(p, false, true);
      }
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
      if (state.manualWids.has(wid)) {
        await api().delete_manual_items([wid]);
        state.manualWids.delete(wid);
        state.items = state.items.filter((it) => !(String(it.wid) === wid && it.local_source === "手动添加"));
        state.clientSubItems = state.clientSubItems.filter((it) => !(String(it.wid) === wid && it.local_source === "手动添加"));
        state.checkedWids.delete(wid);
        state.cliCheckedKeys.delete(`c:${wid}`);
        renderTable();
        if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
        renderWorkshopGrid();
        updateDetailAddButton(state.wsDetail);
        showToast(tr("del_manual_ok", { n: 1 }), "ok");
      } else if (!isWidInLocalList(wid)) {
        await addWorkshopItemsToList([state.wsDetail]);
        updateDetailAddButton(state.wsDetail);
      }
    });

    $("ws-detail-btn-dl").addEventListener("click", async () => {
      const d = state.wsDetail;
      if (!d || !api() || state.running || state.taskSubmitting) return;
      const wid = String(d.wid || "").trim();
      if (!/^\d+$/.test(wid)) return;
      state.taskSubmitting = true;
      updateRunningUI();
      try {
        await persistPathsNow();
        await persistDownloadPrefsNow();
        const dedicated = state.appMode === "server" && !state.serverReuseClient;
        if (dedicated) {
          if (!$("inp-lib").value.trim()) {
            showToast(tr("need_lib"), "warn");
            openModal("modal-settings");
            return;
          }
        } else if (!$("inp-lib").value.trim() && !$("inp-client").value.trim()) {
          showToast(tr("need_client_or_lib"), "warn");
          openModal("modal-settings");
          return;
        }
        const existing = getActiveSubItems().find((it) => String(it.wid) === wid);
        if (existing && existing.status === "ok" && !existing.missing_preview) {
          showToast(tr("already_up_to_date", { n: 1 }), "ok");
          return;
        }
        if (!isWidInLocalList(wid)) {
          await addWorkshopItemsToList([d]);
        }
        const accId = $("sel-account").value || "";
        const prevDl = new Set(state.downloadingWids);
        const prevOrder = new Map(state.downloadQueueOrder);
        state.downloadingWids = new Set([wid]);
        state.downloadQueueOrder = new Map([[wid, 0]]);
        renderTable();
        if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
        const scrollEl = $(state.appMode === "client" ? "cli-table-scroll" : "table-scroll");
        if (scrollEl) scrollEl.scrollTop = 0;
        const res = await api().download_selected([wid], accId);
        if (res && res.ok) {
          showToast(tr("ws_dl_started", { title: d.title || wid }), "ok");
          closeModal("modal-ws-detail");
          switchView("home");
        } else {
          if (res && res.error_key === "busy") {
            state.downloadingWids = prevDl;
            state.downloadQueueOrder = prevOrder;
          } else {
            state.downloadingWids.clear();
            state.downloadQueueOrder.clear();
          }
          renderTable();
          if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
          if (res && res.error_key) showToast(tr(res.error_key), "warn");
        }
      } catch (err) {
        state.downloadingWids.clear();
        state.downloadQueueOrder.clear();
        renderTable();
        if (state.appMode === "client" || state.cliLoadedOnce) renderClientTable();
        showToast(String((err && err.message) || err || "Error"), "err");
      } finally {
        state.taskSubmitting = false;
        updateRunningUI();
      }
    });

    $("ws-btn-sub-req").addEventListener("click", () => {
      if (!state.wsDetail || !state.wsDetail.required_items) return;
      const allWids = [String(state.wsDetail.wid), ...state.wsDetail.required_items.map((x) => String(x.wid))];
      const wids = Array.from(new Set(allWids.filter((w) => /^\d+$/.test(w))));
      requestWorkshopSubscribe(wids, false);
    });

    $("ws-btn-add-req").addEventListener("click", async () => {
      if (!state.wsDetail || !state.wsDetail.required_items) return;
      const seen = new Set();
      const allItems = [];
      for (const it of [state.wsDetail, ...state.wsDetail.required_items]) {
        const w = String(it && it.wid || "");
        if (!w || seen.has(w)) continue;
        seen.add(w);
        allItems.push(it);
      }
      await addWorkshopItemsToList(allItems);
      updateDetailAddButton(state.wsDetail);
    });

    // Subscribe auth modal buttons
    $("btn-sub-qr-now").addEventListener("click", () => {
      closeModal("modal-sub-auth", { preservePendingSub: true });
      openQrModalFlow(true);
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

    // Subscription Table row click (Option 2: strict 1:1 checkbox <-> right inspector)
    $("sub-tbody").addEventListener("click", (ev) => {
      if (ev.target.closest("button")) return;
      const row = ev.target.closest("tr[data-wid]");
      if (!row) return;
      const wid = row.dataset.wid;
      const visWids = Array.from($("sub-tbody").querySelectorAll("tr[data-wid]")).map((r) => r.dataset.wid);
      const idx = visWids.indexOf(wid);
      if (ev.target.closest(".cli-chk-cell") || ev.ctrlKey || ev.metaKey || ev.shiftKey) {
        if (ev.shiftKey && state.subLastCheckIdx >= 0 && idx >= 0) {
          const targetChecked = !state.checkedWids.has(wid);
          const lo = Math.min(state.subLastCheckIdx, idx);
          const hi = Math.max(state.subLastCheckIdx, idx);
          for (let i = lo; i <= hi; i++) {
            if (targetChecked) state.checkedWids.add(visWids[i]);
            else state.checkedWids.delete(visWids[i]);
          }
        } else {
          if (state.checkedWids.has(wid)) state.checkedWids.delete(wid);
          else state.checkedWids.add(wid);
        }
        if (idx >= 0) state.subLastCheckIdx = idx;
        renderTable();
        return;
      }
      if (state.checkedWids.size === 1 && state.checkedWids.has(wid)) {
        return;
      }
      state.checkedWids = new Set([wid]);
      if (idx >= 0) state.subLastCheckIdx = idx;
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

    // Subscription Table Clickable Stat Filter Chips (clear previous checkmarks & select all matching items)
    const applySubChipFilter = (st, isTotalChip = false) => {
      const wasUnfiltered = !state.subFilterQuery.trim() && state.subFilterStatus === "all" && state.subFilterCategory === "all" && state.subFilterSource === "all";
      const prevVis = getFilteredSubItems().map((it) => String(it.wid));
      const wasAllChecked = prevVis.length > 0 && prevVis.every((w) => state.checkedWids.has(w));

      state.subFilterQuery = "";
      state.subFilterStatus = st;
      state.subFilterCategory = "all";
      state.subFilterSource = "all";
      $("inp-sub-filter").value = "";
      $("sel-filter-status").value = st;
      $("sel-filter-category").value = "all";
      $("sel-filter-source").value = "all";

      state.checkedWids.clear();
      const nowVis = getFilteredSubItems().map((it) => String(it.wid));
      if (isTotalChip) {
        if (!(wasUnfiltered && wasAllChecked)) {
          state.checkedWids = new Set(nowVis);
        }
      } else if (st !== "all") {
        state.checkedWids = new Set(nowVis);
      }
      renderTable();
    };
    $("sub-chip-total").addEventListener("click", () => {
      applySubChipFilter("all", true);
    });
    $("sub-chip-ok").addEventListener("click", () => {
      const turningOff = state.subFilterStatus === "ok" && !state.subFilterQuery.trim() && state.subFilterCategory === "all" && state.subFilterSource === "all";
      applySubChipFilter(turningOff ? "all" : "ok");
    });
    $("sub-chip-missing").addEventListener("click", () => {
      const turningOff = state.subFilterStatus === "missing" && !state.subFilterQuery.trim() && state.subFilterCategory === "all" && state.subFilterSource === "all";
      applySubChipFilter(turningOff ? "all" : "missing");
    });
    $("sub-chip-update").addEventListener("click", () => {
      const turningOff = state.subFilterStatus === "update" && !state.subFilterQuery.trim() && state.subFilterCategory === "all" && state.subFilterSource === "all";
      applySubChipFilter(turningOff ? "all" : "update");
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

    $("sub-th-chk").addEventListener("click", () => {
      if (Date.now() - lastColResizeTime < 180) return;
      const visible = getFilteredSubItems();
      if (!visible.length) return;
      const allSelected = visible.every((it) => state.checkedWids.has(String(it.wid)));
      if (allSelected) {
        visible.forEach((it) => state.checkedWids.delete(String(it.wid)));
      } else {
        visible.forEach((it) => state.checkedWids.add(String(it.wid)));
      }
      renderTable();
    });

    // Terminal controls
    $("btn-clear-log").addEventListener("click", () => {
      $("terminal-output").innerHTML = "";
      state.logProgressEls = new Map();
      updateTerminalSummary("");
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
          const openIds = ["modal-qr", "modal-sub-auth", "modal-ws-detail", "modal-report", "modal-conflicts", "modal-preset", "modal-settings", "modal-rcon-profile", "modal-rcon-local-setup", "modal-rcon-player-act"].filter(
            (id) => $(id) && $(id).classList.contains("open")
          );
          if (openIds.length) {
            openIds.sort((a, b) => (parseInt($(b).style.zIndex || "0", 10) - parseInt($(a).style.zIndex || "0", 10)));
            closeModal(openIds[0]);
          }
        }
      } else if (
        $("modal-ws-detail").classList.contains("open") &&
        state.wsDetail &&
        !["modal-lightbox", "modal-confirm", "modal-qr", "modal-sub-auth"].some((id) => $(id) && $(id).classList.contains("open")) &&
        !["INPUT", "TEXTAREA", "SELECT"].includes((document.activeElement && document.activeElement.tagName) || "")
      ) {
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
    state.serverReuseClient = Boolean(data.server_reuse_client);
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
    state.dlThreads = clampDownloadThreads(data.download_threads !== undefined ? data.download_threads : 16);
    state.cliGroupView = ccfg.group_view !== undefined ? Boolean(ccfg.group_view) : true;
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
    hydrateRconState(data.rcon_state || {});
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
    bindRconConsoleEvents();
    initResizableTable("cli-data-table");
    initResizableTable("sub-data-table");
    if (window.pywebview && window.pywebview.api) {
      initApp();
    } else {
      window.addEventListener("pywebviewready", initApp, { once: true });
    }
  });
})();
