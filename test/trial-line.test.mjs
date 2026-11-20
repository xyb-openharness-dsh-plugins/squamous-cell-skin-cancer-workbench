/* trial-line · 试验线三组纯函数断言 + trialMatch 服务断言（ONESHOT §1.4.19）
 * ① 相关给分；② 不相关硬性 ✕ 低分（hard 单列）；③ 可对照 <2 无百分数
 * ④ services.trialSearch：total=manifest.recordCount（全表计数）+ honestyNote/declaration 恒在
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { openStore } from '../dsh/store.js'
import { createWorkbench } from '../dsh/workbench.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)

function loadTrialMatch() {
  const stub = {}
  new Function('window', require('node:fs').readFileSync(join(ROOT, 'prototypes/v0.2/trial-match.js'), 'utf8'))(stub)
  return stub.window ? stub.window.CSCCTrialMatch : stub.CSCCTrialMatch || globalThis.CSCCTrialMatch
}

const factsFull = [
  { key: 'age', label: '年龄', value: '68 岁', status: 'confirmed', source: '自述' },
  { key: 'diagnosis', label: '诊断', value: '皮肤鳞状细胞癌', status: 'confirmed' },
  { key: 'region', label: '地区', value: '江苏', status: 'confirmed' }
]
const trialSCC = { trialKey: 'T1', title: '皮肤鳞状细胞癌免疫治疗研究', studyType: '观察性研究', region: '多中心' }
const trialOther = { trialKey: 'T2', title: '黑色素瘤辅助治疗研究', studyType: '干预性研究', region: '多中心' }

test('① 相关研究给分（符合÷已对照，100%）', () => {
  const M = loadTrialMatch()
  const r = M.matchOne(trialSCC, factsFull)
  assert.equal(r.band, 'matched')
  assert.equal(r.pct, 100)
  assert.equal(r.comparedCount, 3)
  assert.ok(r.checks.every((c) => c.state !== undefined))
})

test('② 不相关瘤种 → 硬性 ✕、单列 hard、无百分数', () => {
  const M = loadTrialMatch()
  const r = M.matchOne(trialOther, factsFull)
  assert.equal(r.band, 'hard')
  assert.equal(r.pct, null)
  const dx = r.checks.find((c) => c.criterion === '诊断相符')
  assert.equal(dx.state, '✕')
  assert.equal(dx.hard, true)
  const all = M.matchAll([trialSCC, trialOther], factsFull)
  assert.equal(all.results[all.results.length - 1].band, 'hard', 'hard 单列排末')
})

test('③ 可对照 <2 → 无百分数、需补充信息；待确认不进分母', () => {
  const M = loadTrialMatch()
  const r = M.matchOne(trialSCC, [{ key: 'age', value: '68', status: 'confirmed' }])
  assert.equal(r.band, 'needInfo')
  assert.equal(r.pct, null, '<2 不给百分数')
  const pending = M.matchOne(trialSCC, [
    { key: 'age', value: '68', status: 'confirmed' },
    { key: 'high_risk_features', value: '', status: 'pending' }
  ])
  assert.equal(pending.pendingCount, 1)
  assert.ok(pending.comparedCount <= 1, '待确认不进已对照分母')
  assert.equal(pending.pct, null)
})

test('④ trialSearch：total=manifest.recordCount 全表计数 + honestyNote 恒在', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scc-snap-'))
  const { db } = openStore(join(dir, 't.sqlite'))
  const researchDir = readdirSync(join(ROOT, 'research')).filter((d) => d.startsWith('scc-')).length
    ? join(ROOT, 'research')
    : null
  if (!researchDir) return assert.ok(true, '本机无快照时跳过（M4 在 CI 无产物）')
  const s = createWorkbench(db, { researchDir })
  const res = s.trialSearch({ keyword: '皮肤鳞', limit: 10 })
  assert.equal(res.ok, true)
  const { readFileSync } = require('node:fs')
  const manifest = JSON.parse(readFileSync(join(researchDir, readdirSync(researchDir).filter((d) => d.startsWith('scc-')).sort().pop(), 'manifest.json'), 'utf8'))
  assert.equal(res.total, manifest.recordCount, 'total 用全表计数（不是过滤后条数）')
  assert.ok(res.honestyNote.includes('未核实'), 'honestyNote 含未核实')
  assert.ok(res.declaration.includes('不是全库扫描'), 'declaration 候选池口径')
  assert.ok(res.declaration.includes(`相关 ${manifest.relevantCount}`), 'declaration 带相关条数')
})
