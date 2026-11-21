/* 小鳞宝 SquaPal · 原型 v0.2 应用逻辑（单文件、file:// 可开，无 ES module）
 * 合同来源：docs/INTERACTION-DESIGN.md（28 号 IP）、docs/PATIENT-FLOW.md、
 *   docs/16/23/24/30/32/35/36 号、prompts/DSH-AGENT-PANE-INTEGRATION.md、
 *   templates/check-*.mjs 断言。全部数据来自 window.DEMO_DATA（合成示例，唯一源）。
 * AI 桥：草稿只填入、不自动发送（send:false）——34 号一键发送的回退形态，留痕 docs/DEV-REQUIREMENTS-2026-11-20.md。
 */
;(function () {
  'use strict'

  var APP = '@xyb-community/squamous-cell-skin-cancer-workbench'
  var SLUG = 'squamous-cell-skin-cancer-workbench'

  /* ================= 整页视图（32 号，内联自 assets/patterns/page-view.js，去 export 挂 window） ================= */
  ;(function (global) {
    var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
    function createPageView(options) {
      options = options || {}
      var crumbRoot = options.crumbRoot || '主页'
      var root = options.root || document.body
      var routes = new Map()
      var stack = []
      var overlay = null, panel = null, bodyEl = null, titleEl = null, crumbEl = null, backBtn = null
      var lastFocus = null, lastPointerTarget = null, savedScrollY = 0

      function lockScroll() {
        savedScrollY = window.scrollY || document.documentElement.scrollTop || 0
        document.documentElement.classList.add('pv-lock')
      }
      function unlockScroll() {
        document.documentElement.classList.remove('pv-lock')
        if (savedScrollY) { try { window.scrollTo(0, savedScrollY) } catch (e) {} }
      }
      if (typeof document !== 'undefined') {
        document.addEventListener('pointerdown', function (e) { lastPointerTarget = e.target }, true)
      }
      function define(def) { routes.set(def.key, def); return api }
      function defineAll(list) { (list || []).forEach(define); return api }

      function ensureShell() {
        if (overlay) return
        overlay = document.createElement('div')
        overlay.className = 'pv-overlay'
        overlay.hidden = true
        overlay.setAttribute('role', 'dialog')
        overlay.setAttribute('aria-modal', 'true')
        panel = document.createElement('div')
        panel.className = 'pv-panel'
        panel.tabIndex = -1
        var head = document.createElement('div')
        head.className = 'pv-head'
        var actions = document.createElement('div')
        actions.className = 'pv-head-actions'
        backBtn = document.createElement('button')
        backBtn.type = 'button'
        backBtn.className = 'pv-btn'
        backBtn.innerHTML = '← 返回'
        backBtn.addEventListener('click', function () { api.back() })
        var closeBtn = document.createElement('button')
        closeBtn.type = 'button'
        closeBtn.className = 'pv-btn pv-btn-icon'
        closeBtn.innerHTML = '✕'
        closeBtn.setAttribute('aria-label', '关闭并回到' + crumbRoot)
        closeBtn.addEventListener('click', function () { api.close() })
        actions.append(backBtn, closeBtn)
        var headTitle = document.createElement('div')
        headTitle.className = 'pv-head-title'
        crumbEl = document.createElement('span')
        crumbEl.className = 'pv-crumb'
        titleEl = document.createElement('h2')
        titleEl.className = 'pv-title'
        headTitle.append(crumbEl, titleEl)
        head.append(actions, headTitle)
        bodyEl = document.createElement('div')
        bodyEl.className = 'pv-body'
        panel.append(head, bodyEl)
        overlay.append(panel)
        root.append(overlay)
        overlay.addEventListener('keydown', onKeydown)
      }
      function open(keyOrDef, params) {
        var def = typeof keyOrDef === 'string' ? routes.get(keyOrDef) : keyOrDef
        if (!def || typeof def.render !== 'function') return null
        var top = stack[stack.length - 1]
        if (top && top.key === def.key) return top
        ensureShell()
        if (!stack.length) { lastFocus = pickTrigger(); lockScroll() }
        var entry = {
          key: def.key, title: def.title || def.key, crumb: def.crumb || def.title || def.key,
          render: def.render, params: params || {}, contentEl: document.createElement('div'), scrollTop: 0
        }
        stack.push(entry)
        bodyEl.replaceChildren(entry.contentEl)
        overlay.hidden = false
        paintHead()
        try {
          var node = def.render(entry.contentEl, api, entry.params)
          if (node && node.nodeType === 1) entry.contentEl.append(node)
        } catch (e) {
          entry.contentEl.innerHTML = '<p class="pv-note">这一页没能打开：' + String((e && e.message) || e) + '</p>'
        }
        bodyEl.scrollTop = 0
        pushHistory(entry.key)
        requestAnimationFrame(function () {
          var first = panel.querySelector(FOCUSABLE); (first || panel).focus()
        })
        return entry
      }
      function pickTrigger() {
        var active = document.activeElement
        if (active && active !== document.body && active !== document.documentElement) return active
        var p = lastPointerTarget
        if (p && p.closest) {
          var el = p.closest('button,a,[tabindex],[data-open]')
          if (el) return el
        }
        return active || null
      }
      function back() {
        if (!stack.length) return
        var depth = stack.length
        if (historyUsable()) {
          try { history.back() } catch (e) { applyDepth(depth - 1); return }
          setTimeout(function () { if (stack.length === depth) applyDepth(depth - 1) }, 250)
          return
        }
        applyDepth(depth - 1)
      }
      function close() {
        if (!stack.length) return
        var depth = stack.length
        if (historyUsable()) {
          try { history.go(-depth) } catch (e) { applyDepth(0); return }
          setTimeout(function () { if (stack.length === depth) applyDepth(0) }, 250)
          return
        }
        applyDepth(0)
      }
      function applyDepth(depth) {
        var target = Math.max(0, Math.min(depth | 0, stack.length))
        while (stack.length > target) {
          var top = stack.pop()
          if (bodyEl) top.scrollTop = bodyEl.scrollTop
        }
        if (!stack.length) { teardown(); return }
        var prev = stack[stack.length - 1]
        overlay.hidden = false
        bodyEl.replaceChildren(prev.contentEl)
        paintHead()
        bodyEl.scrollTop = prev.scrollTop || 0
        requestAnimationFrame(function () {
          var first = panel.querySelector(FOCUSABLE); (first || panel).focus()
        })
      }
      function historyUsable() { return typeof history !== 'undefined' && typeof history.pushState === 'function' }
      function teardown() {
        if (!overlay) return
        overlay.hidden = true
        bodyEl.replaceChildren()
        unlockScroll()
        try { if (lastFocus && lastFocus.focus) lastFocus.focus() } catch (e) {}
      }
      function paintHead() {
        var top = stack[stack.length - 1]
        titleEl.textContent = top.title || '未命名页'
        crumbEl.textContent = crumbRoot + ' › ' + (top.crumb || top.title)
        backBtn.hidden = false
        panel.setAttribute('aria-label', top.title || '详情')
      }
      function onKeydown(e) {
        if (e.key === 'Escape') { e.preventDefault(); api.back(); return }
        if (e.key !== 'Tab') return
        var list = Array.from(panel.querySelectorAll(FOCUSABLE)).filter(function (el) { return el.offsetParent !== null })
        if (!list.length) return
        var first = list[0], last = list[list.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
      function pushHistory(key) {
        if (!historyUsable() || syncingHistory) return
        try { history.pushState({ pv: stack.length }, '', '#page=' + encodeURIComponent(key)) } catch (e) {}
      }
      var syncingHistory = false
      function onPopState(e) {
        var depth = e.state && typeof e.state.pv === 'number' ? e.state.pv : 0
        applyDepth(depth)
      }
      window.addEventListener('popstate', onPopState)
      function openFromHash() {
        if (typeof location === 'undefined') return false
        var m = /(?:^#|&)page=([^&]+)/.exec(location.hash || '')
        if (!m) return false
        var key = decodeURIComponent(m[1])
        if (!routes.has(key)) return false
        open(key)
        return true
      }
      var api = {
        define: define, defineAll: defineAll, open: open, back: back, close: close, openFromHash: openFromHash,
        home: function () { api.close() },
        get depth() { return stack.length },
        get current() { var t = stack[stack.length - 1]; return t ? t.key : null }
      }
      return api
    }
    global.createPageView = createPageView
  })(window)

  /* ================= 工具 ================= */
  function $(sel, root) { return (root || document).querySelector(sel) }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)) }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
  }
  function fmtDate(v) { return v ? String(v) : '日期未知' }
  function toast(msg, kind) {
    var t = $('#toast')
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.append(t) }
    t.textContent = msg
    t.className = 'toast show' + (kind ? ' ' + kind : '')
    t.hidden = false
    clearTimeout(toast._t)
    toast._t = setTimeout(function () { t.className = 'toast'; }, 3200)
  }

  /* ================= API 层（双通道；无 API 返回 null 走演示分支） ================= */
  function apiBase() {
    /* 语义：SCC_API_BASE 未注入（undefined/null）= 演示态；'' = 同源 API（public 开发版由
       migrate-public BOOT_BLOCK 显式注入，宿主与 dev-server 同源）；字符串 = 指定基址。 */
    var b = window.SCC_API_BASE
    if (b === undefined || b === null) return null
    if (b === '') return ''
    return String(b).replace(/\/$/, '')
  }
  function tokenHeaders() {
    var h = { 'content-type': 'application/json' }
    if (window.SCC_API_TOKEN) h['authorization'] = 'Bearer ' + window.SCC_API_TOKEN
    return h
  }
  async function apiPost(path, body) {
    var base = apiBase()
    if (base == null) return null
    var res
    try {
      res = await fetch(base + path, { method: 'POST', headers: tokenHeaders(), body: JSON.stringify(body || {}) })
    } catch (e) { return { ok: false, detail: '网络错误：' + e.message } }
    var text = await res.text()
    var data = null
    try { data = text ? JSON.parse(text) : null } catch (e) { data = null }
    if (!res.ok) return { ok: false, status: res.status, detail: (data && data.detail) || ('HTTP ' + res.status) }
    return data || { ok: true }
  }
  async function apiGet(path) {
    var base = apiBase()
    if (base == null) return null
    var res
    try { res = await fetch(base + path, { headers: tokenHeaders() }) } catch (e) { return null }
    if (!res.ok) return null
    try { return await res.json() } catch (e) { return null }
  }

  /* ================= 状态 ================= */
  /* 风格预览选择器（按钮效果 A–F + 色调）：仅原型 demo 确认阶段显示；
     migrate-public 构建开发版时置 false 并断言产物无选择器 —— 定稿后开发版不得出现。 */
  var SHOW_STYLE_PICKER = false

  var PAGES = [
    { key: 'home', name: '看板' },
    { key: 'lesions', name: '皮损' },
    { key: 'labs', name: '化验' },
    { key: 'treatments', name: '治疗' },
    { key: 'visits', name: '就诊' },
    { key: 'reports', name: '报告' },
    { key: 'clinical', name: '临床研究' },
    { key: 'mind', name: '感受与行为' },
    { key: 'settings', name: '设置' }
  ]
  /* 全量探针覆盖表（scripts/probe-squamous-cell-skin-cancer-m2.mjs 按 leaf 扫） */
  var ROUTES = [
    'home', 'lesions', 'treatments', 'visits', 'reports', 'mind',
    'labs/cards', 'labs/chart',
    'clinical/match', 'clinical/search', 'clinical/saved',
    'settings/profiles', 'settings/datadir', 'settings/clinicaldb', 'settings/privacy', 'settings/about'
  ];
  var CLINICAL_SUBS = [
    { key: 'match', name: '基础档案与匹配' },
    { key: 'search', name: '检索' },
    { key: 'saved', name: '收藏' }
  ]
  var LABS_SUBS = [
    { key: 'cards', name: '指标卡' },
    { key: 'chart', name: '一图秀' }
  ]
  var state = {
    profileKey: 'A',
    view: 'home',
    sub: null,
    flipped: {},
    trial: { keyword: '', status: '', region: '', phase: '', loaded: false, results: null, match: null },
    dirNote: '',
    dataDir: null,
    dirDowngradeNote: '',
    fontLarge: false,
    aiPanelOpen: false,
    aiPanelWidth: 35
  }

  function DB() { return window.DEMO_DATA.getProfile(state.profileKey) }
  function META() { return window.DEMO_DATA.snapshotMeta }

  /* 私密三出口共用过滤（看板/导出/AI 上下文） */
  function visiblePrivate(list, privateKey) {
    return (list || []).filter(function (x) { return !x[privateKey || 'isPrivate'] })
  }
  function privateCount(list, privateKey) {
    return (list || []).length - visiblePrivate(list, privateKey).length
  }

  /* ================= CTCAE v5.0 对照（绝对数值界限项才启用） ================= */
  var CTCAE = {
    version: '5.0',
    sourceFile: 'assets/reference/ctcae-v5.0（随包分发，原文对照）',
    disclaimer: '分级是对照不是诊断：仅按已发布阈值对数值做区间对照，不判断病情，不构成诊疗建议；解读归医生。',
    metrics: {
      ANC: { name: '中性粒细胞绝对值', unit: '×10^9/L', g1Band: 'LLN–3.0（依赖个人参考范围下限，未取得不标）', bands: [
        { max: 0.5, grade: 4 }, { max: 1.5, grade: 3 }, { max: 3.0, grade: 2 } ] },
      WBC: { name: '白细胞', unit: '×10^9/L', g1Band: 'LLN–3.0（依赖个人参考范围下限，未取得不标）', bands: [
        { max: 1.0, grade: 4 }, { max: 2.0, grade: 3 }, { max: 3.0, grade: 2 } ] },
      HGB: { name: '血红蛋白', unit: 'g/L', g1Band: 'LLN–100（依赖个人参考范围下限，未取得不标）', bands: [
        { max: 80, grade: 3, note: '<80 g/L：输血指征级别' } ] },
      PLT: { name: '血小板', unit: '×10^9/L', g1Band: 'LLN–75（依赖个人参考范围下限，未取得不标）', bands: [
        { max: 25, grade: 4 }, { max: 50, grade: 3 }, { max: 75, grade: 2 } ] }
    }
  }
  function ctcaeGrade(metric, value) {
    var def = CTCAE.metrics[metric]
    if (!def || typeof value !== 'number') return null
    for (var i = 0; i < def.bands.length; i++) {
      if (value < def.bands[i].max) return { grade: def.bands[i].grade, band: def.bands[i] }
    }
    return null /* 不落入绝对界限 → 不标 G1，标注原因 */
  }
  function ctcaeBadge(metric, value) {
    var g = ctcaeGrade(metric, value)
    if (!g) {
      return '<span class="badge badge-none" title="' + esc(CTCAE.disclaimer) + '">未分级（高于绝对界限；G1 界限依赖个人参考范围，未取得不近似）</span>'
    }
    return '<span class="badge badge-grade" title="' + esc(CTCAE.disclaimer) + '">对照 CTCAE v' + CTCAE.version + ' · ' + g.grade + ' 级</span>' +
      '<span class="badge-note">' + esc('区间：' + g.band.note || ('<' + g.band.max)) + ' · 来源：' + esc(CTCAE.sourceFile) + '</span>'
  }

  /* ================= 一图秀（16 号） ================= */
  function seriesFor(metric, includePrivate) {
    var p = DB()
    return (p.labs || []).filter(function (l) { return l.metric === metric && typeof l.value === 'number' && (includePrivate || !l.isPrivate) })
      .map(function (l) { return { date: l.date, value: l.value, org: l.org, method: l.method, id: l.id } })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0 })
  }
  /* 可比组：同一指标按 方法+机构 分组，组间不连线（23 号/MT06） */
  function comparableSegments(series) {
    var segs = [], cur = null
    for (var i = 0; i < series.length; i++) {
      var k = (series[i].method || '') + '@' + (series[i].org || '')
      if (!cur || cur.key !== k) { cur = { key: k, points: [] }; segs.push(cur) }
      cur.points.push(series[i])
    }
    return segs
  }
  /* 一图秀（16 号 C1–C12）· 参考 breast-cancer-workbench v0.4 chartSVG 结构：
     固定画布 + 5 条网格 + 日期刻度 + Catmull-Rom 平滑 + 数据点 + 末点标签避让 + 图例 + 治疗条分层。
     保留本仓口径：每序列按「该指标全期」min/max 归一化（不可比，页内明示）；可比组之间断线。 */
  var CHART = { W: 980, H: 380, X0: 62, X1: 940, Y0: 34, Y1: 300, BAND: 318 }

  function smoothPath(coords) {
    if (!coords.length) return ''
    if (coords.length === 1) return 'M ' + coords[0].x.toFixed(1) + ' ' + coords[0].y.toFixed(1)
    return coords.reduce(function (d, p, i) {
      if (!i) return 'M ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1)
      var prev = coords[i - 1], before = coords[i - 2] || prev, after = coords[i + 1] || p
      var c1x = prev.x + (p.x - before.x) / 6, c1y = prev.y + (p.y - before.y) / 6
      var c2x = p.x - (after.x - prev.x) / 6, c2y = p.y - (after.y - prev.y) / 6
      return d + ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1)
    }, '')
  }

  /* 日期轴：所有序列共用一条真实时间轴（同一档案内的化验日期可横向比较） */
  function dateAxis(allDates) {
    var uniq = []
    allDates.forEach(function (d) { if (d && uniq.indexOf(d) < 0) uniq.push(d) })
    uniq.sort()
    if (uniq.length < 2) return { uniq: uniq, xOf: function () { return (CHART.X0 + CHART.X1) / 2 } }
    return {
      uniq: uniq,
      xOf: function (d) {
        var i = uniq.indexOf(d)
        if (i < 0) i = Math.max(0, uniq.filter(function (x) { return x < d }).length - 1)
        return CHART.X0 + (i / (uniq.length - 1)) * (CHART.X1 - CHART.X0)
      }
    }
  }

  function oneChart(container, metrics) {
    var p = DB()
    var allSeries = metrics.map(function (m) { return { metric: m, pts: seriesFor(m, true) } })
      .filter(function (s) { return s.pts.length > 0 })
    container.innerHTML = ''
    if (!allSeries.length) {
      container.innerHTML = '<div class="empty" id="chart-empty"><p>没有所选指标的数据：本档案还没有化验记录。</p><button type="button" class="btn-primary" data-action="sub" data-sub="cards" data-view="labs">去录入化验</button></div>'
      return
    }
    var allDates = []
    allSeries.forEach(function (s) { s.pts.forEach(function (pt) { allDates.push(pt.date) }) })
    var axis = dateAxis(allDates)
    var svgNS = 'http://www.w3.org/2000/svg'
    var svg = document.createElementNS(svgNS, 'svg')
    svg.setAttribute('viewBox', '0 0 ' + CHART.W + ' ' + CHART.H)
    svg.setAttribute('role', 'img')
    svg.setAttribute('class', 'chart one-chart')
    svg.setAttribute('aria-label', '多指标趋势一图秀：每条线按该指标全期最小最大归一化，不同指标不可比；日期轴为同档案化验日期')
    var mk = function (tag, attrs) {
      var el = document.createElementNS(svgNS, tag)
      Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]) })
      return el
    }
    /* ① 网格（5 条，横向） */
    for (var g = 0; g <= 4; g++) {
      var gy = CHART.Y0 + g * (CHART.Y1 - CHART.Y0) / 4
      svg.append(mk('line', { x1: CHART.X0, x2: CHART.X1, y1: gy, y2: gy, 'class': 'chart-grid' }))
    }
    /* ② 日期刻度（≤6 个，防重叠） */
    var ticks = axis.uniq
    if (ticks.length > 6) {
      var step = Math.ceil(ticks.length / 6)
      ticks = ticks.filter(function (_, i) { return i % step === 0 || i === axis.uniq.length - 1 })
    }
    ticks.forEach(function (d) {
      var x = axis.xOf(d)
      var t = mk('text', { x: x.toFixed(1), y: CHART.Y1 + 20, 'text-anchor': 'middle', 'class': 'chart-axis' })
      t.textContent = d.slice(5)
      svg.append(t)
    })
    /* ③ 序列 */
    var colorVars = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--brand)', 'var(--muted)']
    var lastLabels = []
    allSeries.forEach(function (s, idx) {
      var vals = s.pts.map(function (x) { return x.value })
      var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals)
      var color = colorVars[idx % colorVars.length]
      var yOf = function (v) {
        if (max === min) return (CHART.Y0 + CHART.Y1) / 2
        return CHART.Y1 - ((v - min) / (max - min)) * (CHART.Y1 - CHART.Y0)
      }
      /* 可比组（方法+机构）分段：组间不连线 */
      var segs = comparableSegments(s.pts)
      segs.forEach(function (seg) {
        if (seg.points.length === 1) {
          var cx = axis.xOf(seg.points[0].date)
          var c = mk('circle', { cx: cx.toFixed(1), cy: yOf(seg.points[0].value).toFixed(1), r: 4.5, fill: color, 'data-point-id': seg.points[0].id, 'data-metric': s.metric, tabindex: '0', 'class': 'chart-dot' })
          var ct = mk('title'); ct.textContent = s.metric + ' ' + seg.points[0].value + ' ' + (seg.points[0].unit || '') + ' · ' + seg.points[0].date
          c.append(ct)
          svg.append(c)
          return
        }
        var coords = seg.points.map(function (pt) { return { x: axis.xOf(pt.date), y: yOf(pt.value) } })
        var path = mk('path', { d: smoothPath(coords), fill: 'none', stroke: color, 'stroke-width': '2', 'class': 'chart-line', 'data-metric': s.metric, 'data-seg': seg.key })
        svg.append(path)
        seg.points.forEach(function (pt, j) {
          var dot = mk('circle', { cx: coords[j].x.toFixed(1), cy: coords[j].y.toFixed(1), r: 3, fill: color, 'data-point-id': pt.id, 'data-metric': s.metric, tabindex: '0', 'class': 'chart-dot' })
          var tt = mk('title'); tt.textContent = s.metric + ' ' + pt.value + ' ' + (pt.unit || '') + ' · ' + pt.date + ' · ' + (pt.org || '')
          dot.append(tt)
          svg.append(dot)
        })
      })
      var last = s.pts[s.pts.length - 1]
      lastLabels.push({ x: axis.xOf(last.date), y: yOf(last.value), text: s.metric + ' ' + last.value, color: color })
    })
    /* ④ 末点标签：按 y 排序错开（仅末点，C5） */
    lastLabels.sort(function (a, b) { return a.y - b.y })
    var prevY = -999
    lastLabels.forEach(function (l) {
      var ly = Math.max(l.y, prevY + 13)
      prevY = ly
      var t = mk('text', { x: Math.min(l.x + 8, CHART.X1 - 4), y: (ly + 3.5).toFixed(1), 'class': 'chart-label', fill: l.color })
      t.textContent = l.text
      svg.append(t)
    })
    /* ⑤ 图例（右上，横向） */
    allSeries.forEach(function (s, i) {
      var lx = CHART.X0 + i * 108
      svg.append(mk('rect', { x: lx, y: 8, width: 10, height: 10, rx: 2, fill: colorVars[i % colorVars.length] }))
      var lt = mk('text', { x: lx + 15, y: 17, 'class': 'chart-legend', fill: 'var(--ink)' })
      lt.textContent = s.metric
      svg.append(lt)
    })
    /* ⑥ 治疗条：独立底部条带（与数据分层，C4） */
    var treats = (p.treatments || []).filter(function (t) { return t.startDate })
    if (treats.length) {
      var bandLabel = mk('text', { x: CHART.X0, y: CHART.BAND + 11, 'class': 'chart-axis' })
      bandLabel.textContent = '治疗'
      svg.append(bandLabel)
      /* 治疗条分层（每条一个 lane）；完全落在记录轴之外（早于首条化验）的治疗不压缩数据轴，
         改为左边缘标记并在 title 里给全日期——不虚构位置、也不让数据挤成一条细线。 */
      var axMin = axis.uniq[0], axMax = axis.uniq[axis.uniq.length - 1]
      var lanes = []
      var offAxis = []
      treats.forEach(function (t, i) {
        var tEnd = t.endDate || axMax
        if (tEnd < axMin) { offAxis.push(t); return }
        var s2 = t.startDate < axMin ? axMin : t.startDate
        var e2 = tEnd > axMax ? axMax : tEnd
        var lo = axis.xOf(s2), hi = axis.xOf(e2)
        if (hi <= lo) hi = lo + 6
        var lane = 0
        while (lanes[lane] !== undefined && lanes[lane] > lo) lane++
        lanes[lane] = hi
        var ty = CHART.BAND + lane * 13
        var r = mk('rect', { x: lo.toFixed(1), y: ty, width: Math.max(6, hi - lo).toFixed(1), height: 9, rx: 4.5, 'class': 'treatment-bar', 'data-treatment': t.id })
        var tt = mk('title')
        tt.textContent = t.name + '（' + t.startDate + (t.endDate ? ' – ' + t.endDate : ' – 进行中') + '）' + (t.startDate < axMin ? ' · 起点早于本图记录轴' : '')
        r.append(tt)
        svg.append(r)
      })
      if (offAxis.length) {
        var mark = mk('path', { d: 'M ' + CHART.X0 + ' ' + (CHART.BAND + 2) + ' l 5 4.5 -5 4.5 -5 -4.5 Z', 'class': 'treatment-offaxis', 'data-offaxis': String(offAxis.length) })
        var mt = mk('title')
        mt.textContent = '早于本图记录轴的治疗 ' + offAxis.length + ' 次：' + offAxis.map(function (t) { return t.name + '（' + t.startDate + '）' }).join('；')
        mark.append(mt)
        svg.append(mark)
      }
    }
    container.append(svg)
    /* ⑦ 点数据点 → 打开原始来源（MT09；不冒泡翻卡） */
    svg.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-point-id]') : null
      if (!el) return
      e.stopPropagation()
      var id = el.getAttribute('data-point-id')
      var lab = (p.labs || []).find(function (l) { return l.id === id })
      if (lab) openLabSource(lab)
    })
  }
  function openLabSource(lab) {
    pv.open({
      key: 'lab-source-' + lab.id,
      title: '化验来源：' + lab.metric,
      crumb: '化验来源',
      render: function (body) {
        body.innerHTML =
          '<h3>' + esc(CTCAE.metrics[lab.metric] ? CTCAE.metrics[lab.metric].name : lab.metric) + '</h3>' +
          '<dl class="fact-list">' +
          '<dt>值</dt><dd>' + esc(lab.value) + ' ' + esc(lab.unit || '') + '</dd>' +
          '<dt>日期</dt><dd>' + esc(fmtDate(lab.date)) + '</dd>' +
          '<dt>方法</dt><dd>' + esc(lab.method || '未记录') + '</dd>' +
          '<dt>机构</dt><dd>' + esc(lab.org || '未记录') + '</dd>' +
          '<dt>参考范围</dt><dd>' + esc(lab.refText || '未取得') + '</dd>' +
          '<dt>来源</dt><dd>' + esc(lab.note || '化验单录入（合成示例）') + '</dd>' +
          '</dl>' +
          '<p class="muted">不同方法/机构的结果不合并、不连线、不算差值。</p>'
      }
    })
  }

  /* ================= 指标卡（24 号：真 3D 翻转、固定高度） ================= */
  function metricCardHTML(lab, metricName) {
    var flipped = !!state.flipped[lab.id]
    return '<div class="mcard-wrap"><div class="mcard' + (flipped ? ' flipped' : '') + '" data-card-id="' + esc(lab.id) + '">' +
      '<button type="button" class="mcard-face mcard-front" data-action="flip-card" data-card="' + esc(lab.id) + '" aria-pressed="' + flipped + '" aria-label="' + esc(metricName + ' ' + lab.value + ' ' + (lab.unit || '')) + '，点按翻面看趋势">' +
      '<span class="mcard-cat">' + esc(groupNameFor(lab.metric)) + '</span>' +
      '<span class="mcard-name">' + esc(metricName) + '</span>' +
      '<span class="mcard-value">' + esc(lab.value) + '<small>' + esc(lab.unit || '') + '</small></span>' +
      '<span class="mcard-meta">' + esc(fmtDate(lab.date)) + ' · ' + esc(lab.org || '机构未记录') + ' · ' + esc(lab.method || '方法未记录') + (lab.isPrivate ? ' · <span class="pill pill-private">私密</span>' : '') + '</span>' +
      '<span class="mcard-source">来源：化验单录入（合成示例） · 仅回顾，不解读</span>' +
      '</button>' +
      '<div class="mcard-face mcard-back"' + (flipped ? '' : ' inert aria-hidden="true"') + '>' +
      '<div class="mcard-trend" data-trend-for="' + esc(lab.id) + '"></div>' +
      '</div></div></div>'
  }
  function groupNameFor(metric) {
    var p = DB()
    var g = (p.labGroups || []).find(function (x) { return (x.metrics || []).indexOf(metric) >= 0 })
    return g ? g.name : '其他'
  }
  function drawMiniTrend(el, metric) {
    var W = 220, H = 70
    var pts = seriesFor(metric)
    var svgNS = 'http://www.w3.org/2000/svg'
    var svg = document.createElementNS(svgNS, 'svg')
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H)
    svg.setAttribute('class', 'chart mini-chart')
    svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', metric + ' 趋势（' + pts.length + ' 个点）')
    if (!pts.length) { el.innerHTML = '<p class="muted">还没有可比数据</p>'; return }
    el.innerHTML = ''; el.append(svg)
    var vals = pts.map(function (p) { return p.value })
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals)
    var segs = comparableSegments(pts)
    segs.forEach(function (seg) {
      if (seg.points.length === 1) {
        var c = document.createElementNS(svgNS, 'circle')
        c.setAttribute('cx', W / 2); c.setAttribute('cy', H / 2); c.setAttribute('r', 4)
        svg.append(c)
        return
      }
      var d = ''
      seg.points.forEach(function (p2, j) {
        var x = 10 + (j / (seg.points.length - 1)) * (W - 20)
        var y = max === min ? H / 2 : 8 + (H - 16) * (1 - (p2.value - min) / (max - min))
        d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' '
      })
      var path = document.createElementNS(svgNS, 'path')
      path.setAttribute('d', d.trim())
      path.setAttribute('fill', 'none')
      path.setAttribute('stroke', 'var(--accent)')
      path.setAttribute('stroke-width', '2')
      svg.append(path)
    })
    var last = pts[pts.length - 1]
    var t = document.createElementNS(svgNS, 'text')
    t.setAttribute('x', W - 8); t.setAttribute('y', 12)
    t.setAttribute('text-anchor', 'end')
    t.textContent = last.value
    svg.append(t)
  }

  /* ================= 渲染 ================= */
  function renderNav() {
    var nav = $('#nav')
    nav.innerHTML = PAGES.map(function (p) {
      return '<a href="#view=' + esc(p.key) + '" class="nav-item' + (state.view === p.key ? ' active' : '') + '"' +
        (state.view === p.key ? ' aria-current="page"' : '') + ' data-action="nav" data-view="' + esc(p.key) + '">' + esc(p.name) + '</a>'
    }).join('')
  }
  function setTopbar() {
    var p = DB()
    $('#breadcrumb').textContent = PAGES.find(function (x) { return x.key === state.view }).name
    $('#topbar-status').textContent = '当前档案：' + p.name + ' · ' + (apiBase() != null ? '本机数据库已连接' : '原型演示态：记录仅本页会话内生效')
    $('#profile-name').textContent = p.name
    $('#profile-avatar').textContent = state.profileKey
    $('#profile-demo').textContent = p.isDemo ? '演示' : '自建'
    $('#store-state').textContent = state.dataDir ? state.dataDir.replace(/^\/Users\/[^/]+/, '~').slice(0, 26) : '未选择'
    $('#ver-chip').textContent = 'v0.2'
  }
  function render() {
    renderNav(); setTopbar()
    var root = $('#view-root')
    var v = state.view
    if (v === 'home') root.innerHTML = viewHome()
    else if (v === 'lesions') root.innerHTML = viewLesions()
    else if (v === 'labs') root.innerHTML = viewLabs()
    else if (v === 'treatments') root.innerHTML = viewTreatments()
    else if (v === 'visits') root.innerHTML = viewVisits()
    else if (v === 'reports') root.innerHTML = viewReports()
    else if (v === 'clinical') root.innerHTML = viewClinical()
    else if (v === 'mind') root.innerHTML = viewMind()
    else if (v === 'settings') root.innerHTML = viewSettings()
    else root.innerHTML = viewHome()
    afterRender()
  }
  function subTabs(subs, current, viewKey) {
    return '<div class="subtabs" role="tablist">' + subs.map(function (s) {
      return '<button type="button" role="tab" aria-selected="' + (current === s.key) + '" class="subtab' + (current === s.key ? ' active' : '') +
        '" data-action="sub" data-sub="' + esc(s.key) + '" data-view="' + esc(viewKey) + '">' + esc(s.name) + '</button>'
    }).join('') + '</div>'
  }
  function aiBtn(context) {
    return '<button type="button" class="btn-ghost btn-ai-discuss" data-action="ai-discuss" data-context="' + esc(context) + '">和 AI 讨论这一页</button>'
  }
  function emptyCTA(text, action, label) {
    return '<div class="empty"><p>' + esc(text) + '</p><button type="button" class="btn-primary" data-action="' + esc(action) + '">' + esc(label) + '</button></div>'
  }

  /* ---------- 看板 ---------- */
  function viewHome() {
    var p = DB()
    var labs = visiblePrivate(p.labs || '')
    var feelings = p.mind.feelings || []
    var behaviors = p.mind.behaviors || []
    var pv2 = privateCount(feelings)
    var latest = {}
    labs.forEach(function (l) {
      if (typeof l.value !== 'number') return
      if (!latest[l.metric] || l.date > latest[l.metric].date) latest[l.metric] = l
    })
    var latestRows = Object.keys(latest).sort().map(function (m) {
      var l = latest[m]
      return '<tr><td>' + esc(CTCAE.metrics[m] ? CTCAE.metrics[m].name : m) + '</td><td class="num">' + esc(l.value) + ' ' + esc(l.unit || '') + '</td><td>' + esc(fmtDate(l.date)) + '</td><td>' + esc(l.org || '未记录') + '</td><td>' + (CTCAE.metrics[m] ? ctcaeBadge(m, l.value) : '<span class="badge badge-none">无国际分级口径（不近似）</span>') + '</td></tr>'
    }).join('')
    var reports = (p.reports || []).slice(0, 3).map(function (r) {
      return '<tr><td>' + esc(r.name) + '</td><td>' + esc(fmtDate(r.date)) + '</td><td>' + esc(r.org || '未记录') + '</td><td>' + (r.hasOriginal ? '有原件' : '无原件（' + esc(r.note || '据口述登记') + '）') + '</td></tr>'
    }).join('')
    return '<section class="hero card"><h1>病情速览</h1>' +
      '<p class="hero-diagnosis">' + esc(p.summary.diagnosisText) + '</p>' +
      '<dl class="fact-list hero-facts"><div><dt>确诊日期</dt><dd>' + esc(fmtDate(p.summary.confirmedOn)) + '</dd></div>' +
      '<div><dt>最近就诊</dt><dd>' + esc(fmtDate(p.summary.lastVisit)) + '</dd></div>' +
      '<div><dt>下次复查计划</dt><dd>' + esc(p.summary.nextVisitPlan || '待确认') + '</dd></div></dl>' +
      '<div class="hero-actions" data-variant="paper"><button type="button" class="btn-secondary primer-entry" data-primer-open aria-haspopup="dialog" aria-controls="disease-primer">疾病概要（定义 · 指南 · 全景 · 趋势）</button>' +
      '<button type="button" class="btn-secondary" data-open="labs">化验记录整页</button>' +
      '<button type="button" class="btn-secondary" data-open="chart">一图秀整页</button>' +
      aiBtn('看板') + '</div>' +
(SHOW_STYLE_PICKER ? '<div class="style-picker" data-style-picker aria-label="风格预览（原型演示控件）"><span class="sp-label">按钮效果：</span>' +
      [['A','paper','暖纸'],['B','outline','白瓷'],['C','keycap','键帽'],['D','jelly','果冻'],['E','brush','手绘'],['F','sticker','贴纸']].map(function (o) {
        return '<button type="button" class="sp-chip" data-variant-btn="' + o[1] + '" aria-pressed="' + (o[1] === 'keycap' ? 'true' : 'false') + '">' + o[0] + ' ' + o[2] + '</button>'
      }).join('') +
      '<span class="sp-sep" aria-hidden="true"></span><span class="sp-label">色调：</span>' +
      [['','暖纸'],['mint','淡绿'],['rose','淡粉'],['lilac','淡紫']].map(function (o) {
        return '<button type="button" class="sp-chip" data-tone-btn="' + o[0] + '" aria-pressed="' + (o[0] === '' ? 'true' : 'false') + '">' + o[1] + '</button>'
      }).join('') +
      '<span class="muted">点选即时预览（原型演示控件，正式版固化所选风格）</span></div>' : '') +
      '<p class="demo-note">' + esc(p.demoNote || '合成示例') + ' · 数据为合成示例，未连接宿主</p></section>' +
      '<section class="paired"><div class="card"><h2>表达面（感受与行为）' + (pv2 ? ' <span class="muted">共 ' + (feelings.length + behaviors.length) + ' 条中私密 ' + pv2 + ' 条，已按默认出口排除</span>' : '') + '</h2>' +
      (feelings.filter(function (f) { return !f.isPrivate }).slice(-2).map(function (f) { return '<p class="feel">“' + esc(f.mood || '') + '” · ' + esc(fmtDate(f.date)) + ' · ' + esc(f.detail || '') + '</p>' }).join('') || '<p class="muted">暂无公开的感受记录</p>') +
      (visiblePrivate(behaviors).slice(-2).map(function (b) { return '<p class="feel">' + esc(b.tag || '') + ' · ' + esc(fmtDate(b.date)) + ' · ' + esc(b.detail || '') + '</p>' }).join('')) +
      '<p class="muted">两列并置仅呈现事实，不写因果、不写处置。</p></div>' +
      '<div class="card"><h2>指标面（最近化验）</h2>' +
      (latestRows ? '<div class="table-wrap"><table><thead><tr><th>指标</th><th>最近值</th><th>日期</th><th>机构</th><th>分级对照</th></tr></thead><tbody>' + latestRows + '</tbody></table></div>' : emptyCTA('还没有化验记录', 'nav-labs', '去化验页添加')) +
      '</div></section>' +
      '<section class="card"><h2>最近报告</h2>' +
      (reports ? '<div class="table-wrap"><table><thead><tr><th>报告</th><th>日期</th><th>机构</th><th>原件状态</th></tr></thead><tbody>' + reports + '</tbody></table></div>' : emptyCTA('还没有登记报告', 'nav-reports', '去报告页登记')) +
      '<div class="row" style="margin-top:8px"><button type="button" class="btn-secondary" data-open="pathology">查看病理报告整页</button><span class="muted">整页视图：返回与关闭是两个入口，Esc 只退一层。</span></div>' +
      '</section>'
  }

  /* ---------- 皮损 ---------- */
  function viewLesions() {
    var p = DB()
    var list = p.lesions || []
    var cards = list.map(function (l) {
      var flags = (l.riskFlags || []).map(function (f) {
        var mark = f.status === 'yes' ? '是' : f.status === 'no' ? '否' : '待确认'
        return '<li class="flag flag-' + esc(f.status) + '">' + esc(f.label) + '：<b>' + esc(mark) + '</b> <span class="muted">（' + esc(f.source || '未记录来源') + '）</span></li>'
      }).join('')
      return '<div class="card lesion-card"><h3>' + esc(l.site) + '</h3>' +
        '<dl class="fact-list"><div><dt>大小（自述）</dt><dd>' + esc(l.diameterText || '未测量') + '</dd></div>' +
        '<div><dt>术式</dt><dd>' + esc(l.procedure || '未手术') + '</dd></div>' +
        '<div><dt>手术日期</dt><dd>' + esc(fmtDate(l.procedureDate)) + '</dd></div>' +
        '<div><dt>病理摘要</dt><dd>' + esc(l.pathologySummary || '待确认') + '</dd></div></dl>' +
        '<ul class="flag-list">' + flags + '</ul>' +
        '<p class="muted">高危特征为「待确认/已确认」二态记录，本台不做风险判定。</p>' +
        '<div class="row"><button type="button" class="btn-secondary" data-action="lesion-detail" data-id="' + esc(l.id) + '">查看整页详情</button>' + aiBtn('皮损 ' + l.site) + '</div></div>'
    }).join('')
    return '<h1>皮损档案</h1><p class="muted">每个部位一条档案记录；高危特征逐项标记「已确认/待确认」，不做自动分级。</p>' +
      (cards || emptyCTA('还没有皮损记录', 'form-lesion', '＋ 记录第一个皮损')) +
      '<details class="form-fold" id="form-lesion-fold"><summary>＋ 记录皮损</summary>' + lesionFormHTML() + '</details>'
  }
  function lesionFormHTML() {
    return '<form class="rec-form" data-form="lesion"><div class="field"><label for="lf-site">部位</label><select id="lf-site" name="site"><option>头面部</option><option>耳部</option><option>鼻部</option><option>颊部</option><option>手背/前臂</option><option>躯干</option><option>下肢</option><option>唇部</option><option>其他部位</option></select></div>' +
      '<div class="field"><label for="lf-size">大小（自述，可留空）</label><input id="lf-size" name="diameterText" type="text" inputmode="decimal" placeholder="如 1.2 cm"></div>' +
      '<div class="field"><label for="lf-proc">术式</label><select id="lf-proc" name="procedure"><option>未手术（随访观察）</option><option>广泛切除术</option><option>Mohs 显微外科手术</option><option>活检</option><option>其他</option></select></div>' +
      '<div class="field"><label for="lf-date">日期</label><input id="lf-date" name="procedureDate" type="date"></div>' +
      '<div class="field"><label for="lf-path">病理摘要（医生原话，可留空）</label><textarea id="lf-path" name="pathologySummary" rows="2" maxlength="200"></textarea></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">保存</button><button type="submit" class="btn-ghost" data-close>保存并关闭</button><button type="reset" class="btn-ghost">清空</button></div>' +
      '<p class="muted">表单 ≤6 字段；保存后更正=新增版本，不做物理删除。</p></form>'
  }

  /* ---------- 化验 ---------- */
  function viewLabs() {
    var sub = state.sub || 'cards'
    var p = DB()
    var head = '<h1>化验与指标</h1>' + subTabs(LABS_SUBS, sub, 'labs')
    if (sub === 'chart') {
      var metrics = (p.labGroups || []).flatMap(function (g) { return g.metrics || [] })
      var present = metrics.filter(function (m) { return seriesFor(m).length > 0 })
      var metricsToPlot = present.length ? present : metrics.slice(0, 2)
      return head + '<p class="muted">每条线按<b>该指标全期</b>最小/最大归一化，不同指标不可比；单点不连线；可比组（方法+机构）之间断开。</p>' +
        '<div class="card chart-box" id="one-chart-box"></div>' +
        '<p class="muted">治疗条与数据分层：底部灰条为治疗时间（悬停看名称），不与数据曲线混画。</p>' + aiBtn('一图秀')
    }
    /* cards */
    var groups = p.labGroups || []
    var sections = groups.map(function (g) {
      var cards = (g.metrics || []).map(function (m) {
        var pts = seriesFor(m, true)
        var latest = pts.length ? pts[pts.length - 1] : null
        if (!latest) return ''
        return metricCardHTML({ id: m + '-' + latest.id, date: latest.date, value: latest.value, unit: latest.unit, org: latest.org, method: latest.method, metric: m, isPrivate: latest.isPrivate, _latestId: latest.id }, CTCAE.metrics[m] ? CTCAE.metrics[m].name : m)
      }).filter(Boolean).join('')
      return '<section class="metric-group"><h2 class="section-title">' + esc(g.name) + '</h2><div class="mgrid">' + (cards || '<p class="muted">本组暂无记录</p>') + '</div></section>'
    }).join('')
    return head + sections +
      '<details class="form-fold"><summary>＋ 录入化验</summary>' +
      '<form class="rec-form" data-form="lab"><div class="field"><label for="lab-metric">指标</label><select id="lab-metric" name="metric"><option value="ANC">中性粒细胞绝对值</option><option value="WBC">白细胞</option><option value="HGB">血红蛋白</option><option value="PLT">血小板</option><option value="ALT">ALT</option><option value="CRE">肌酐</option><option value="TSH">TSH</option></select></div>' +
      '<div class="field"><label for="lab-value">数值</label><input id="lab-value" name="value" type="number" step="any" inputmode="decimal" required></div>' +
      '<div class="field"><label for="lab-unit">单位</label><select id="lab-unit" name="unit"><option>×10^9/L</option><option>g/L</option><option>U/L</option><option>µmol/L</option><option>mIU/L</option></select></div>' +
      '<div class="field"><label for="lab-date">日期</label><input id="lab-date" name="date" type="date" required></div>' +
      '<div class="field"><label for="lab-org">机构</label><input id="lab-org" name="org" type="text" placeholder="如 市一院"></div>' +
      '<div class="field"><label for="lab-method">方法</label><input id="lab-method" name="method" type="text" placeholder="如 化学发光"></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">保存</button><button type="submit" class="btn-ghost" data-close>保存并关闭</button></div>' +
      '<p class="muted">方法/机构变化会拆可比组：不合并、不连线、不算差值。</p></form></details>'
  }

  /* ---------- 治疗（32 号折叠卡） ---------- */
  function viewTreatments() {
    var p = DB()
    var list = (p.treatments || []).slice().reverse()
    var folds = list.map(function (t) {
      var dates = t.startDate + (t.endDate ? ' – ' + t.endDate : ' – 进行中')
      return '<details class="phase-fold"><summary><b>' + esc(t.type) + '</b> · ' + esc(t.name || '') + ' <span class="muted">(' + esc(dates) + ')</span></summary>' +
        '<dl class="fact-list"><div><dt>部位</dt><dd>' + esc(t.site || '未记录') + '</dd></div>' +
        '<div><dt>详情</dt><dd>' + esc(t.detail || '—') + '</dd></div>' +
        '<div><dt>来源</dt><dd>' + esc(t.source || '未记录') + '</dd></div>' +
        '<div><dt>私密状态</dt><dd>' + (t.isPrivate ? '私密' : '公开') + '</dd></div></dl>' +
        '<p class="muted">一条治疗一个折叠单元；不套用治疗线序/分期语义。</p></details>'
    }).join('')
    return '<h1>治疗记录</h1>' + (folds || emptyCTA('还没有治疗记录', 'form-treatment', '＋ 记录一次治疗')) +
      '<details class="form-fold" id="form-treatment-fold"><summary>＋ 记录治疗</summary>' +
      '<form class="rec-form" data-form="treatment"><div class="field"><label for="tr-type">类型</label><select id="tr-type" name="type"><option>手术</option><option>放疗</option><option>免疫治疗</option><option>其他</option></select></div>' +
      '<div class="field"><label for="tr-name">名称/方案</label><input id="tr-name" name="name" type="text" placeholder="医生原话"></div>' +
      '<div class="field"><label for="tr-start">开始日期</label><input id="tr-start" name="startDate" type="date" required></div>' +
      '<div class="field"><label for="tr-end">结束日期（进行中留空）</label><input id="tr-end" name="endDate" type="date"></div>' +
      '<div class="field"><label for="tr-detail">一句话详情</label><textarea id="tr-detail" name="detail" rows="2" maxlength="200"></textarea></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">保存</button><button type="submit" class="btn-ghost" data-close>保存并关闭</button></div></form></details>' +
      '<p class="print-note">打印时折叠卡全部展开（print 样式）。</p>'
  }

  /* ---------- 就诊 ---------- */
  function viewVisits() {
    var p = DB()
    var list = (p.hospitals || []).slice().reverse()
    var rows = list.map(function (h) {
      return '<li class="visit-item"><span class="visit-date">' + esc(fmtDate(h.date)) + '</span><div><b>' + esc(h.dept || '科室未记录') + '</b>' + (h.doctor ? ' · ' + esc(h.doctor) : '') + '<p>' + esc(h.summary || '—') + '</p></div></li>'
    }).join('')
    return '<h1>就诊与回顾</h1><ol class="visit-list">' + (rows || '') + '</ol>' +
      (list.length ? '' : emptyCTA('还没有就诊记录', 'form-visit', '＋ 记录一次就诊')) +
      '<details class="form-fold" id="form-visit-fold"><summary>＋ 记录就诊</summary>' +
      '<form class="rec-form" data-form="hospital"><div class="field"><label for="vs-date">日期</label><input id="vs-date" name="date" type="date" required></div>' +
      '<div class="field"><label for="vs-dept">科室</label><input id="vs-dept" name="dept" type="text"></div>' +
      '<div class="field"><label for="vs-doctor">医生（可留空）</label><input id="vs-doctor" name="doctor" type="text"></div>' +
      '<div class="field"><label for="vs-sum">一句话小结</label><textarea id="vs-sum" name="summary" rows="2" maxlength="200"></textarea></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">保存</button><button type="submit" class="btn-ghost" data-close>保存并关闭</button></div></form></details>' +
      '<section class="card"><h2>就诊准备（S4）</h2>' + questionsBlock() + '</section>'
  }
  function questionsBlock() {
    var p = DB()
    var qs = p.questions || []
    var items = qs.map(function (q) {
      return '<li class="q-item"><label><input type="checkbox" data-action="toggle-question" data-id="' + esc(q.id) + '"' + (q.asked ? ' checked' : '') + '> <span class="' + (q.asked ? 'asked' : '') + '">' + esc(q.text) + '</span></label><span class="muted">' + esc(fmtDate(q.createdOn)) + '</span></li>'
    }).join('')
    return '<ul class="q-list">' + (items || '<li class="muted">还没有问题，添加一条吧</li>') + '</ul>' +
      '<form class="rec-form q-form" data-form="question"><div class="field"><label for="q-text">要问医生的问题</label><input id="q-text" name="text" type="text" maxlength="120" required></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">加入清单</button></div></form>' +
      '<button type="button" class="btn-secondary" data-action="export-questions">导出问题清单（.txt）</button>'
  }

  /* ---------- 报告 ---------- */
  function viewReports() {
    var p = DB()
    var rows = (p.reports || []).map(function (r) {
      return '<tr><td>' + esc(r.name) + '</td><td>' + esc(fmtDate(r.date)) + '</td><td>' + esc(r.org || '未记录') + '</td><td>' + (r.hasOriginal ? '有原件' : '无原件 · ' + esc(r.note || '')) + '</td></tr>'
    }).join('')
    var docs = (p.docs || []).map(function (d) {
      return '<li>' + esc(d.name) + ' · ' + esc(fmtDate(d.date)) + ' · ' + esc(d.note || '') + '</li>'
    }).join('')
    return '<h1>报告与文件</h1><div class="table-wrap"><table><thead><tr><th>报告</th><th>日期</th><th>机构</th><th>原件状态</th></tr></thead><tbody>' + (rows || '') + '</tbody></table></div>' +
      (rows ? '' : emptyCTA('还没有登记报告', 'form-report', '＋ 登记报告')) +
      '<h2>本地文件登记</h2><ul class="doc-list">' + (docs || '<li class="muted">没有登记的文件</li>') + '</ul>' +
      '<details class="form-fold" id="form-report-fold"><summary>＋ 登记报告/文件</summary>' +
      '<form class="rec-form" data-form="report"><div class="field"><label for="rp-name">报告名</label><input id="rp-name" name="name" type="text" required></div>' +
      '<div class="field"><label for="rp-date">日期</label><input id="rp-date" name="date" type="date" required></div>' +
      '<div class="field"><label for="rp-org">机构</label><input id="rp-org" name="org" type="text"></div>' +
      '<div class="field"><label for="rp-note">备注（无原件写明）</label><input id="rp-note" name="note" type="text"></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">保存</button><button type="submit" class="btn-ghost" data-close>保存并关闭</button></div>' +
      '<p class="muted">本形态只做登记，不做报告解析（MinerU 未接入：DEV-REQUIREMENTS D-6）。</p></form></details>'
  }

  /* ---------- 临床研究（35 号四段·三子页） ---------- */
  function viewClinical() {
    var sub = state.sub || 'match'
    var head = '<h1>临床研究</h1><div class="trial-pipeline-note">四段链路：建档（只参与已确认字段）→ 检索（按条件排，不掺分）→ 匹配（符合÷已对照，待确认按 0 计）→ 呈现/收藏（saved_trial，拒收零副作用）。</div>' + subTabs(CLINICAL_SUBS, sub, 'clinical')
    if (sub === 'search') return head + trialSearchHTML()
    if (sub === 'saved') return head + trialSavedHTML()
    return head + trialMatchHTML()
  }
  function trialPool() {
    var dd = window.DEMO_DATA
    if (Array.isArray(dd.trialPool) && dd.trialPool.length) return dd.trialPool
    return dd.allTrials(state.profileKey)
  }
  function trialPoolHeadLine() {
    var meta = META()
    var pool = trialPool()
    return '已载 ' + pool.length + ' 条（含 ' + pool.filter(function (t) { return t.fictional }).length + ' 条虚构示例）/ 快照 ' + (meta.loaded || 0) + ' 条 · 相关 ' + (meta.relevant || 0) + ' 条 · 快照日期 ' + esc(meta.snapshotDate) + ' —— 不是全库扫描；相关条数是检索词命中统计，相关 0 不代表「没有研究」，通道召回有限。'
  }
  function trialMatchHTML() {
    var p = DB()
    var facts = p.facts || []
    var factRows = facts.map(function (f) {
      return '<li class="fact ' + esc(f.status) + '"><b>' + esc(f.label) + '</b>：' + (f.value ? esc(f.value) : '<span class="muted">（未填）</span>') +
        ' <span class="pill pill-' + esc(f.status) + '">' + (f.status === 'confirmed' ? '已确认' : '待确认') + '</span></li>'
    }).join('')
    var pool = trialPool()
    var res = window.CSCCTrialMatch.matchAll(pool, facts)
    var bandOrder = ['matched', 'partial', 'needInfo', 'hard']
    var cards = res.results.map(function (r) {
      var t = pool.find(function (x) { return x.trialKey === r.trialKey })
      var evidence = r.checks.slice().sort(function (a, b) { /* ✕ 与 ? 排前 */
        var w = function (s) { return s === '✕' ? 0 : s === '?' ? 1 : 2 }
        return w(a.state) - w(b.state)
      }).map(function (c) {
        return '<li class="ev ev-' + c.state + '"><b>' + esc(c.criterion) + '</b>（' + esc(c.category) + '）：' + esc(c.record) + ' · ' + esc(c.require) + ' <span class="ev-mark">' + c.state + '</span></li>'
      }).join('')
      var scoreBlock
      if (r.pct == null) {
        scoreBlock = '<div class="score score-none"><b>需补充信息</b><small>可对照项 ' + r.comparedCount + ' 条（&lt;2 不给百分数）</small></div>'
      } else {
        scoreBlock = '<div class="score"><b>' + r.pct + '%</b><small>登记字段符合度</small></div>'
      }
      var band = res.bands.find(function (b) { return b.key === r.band })
      return '<div class="card trial-card band-' + esc(r.band) + '">' + scoreBlock +
        '<div class="trial-info"><h3>' + esc(r.title) + '</h3>' +
        '<p class="muted">' + esc(r.studyType) + ' · ' + esc(r.phase || '—') + ' · ' + esc(r.region || '—') + ' · ' + esc(r.status || '—') + (r.fictional ? ' · 虚构示例' : '') + '</p>' +
        '<p class="denom">固定行：' + r.matchedCount + ' / ' + r.comparedCount + ' 项对得上 · ' + r.pendingCount + ' 项待确认（待确认不进分母）</p>' +
        '<p class="band-line">分层：' + esc(band.label) + '（' + esc(band.hint) + '）</p>' +
        '<ul class="ev-list">' + evidence + '</ul>' +
        '<p class="trial-disclaimer">「不是入组资格」：以上为登记字段对照，不是入组资格判断，也不代表效果；登记状态≠有效≠可入组（未核实）。快照会过期：' + esc(r.snapshotDate || META().snapshotDate) + '。</p>' +
        '<div class="row"><button type="button" class="btn-secondary" data-action="save-trial" data-key="' + esc(r.trialKey) + '" data-state="在跟">收藏（在跟）</button>' +
        '<button type="button" class="btn-ghost" data-action="save-trial" data-key="' + esc(r.trialKey) + '" data-state="准备问">收藏（准备问）</button>' +
        (t && t.fictional ? '' : '<a class="btn-ghost trial-official" href="' + esc(t && t.sourceUrl || '#') + '" target="_blank" rel="noopener" data-action="open-official" data-url="' + esc((t && t.sourceUrl) || '') + '">打开官方登记页 ↗</a>') + '</div></div></div>'
    }).join('')
    return '<div class="notice">候选池口径：' + trialPoolHeadLine() + ' 通道终态：' + META().channels.map(function (c) { return esc(c.id) + '·' + esc(c.state) }).join(' / ') + '。</div>' +
      '<section class="card"><h2>建档字段（只有「已确认」参与匹配）</h2><ul class="fact-list facts">' + factRows + '</ul></section>' +
      '<section><h2>匹配结果（' + res.stats.total + ' 条：对得上 ' + res.stats.matched + ' / 部分 ' + res.stats.partial + ' / 需补充 ' + res.stats.needInfo + ' / 硬性不符 ' + res.stats.hard + '）</h2>' +
      (cards || '<div class="empty">候选池为空——这通常说明快照尚未接入，而不是没有研究。</div>') + '</section>' + aiBtn('临床研究·匹配')
  }
  function trialSearchHTML() {
    var pool = trialPool()
    var kw = state.trial.keyword.trim().toLowerCase()
    var st = state.trial.status.trim()
    var rg = state.trial.region.trim()
    var ph = state.trial.phase.trim()
    var filtered = pool.filter(function (t) {
      if (kw && (t.title + ' ' + (t.summary || '')).toLowerCase().indexOf(kw) < 0) return false
      if (st && String(t.status || '').indexOf(st) < 0) return false
      if (rg && String(t.region || '').indexOf(rg) < 0) return false
      if (ph && String(t.phase || '').indexOf(ph) < 0) return false
      return true
    })
    /* 抽样 4 条展示（演示态） */
    var sample = filtered.slice(0, 4)
    var rows = sample.map(function (t) {
      return '<div class="card trial-search-card"><h3>' + esc(t.title) + '</h3><p class="muted">' + esc(t.studyType) + ' · ' + esc(t.phase || '—') + ' · ' + esc(t.region || '—') + ' · ' + esc(t.status || '—') + (t.fictional ? ' · <b>虚构示例</b>' : '') + '</p><p>' + esc(t.summary || '') + '</p></div>'
    }).join('')
    return '<div class="notice">候选池口径：' + trialPoolHeadLine() + '</div>' +
      '<form class="rec-form trial-search-form" data-form="trial-search"><div class="field"><label for="ts-kw">关键词</label><input id="ts-kw" name="keyword" type="search" value="' + esc(state.trial.keyword) + '" placeholder="如 免疫治疗"></div>' +
      '<div class="field"><label for="ts-status">状态</label><select id="ts-status" name="status"><option value="">不限</option><option>招募中</option><option>尚未招募</option><option>进行中</option></select></div>' +
      '<div class="field"><label for="ts-region">地区</label><select id="ts-region" name="region"><option value="">不限</option><option>华东</option><option>华南</option><option>华北</option><option>多中心</option></select></div>' +
      '<div class="field"><label for="ts-phase">阶段</label><select id="ts-phase" name="phase"><option value="">不限</option><option>I 期</option><option>II 期</option><option>III 期</option><option>不适用</option></select></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">按条件筛选</button><button type="button" class="btn-ghost" data-action="trial-search-reset">清空条件重试</button></div>' +
      '<p class="muted">本页<b>不掺分数</b>：结果只按您选的条件排列；匹配与分数在「基础档案与匹配」页。</p></form>' +
      '<h2>结果（命中 ' + filtered.length + ' / 返回 ' + sample.length + '，演示态抽样展示）</h2>' +
      (rows || '<div class="empty">没有命中的研究——<b>检索词命中才进池，不等于没有研究</b>；可清空条件重试。</div>')
  }
  function trialSavedHTML() {
    var p = DB()
    var pool = trialPool()
    var items = (p.savedTrials || []).map(function (s) {
      var t = pool.find(function (x) { return x.trialKey === s.trialKey })
      return '<li class="saved-item"><div><b>' + esc(t ? t.title : s.trialKey) + '</b><span class="muted"> · 收藏于 ' + esc(s.savedOn) + (t && t.fictional ? ' · 虚构示例' : '') + '</span>' +
        (t ? '' : '<p class="muted">快照中没有该条目的状态时间线——明写：没有，不画假进度条。</p>') + '</div>' +
        '<div class="row saved-ops"><span class="pill">' + esc(s.state) + '</span>' +
        ['在跟', '准备问', '已归档'].map(function (st) { return '<button type="button" class="btn-ghost" data-action="save-trial" data-key="' + esc(s.trialKey) + '" data-state="' + esc(st) + '">' + esc(st) + '</button>' }).join('') +
        '<button type="button" class="btn-ghost" data-action="unsave-trial" data-key="' + esc(s.trialKey) + '">取消收藏</button></div></li>'
    }).join('')
    return '<h2>收藏（saved_trial · 三态手工标记）</h2><ul class="saved-list">' + (items || '<li class="muted">还没有收藏。收藏零副作用：取消后不留痕。</li><li><button type="button" class="btn-primary" data-action="sub" data-sub="search" data-view="clinical">去检索页找研究</button></li>') + '</ul>'
  }

  /* ---------- 感受与行为 ---------- */
  function viewMind() {
    var p = DB()
    var beh = p.mind.behaviors || []
    var feel = p.mind.feelings || []
    var pc = privateCount(feel)
    var behItems = beh.slice().reverse().map(function (b) {
      return '<li><b>' + esc(b.tag || '行为') + '</b> · ' + esc(fmtDate(b.date)) + ' — ' + esc(b.detail || '') + '</li>'
    }).join('')
    var feelItems = feel.slice().reverse().map(function (f) {
      return '<li class="feel-item' + (f.isPrivate ? ' private' : '') + '"><b>' + esc(f.mood || '') + '</b> · ' + esc(fmtDate(f.date)) + ' — ' + esc(f.detail || '') +
        (f.isPrivate ? ' <span class="pill pill-private">私密</span>' : '') +
        ' <button type="button" class="btn-ghost" data-action="toggle-private-feel" data-id="' + esc(f.id) + '">' + (f.isPrivate ? '设为公开' : '设为私密') + '</button></li>'
    }).join('')
    return '<h1>感受与行为</h1><div class="paired"><div class="card"><h2>光防护与自检行为</h2><ul>' + (behItems || '<li class="muted">还没有行为记录</li>') + '</ul>' +
      '<form class="rec-form" data-form="behavior"><div class="field"><label for="bh-tag">行为</label><select id="bh-tag" name="tag"><option>防晒</option><option>皮肤自检</option><option>硬防晒（帽/衣物）</option><option>复诊</option></select></div>' +
      '<div class="field"><label for="bh-date">日期</label><input id="bh-date" name="date" type="date" required></div>' +
      '<div class="field"><label for="bh-detail">说明</label><input id="bh-detail" name="detail" type="text" maxlength="120"></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">保存</button><button type="submit" class="btn-ghost" data-close>保存并关闭</button></div></form></div>' +
      '<div class="card"><h2>感受（' + (feel.length ? feel.length + ' 条中私密 ' + pc + ' 条' : '默认私密') + '）</h2><ul>' + (feelItems || '<li class="muted">还没有感受记录</li>') + '</ul>' +
      '<form class="rec-form" data-form="feeling"><div class="field"><label for="fl-mood">心情词</label><input id="fl-mood" name="mood" type="text" maxlength="20"></div>' +
      '<div class="field"><label for="fl-detail">想说的话</label><textarea id="fl-detail" name="detail" rows="2" maxlength="200"></textarea></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">保存（默认私密）</button></div>' +
      '<p class="muted">私密记录不进入导出、AI 上下文与摘要预览（三出口同一过滤）。</p></form></div></div>' + aiBtn('感受与行为')
  }

  /* ---------- 设置 ---------- */
  function viewSettings() {
    var tabs = [
      { key: 'profiles', name: '档案' },
      { key: 'datadir', name: '资料目录' },
      { key: 'clinicaldb', name: '临床数据库' },
      { key: 'privacy', name: '隐私' },
      { key: 'about', name: '关于' }
    ]
    var cur = state.sub || 'profiles'
    var body = ''
    if (cur === 'profiles') body = '<section class="card"><h2>档案管理</h2>' + profilesListHTML() + '</section>'
    else if (cur === 'datadir') body = dataDirHTML()
    else if (cur === 'clinicaldb') body = clinicalDbHTML()
    else if (cur === 'privacy') body = privacyHTML()
    else body = '<section class="card"><h2>关于</h2><dl class="fact-list"><div><dt>工作台</dt><dd>小鳞宝 SquaPal · 皮肤鳞状细胞癌工作台（品牌占位）</dd></div><div><dt>版本</dt><dd>prototype v0.2（2026-11-20）</dd></div><div><dt>数据</dt><dd>合成示例；业务数据将落本机 config.root（DSH Desktop userData）</dd></div><div><dt>免责</dt><dd>本台只做信息整理与就诊准备，不做诊断与治疗建议</dd></div></dl></section>'
    return '<h1>设置</h1><div class="subtabs" role="tablist">' + tabs.map(function (t) {
      return '<button type="button" role="tab" aria-selected="' + (cur === t.key) + '" class="subtab' + (cur === t.key ? ' active' : '') + '" data-action="sub" data-sub="' + esc(t.key) + '" data-view="settings">' + esc(t.name) + '</button>'
    }).join('') + '</div>' + body
  }
  function profilesListHTML() {
    var dd = window.DEMO_DATA
    var rows = dd.order.map(function (k) {
      var p = dd.getProfile(k)
      return '<li class="profile-row"><button type="button" class="btn-ghost" data-action="switch-profile" data-key="' + esc(k) + '">' + esc(p.name) + '</button><span class="pill">' + (p.isDemo ? '演示（不可删）' : '自建') + '</span></li>'
    }).join('')
    return '<ul class="profile-list">' + rows + '</ul><details class="form-fold"><summary>＋ 新建我的档案</summary>' + newProfileFormHTML() + '</details>' +
      '<p class="muted">会话与草稿按档案隔离：切换档案会重置本页筛选与草稿。</p>'
  }
  function newProfileFormHTML() {
    return '<form class="rec-form" data-form="new-profile"><div class="field"><label for="np-name">档案名称</label><input id="np-name" name="name" type="text" maxlength="24" required placeholder="如 自己的名字或称呼"></div>' +
      '<div class="field"><label for="np-tag">标签（可留空）</label><input id="np-tag" name="tag" type="text" maxlength="12" placeholder="如 术后随访"></div>' +
      '<div class="form-actions"><button type="submit" class="btn-primary">创建并切换</button></div>' +
      '<p class="muted">新档案从空记录开始也能用；demo 档案带标记、不可删、不被覆盖。</p></form>'
  }
  function dataDirHTML() {
    return '<section class="card"><h2>业务数据目录</h2>' +
      '<p>当前目录：<b id="dir-echo">' + esc(state.dataDir || '默认（DSH Desktop dshHomePath）') + '</b>' + (state.dirNote ? '<span class="muted">（' + esc(state.dirNote) + '）</span>' : '') + '</p>' +
      '<button type="button" class="btn-primary" data-action="pick-dir" id="btn-pick-dir">选择目录…</button>' +
      (state.dirDowngradeNote ? '<p class="muted" id="dir-downgrade">' + esc(state.dirDowngradeNote) + '</p>' : '') +
      '<p class="muted">硬拒：本机主目录本身 / 桌面 / 下载根目录 / tmp（前端与服务端各判一遍）。选择后写入本机设置，重开 Desktop 仍在。取消不产生空目录、不留空会话。</p></section>'
  }
  function clinicalDbHTML() {
    var meta = META()
    var chans = meta.channels.map(function (c) {
      return '<li class="channel"><b>' + esc(c.id) + '</b><span class="pill pill-' + esc(c.state === 'SUCCESS' ? 'confirmed' : c.state === 'DEMO' ? 'pending' : 'hard') + '">' + esc(c.state) + '</span></li>'
    }).join('')
    return '<section class="card"><h2>临床数据库快照</h2><dl class="fact-list">' +
      '<div><dt>已载条目</dt><dd>' + esc(meta.loaded) + ' 条（相关 ' + esc(meta.relevant) + ' 条）</dd></div>' +
      '<div><dt>快照日期</dt><dd>' + esc(meta.snapshotDate) + '</dd></div>' +
      '<div><dt>来源</dt><dd>' + esc(meta.source) + '</dd></div></dl>' +
      '<h3>通道终态</h3><ul class="channel-list">' + chans + '</ul>' +
      '<p class="muted">相关 0 ≠ 没有研究：检索词命中才进池、通道召回有限。FAILED/TIMEOUT 不算「查过」。</p></section>'
  }
  function privacyHTML() {
    var p = DB()
    var total = (p.mind.feelings || []).length + (p.labs || []).length
    var pc = privateCount(p.mind.feelings || '') + privateCount((p.labs || []).filter(function (l) { return l.isPrivate }))
    return '<section class="card"><h2>隐私与三出口</h2><dl class="fact-list">' +
      '<div><dt>三出口</dt><dd>看板 / 导出 / AI 上下文——共用同一过滤函数，默认排除私密记录</dd></div>' +
      '<div><dt>当前档案</dt><dd>' + esc(p.name) + '：' + total + ' 条相关记录中私密 ' + pc + ' 条</dd></div>' +
      '<div><dt>更正</dt><dd>更正=新增版本；历史版本保留各自的私密标记</dd></div></dl>' +
      '<p class="muted">本原型不展示导出过滤的完整实现；开发版以代码级过滤+测试断言交付。</p></section>'
  }

  /* ================= 渲染后钩子（图表/迷你趋势/焦点） ================= */
  function afterRender() {
    if (state.view === 'labs' && (state.sub || 'cards') === 'chart') {
      var box = $('#one-chart-box')
      if (box) {
        var p = DB()
        var metrics = (p.labGroups || []).flatMap(function (g) { return g.metrics || [] })
        var present = metrics.filter(function (m) { return seriesFor(m).length > 0 })
        oneChart(box, present.length ? present.slice(0, 4) : metrics.slice(0, 2))
      }
    }
    $$('.mcard').forEach(function (card) {
      if (!card.classList.contains('flipped')) return
      var id = card.getAttribute('data-card-id')
      var metric = id.split('-')[0]
      var el = $('[data-trend-for="' + id + '"]', card)
      if (el) drawMiniTrend(el, metric)
    })
    var f = $('[autofocus]', $('#view-root'))
    if (f) try { f.focus() } catch (e) {}
  }

  /* ================= 整页视图实例 ================= */
  var pv = window.createPageView({ crumbRoot: '主页', root: $('#page-view-root') || document.body })
  pv.defineAll([
    {
      key: 'pathology', title: '病理报告', crumb: '病理报告',
      render: function (body) {
        var p = DB()
        var l = (p.lesions || [])[0]
        if (!l) {
          body.innerHTML = '<p class="pv-note">本档案还没有病理记录——从「皮损」页记录第一个皮损后，这里会汇总病理摘要与高危特征。</p>' +
            '<button type="button" class="btn-primary" data-action="nav-lesions">去皮损页记录</button>'
          return
        }
        var flags = (l.riskFlags || []).map(function (f) {
          return '<tr><td>' + esc(f.label) + '</td><td>' + (f.status === 'yes' ? '是' : f.status === 'no' ? '否' : '待确认') + '</td><td>' + esc(f.source || '') + '</td></tr>'
        }).join('')
        body.innerHTML = '<h3>' + esc(l.site) + ' · 病理汇总（' + esc(l.pathologySummary || '待确认') + '）</h3>' +
          '<p class="muted">来源：' + esc(l.source || '未记录') + ' · 仅回顾，不解读；解读归医生。</p>' +
          '<div class="table-wrap"><table><thead><tr><th>高危特征</th><th>记录</th><th>来源</th></tr></thead><tbody>' + flags + '</tbody></table></div>' +
          '<div class="row" style="margin-top:10px"><button type="button" class="pv-btn" data-open="pathology-raw">查看病理原文要点</button></div>' +
          aiBtn('病理报告')
      }
    },
    {
      key: 'pathology-raw', title: '病理报告原文要点', crumb: '病理原文',
      render: function (body) {
        var p = DB()
        var l = (p.lesions || [])[0]
        body.innerHTML = (l ? '<h3>' + esc(l.site) + '</h3><dl class="fact-list">' +
          '<div><dt>病理摘要</dt><dd>' + esc(l.pathologySummary || '待确认') + '</dd></div>' +
          '<div><dt>术式</dt><dd>' + esc(l.procedure || '未手术') + '</dd></div>' +
          '<div><dt>日期</dt><dd>' + esc(fmtDate(l.procedureDate)) + '</dd></div></dl>' +
          '<p class="muted">原件状态：' + ((p.reports || [])[0] && (p.reports || [])[0].hasOriginal ? '已取得' : '未取得原件——据二次来源整理，原文以医院报告为准') + '</p>'
          : '<p class="pv-note">本档案还没有病理记录。</p>') +
          aiBtn('病理原文')
      }
    },
    {
      key: 'labs', title: '化验记录', crumb: '化验记录',
      render: function (body) {
        var p = DB()
        var labs = p.labs || []
        var rows = labs.slice(-8).reverse().map(function (lb) {
          return '<tr><td>' + esc(CTCAE.metrics[lb.metric] ? CTCAE.metrics[lb.metric].name : lb.metric) + '</td><td class="num">' + esc(lb.value) + ' ' + esc(lb.unit || '') + '</td><td>' + esc(fmtDate(lb.date)) + '</td><td>' + esc(lb.org || '') + '</td></tr>'
        }).join('')
        body.innerHTML = '<h3>最近 8 条化验</h3>' +
          (rows ? '<div class="table-wrap"><table><thead><tr><th>指标</th><th>值</th><th>日期</th><th>机构</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
            : '<p class="pv-note">本档案还没有化验记录。</p>') +
          '<p class="muted">完整录入与趋势在「化验」页（一级导航）。</p>' + aiBtn('化验记录')
      }
    },
    {
      key: 'chart', title: '一图秀', crumb: '一图秀',
      render: function (body) {
        body.innerHTML = '<div id="pv-chart-box" class="chart-box"></div><p class="muted">每条线按该指标全期归一化，不同指标不可比。</p>'
        var box = $('#pv-chart-box', body)
        if (box) {
          var p = DB()
          var metrics = (p.labGroups || []).flatMap(function (g) { return g.metrics || [] })
          var present = metrics.filter(function (m) { return seriesFor(m).length > 0 })
          oneChart(box, present.length ? present.slice(0, 4) : metrics.slice(0, 2))
        }
        body.append(Object.assign(document.createElement('div'), { innerHTML: aiBtn('一图秀') }).firstChild)
      }
    },
    {
      key: 'lesion-detail', title: '皮损详情', crumb: '皮损详情',
      render: function (body, api2, params) {
        var p = DB()
        var l = (p.lesions || []).find(function (x) { return x.id === params.id })
        if (!l) { body.innerHTML = '<p class="pv-note">没有找到这条皮损记录</p>'; return }
        var flags = (l.riskFlags || []).map(function (f) {
          return '<tr><td>' + esc(f.label) + '</td><td>' + (f.status === 'yes' ? '是' : f.status === 'no' ? '否' : '待确认') + '</td><td>' + esc(f.source || '') + '</td></tr>'
        }).join('')
        body.innerHTML = '<h3>' + esc(l.site) + '</h3><dl class="fact-list">' +
          '<div><dt>术式</dt><dd>' + esc(l.procedure || '未手术') + '</dd></div>' +
          '<div><dt>日期</dt><dd>' + esc(fmtDate(l.procedureDate)) + '</dd></div>' +
          '<div><dt>病理摘要</dt><dd>' + esc(l.pathologySummary || '待确认') + '</dd></div>' +
          '<div><dt>随访计划</dt><dd>' + esc(l.followUpPlan || '待确认') + '</dd></div>' +
          '<div><dt>来源</dt><dd>' + esc(l.source || '') + '</dd></div></dl>' +
          '<h4>高危特征（二态记录，不自动判级）</h4><div class="table-wrap"><table><thead><tr><th>特征</th><th>记录</th><th>来源</th></tr></thead><tbody>' + flags + '</tbody></table></div>' +
          aiBtn('皮损详情 ' + l.site)
      }
    }
  ])

  /* ================= 事件 ================= */
  document.addEventListener('click', function (e) {
    var openEl = e.target.closest('[data-open]')
    if (openEl) {
      e.preventDefault()
      pv.open(openEl.getAttribute('data-open'), {})
      return
    }
    var el = e.target.closest('[data-action]')
    if (!el) return
    var act = el.getAttribute('data-action')
    if (el.tagName === 'A' && el.getAttribute('href') === '#view=' + act) { e.preventDefault() }
    handleAction(act, el, e)
  })
  document.addEventListener('submit', function (e) {
    var form = e.target.closest('form[data-form]')
    if (!form) return
    e.preventDefault()
    handleForm(form, e.submitter)
  })
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && pv.depth === 0 && !$('#ai-panel').hidden) {
      /* Esc 不关 AI 面板（面板不是浮层栈的一部分），留给 page-view 用 */
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'splitter') { /* noop */ }
  })

  document.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-variant-btn]')
    if (chip) {
      var v = chip.getAttribute('data-variant-btn')
      $$('.hero-actions, .top-actions').forEach(function (c) { c.setAttribute('data-variant', v) })
      $$('[data-variant-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === chip)) })
      toast('按钮效果预览：' + v + '（正式版按你选的固化）', 'info')
      return
    }
    var toneChip = e.target.closest('[data-tone-btn]')
    if (toneChip) {
      var t = toneChip.getAttribute('data-tone-btn')
      if (t) document.documentElement.setAttribute('data-tone', t)
      else document.documentElement.removeAttribute('data-tone')
      $$('[data-tone-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === toneChip)) })
      toast('色调预览：' + (t ? toneChip.textContent : '暖纸') + '（正式版按你选的固化）', 'info')
      return
    }
  })
  function handleAction(act, el, e) {
    switch (act) {
      case 'nav': state.view = el.getAttribute('data-view'); state.sub = null; render(); break
      case 'sub': state.view = el.getAttribute('data-view') || state.view; state.sub = el.getAttribute('data-sub'); render(); break
      case 'nav-labs': state.view = 'labs'; state.sub = 'cards'; render(); break
      case 'nav-reports': state.view = 'reports'; render(); break
      case 'nav-lesions': state.view = 'lesions'; state.sub = null; render(); pv.close(); break
      case 'flip-card': {
        var id = el.getAttribute('data-card')
        state.flipped[id] = !state.flipped[id]
        var card = $('.mcard[data-card-id="' + id + '"]')
        if (card) {
          card.classList.toggle('flipped', state.flipped[id])
          var front = $('.mcard-front', card)
          if (front) front.setAttribute('aria-pressed', String(!!state.flipped[id]))
          var back = $('.mcard-back', card)
          if (back) {
            if (state.flipped[id]) { back.removeAttribute('inert'); back.removeAttribute('aria-hidden') }
            else { back.setAttribute('inert', ''); back.setAttribute('aria-hidden', 'true') }
          }
          if (state.flipped[id]) {
            var el2 = $('[data-trend-for="' + id + '"]', card)
            if (el2) drawMiniTrend(el2, id.split('-')[0])
          }
        }
        break
      }
      case 'lesion-detail': pv.open('lesion-detail', { id: el.getAttribute('data-id') }); break
      case 'form-lesion': openFold('form-lesion-fold'); break
      case 'form-treatment': openFold('form-treatment-fold'); break
      case 'form-visit': openFold('form-visit-fold'); break
      case 'form-report': openFold('form-report-fold'); break
      case 'toggle-question': {
        var p = DB()
        var q = (p.questions || []).find(function (x) { return x.id === el.getAttribute('data-id') })
        if (q) { q.asked = el.checked; saveEntry('question', { id: q.id, asked: q.asked }, '问题勾选已记录') }
        break
      }
      case 'save-trial': saveTrial(el.getAttribute('data-key'), el.getAttribute('data-state')); break
      case 'unsave-trial': unsaveTrial(el.getAttribute('data-key')); break
      case 'trial-search-reset': state.trial = { keyword: '', status: '', region: '', phase: '', loaded: state.trial.loaded, results: null }; render(); break
      case 'open-official': e.preventDefault(); openExternal(el.getAttribute('data-url')); break
      case 'toggle-private-feel': {
        var p2 = DB()
        var f = (p2.mind.feelings || []).find(function (x) { return x.id === el.getAttribute('data-id') })
        if (f) {
          f.isPrivate = !f.isPrivate
          optimisticPrivate(f, 'feelings', function () { render() })
        }
        break
      }
      case 'switch-profile': switchProfile(el.getAttribute('data-key')); break
      case 'profiles': state.view = 'settings'; state.sub = 'profiles'; render(); break
      case 'new-profile': state.view = 'settings'; state.sub = 'profiles'; render(); openFold($('#view-root .form-fold')); break
      case 'pick-dir': pickDataDir(); break
      case 'export-questions': exportQuestions(); break
      case 'open-store': pickDataDir(); break
      case 'settings': state.view = 'settings'; state.sub = null; render(); break
      case 'about': toast('小鳞宝 SquaPal prototype v0.2 · 合成示例 · 未接入宿主', 'info'); break
      case 'ai-panel': toggleAiPanel(); break
      case 'ai-collapse': toggleAiPanel(false); break
      case 'ai-discuss': aiDiscuss(el.getAttribute('data-context')); break
      default: break
    }
  }
  function openFold(sel) {
    var f = typeof sel === 'string' ? document.getElementById(sel) : sel
    if (f && f.open !== undefined) { f.open = true; var first = f.querySelector('input,select,textarea'); if (first) first.focus() }
  }
  var reopenFoldId = null
  function handleForm(form, submitter) {
    var kind = form.getAttribute('data-form')
    var data = {}
    $$('.field input, .field select, .field textarea', form).forEach(function (inp) { data[inp.name] = inp.value })
    if (kind === 'lesion') {
      var p = DB()
      var n = Date.now()
      p.lesions.push({
        id: 'l-user-' + n, site: data.site || '未填部位', diameterText: data.diameterText || '',
        procedure: data.procedure || '未手术', procedureDate: data.procedureDate || null,
        pathologySummary: data.pathologySummary || '', riskFlags: (p.lesions[0] ? JSON.parse(JSON.stringify(p.lesions[0].riskFlags)) : []).map(function (f) { return { key: f.key, label: f.label, status: 'pending', source: '待确认（新建记录）' } }),
        followUpPlan: '待医生确认', isPrivate: false, source: '本页录入（' + (apiBase() != null ? '将写库' : '演示态') + '）'
      })
      saveEntry('lesion', data, '皮损记录已保存')
    } else if (kind === 'lab') {
      var p4 = DB()
      p4.labs.push({ id: 'lb-user-' + Date.now(), date: data.date, group: groupOf(data.metric), metric: data.metric, value: parseFloat(data.value), unit: data.unit, method: data.method || '', org: data.org || '', refText: '参考范围见报告原件', isPrivate: false })
      saveEntry('lab', data, '化验已保存')
    } else if (kind === 'treatment') {
      var p5 = DB()
      p5.treatments.push({ id: 't-user-' + Date.now(), type: data.type, name: data.name || '', startDate: data.startDate, endDate: data.endDate || null, site: '', detail: data.detail || '', isPrivate: false, source: '本页录入' })
      saveEntry('treatment', data, '治疗已保存')
    } else if (kind === 'hospital') {
      var p6 = DB()
      p6.hospitals.push({ id: 'h-user-' + Date.now(), date: data.date, dept: data.dept || '', doctor: data.doctor || '', summary: data.summary || '', isPrivate: false })
      saveEntry('hospital', data, '就诊已保存')
    } else if (kind === 'report') {
      var p7 = DB()
      p7.reports.push({ id: 'r-user-' + Date.now(), name: data.name, date: data.date, org: data.org || '', hasOriginal: false, note: data.note || '', isPrivate: false })
      saveEntry('report', data, '报告已登记')
    } else if (kind === 'question') {
      var p8 = DB()
      p8.questions.push({ id: 'q-user-' + Date.now(), text: data.text, asked: false, isPrivate: false, createdOn: todayStr() })
      saveEntry('question', data, '问题已加入清单')
    } else if (kind === 'behavior') {
      var p9 = DB()
      data.type = 'behaviors'
      p9.mind.behaviors.push({ id: 'b-user-' + Date.now(), date: data.date, tag: data.tag, detail: data.detail || '', isPrivate: false })
      saveEntry('mind', data, '行为已保存')
    } else if (kind === 'feeling') {
      var p10 = DB()
      data.type = 'feelings'
      data.isPrivate = true /* 感受默认私密：服务端与本地同源（三出口同一谓词） */
      p10.mind.feelings.push({ id: 'f-user-' + Date.now(), date: todayStr(), mood: data.mood || '', detail: data.detail || '', isPrivate: true, privateReason: '个人情绪记录默认私密' })
      saveEntry('mind', data, '感受已保存（默认私密）')
    } else if (kind === 'new-profile') {
      createProfile(data)
      return
    } else if (kind === 'trial-search') {
      state.trial.keyword = data.keyword || ''
      state.trial.status = data.status || ''
      state.trial.region = data.region || ''
      state.trial.phase = data.phase || ''
      render()
      return
    }
    /* 三态保存（AUTOFIX E③）：默认「保存并继续录入」= 重渲后保持折叠组展开并清空表单；
       submitter 带 data-close = 「保存并关闭」；取消 = type=reset 原生，不经此路径。 */
    var fold = form.closest('details')
    reopenFoldId = (submitter && submitter.hasAttribute('data-close') || !fold) ? null : (fold.id || null)
    render()
    if (reopenFoldId) {
      var f = document.getElementById(reopenFoldId)
      if (f) { f.open = true; var firstInput = f.querySelector('input,select,textarea'); if (firstInput) firstInput.focus() }
    }
  }
  function groupOf(metric) {
    var p = DB()
    var g = (p.labGroups || []).find(function (x) { return (x.metrics || []).indexOf(metric) >= 0 })
    return g ? g.key : 'cbc'
  }
  function todayStr() { return new Date().toISOString().slice(0, 10) }

  /* 双通道保存：API 优先，失败回演示态并提示 */
  async function saveEntry(kind, data, okMsg) {
    if (apiBase() != null) {
      var res = await apiPost('/api/' + SLUG + '/subjects/' + state.profileKey + '/' + kind, data)
      if (res && res.ok) { toast('已保存到本机数据库'); await refreshBootstrap(); return }
      toast('保存失败：' + ((res && res.detail) || '未知原因') + '。内容已留在页面，请勿刷新。', 'warn')
      return
    }
    toast('演示态，刷新重置（' + okMsg + '）', 'info')
  }
  async function refreshBootstrap() {
    var boot = await apiGet('/api/' + SLUG + '/bootstrap')
    if (boot && boot.ok) { window.SCC_BOOTSTRAP = boot; render() }
  }

  /* 档案 */
  function switchProfile(key) {
    state.profileKey = key
    state.flipped = {}
    state.trial = { keyword: '', status: '', region: '', phase: '', loaded: false, results: null, match: null }
    state.view = 'home'; state.sub = null
    var draft = $('#ai-draft')
    if (draft) draft.value = ''
    render()
    toast('已切换档案：' + DB().name)
  }
  async function createProfile(data) {
    if (apiBase() != null) {
      var res = await apiPost('/api/' + SLUG + '/subjects', { name: data.name, tag: data.tag || '' })
      if (res && res.ok && res.profileKey) {
        if (res.profile) {
          window.DEMO_DATA.profiles[res.profileKey] = res.profile
          if (window.DEMO_DATA.order.indexOf(res.profileKey) < 0) window.DEMO_DATA.order.push(res.profileKey)
        }
        toast('已保存到本机数据库：新档案 ' + data.name)
        switchProfile(res.profileKey)
        return
      }
      toast('创建失败：' + ((res && res.detail) || '未知原因'), 'warn')
      return
    }
    /* 演示态：内存档案 */
    var dd = window.DEMO_DATA
    var key = 'U' + Date.now()
    var proto = dd.getProfile('A')
    var np = JSON.parse(JSON.stringify(proto))
    np.profileKey = key
    np.name = data.name || '未命名档案'
    np.tag = data.tag || ''
    np.isDemo = false
    np.demoNote = '自建档案（演示态：刷新后消失）'
    np.lesions = []; np.labs = []; np.treatments = []; np.symptoms = []; np.questions = []; np.hospitals = []; np.reports = []; np.docs = []
    np.mind = { behaviors: [], feelings: [] }
    np.savedTrials = []
    np.facts = proto.facts.map(function (f) { return { key: f.key, label: f.label, value: '', status: 'pending' } })
    np.summary = { diagnosisText: '待确认（新档案从空记录开始）', confirmedOn: '', lastVisit: '', nextVisitPlan: '' }
    dd.profiles[key] = np
    dd.order.push(key)
    toast('演示态，刷新重置：已创建并切换到 ' + np.name, 'info')
    switchProfile(key)
  }

  /* 试验收藏（saved_trial） */
  async function saveTrial(trialKey, triState) {
    var p = DB()
    var found = (p.savedTrials || []).find(function (s) { return s.trialKey === trialKey })
    if (found) { found.state = triState; found.savedOn = todayStr() }
    else p.savedTrials.push({ trialKey: trialKey, savedOn: todayStr(), state: triState })
    if (apiBase() != null) {
      var res = await apiPost('/api/' + SLUG + '/saved-trial', { trialKey: trialKey, state: triState })
      if (res && res.ok) { toast('已保存到本机数据库'); render(); return }
      toast('收藏失败：' + ((res && res.detail) || '未知原因') + '，已保留在页面', 'warn')
      /* 回退：移除刚做的乐观变更 */
      if (!found) p.savedTrials = p.savedTrials.filter(function (s) { return s.trialKey !== trialKey })
      render()
      return
    }
    toast('演示态，刷新重置：已收藏（' + triState + '）', 'info')
    render()
  }
  async function unsaveTrial(trialKey) {
    var p = DB()
    var before = (p.savedTrials || []).length
    p.savedTrials = (p.savedTrials || []).filter(function (s) { return s.trialKey !== trialKey })
    if (before === p.savedTrials.length) return
    if (apiBase() != null) {
      var res = await apiPost('/api/' + SLUG + '/saved-trial/delete', { trialKey: trialKey })
      if (res && res.ok) { toast('已保存到本机数据库（已取消收藏，不留痕）'); render(); return }
      /* 失败回滚：把条目插回，不让用户以为已取消 */
      p.savedTrials.push({ trialKey: trialKey, savedOn: todayStr(), state: '在跟' })
      toast('取消收藏失败：' + ((res && res.detail) || '未知原因') + '，已还原', 'warn')
      render()
      return
    }
    toast('演示态，刷新重置：已取消收藏（不留痕）', 'info')
    render()
  }

  /* 私密切换：乐观更新 + 失败回退 */
  async function optimisticPrivate(item, coll, rerender) {
    var next = item.isPrivate
    rerender()
    if (apiBase() != null) {
      var res = await apiPost('/api/' + SLUG + '/privacy', { kind: coll === 'feelings' ? 'mind' : coll, id: item.id, private: next })
      if (!(res && res.ok)) {
        item.isPrivate = !next
        toast('私密设置保存失败：' + ((res && res.detail) || '未知原因') + '，已还原', 'warn')
        rerender()
        return
      }
      toast('已保存到本机数据库')
    } else {
      toast('演示态，刷新重置：已' + (next ? '设为私密' : '设为公开'), 'info')
    }
  }

  /* 目录选择（真入口 + 降级路径）
   * 内嵌形态（宿主外壳 iframe）：postMessage 'scc:pick-directory' 交给外壳（外壳持有 uiWorkspace.pickDirectory），
   *   外壳回 'scc:directory-result'；「本原型为示意，目录未真实挂载」只允许出现在降级分支。
   * 独立打开（file://）：浏览器 showDirectoryPicker。 */
  async function pickDataDir() {
    if (window.parent !== window) {
      var want = new Promise(function (resolve) {
        var onMsg = function (ev) {
          if (ev.source !== window.parent) return
          var d = ev.data || {}
          if (d.type === 'scc:directory-result' || d.type === 'scc:root-changed') {
            window.removeEventListener('message', onMsg)
            resolve(d)
          }
        }
        window.addEventListener('message', onMsg)
        setTimeout(function () { resolve({ timeout: true }) }, 15000)
      })
      try { window.parent.postMessage({ type: 'scc:pick-directory' }, '*') } catch (e2) {}
      var res2 = await want
      if (res2 && res2.ok) {
        state.dataDir = res2.dir
        state.dirNote = '外壳已切换并写库：' + (res2.note || '')
        toast('资料目录已切换：' + res2.dir)
        render()
        return
      }
      if (res2 && res2.error) { toast(res2.error, 'warn'); return }
      if (res2 && res2.timeout) { toast('外壳暂未响应目录选择（宿主无选择能力时会出现）。', 'warn'); return }
      toast('已取消目录选择；没有产生空目录、没有留空会话。', 'info')
      return
    }
    var bridge = window.DSH_BRIDGE
    var dir = null
    var via = null
    try {
      if (bridge && bridge.uiWorkspace && typeof bridge.uiWorkspace.pickDirectory === 'function') {
        dir = await bridge.uiWorkspace.pickDirectory()
        via = '宿主选择器'
      } else if (typeof window.showDirectoryPicker === 'function') {
        var handle = await window.showDirectoryPicker({ mode: 'readwrite' })
        dir = handle && handle.name ? handle.name : null
        via = '浏览器 File System Access（降级）'
      }
    } catch (err) {
      if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) {
        toast('已取消目录选择；没有产生空目录、没有留空会话。可以再点一次「配置目录」。', 'info')
        return
      }
      toast('选择目录失败：' + ((err && err.message) || err), 'warn')
      return
    }
    if (!dir) {
      /* 唯一允许的降级文案分支：宿主无选择能力且浏览器不支持 */
      state.dirDowngradeNote = '本原型为示意，目录未真实挂载：当前环境没有宿主目录选择能力，也没有浏览器选择器（降级路径）。'
      toast('当前环境没有可用的目录选择能力（降级路径）。', 'warn')
      render()
      return
    }
    var rejected = rejectDir(dir)
    if (rejected) {
      toast('不能选择这个目录：' + rejected, 'warn')
      return
    }
    state.dataDir = dir
    state.dirNote = '经 ' + via + ' 选择'
    if (apiBase() != null) {
      var res = await apiPost('/api/' + SLUG + '/settings/workspace', { path: dir })
      if (res && res.ok) toast('已保存到本机数据库：目录已切换')
      else toast('目录保存失败：' + ((res && res.detail) || '未知原因') + '（服务端会再次校验拒绝清单）', 'warn')
    } else {
      toast('原型演示态：目录记录在本页会话内（正式版写入本机设置，重开仍在）', 'info')
    }
    render()
  }
  function rejectDir(path) {
    var p = String(path || '').toLowerCase().replace(/\/+$/, '')
    if (!p) return '空路径'
    if (p === '/' || p === '' ) return '文件系统根目录'
    if (/^\/users\/[^/]+$/.test(p)) return '本机主目录本身'
    if (/(^|\/)(desktop)$/.test(p)) return '桌面目录'
    if (/(^|\/)(downloads)$/.test(p)) return '下载根目录'
    if (/(^|\/)(tmp|temp|private\/tmp)$/.test(p)) return '临时目录'
    return null
  }

  /* 外链三步兜底（40 号 §1.4） */
  function openExternal(url) {
    if (!url || url === '#') { toast('快照条目未提供官方登记链接（虚构示例无真实登记号）。', 'info'); return }
    var w = null
    try { w = window.open(url, '_blank', 'noopener') } catch (e) { w = null }
    if (w) return
    try { window.parent.postMessage({ type: APP + ':open-external', url: url }, '*') } catch (e2) {}
    toast('已请求壳层代开链接', 'info')
  }

  /* 导出（三出口过滤示例） */
  function exportQuestions() {
    var p = DB()
    var qs = visiblePrivate(p.questions || '')
    var lines = ['小鳞宝 SquaPal · 就诊问题清单（' + todayStr() + '）', '档案：' + p.name, '']
    qs.forEach(function (q, i) { lines.push((i + 1) + '. [' + (q.asked ? '已问' : '待问') + '] ' + q.text) })
    var pc = privateCount(p.questions || '')
    if (pc) lines.push('', '（另有 ' + pc + ' 条私密记录未包含在导出中）')
    var blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    var a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'scc-questions-' + todayStr() + '.txt'
    document.body.append(a); a.click(); a.remove()
    toast('已导出问题清单（.txt）')
  }

  /* AI 面板（演示形态）+ agent-draft 草稿桥（只填不发） */
  function toggleAiPanel(force) {
    state.aiPanelOpen = force === undefined ? !state.aiPanelOpen : !!force
    var panel = $('#ai-panel'), splitter = $('#splitter')
    panel.hidden = !state.aiPanelOpen
    splitter.hidden = !state.aiPanelOpen
    $('#agent-toggle').setAttribute('aria-expanded', String(state.aiPanelOpen))
    layoutApply()
  }
  function layoutApply() {
    var layout = $('#layout')
    layout.style.setProperty('--ai-w', state.aiPanelWidth + '%')
  }
  /* AI 上下文出口：与看板/导出共用 visiblePrivate 谓词，只带事实（无判定词），私密不出 */
  function aiPageFacts(context) {
    var p = DB()
    var lines = ['档案：' + p.name + (p.isDemo ? '（演示档案）' : '')]
    var v = state.view
    if (v === 'labs' || v === 'home') {
      var labs = visiblePrivate(p.labs || '')
      var latest = {}
      labs.forEach(function (l) { if (!latest[l.metric] || l.date > latest[l.metric].date) latest[l.metric] = l })
      var ls = Object.keys(latest).slice(0, 6).map(function (m) { return m + ' ' + latest[m].date })
      if (ls.length) lines.push('公开化验最近值：' + ls.join('；'))
      else lines.push('公开化验：0 条')
    }
    if (v === 'lesions') {
      var sites = (p.lesions || []).map(function (l) { return l.site })
      lines.push('皮损部位：' + (sites.length ? sites.join('、') : '0 条'))
    }
    if (v === 'treatments') lines.push('治疗记录：' + (p.treatments || []).length + ' 条（' + (p.treatments || []).slice(-2).map(function (t) { return t.type + ' ' + (t.startDate || '') }).join('；') + '）')
    if (v === 'clinical') {
      var confirmed = (p.facts || []).filter(function (f) { return f.status === 'confirmed' }).length
      lines.push('建档已确认字段：' + confirmed + ' / ' + (p.facts || []).length + '；快照已载 ' + (META().loaded || 0) + ' 条（相关 ' + (META().relevant || 0) + '）')
    }
    if (v === 'mind') lines.push('公开行为记录：' + visiblePrivate(p.mind.behaviors || '').length + ' 条；感受共 ' + (p.mind.feelings || []).length + ' 条（私密不携带）')
    if (v === 'reports') lines.push('报告登记：' + (p.reports || []).length + ' 条，其中无原件 ' + (p.reports || []).filter(function (r) { return !r.hasOriginal }).length + ' 条')
    return lines.join('\n')
  }
  function aiDiscuss(context) {
    var p = DB()
    var prompt = '我在「' + context + '」页。以下是我记录的公开事实（私密项已按默认出口排除）：\n' + aiPageFacts(context) + '\n请帮我整理这一页的信息，准备一个就诊时可以问医生的问题。注意：不要给出诊断或治疗建议。'
    var draft = $('#ai-draft')
    if (window.parent !== window) {
      e2Try(function () { window.parent.postMessage({ type: APP + ':agent-draft', prompt: prompt, send: false }, '*') })
      toast('已请求宿主把草稿填入 AI 面板（只填入，不自动发送）', 'info')
      return
    }
    if (draft) {
      draft.value = prompt
      if (!state.aiPanelOpen) toggleAiPanel(true)
      draft.focus()
      toast('草稿已填入（不自动发送）', 'info')
    }
  }
  function e2Try(fn) { try { fn() } catch (e) {} }

  /* 大字 */
  $('#font-toggle').addEventListener('click', function () {
    state.fontLarge = !state.fontLarge
    document.body.classList.toggle('font-large', state.fontLarge)
    $('#font-toggle').setAttribute('aria-pressed', String(state.fontLarge))
  })

  /* 分隔线拖动（25–45%） */
  ;(function () {
    var splitter = $('#splitter')
    var dragging = false
    splitter.addEventListener('pointerdown', function (e) { dragging = true; splitter.setPointerCapture(e.pointerId) })
    splitter.addEventListener('pointermove', function (e) {
      if (!dragging) return
      var rect = $('#layout').getBoundingClientRect()
      var pct = Math.round(((rect.right - e.clientX) / rect.width) * 100)
      state.aiPanelWidth = Math.max(25, Math.min(45, pct))
      splitter.setAttribute('aria-valuenow', String(state.aiPanelWidth))
      layoutApply()
    })
    splitter.addEventListener('pointerup', function (e) { dragging = false; try { splitter.releasePointerCapture(e.pointerId) } catch (er) {} })
    splitter.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { state.aiPanelWidth = Math.max(25, state.aiPanelWidth - 2); }
      else if (e.key === 'ArrowRight') { state.aiPanelWidth = Math.min(45, state.aiPanelWidth + 2); }
      else if (e.key === 'Home') { state.aiPanelWidth = 45 }
      else if (e.key === 'End') { state.aiPanelWidth = 25 }
      else return
      e.preventDefault()
      splitter.setAttribute('aria-valuenow', String(state.aiPanelWidth))
      layoutApply()
    })
  })()

  /* agent-draft 监听（校验 source；独立打开时本地演示面板） */
  window.addEventListener('message', function (ev) {
    if (!ev.data || ev.data.type !== APP + ':agent-draft') return
    if (ev.source !== window.parent && ev.source !== window) return
    var draft = $('#ai-draft')
    if (draft) {
      draft.value = ev.data.prompt || ''
      if (!state.aiPanelOpen) toggleAiPanel(true)
    }
  })

  /* hash 路由（#view=key&sub=sub；#page= 归整页视图） */
  function parseHash() {
    var m = /(?:^#|&)view=([a-z]+)/.exec(location.hash || '')
    if (!m) return
    var view = m[1]
    if (!PAGES.some(function (p) { return p.key === view })) return
    var sm = /(?:^#|&)sub=([a-z]+)/.exec(location.hash || '')
    state.view = view
    state.sub = sm ? sm[1] : null
    render()
  }
  window.addEventListener('hashchange', parseHash)

  /* 打印全展开（32 号）：beforeprint 临时打开所有 details，afterprint 还原 */
  var printWasOpen = []
  window.addEventListener('beforeprint', function () {
    printWasOpen = $$('details').map(function (d) { return d.open })
    $$('details').forEach(function (d) { d.open = true })
  })
  window.addEventListener('afterprint', function () {
    $$('details').forEach(function (d, i) { d.open = !!printWasOpen[i] })
  })

  /* boot 后 bootstrap 混合数据源：宿主/开发形态拉本机读模型（同 demo 形状，parity 由测试断言）；
     file:// 或拉取失败一律回退演示数据。 */
  async function hydrateFromBootstrap() {
    if (apiBase() == null) return
    try {
      var boot = await apiGet('/api/' + SLUG + '/bootstrap')
      if (!boot || !boot.ok || !boot.profiles) return
      window.DEMO_DATA.profiles = boot.profiles
      window.DEMO_DATA.order = boot.order || Object.keys(boot.profiles)
      if (boot.snapshotMeta) window.DEMO_DATA.snapshotMeta = boot.snapshotMeta
      if (boot.trialPool && boot.trialPool.length) window.DEMO_DATA.trialPool = boot.trialPool
      if (boot.current && window.DEMO_DATA.profiles[boot.current]) state.profileKey = boot.current
      render()
    } catch (e) { /* 保留演示数据，不裸崩 */ }
  }
  /* boot */
  pv.openFromHash()
  parseHash()
  render()
  if (window.DiseasePrimer && window.DiseasePrimer.mount) window.DiseasePrimer.mount()
  window.SCC_APP = { state: state, version: '__VERSION_DISPLAY__', oneChart: oneChart, pv: pv, hydrate: hydrateFromBootstrap }
  hydrateFromBootstrap()
})()


