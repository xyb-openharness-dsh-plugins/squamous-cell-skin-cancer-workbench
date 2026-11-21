/* dsh/store.js · 开库 + 迁移 ledger + demo 播种
 * 口径：
 *   * 迁移只前进不改历史：schema/*.sql 按文件名排序执行；ledger 记 name+sha256，
 *     历史迁移被改动（hash 不一致）→ 拒绝开库（不修绿）。
 *   * demo 播种幂等：subjects.is_demo=1，重复开库不重复种。
 *   * data_root 持久化在 app_setting；open() 时用户目录优先于 cordis 默认（见 workbench.resolveDbPath）。
 */
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCHEMA_DIR = join(dirname(dirname(fileURLToPath(import.meta.url))), 'schema')

function sha256(text) { return createHash('sha256').update(text).digest('hex') }

export function migrate(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    hash TEXT NOT NULL,
    applied_on TEXT NOT NULL
  )`)
  const files = existsSync(SCHEMA_DIR)
    ? readdirSync(SCHEMA_DIR).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()
    : []
  const applied = new Map(db.prepare('SELECT name, hash FROM schema_migrations').all().map((r) => [r.name, r.hash]))
  for (const file of files) {
    const sql = readFileSync(join(SCHEMA_DIR, file), 'utf8')
    const hash = sha256(sql)
    if (applied.has(file)) {
      if (applied.get(file) !== hash) {
        throw new Error(`迁移 ${file} 与 ledger 记录不一致（历史迁移被改，拒绝开库）。当前=${hash.slice(0, 12)} ledger=${applied.get(file).slice(0, 12)}`)
      }
      continue
    }
    try {
      db.exec('BEGIN')
      db.exec(sql)
      db.prepare('INSERT INTO schema_migrations (name, hash, applied_on) VALUES (?,?,?)')
        .run(file, hash, new Date().toISOString().slice(0, 19).replace('T', ' '))
      db.exec('COMMIT')
    } catch (error) {
      try { db.exec('ROLLBACK') } catch { /* 无活动事务 */ }
      throw new Error(`迁移 ${file} 执行失败：${error.message}`)
    }
  }
  return files.length
}

/* demo 播种：单一事实源是 prototypes/v0.2/demo-data.js（window.DEMO_DATA 形状）。
 * 两套合成档案 A/B：is_demo=1、不可删；重复开库跳过。 */
export function seedDemo(db, demoData) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM subjects WHERE is_demo=1').get().n
  if (count > 0) return 0
  const insertSubject = db.prepare('INSERT INTO subjects (profile_key, name, tag, meta, action_plan, is_demo, created_on) VALUES (?,?,?,?,?,1,?)')
  const insertFact = db.prepare('INSERT INTO profile_facts (profile_key, fact_key, value, status, source, updated_on) VALUES (?,?,?,?,?,?)')
  const insertEntry = db.prepare('INSERT INTO entries (id, profile_key, kind, data, is_private, created_on, updated_on, in_use) VALUES (?,?,?,?,?,?,?,1)')
  let n = 0
  db.exec('BEGIN')
  const seed = () => {
    for (const key of demoData.order) {
      const p = demoData.profiles[key]
      const pk = `demo-${key.toLowerCase()}`
      insertSubject.run(pk, p.name, p.tag ?? '', p.demoNote ? JSON.stringify({ demoNote: p.demoNote, summary: p.summary }) : null, null, p.createdOn ?? '')
      for (const f of p.facts ?? []) {
        insertFact.run(pk, f.key, f.value ?? null, f.status === 'confirmed' ? 'confirmed' : 'pending', f.source ?? null, p.createdOn ?? '')
      }
      const rows = []
      for (const l of p.lesions ?? []) rows.push(['lesion', l, l.isPrivate])
      for (const l of p.labs ?? []) rows.push(['lab', l, l.isPrivate])
      for (const t of p.treatments ?? []) rows.push(['treatment', t, t.isPrivate])
      for (const b of p.symptoms ?? []) rows.push(['bleed', b, b.isPrivate])
      for (const q of p.questions ?? []) rows.push(['question', q, q.isPrivate])
      for (const h of p.hospitals ?? []) rows.push(['hospital', h, h.isPrivate])
      for (const r of p.reports ?? []) rows.push(['report', r, r.isPrivate])
      for (const d of p.docs ?? []) rows.push(['doc', d, d.isPrivate])
      for (const b of p.mind?.behaviors ?? []) rows.push(['mind', { type: 'behaviors', ...b }, b.isPrivate])
      for (const f of p.mind?.feelings ?? []) rows.push(['mind', { type: 'feelings', ...f }, f.isPrivate])
      for (const [kind, data, priv] of rows) {
        insertEntry.run(`${pk}-${kind}-${++n}`, pk, kind, JSON.stringify(data), priv ? 1 : 0, data.date ?? data.savedOn ?? p.createdOn ?? '', null)
      }
      for (const s of p.savedTrials ?? []) {
        db.prepare('INSERT OR IGNORE INTO saved_trial (profile_key, trial_key, title, study_type, state, source_url, snapshot_date, saved_on) VALUES (?,?,?,?,?,?,?,?)')
          .run(pk, s.trialKey, null, null, s.state, null, null, s.savedOn)
      }
    }
  }
  try { seed(); db.exec('COMMIT') } catch (error) { try { db.exec('ROLLBACK') } catch { /* ignore */ } throw error }
  return n
}

/* 加载 demo 种子数据（node 下用桩 window 求值）
 * 读取顺序：public/demo-data.js（随包发布，装机形态）→ prototypes/v0.2/demo-data.js（源码树，开发形态）。
 * 装机 tgz 不含 prototypes/——种子必须读随包副本（L160：源码树路径在装机副本上是 ENOENT=激活失败）。
 * 单一事实源不变：public/demo-data.js 由 scripts/migrate-public.mjs 从原型逐字节复制。 */
export function loadDemoData() {
  const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
  const candidates = [join(ROOT, 'public', 'demo-data.js'), join(ROOT, 'prototypes', 'v0.2', 'demo-data.js')]
  for (const path of candidates) {
    if (!existsSync(path)) continue
    const stub = {}
    new Function('window', readFileSync(path, 'utf8'))(stub)
    if (stub.DEMO_DATA) return stub.DEMO_DATA
  }
  throw new Error('demo 种子缺失：public/demo-data.js 与 prototypes/v0.2/demo-data.js 均不可读（检查 npm pack files 是否含 public）')
}

export function openStore(file) {
  const firstTime = !existsSync(file)
  if (firstTime) {
    const dir = dirname(file)
    if (dir && !existsSync(dir)) {
      try { mkdirSync(dir, { recursive: true }) } catch { /* 无权限交给 DatabaseSync 报错 */ }
    }
  }
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  const applied = migrate(db)
  const demoEntries = firstTime || db.prepare('SELECT COUNT(*) AS n FROM subjects WHERE is_demo=1').get().n === 0
    ? seedDemo(db, loadDemoData())
    : 0
  return { db, applied, demoEntries }
}
