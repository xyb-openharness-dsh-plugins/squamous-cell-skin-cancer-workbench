#!/usr/bin/env node
/* 全量渲染探针（M2）：扫本仓 prototypes/v0.2 的全部叶子路由（两套合成档案），断言：
 *  ① 每条路由 view-root 非空且无 JS 异常；② 两套档案都渲染；③ 截图存 docs/shots/m2。
 * 用法：node scripts/probe-squamous-cell-skin-cancer-m2.mjs [--url http://127.0.0.1:PORT/prototypes/v0.2/index.html]
 * 家族防呆：无 --url 时默认 file:// 打本仓原型（不是 starter examples）；--url 指向 /examples/ 直接拒绝。
 */
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const argOf = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null }
const explicitUrl = argOf('--url')
if (explicitUrl && /\/examples\//.test(explicitUrl)) {
  console.error('✗ --url 指向 examples 参考页，不是本仓原型；结果不得作为本仓证据。')
  process.exit(2)
}
const APP_URL = explicitUrl || 'file://' + join(ROOT, 'prototypes', 'v0.2', 'index.html')

/* 叶子路由（与 prototypes/v0.2/app.js 的 ROUTES 保持一致；check-probe-coverage 会对账） */
const LEAF_ROUTES = [
  'home', 'lesions', 'treatments', 'visits', 'reports', 'mind',
  'labs/cards', 'labs/chart',
  'clinical/match', 'clinical/search', 'clinical/saved',
  'settings/profiles', 'settings/datadir', 'settings/clinicaldb', 'settings/privacy', 'settings/about'
]

const SHOTS = join(ROOT, 'docs', 'shots', 'm2')
mkdirSync(join(SHOTS, 'demo1'), { recursive: true })
mkdirSync(join(SHOTS, 'demo2'), { recursive: true })

const require = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/')
const puppeteer = require('puppeteer-core')

function findChrome() {
  const cands = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome Canary'].filter(Boolean)
  for (const c of cands) { try { require('fs').accessSync(c) ; return c } catch {} }
  return null
}

const chrome = findChrome()
if (!chrome) { console.log('找不到 Chrome：设 CHROME_PATH 重试。'); process.exit(2) }
const browser = await puppeteer.launch({ headless: 'new', executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 940 })
const errors = []
page.on('pageerror', e => errors.push(String(e)))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })

const results = []
const check = (id, ok, note) => { results.push({ id, ok }); console.log((ok ? 'PASS' : 'FAIL'), id, '—', note) }

await page.goto(APP_URL, { waitUntil: 'networkidle0', timeout: 20000 })
await new Promise(r => setTimeout(r, 400))

async function switchProfile(key) {
  await page.evaluate(k => { window.__SCC_APP__.state.profileKey = k }, key)
  await page.evaluate(() => window.dispatchEvent(new Event('hashchange')))
  await new Promise(r => setTimeout(r, 150))
}
async function gotoRoute(route) {
  const [view, sub] = route.split('/')
  await page.evaluate((v, s) => {
    location.hash = '#view=' + v + (s ? '&sub=' + s : '')
    window.dispatchEvent(new Event('hashchange'))
  }, view, sub || null)
  await new Promise(r => setTimeout(r, 250))
}

const profNames = { demo1: 'A', demo2: 'B' }
let shotN = 0
for (const prof of ['demo1', 'demo2']) {
  await switchProfile(profNames[prof])
  for (const route of LEAF_ROUTES) {
    await gotoRoute(route)
    const state = await page.evaluate(() => {
      const root = document.getElementById('view-root')
      return { len: root ? root.innerHTML.length : 0, crumb: document.getElementById('breadcrumb')?.textContent || '' }
    })
    const ok = state.len > 200
    check(`render:${prof}:${route}`, ok, `len=${state.len} crumb=${state.crumb}`)
    if (ok) {
      shotN++
      const file = join(SHOTS, prof, route.replace('/', '__') + '.png')
      await page.screenshot({ path: file })
      writeFileSync(file + '.ok', String(state.len))
    }
  }
}

check('E0', errors.length === 0, '全程 0 未捕获异常: ' + errors.slice(0, 3).join(' / '))
check('shots', shotN >= LEAF_ROUTES.length * 2, `截图 ${shotN} 张（两档案 × ${LEAF_ROUTES.length} 路由）`)
await browser.close()
const failed = results.filter(r => !r.ok)
console.log(`\n${failed.length ? 'FAIL' : 'PASS'} ${results.length - failed.length}/${results.length}`)
process.exit(failed.length ? 1 : 0)
