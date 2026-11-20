/* dsh/workbench.js · 领域服务（写入闭环 + 试验检索 + 目录落点 + 导出预览）
 * 写入闭环（PATIENT-DATA-AND-TRIALS-ONESHOT §2）：
 *   createProfile / addEntry(8 类 + lesion) / setPrivacy(合成 id 与 mind 索引双寻址) / listProfiles(is_demo 标记)
 * 合成 id 与读模型同规则：'e' + rowid 六位补零，可对回 rowid。
 * 试验检索只做关键词 LIKE + 登记字段透传；total 用全表计数；honestyNote 恒在。
 * 派生判断（分级/风险/分期）一律不落库（Q38）。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
export const KINDS = ['lab', 'treatment', 'question', 'hospital', 'report', 'doc', 'mind', 'bleed', 'lesion']
const REQUIRED_FIELDS = {
  lab: ['metric', 'value', 'date'],
  treatment: ['type', 'startDate'],
  question: ['text'],
  hospital: ['date'],
  report: ['name', 'date'],
  doc: ['name'],
  mind: ['type'],
  bleed: ['kind'],
  lesion: ['site']
}

function now() { return new Date().toISOString().slice(0, 19).replace('T', ' ') }
function today() { return new Date().toISOString().slice(0, 10) }

function newProfileKey() {
  return 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6)
}

export function createWorkbench(db, opts = {}) {
  const researchDir = opts.researchDir || join(ROOT, 'research')

  /* ---------- 读模型：entries 行 → 原型 DEMO_DATA 形状 ---------- */
  function payloadFor(profileKey) {
    const subject = db.prepare('SELECT profile_key, name, tag, meta, is_demo, created_on FROM subjects WHERE profile_key=?').get(profileKey)
    if (!subject) return null
    const facts = db.prepare('SELECT fact_key, value, status, source FROM profile_facts WHERE profile_key=? ORDER BY rowid').all(profileKey)
      .map((r) => ({ key: r.fact_key, value: r.value, status: r.status, source: r.source }))
    const rows = db.prepare('SELECT id, kind, data, is_private, created_on FROM entries WHERE profile_key=? AND in_use=1 ORDER BY rowid').all(profileKey)
    const p = {
      profileKey: subject.profile_key,
      name: subject.name,
      tag: subject.tag ?? '',
      isDemo: subject.is_demo === 1,
      createdOn: subject.created_on,
      facts,
      lesions: [], labs: [], treatments: [], symptoms: [], questions: [], hospitals: [], reports: [], docs: [],
      mind: { behaviors: [], feelings: [] },
      savedTrials: [],
      labGroups: [
        { key: 'cbc', name: '血常规', metrics: ['ANC', 'WBC', 'HGB', 'PLT'] },
        { key: 'chem', name: '肝肾功能', metrics: ['ALT', 'CRE'] },
        { key: 'endo', name: '内分泌（免疫治疗相关）', metrics: ['TSH'] }
      ],
      summary: { diagnosisText: '待确认（从记录里核对）', confirmedOn: '', lastVisit: '', nextVisitPlan: '' }
    }
    try { const meta = subject.meta ? JSON.parse(subject.meta) : null; if (meta?.summary) p.summary = meta.summary; if (meta?.demoNote) p.demoNote = meta.demoNote } catch { /* meta 非法则忽略 */ }
    for (const r of rows) {
      let data
      try { data = JSON.parse(r.data) } catch { continue }
      data.id = data.id || r.id
      data.isPrivate = r.is_private === 1
      if (!data.date && r.created_on) data.date = r.created_on.slice(0, 10)
      if (r.kind === 'lesion') p.lesions.push(data)
      else if (r.kind === 'lab') p.labs.push(data)
      else if (r.kind === 'treatment') p.treatments.push(data)
      else if (r.kind === 'bleed') p.symptoms.push(data)
      else if (r.kind === 'question') p.questions.push(data)
      else if (r.kind === 'hospital') p.hospitals.push(data)
      else if (r.kind === 'report') p.reports.push(data)
      else if (r.kind === 'doc') p.docs.push(data)
      else if (r.kind === 'mind') {
        if (data.type === 'feelings') p.mind.feelings.push(data)
        else p.mind.behaviors.push(data)
      }
    }
    p.savedTrials = db.prepare('SELECT trial_key, saved_on, state FROM saved_trial WHERE profile_key=? ORDER BY rowid').all(profileKey)
      .map((s) => ({ trialKey: s.trial_key, savedOn: s.saved_on, state: s.state }))
    return p
  }

  function listProfiles() {
    return db.prepare('SELECT profile_key, name, tag, is_demo, created_on FROM subjects ORDER BY rowid').all()
      .map((s) => ({ profileKey: s.profile_key, name: s.name, tag: s.tag ?? '', isDemo: s.is_demo === 1, createdOn: s.created_on }))
  }

  function bootstrap(currentKey) {
    const profiles = {}
    const order = []
    for (const s of db.prepare('SELECT profile_key FROM subjects ORDER BY rowid').all()) {
      const payload = payloadFor(s.profile_key)
      if (payload) { profiles[s.profile_key] = payload; order.push(s.profile_key) }
    }
    const current = currentKey && profiles[currentKey] ? currentKey : order[0]
    const meta = snapshotMeta()
    return { ok: true, profiles, order, current, snapshotMeta: meta.meta, trialPool: meta.pool, trialPoolMeta: meta.poolMeta }
  }

  /* ---------- 快照：manifest 为准；sqlite 只读检索 ---------- */
  function latestSnapshot() {
    if (!existsSync(researchDir)) return null
    const dirs = readdirSync(researchDir).filter((d) => /^scc-/.test(d)).sort()
    for (const d of dirs.reverse()) {
      const dir = join(researchDir, d)
      const manifestPath = join(dir, 'manifest.json')
      const dbPath = join(dir, 'scc_trials_2026.sqlite')
      if (existsSync(manifestPath) && existsSync(dbPath)) {
        try { return { manifest: JSON.parse(readFileSync(manifestPath, 'utf8')), dbPath } } catch { continue }
      }
    }
    return null
  }
  function snapshotMeta() {
    const snap = latestSnapshot()
    if (!snap) {
      return { meta: { loaded: 0, relevant: 0, snapshotDate: '', source: '未接入快照', channels: [], note: '快照尚未采集（M4）；相关 0 不代表「没有研究」' }, pool: [], poolMeta: { loaded: 0, returned: 0 } }
    }
    const m = snap.manifest
    const db = new (dbCtor())(snap.dbPath, { readOnly: true })
    let pool = []
    try {
      pool = db.prepare('SELECT record_id, title, study_type, source_url, snapshot_date, status_note FROM trials ORDER BY rowid LIMIT 120').all()
        .map((r) => ({
          trialKey: r.record_id, fictional: false, title: r.title, studyType: r.study_type,
          phase: null, region: null, status: r.status_note, summary: null,
          sourceUrl: r.source_url, snapshotDate: r.snapshot_date
        }))
    } catch { pool = [] }
    try { db.close() } catch { /* already closed */ }
    const channels = (m.channels ?? []).map((c) => ({ id: c.id, state: c.state }))
    return {
      meta: {
        loaded: m.recordCount ?? 0, relevant: m.relevantCount ?? 0, snapshotDate: m.snapshotDate,
        source: 'unified-trial-mcp 四通道快照（research/ 四件套，manifest 为准）', channels,
        note: '候选池口径以 manifest 为准：检索词命中才进池，不是全库扫描；相关 0 不代表「没有研究」，通道召回有限。'
      },
      pool,
      poolMeta: { loaded: m.recordCount ?? 0, returned: pool.length, notFullScan: true }
    }
  }
  function dbCtor() { return db.constructor }

  function trialSearch({ keyword = '', status = '', studyType = '', limit = 20 } = {}) {
    const snap = latestSnapshot()
    const honestyNote = '检索基于本地快照（会过期），只做关键词过滤与登记字段透传；登记状态未核实，登记 ≠ 有效 ≠ 可入组；结果不构成入组资格判断。'
    if (!snap) {
      return { ok: true, total: 0, matched: 0, records: [], declaration: '候选池口径：快照尚未采集（M4 未接入）。相关 0 不代表「没有研究」。', honestyNote }
    }
    const sdb = new (dbCtor())(snap.dbPath, { readOnly: true })
    try {
      const total = sdb.prepare('SELECT COUNT(*) AS n FROM trials').get().n
      const like = keyword ? `%${keyword}%` : null
      const rows = sdb.prepare(`SELECT record_id, title, study_type, source_url, snapshot_date, status_note FROM trials
        WHERE (? IS NULL OR title LIKE ?)
        ORDER BY rowid LIMIT ?`).all(like, like, Math.max(1, Math.min(100, limit)))
      const filtered = rows.filter((r) => {
        if (status && !(r.status_note ?? '').includes(status)) return false
        if (studyType && !(r.study_type ?? '').toLowerCase().includes(studyType.toLowerCase())) return false
        return true
      })
      return {
        ok: true,
        total,
        matched: filtered.length,
        records: filtered.map((r) => ({ trialKey: r.record_id, title: r.title, studyType: r.study_type, status: r.status_note, sourceUrl: r.source_url, snapshotDate: r.snapshot_date, statusNote: r.status_note })),
        declaration: `候选池口径：本地快照已载 ${total} 条 · 相关 ${snap.manifest.relevantCount ?? 0} 条 · 本次条件命中 ${filtered.length} 条 · 返回 ${filtered.length} 条（最多 ${limit}）。不是全库扫描；登记状态未核实，不等于正在招募。`,
        honestyNote,
        snapshotDate: snap.manifest.snapshotDate
      }
    } finally {
      try { sdb.close() } catch { /* already closed */ }
    }
  }

  /* ---------- 写入闭环 ---------- */
  function createProfile({ name, tag, facts } = {}) {
    const trimmed = String(name ?? '').trim()
    if (!trimmed) return { ok: false, error: '档案名称不能为空' }
    if (trimmed.length > 40) return { ok: false, error: '档案名称过长（≤40 字）' }
    const key = newProfileKey()
    db.exec('BEGIN')
    try {
      db.prepare('INSERT INTO subjects (profile_key, name, tag, meta, action_plan, is_demo, created_on) VALUES (?,?,?,?,?,0,?)')
        .run(key, trimmed, tag ?? null, null, null, today())
      for (const f of Array.isArray(facts) ? facts : []) {
        if (!f?.key) continue
        const value = f.value == null || String(f.value).trim() === '' ? null : String(f.value)
        if (value == null) continue /* 空值跳过：不落占位串 */
        db.prepare('INSERT INTO profile_facts (profile_key, fact_key, value, status, source, updated_on) VALUES (?,?,?,?,?,?)')
          .run(key, String(f.key), value, f.status === 'confirmed' ? 'confirmed' : 'pending', f.source ?? null, now())
      }
      db.exec('COMMIT')
    } catch (error) {
      try { db.exec('ROLLBACK') } catch { /* 无活动事务 */ }
      throw error
    }
    return { ok: true, profileKey: key, profile: payloadFor(key) }
  }

  function deleteProfile(profileKey) {
    const s = db.prepare('SELECT is_demo FROM subjects WHERE profile_key=?').get(profileKey)
    if (!s) return { ok: false, error: '档案不存在' }
    if (s.is_demo === 1) return { ok: false, error: '演示档案不可删' }
    db.prepare('DELETE FROM subjects WHERE profile_key=?').run(profileKey)
    return { ok: true }
  }

  function addEntry(profileKey, kind, data = {}) {
    if (!KINDS.includes(kind)) return { ok: false, error: `未知记录类型 ${kind}（支持：${KINDS.join('/')}）` }
    const subject = db.prepare('SELECT profile_key FROM subjects WHERE profile_key=?').get(profileKey)
    if (!subject) return { ok: false, error: '档案不存在：' + profileKey }
    const missing = (REQUIRED_FIELDS[kind] || []).filter((f) => data[f] == null || String(data[f]).trim() === '')
    if (missing.length) return { ok: false, error: `缺少必填字段：${missing.join(', ')}` }
    const json = JSON.stringify(data)
    if (json.length > 65536) return { ok: false, error: '单条记录过大（>64KB）' }
    const { rowid, id } = synthIdRow(profileKey, kind, json, data.isPrivate === true || data.is_private === true)
    return { ok: true, id, rowid, kind }
  }
  function synthIdRow(profileKey, kind, json, isPrivate) {
    const info = db.prepare('INSERT INTO entries (id, profile_key, kind, data, is_private, created_on, updated_on, in_use) VALUES (?,?,?,?,?,?,NULL,1)')
      .run('__pending__' + Math.random().toString(36).slice(2), profileKey, kind, json, isPrivate ? 1 : 0, now())
    const rowid = Number(info.lastInsertRowid)
    const id = 'e' + String(rowid).padStart(6, '0')
    db.prepare('UPDATE entries SET id=? WHERE rowid=?').run(id, rowid)
    return { rowid, id }
  }

  function setPrivacy(profileKey, kind, id, isPrivate) {
    const subject = db.prepare('SELECT profile_key FROM subjects WHERE profile_key=?').get(profileKey)
    if (!subject) return { ok: false, error: '档案不存在' }
    /* 寻址①：合成 id（e000001）或演示 id（lb-b21 等——data.id 同名） */
    let row = db.prepare('SELECT rowid FROM entries WHERE profile_key=? AND id=? AND in_use=1').get(profileKey, id)
    /* 寻址②：mind 索引（feel0/family0…）——kind=mind 的 feelings 第 N 条 */
    if (!row && /^feel\d+$/.test(String(id))) {
      const idx = parseInt(id.slice(4), 10)
      const rows = db.prepare("SELECT rowid FROM entries WHERE profile_key=? AND kind='mind' AND in_use=1 ORDER BY rowid").all(profileKey)
        .filter((r) => { try { return JSON.parse(readData(r.rowid)).type === 'feelings' } catch { return false } })
      const target = rows[idx]
      if (target) row = target
    }
    if (!row) return { ok: false, error: '记录不存在：' + id }
    db.prepare('UPDATE entries SET is_private=?, updated_on=? WHERE rowid=?').run(isPrivate ? 1 : 0, now(), row.rowid)
    return { ok: true, id, isPrivate: Boolean(isPrivate) }
  }
  function readData(rowid) {
    return db.prepare('SELECT data FROM entries WHERE rowid=?').get(rowid)?.data ?? '{}'
  }

  /* ---------- saved_trial ---------- */
  function saveTrial(profileKey, { trialKey, state, title, studyType, sourceUrl, snapshotDate } = {}) {
    if (!trialKey) return { ok: false, error: '缺少 trialKey' }
    db.prepare(`INSERT INTO saved_trial (profile_key, trial_key, title, study_type, state, source_url, snapshot_date, saved_on)
      VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(profile_key, trial_key) DO UPDATE SET state=excluded.state, saved_on=excluded.saved_on`)
      .run(profileKey, trialKey, title ?? null, studyType ?? null, state ?? '在跟', sourceUrl ?? null, snapshotDate ?? null, today())
    return { ok: true }
  }
  function unsaveTrial(profileKey, trialKey) {
    const info = db.prepare('DELETE FROM saved_trial WHERE profile_key=? AND trial_key=?').run(profileKey, trialKey)
    if (Number(info.changes) === 0) return { ok: false, error: '收藏不存在（零副作用）' }
    return { ok: true }
  }

  /* ---------- 资料目录落点（服务端二次校验，不只信前端） ---------- */
  function getDataRoot() {
    const row = db.prepare("SELECT value FROM app_setting WHERE key='data_root'").get()
    return row?.value ?? null
  }
  const HOME_EXACT = /^(\/Users\/[^/]+|\/home\/[^/]+|\/root|[A-Za-z]:\\Users\\[^\\]+)$/i
  const FORBIDDEN_DIR = /((Desktop|桌面)$|(Downloads?|下载(夹)?)$|^(\/tmp|\/private\/tmp|\/var\/folders\/|\/private\/var\/folders\/))/i
  function rejectDir(dir) {
    const p = String(dir || '').trim().replace(/\/+$/, '')
    if (!p) return '空路径'
    if (p === '/') return '文件系统根目录'
    if (HOME_EXACT.test(p)) return '本机主目录本身'
    if (FORBIDDEN_DIR.test(p)) return '桌面 / 下载根目录 / tmp 不允许作为资料目录'
    return null
  }
  function setDataRoot(dir) {
    const reason = rejectDir(dir)
    if (reason) return { ok: false, error: '不能选择这个目录：' + reason }
    db.prepare("INSERT INTO app_setting (key, value, updated_on) VALUES ('data_root', ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_on=excluded.updated_on")
      .run(String(dir), now())
    return { ok: true, dir: String(dir), note: '已写入本机设置；重启 Desktop 后新库在新目录打开，旧目录数据不会自动搬迁。' }
  }

  /* ---------- 导出预览（三出口过滤同一谓词） ---------- */
  function exportPreview(profileKey) {
    const p = payloadFor(profileKey)
    if (!p) return { ok: false, error: '档案不存在' }
    const isPriv = (x) => x && (x.isPrivate === true)
    const sections = []
    sections.push(`档案：${p.name}${p.isDemo ? '（演示）' : ''}`)
    if (p.lesions.length) sections.push('皮损：\n' + p.lesions.filter((x) => !isPriv(x)).map((l) => `- ${l.site} ${l.procedure ?? ''} ${l.procedureDate ?? ''}`).join('\n'))
    if (p.labs.length) sections.push('化验（最近 10 条）：\n' + p.labs.filter((x) => !isPriv(x)).slice(-10).map((l) => `- ${l.date} ${l.metric} ${l.value}${l.unit ?? ''}`).join('\n'))
    if (p.treatments.length) sections.push('治疗：\n' + p.treatments.filter((x) => !isPriv(x)).map((t) => `- ${t.type} ${t.name ?? ''} ${t.startDate ?? ''}`).join('\n'))
    if (p.questions.length) sections.push('问题清单：\n' + p.questions.filter((x) => !isPriv(x)).map((q) => `- [${q.asked ? '已问' : '待问'}] ${q.text}`).join('\n'))
    const privCount = [p.labs, p.lesions, p.treatments, p.questions].flat().filter(isPriv).length
      + (p.mind.feelings.filter(isPriv).length)
    if (privCount) sections.push(`（另有 ${privCount} 条私密记录未包含在导出中）`)
    return { ok: true, text: sections.join('\n\n') }
  }

  function health() {
    const subjects = db.prepare('SELECT COUNT(*) AS n FROM subjects').get().n
    const entries = db.prepare('SELECT COUNT(*) AS n FROM entries').get().n
    return { ok: true, subjects, entries, kinds: KINDS, dataRoot: getDataRoot() }
  }

  return {
    payloadFor, listProfiles, bootstrap, snapshotMeta, trialSearch,
    createProfile, deleteProfile, addEntry, setPrivacy, saveTrial, unsaveTrial,
    getDataRoot, setDataRoot, exportPreview, health, KINDS
  }
}
