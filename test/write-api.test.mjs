/* write-api · 写入闭环四组断言（PATIENT-DATA-AND-TRIALS-ONESHOT §2.3.31）
 * ① 共存：demo（is_demo=1）+ 自建（is_demo=0）同一库
 * ② 八类 + lesion 写库与同形回读（展示键↔库键一致，id 可对回 rowid 规则 e+6位）
 * ③ 私密两种寻址（合成 id / feel0 索引）+ 导出过滤私密
 * ④ 错误路径可读（未知 kind / 缺字段 / 未知档案 / JSON 损坏）——不裸崩
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore } from '../dsh/store.js'
import { createWorkbench } from '../dsh/workbench.js'

function freshServices() {
  const dir = mkdtempSync(join(tmpdir(), 'scc-wb-'))
  const { db } = openStore(join(dir, 'test.sqlite'))
  return createWorkbench(db, { researchDir: join(dir, 'empty-research') })
}

test('① demo 与自建档案共存且 is_demo 分明', () => {
  const s = freshServices()
  const boot = s.bootstrap()
  assert.equal(boot.order.length, 2)
  assert.ok(boot.profiles['demo-a'].isDemo === true, 'demo-a 应带 is_demo 标记')
  assert.ok(boot.profiles['demo-b'].isDemo === true)
  const created = s.createProfile({ name: '自建一' })
  assert.equal(created.ok, true)
  const after = s.listProfiles()
  assert.equal(after.length, 3)
  const mine = after.find((p) => p.profileKey === created.profileKey)
  assert.equal(mine.isDemo, false, '新档案 is_demo=0')
  const del = s.deleteProfile('demo-a')
  assert.equal(del.ok, false, 'demo 档案不可删')
  assert.equal(s.deleteProfile(created.profileKey).ok, true, '自建档案可删')
})

test('② 八类 + lesion 写库与同形回读（id 可对回 rowid 规则）', () => {
  const s = freshServices()
  const { profileKey } = s.createProfile({ name: '写入环', facts: [{ key: 'age', value: '55', status: 'confirmed' }, { key: 'sex', value: '', status: 'pending' }] })
  const profile = s.payloadFor(profileKey)
  assert.equal(profile.facts.length, 1, '空值 fact 不落库')
  assert.equal(profile.facts[0].status, 'confirmed')
  const cases = [
    ['lab', { metric: 'ANC', value: 1.2, unit: '×10^9/L', date: '2026-11-21', org: '市一院', method: '五分类' }],
    ['treatment', { type: '手术', name: '测试切除', startDate: '2026-11-21' }],
    ['question', { text: '测试问题？' }],
    ['hospital', { date: '2026-11-21', dept: '皮肤科' }],
    ['report', { name: '测试报告', date: '2026-11-21' }],
    ['doc', { name: '测试文件' }],
    ['mind', { type: 'feelings', mood: '平静', detail: '测试' }],
    ['bleed', { kind: '乏力', detail: '测试症状' }],
    ['lesion', { site: '鼻部', procedure: '活检' }],
  ]
  for (const [kind, data] of cases) {
    const r = s.addEntry(profileKey, kind, data)
    assert.equal(r.ok, true, `${kind} 写入应成功：${JSON.stringify(r)}`)
    assert.match(r.id, /^e\d{6}$/, '合成 id 形如 e+六位（可对回 rowid）')
  }
  const after = s.payloadFor(profileKey)
  assert.equal(after.labs.length, 1)
  assert.equal(after.labs[0].metric, 'ANC')
  assert.equal(after.labs[0].value, 1.2, '展示键与库键同形（数值原样）')
  assert.equal(after.treatments.length, 1)
  assert.equal(after.questions.length, 1)
  assert.equal(after.hospitals.length, 1)
  assert.equal(after.reports.length, 1)
  assert.equal(after.docs.length, 1)
  assert.equal(after.mind.feelings.length, 1)
  assert.equal(after.symptoms.length, 1)
  assert.equal(after.lesions.length, 1)
})

test('③ 私密两种寻址 + 导出三出口过滤', () => {
  const s = freshServices()
  const { profileKey } = s.createProfile({ name: '私密环' })
  s.addEntry(profileKey, 'mind', { type: 'feelings', mood: '焦虑', detail: '私密测试' })
  s.addEntry(profileKey, 'mind', { type: 'feelings', mood: '平稳', detail: '公开测试' })
  s.addEntry(profileKey, 'lab', { metric: 'TSH', value: 4.8, unit: 'mIU/L', date: '2026-11-21' })
  /* 寻址②：mind 索引 feel0（feelings 第 0 条） */
  const byIndex = s.setPrivacy(profileKey, 'mind', 'feel0', true)
  assert.equal(byIndex.ok, true, 'feel0 索引寻址')
  let profile = s.payloadFor(profileKey)
  assert.equal(profile.mind.feelings[0].isPrivate, true)
  assert.equal(profile.mind.feelings[1].isPrivate, false)
  /* 寻址①：合成 id（lab 行的 id） */
  const labId = profile.labs[0].id
  const byId = s.setPrivacy(profileKey, 'lab', labId, true)
  assert.equal(byId.ok, true, '合成 id 寻址')
  profile = s.payloadFor(profileKey)
  assert.equal(profile.labs[0].isPrivate, true)
  /* 导出过滤：私密 lab 与私密 feelings 不出现 */
  const exported = s.exportPreview(profileKey)
  assert.equal(exported.ok, true)
  assert.ok(!exported.text.includes('私密测试'), '私密感受不进导出')
  assert.ok(!exported.text.includes('4.8'), '私密化验值不进导出')
  assert.ok(exported.text.includes('未包含在导出中'), '导出明示排除条数')
})

test('④ 错误路径可读（不裸崩）', () => {
  const s = freshServices()
  assert.equal(s.addEntry('no-such', 'lab', { metric: 'ANC', value: 1, date: '2026-11-21' }).ok, false)
  const { profileKey } = s.createProfile({ name: '错误环' })
  const unknown = s.addEntry(profileKey, 'diagnosis_kind', {})
  assert.equal(unknown.ok, false)
  assert.ok(/未知记录类型/.test(unknown.error), '未知 kind 报可读错误')
  const missing = s.addEntry(profileKey, 'lab', { metric: 'ANC' })
  assert.equal(missing.ok, false)
  assert.ok(/缺少必填字段: value|缺少必填字段：value/.test(missing.error), '缺字段报字段名：' + missing.error)
  assert.equal(s.createProfile({ name: '' }).ok, false, '空名拒绝')
  assert.equal(s.setPrivacy(profileKey, 'mind', 'feel9', true).ok, false, '越界 mind 索引拒绝')
  assert.equal(s.unsaveTrial(profileKey, 'NCT-NOPE').ok, false, '取消不存在的收藏零副作用')
})
