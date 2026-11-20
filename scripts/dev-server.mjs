#!/usr/bin/env node
/* 独立开发服务器：与宿主共用同一条 services + handler（dsh/index.js 与本文件挂同一对象，
 * 禁止只改一处）。用法：node scripts/dev-server.mjs [--port 8765] [--db <sqlite 路径>]
 * 默认库：./data/dev-squamous-cell-skin-cancer-workbench.sqlite（git 忽略）。
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openStore } from '../dsh/store.js'
import { createWorkbench } from '../dsh/workbench.js'
import { createHandler } from '../dsh/server.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const args = process.argv.slice(2)
const argOf = (k, dflt) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : dflt }
const PORT = Number(argOf('--port', process.env.SCC_DEV_PORT || 8765))
const DB_PATH = resolve(argOf('--db', join(ROOT, 'data', 'dev-squamous-cell-skin-cancer-workbench.sqlite')))
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

const { db, applied, demoEntries, dbPath } = openStore(DB_PATH)
const services = createWorkbench(db, { version: manifest.version, researchDir: join(ROOT, 'research') })
/* 双前缀：页面走全前缀 /api/<slug>/...（与宿主一致）；裸路径（/bootstrap 等）供 curl 调试。
   同一 services + 同一 handler，禁止两套逻辑。 */
const SLUG = 'squamous-cell-skin-cancer-workbench'
const handlerPrefixed = createHandler({ services, publicDir: join(ROOT, 'public'), version: manifest.version, prefix: `/api/${SLUG}` })
const handlerBare = createHandler({ services, publicDir: join(ROOT, 'public'), version: manifest.version, prefix: '' })
const server = createServer((req, res) => {
  if ((req.url || '').startsWith(`/api/${SLUG}`)) handlerPrefixed(req, res)
  else handlerBare(req, res)
})
server.listen(PORT, '127.0.0.1', () => {
  console.log(`[dev-server] http://127.0.0.1:${PORT}/ui/index.html`)
  console.log(`[dev-server] api: /api/${SLUG}/bootstrap|/trials|/subjects ...（裸路径也可用）`)
  console.log(`[dev-server] db: ${dbPath}（迁移 ${applied} 个，demo 记录 ${demoEntries} 条）`)
})
process.on('SIGINT', () => { try { db.close() } catch { /* ignore */ } server.close(); process.exit(0) })