/* ── 开发版数据源（scripts/migrate-public.mjs 注入点；原型无此块）──
   宿主形态优先 /bootstrap（读模型还原 demo 形状，parity 由测试断言）；
   file:// 与拉取失败回退演示数据：不裸 throw、不白屏。
   宿主形态的目录选择/AI 对话由外壳接管；本页演示态 AI 坞保留（宿主形态无碍，只是备用入口）。 */
;(function () {
  if (location.protocol === 'file:') return; /* 独立双击打开：走演示态，页面已明说未接通 */
  window.SCC_API_BASE = ''; /* 开发版显式开同源 API（原型文件本身恒演示态，此处是唯一注入点） */
  var slug = 'squamous-cell-skin-cancer-workbench'
  fetch('/api/' + slug + '/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  }).then(function (b) {
    if (!b || !b.ok || !b.profiles || !Object.keys(b.profiles).length || !b.snapshotMeta) throw new Error('bootstrap 形状不符')
    window.DEMO_DATA.profiles = b.profiles
    window.DEMO_DATA.order = b.order || Object.keys(b.profiles)
    window.DEMO_DATA.snapshotMeta = b.snapshotMeta
    if (b.trialPool && b.trialPool.length) window.DEMO_DATA.trialPool = b.trialPool
    var app = window.SCC_APP
    if (app && app.state) {
      app.state.profileKey = b.current && b.profiles[b.current] ? b.current : window.DEMO_DATA.order[0]
      app.state.view = 'home'
      app.state.sub = null
      app.state.flipped = {}
      if (app.hydrate) app.hydrate()
      if (app.pv) app.pv.close()
      window.dispatchEvent(new Event('hashchange'))
    }
    console.info('[workbench] 已切换到本机数据库数据（' + window.DEMO_DATA.order.length + ' 个档案）')
  }).catch(function (e) {
    var reason = '演示数据（bootstrap 不可用：' + String((e && e.message) || e) + '）'
    var st = document.getElementById('topbar-status')
    if (st) st.textContent = '本页数据来源：' + reason
    console.warn('[workbench] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e))
  });
})();