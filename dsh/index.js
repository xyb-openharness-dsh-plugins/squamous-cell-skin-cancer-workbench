/* dsh/index.js · 插件入口（宿主接线）
 * config.root：cordis.patch.yml 注入 dshHomePath('同包名 slug')；本文件**真的读**并以其为数据根
 *   ——用户在设置页切换目录后写入 app_setting('data_root')，重启后优先用用户目录（回滚保护见下）。
 * 路由：/api/同包名 slug 前缀（API+UI 静态）与 /api/同包名 slug/health 精确（宿主健康检查）共用同一 handler。
 * 鉴权：宿主 connection.requestRejection 先行，未通过 → 503。
 */
import Schema from '@deepseek-ai/schemastery'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openStore } from './store.js'
import { createWorkbench } from './workbench.js'
import { createHandler } from './server.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const SLUG = 'squamous-cell-skin-cancer-workbench'
const DB_NAME = `${SLUG}.sqlite`
const API_PREFIX = `/api/${SLUG}`

export const name = `${SLUG}-main`
export const inject = ['webServer', 'connection']
export const Config = Schema.object({
  root: Schema.string().default('').role('config.root：业务数据根目录（cordis.patch.yml 注入 dshHomePath 同名 slug）')
})

function openAt(dbPath) {
  const { db, applied, demoEntries } = openStore(dbPath)
  const services = createWorkbench(db, { version: manifest.version, researchDir: join(ROOT, 'research') })
  return { db, services, applied, demoEntries, dbPath }
}

export function apply(ctx, config = {}) {
  if (!ctx.webServer?.register) throw new Error('Desktop webServer.register is unavailable')

  /* config 是 apply 的**第二个参数**，不是 ctx.config——Cordis 服务访问守卫对 ctx.config
     报 cannot get property "config" without inject（家族 2026-10-25 实测教训；
     本仓 2026-11-21 真机 HMR 日志同错复现）。 */
  const declaredRoot = typeof config?.root === 'string' ? config.root.trim() : ''
  if (!declaredRoot) {
    throw new Error(`config.root 未配置：cordis.patch.yml 应注入 dshHomePath('${SLUG}')；dsh/index.js 需要它作为业务数据根目录`)
  }
  let store = openAt(join(declaredRoot, DB_NAME))
  /* 用户选择优先：app_setting('data_root') 非空且可用 → 重启后换库；换库失败回滚原库并保留报错 */
  let rootNote = ''
  const userRoot = store.services.getDataRoot()
  if (userRoot && userRoot !== declaredRoot) {
    try {
      const alt = openAt(join(userRoot, DB_NAME))
      store.db.close?.()
      store = alt
      rootNote = `数据目录：${userRoot}（用户选择优先于默认 dshHomePath）`
    } catch (error) {
      rootNote = `用户选择的目录打不开（${error.message}），已回滚默认目录 ${declaredRoot}`
    }
  }
  const { db, services } = store

  const auth = (req) => {
    if (typeof ctx.connection?.requestRejection !== 'function') return undefined
    return ctx.connection.requestRejection(req)
  }
  const handler = createHandler({
    services,
    publicDir: join(ROOT, 'public'),
    version: manifest.version,
    auth,
    prefix: API_PREFIX
  })

  ctx.effect(() => {
    /* 单 prefix 注册（behcet 生产形态）：health 在 prefix 内；与 exact 双注册曾致宿主路由遮蔽
       （health 通、其余 404——rc.15 真机实测），2026-11-21 合并为一条。 */
    ctx.webServer.register({ kind: 'prefix', path: API_PREFIX, handler }, `${SLUG} api+ui`)
  }, `${SLUG} routes`)

  return {
    services,
    health: () => ({ ok: true, version: manifest.version, ...services.health(), note: rootNote }),
    dispose() { try { db.close() } catch { /* already closed */ } }
  }
}
