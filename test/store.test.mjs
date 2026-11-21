/* store · 迁移 ledger / demo 幂等 / 历史迁移改坏必须拒绝开库 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore, migrate } from '../dsh/store.js'
import { createHash } from 'node:crypto'

test('迁移 ledger：幂等重开 + demo 不重复播种', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scc-store-'))
  const dbPath = join(dir, 't.sqlite')
  const first = openStore(dbPath)
  assert.equal(first.applied >= 2, true, '至少应用两个迁移文件')
  assert.ok(first.demoEntries > 0, '首次开库播种 demo 记录')
  const subjects1 = first.db.prepare('SELECT COUNT(*) AS n FROM subjects').get().n
  const second = openStore(dbPath)
  const subjects2 = second.db.prepare('SELECT COUNT(*) AS n FROM subjects').get().n
  assert.equal(subjects1, subjects2, '重开不重复播种')
  assert.equal(second.demoEntries, 0)
})

test('demo 数据与原型 demo-data.js 同源（parity 基线）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scc-store-'))
  const { db } = openStore(join(dir, 't.sqlite'))
  const demo = db.prepare("SELECT profile_key, name, is_demo FROM subjects WHERE is_demo=1 ORDER BY rowid").all()
  assert.equal(demo.length, 2, '两套合成档案')
  assert.ok(demo[0].name.includes('A') && demo[1].name.includes('B'), 'A/B 两套')
  const labsB = db.prepare("SELECT COUNT(*) AS n FROM entries WHERE profile_key=? AND kind='lab'").get(demo[1].profile_key).n
  assert.equal(labsB, 21, 'B 档案 21 条化验（与原型 demo-data 一致）')
  /* A 套＝刚确诊、记录少，但**不能是零化验**：一图秀/指标卡要有可渲染的最少数据
     （≥2 时间点 × ≥2 指标）；「零条覆盖」由 docs/symptoms 等空集合承担。 */
  const labsA = db.prepare("SELECT COUNT(*) AS n FROM entries WHERE profile_key=? AND kind='lab'").get(demo[0].profile_key).n
  assert.ok(labsA >= 4, `A 档案应有基础化验（≥4 条，当前 ${labsA}）`)
  const datesA = db.prepare("SELECT DISTINCT created_on FROM entries WHERE profile_key=? AND kind='lab'").all(demo[0].profile_key).length
  assert.ok(datesA >= 2, `A 档案化验应覆盖 ≥2 个时间点（当前 ${datesA}）`)
  const docsA = db.prepare("SELECT COUNT(*) AS n FROM entries WHERE profile_key=? AND kind='doc'").get(demo[0].profile_key).n
  assert.equal(docsA, 0, 'A 档案无文件登记（零条覆盖由空集合承担）')
})

test('历史迁移被改 → migrate 拒绝（ledger hash 不一致即红）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scc-store-'))
  const { db, applied } = openStore(join(dir, 't.sqlite'))
  assert.ok(applied >= 2)
  const fake = createHash('sha256').update('tampered').digest('hex')
  db.prepare('UPDATE schema_migrations SET hash=? WHERE name=?').run(fake, '0001_initial.sql')
  assert.throws(
    () => migrate(db),
    /与 ledger 记录不一致/,
    'hash 不一致必须抛，拒绝开库'
  )
})
