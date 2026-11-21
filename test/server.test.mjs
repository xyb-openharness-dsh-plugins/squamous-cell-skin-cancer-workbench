/* server · HTTP 层断言（路由/鉴权/body 上限/JSON 400/静态 404 不回 index.html） */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createHandler } from '../dsh/server.js'
import { openStore } from '../dsh/store.js'
import { createWorkbench } from '../dsh/workbench.js'

function makeServices() {
  const dir = mkdtempSync(join(tmpdir(), 'scc-srv-'))
  const { db } = openStore(join(dir, 't.sqlite'))
  return createWorkbench(db, { researchDir: join(dir, 'empty') })
}

function mockRes() {
  const res = { statusCode: 0, headers: null, body: null, ended: false }
  res.writeHead = (code, headers) => { res.statusCode = code; res.headers = headers }
  res.end = (text) => { res.body = text ?? ''; res.ended = true }
  return res
}
function mockReq(method, url, body) {
  const req = { method, url, on: (ev, cb) => { if (ev === 'end') cb() }, destroy: () => {} }
  if (body !== undefined) req.on = (ev, cb) => { if (ev === 'data') cb(Buffer.from(JSON.stringify(body))); if (ev === 'end') cb() }
  return req
}

test('health/bootstrap/trials 路由 + 错误形状', () => {
  const services = makeServices()
  const handler = createHandler({ services, publicDir: '/nonexistent', version: '0.1.0', prefix: '/api/squamous-cell-skin-cancer-workbench' })
  let res = mockRes()
  handler(mockReq('GET', '/api/squamous-cell-skin-cancer-workbench/health'), res)
  assert.equal(res.statusCode, 200)
  const health = JSON.parse(res.body)
  assert.equal(health.ok, true)
  assert.ok(health.capabilities.includes('subjects'))

  res = mockRes()
  handler(mockReq('GET', '/api/squamous-cell-skin-cancer-workbench/bootstrap'), res)
  assert.equal(res.statusCode, 200)
  const boot = JSON.parse(res.body)
  assert.equal(boot.ok, true)
  assert.equal(boot.order.length, 2, 'demo 两套档案')
  assert.ok(boot.profiles['demo-a'].isDemo, 'demo 标记在 bootstrap 里')

  res = mockRes()
  handler(mockReq('GET', '/api/squamous-cell-skin-cancer-workbench/nope'), res)
  assert.equal(res.statusCode, 404)
  assert.ok(JSON.parse(res.body).error.includes('未知 API 路径'))

  res = mockRes()
  handler(mockReq('POST', '/api/squamous-cell-skin-cancer-workbench/bootstrap'), res)
  assert.equal(res.statusCode, 405)
})

test('POST subjects → INSERT；bad JSON → 400 可读；超大 body → 413', () => {
  const services = makeServices()
  const handler = createHandler({ services, publicDir: '/nonexistent', version: '0.1.0' })
  let res = mockRes()
  handler(mockReq('POST', '/subjects', { name: 'A' }), res)
  assert.equal(res.statusCode, 200)
  const created = JSON.parse(res.body)
  assert.equal(created.ok, true)
  assert.ok(created.profileKey)
  assert.equal(created.profile.isDemo, false, 'POST 新建 is_demo=0')

  res = mockRes()
  const bad = { method: 'POST', url: '/subjects', on: (ev, cb) => { if (ev === 'data') cb(Buffer.from('{oops')); if (ev === 'end') cb() }, destroy: () => {} }
  handler(bad, res)
  assert.equal(res.statusCode, 400)
  assert.ok(JSON.parse(res.body).error.includes('JSON 解析失败'), '坏 JSON 报 400 可读错误')

  res = mockRes()
  const big = { method: 'POST', url: '/subjects', on: (ev, cb) => { if (ev === 'data') cb(Buffer.alloc(65 * 1024)); if (ev === 'end') cb() }, destroy: () => {} }
  handler(big, res)
  assert.equal(res.statusCode, 413)
})

test('addEntry 路由：八类 kind 全通 + 未知 kind 400', () => {
  const services = makeServices()
  const handler = createHandler({ services, publicDir: '/nonexistent', version: '0.1.0' })
  let res = mockRes()
  handler(mockReq('POST', '/subjects', { name: 'B' }), res)
  const { profileKey } = JSON.parse(res.body)
  const kinds = ['lab', 'treatment', 'question', 'hospital', 'report', 'doc', 'mind', 'bleed', 'lesion']
  for (const kind of kinds) {
    res = mockRes()
    handler(mockReq('POST', `/subjects/${profileKey}/${kind}`, { metric: 'ANC', value: 1, date: '2026-11-21', text: 'x', name: 'x', date2: null, type: 'feelings', kind: '乏力', site: '鼻部', startDate: '2026-11-21' }), res)
    assert.equal(res.statusCode, 200, `${kind} POST 应 200：${res.body}`)
    assert.equal(JSON.parse(res.body).ok, true)
  }
  res = mockRes()
  handler(mockReq('POST', `/subjects/${profileKey}/diagnosis`, {}), res)
  assert.equal(res.statusCode, 400, '未知 kind 400（也守 Q38 判读列）')
})

test('静态 UI：存在文件回 200；缺失 404 纯文本（不把 index.html 当兜底）', () => {
  const services = makeServices()
  const publicDir = join(dirname(new URL(import.meta.url).pathname), '..', 'public')
  const handler = createHandler({ services, publicDir, version: '0.1.0' })
  let res = mockRes()
  handler(mockReq('GET', '/ui/index.html'), res)
  assert.equal(res.statusCode, 200)
  assert.ok(String(res.headers['content-type']).includes('text/html'))
  res = mockRes()
  handler(mockReq('GET', '/ui/definitely-missing.js'), res)
  assert.equal(res.statusCode, 404)
  assert.ok(!String(res.body).includes('<!doctype'), '404 不回 index.html')

  /* 真机外壳 iframe 的 src 是 UI_ENTRY 带尾斜杠（2026-11-21 真机 404 教训） */
  res = mockRes()
  handler(mockReq('GET', '/ui/'), res)
  assert.equal(res.statusCode, 200)
  assert.ok(String(res.headers['content-type']).includes('text/html'))

  /* migrate-public 占位符必须由静态服务注入（真机曾显示裸 __VERSION_DISPLAY__） */
  res = mockRes()
  handler(mockReq('GET', '/ui/index.html'), res)
  const html = res.body.toString('utf8')
  assert.ok(!html.includes('__VERSION_DISPLAY__'), 'html 占位符已注入')
  assert.ok(html.includes('v0.1.0'), 'html 注入了版本号（该测试 handler 注入的 version=0.1.0）')
  res = mockRes()
  handler(mockReq('GET', '/ui/app.js'), res)
  const appjs = res.body.toString('utf8')
  assert.ok(!appjs.includes('__VERSION_DISPLAY__'), 'app.js 占位符已注入')
})

function await_import_path() {
  // node:path 静态导入的包装（测试文件内联小工具）
  return { join: (...a) => a.reduce((p, c) => p + '/' + c).replace(/\/+/g, '/'), dirname: (p) => p.split('/').slice(0, -1).join('/') }
}

test('鉴权：auth 返回 rejection → 503', () => {
  const services = makeServices()
  const handler = createHandler({ services, publicDir: '/nonexistent', version: '0.1.0', auth: () => ({ status: 401 }) })
  const res = mockRes()
  handler(mockReq('GET', '/health'), res)
  assert.equal(res.statusCode, 503)
})
