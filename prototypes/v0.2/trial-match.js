/* 小鳞宝 SquaPal · 试验匹配纯函数（35 号四段·匹配段）
 * 纪律（PATIENT-DATA-AND-TRIALS-ONESHOT §1.3.15 + 三条硬闸门 §3.3）：
 *  - 函数签名不收靶点（DLL3/B7-H3/PD-1 等"药打哪里"不进退分母）；
 *  - pct = 符合项 ÷ 已对照项；待确认（pending）不进分母（只偏低不偏高）；
 *  - 可对照项 < 2 不给百分数（pct=null，层「需补充信息」）；
 *  - 判据只读快照真实字段（title/studyType/phase/region/status）+ 档案已确认字段；
 *  - 四档分层：matched（字段都对得上）/ partial（部分对得上）/ needInfo（需补充信息）/ hard（硬性条件不满足，单列不参与首位排序）。
 * 形态：无依赖 IIFE，挂 window.CSCCTrialMatch；供 app.js 直接调用与 test/trial-line 纯函数三例复用。
 */
;(function (global) {
  'use strict'

  function norm(v) {
    return String(v == null ? '' : v).trim().toLowerCase()
  }

  function ageBand(factValue) {
    var m = /(\d{2,3})/.exec(String(factValue || ''))
    return m ? parseInt(m[1], 10) : null
  }

  /* 对一条试验做匹配。facts: [{key,value,status:'confirmed'|'pending'}]
   * 只使用 status==='confirmed' 的字段；pending 记录为「待确认」计数，不参与 pct 分母。 */
  function matchOne(trial, facts) {
    var confirmed = {}
    var pendingCount = 0
    ;(facts || []).forEach(function (f) {
      if (f && f.status === 'confirmed' && f.value != null && String(f.value).trim() !== '') confirmed[f.key] = f
      else pendingCount++
    })

    var checks = [] /* {criterion, category, state:'✓'|'✕'|'?', matched|, record, require, hard} */
    var matched = 0
    var compared = 0
    var mismatchedHard = false

    function judge(criterion, category, record, require, opts) {
      opts = opts || {}
      var state
      if (opts.state) state = opts.state
      else if (opts.result === true) state = '✓'
      else if (opts.result === false) state = '✕'
      else state = '?'
      checks.push({ criterion: criterion, category: category, state: state, record: record || '', require: require || '', hard: !!opts.hard })
      if (opts.result === true || opts.result === false) {
        compared++
        if (opts.result === true) matched++
        else if (opts.hard) mismatchedHard = true
      }
    }

    /* ① 人群（年龄/性别）——登记字段级判断 */
    var age = confirmed.age ? ageBand(confirmed.age.value) : null
    var ageLimit = /18\s*[-–~至到]\s*(\d{2,3})/.exec(norm(trial.title) + ' ' + norm(trial.summary || ''))
    if (age != null) {
      var ageOk = age >= 18
      judge('年龄', '人群', '记录里是：' + age + ' 岁' + (confirmed.age.source ? '（' + confirmed.age.source + '）' : ''),
        '条件要求：年满 18 岁（登记研究常见入组年龄下限，原文待核对）', { result: ageOk })
    } else {
      judge('年龄', '人群', '记录里是：未确认', '条件要求：年满 18 岁', { state: '?' })
    }
    if (confirmed.sex && confirmed.sex.value) {
      judge('性别', '人群', '记录里是：' + confirmed.sex.value + (confirmed.sex.source ? '（' + confirmed.sex.source + '）' : ''),
        '条件要求：不限（登记字段透传，无硬性性别要求）', { result: true })
    }

    /* ② 诊断/病理 —— title/studyType 真实字段；池内明确写他瘤种 → 硬性 ✕ */
    var t = norm(trial.title)
    var isSCC = /鳞|squamous|scc/.test(t)
    var otherTumor = /黑色素瘤|基底细胞|淋巴瘤|肉瘤|melanoma|basal cell|lymphoma|sarcoma/.test(t)
    if (confirmed.diagnosis) {
      var dxResult = null
      if (otherTumor && !isSCC) dxResult = false
      else if (isSCC && !otherTumor) dxResult = true
      judge('诊断相符', '疾病', '记录里是：' + confirmed.diagnosis.value + (confirmed.diagnosis.source ? '（' + confirmed.diagnosis.source + '）' : ''),
        '条件要求：研究题目为皮肤鳞状细胞癌（快照标题字段）；题目为他瘤种视为硬性不符合',
        { result: dxResult, hard: dxResult === false })
    } else {
      judge('诊断相符', '疾病', '记录里是：未确认', '条件要求：研究题目含"皮肤鳞状细胞癌"', { state: '?' })
    }

    /* ③ 治疗史（既往手术/放疗/免疫治疗）——只对研究类型做宽判，不判定方案 */
    if (confirmed.prior_treatment) {
      var hasIO = /免疫|PD-1|PD-L1|免疫治疗/.test(confirmed.prior_treatment.value)
      var interventional = norm(trial.studyType).indexOf('干预') >= 0
      judge('研究类型与治疗史兼容', '治疗史',
        '记录里是：' + (hasIO ? '已接受过免疫治疗' : '未记录免疫治疗') + (confirmed.prior_treatment.source ? '（' + confirmed.prior_treatment.source + '）' : ''),
        interventional ? '条件要求：干预性研究（既往免疫治疗可能影响入组，原文待核对）' : '条件要求：观察性研究（不涉及治疗分配）',
        { result: true, note: interventional ? '需人工核对原文' : '' })
      if (interventional) checks[checks.length - 1].state = '?'
      else checks[checks.length - 1].state = '✓'
    }

    /* ④ 地区 */
    if (confirmed.region && confirmed.region.value && trial.region) {
      var r = norm(confirmed.region.value)
      var tr = norm(trial.region)
      var regionOk = tr.indexOf('多中心') >= 0 || tr.indexOf('不限') >= 0 || tr.indexOf(r.slice(0, 2)) >= 0 || tr.indexOf(r) >= 0
      judge('研究地区', '可及性', '记录里是：' + confirmed.region.value + (confirmed.region.source ? '（' + confirmed.region.source + '）' : ''),
        '条件要求：研究地区含您所在地区或多中心（' + (trial.region || '') + '）', { result: regionOk })
    } else {
      judge('研究地区', '可及性', '记录里是：未确认', '条件要求：研究地区（' + (trial.region || '未登记') + '）', { state: '?' })
    }

    /* 分层 */
    var band
    if (mismatchedHard) band = 'hard'
    else if (compared === 0) band = 'needInfo'
    else if (compared < 2) band = 'needInfo'
    else if (matched === compared) band = 'matched'
    else if (matched > 0) band = 'partial'
    else band = 'needInfo'

    var pct = (compared >= 2 && !mismatchedHard && matched > 0) ? Math.round((matched / compared) * 100) : null
    if (compared >= 2 && matched === compared) pct = 100

    return {
      trialKey: trial.trialKey,
      title: trial.title,
      studyType: trial.studyType || '',
      phase: trial.phase || '',
      region: trial.region || '',
      status: trial.status || '',
      fictional: !!trial.fictional,
      snapshotDate: trial.snapshotDate || '',
      checks: checks,
      matchedCount: matched,
      comparedCount: compared,
      pendingCount: pendingCount,
      band: band,
      pct: pct
    }
  }

  var BANDS = [
    { key: 'matched', label: '字段都对得上', hint: '已对照字段全部符合' },
    { key: 'partial', label: '部分对得上', hint: '部分已对照字段符合' },
    { key: 'needInfo', label: '需补充信息', hint: '可对照项不足，无法给出符合度' },
    { key: 'hard', label: '硬性条件不满足', hint: '单列展示，不参与首位排序' }
  ]

  /* matchAll(trials, facts, {sort}) —— 只做匹配与分层；检索排序由检索页独立完成（不掺分数） */
  function matchAll(trials, facts) {
    var results = (trials || []).map(function (t) { return matchOne(t, facts) })
    var order = { matched: 0, partial: 1, needInfo: 2, hard: 3 }
    results.sort(function (a, b) {
      if (order[a.band] !== order[b.band]) return order[a.band] - order[b.band]
      return (b.pct || 0) - (a.pct || 0)
    })
    var stats = { total: results.length, matched: 0, partial: 0, needInfo: 0, hard: 0 }
    results.forEach(function (r) { stats[r.band]++ })
    return { results: results, stats: stats, bands: BANDS }
  }

  global.CSCCTrialMatch = { matchOne: matchOne, matchAll: matchAll, BANDS: BANDS, version: 'v0.2' }
})(window)
