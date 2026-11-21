/* ui-parity · public/ 与 prototypes/v0.2 定点移植一致性（与 scripts/check-ui-parity.mjs 同判据） */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILES, expected } from '../scripts/migrate-public.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BYTE_COPY = ['style.css', 'demo-data.js', 'primer-data.js', 'primer.js', 'primer.css', 'trial-match.js']

test('public 六件逐字节复制 + 两件仅白名单替换', () => {
  for (const f of BYTE_COPY) {
    const proto = readFileSync(join(ROOT, 'prototypes/v0.2', f))
    const pub = readFileSync(join(ROOT, 'public', f))
    assert.ok(proto.equals(pub), `public/${f} 必须与原型逐字节一致`)
  }
  for (const f of FILES) {
    const pub = readFileSync(join(ROOT, 'public', f), 'utf8')
    assert.equal(pub, expected(f), `public/${f} 必须等于原型+白名单替换点`)
  }
})

test('开发版不含风格选择器（demo 确认专用，定稿后必须关闭）', () => {
  const app = readFileSync(join(ROOT, 'public/app.js'), 'utf8')
  assert.ok(app.includes('var SHOW_STYLE_PICKER = false'), 'SHOW_STYLE_PICKER 必须为 false')
  assert.ok(!/var SHOW_STYLE_PICKER = true/.test(app), '不许残留 true（选择器会在开发版出现）')
  const proto = readFileSync(join(ROOT, 'prototypes/v0.2/app.js'), 'utf8')
  assert.ok(proto.includes('var SHOW_STYLE_PICKER = true'), '原型保留选择器（demo 确认用）')
})

test('开发版替换点真实生效（noindex + 版本占位 + bootstrap 块）', () => {
  const html = readFileSync(join(ROOT, 'public/index.html'), 'utf8')
  assert.ok(html.includes('noindex,nofollow'), 'noindex')
  assert.ok(html.includes('__VERSION_DISPLAY__'), '版本占位留给 server.js 注入')
  const app = readFileSync(join(ROOT, 'public/app.js'), 'utf8')
  assert.ok(app.includes('bootstrap'), 'bootstrap 混合源块已注入')
  assert.ok(app.includes("if (location.protocol === 'file:') return"), 'file:// 回退演示数据')
})
