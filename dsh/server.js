/* dsh/server.js · HTTP 路由（dev-server 与宿主共用同一条表）
 * 鉴权：宿主形态先过 connection.requestRejection（index.js 注入 auth 钩子）；dev 形态跳过。
 * body ≤64KB；JSON 解析失败 → 400 可读错误（不静默吞）。
 * 错误统一 JSON：{ ok:false, error }；服务层 throw 走 500 + detail。
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, normalize, sep } from 'node:path'

const BODY_LIMIT = 64 * 1024

function sendJson(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(text)
}

function readBody(req, res, callback) {
  const chunks = []
  let size = 0
  let aborted = false
  req.on('data', (c) => {
    size += c.length
    if (size > BODY_LIMIT) {
      aborted = true
      sendJson(res, 413, { ok: false, error: '请求体过大（>64KB）' })
      req.destroy()
      return
    }
    chunks.push(c)
  })
  req.on('end', () => {
    if (aborted) return
    const raw = Buffer.concat(chunks).toString('utf8')
    if (!raw.trim()) return callback(null, {})
    try { callback(null, JSON.parse(raw)) } catch (error) {
      sendJson(res, 400, { ok: false, error: 'JSON 解析失败：' + error.message })
    }
  })
  req.on('error', () => { if (!aborted) sendJson(res, 400, { ok: false, error: '请求读取失败' }) })
}

function resolveStatic(publicDir, urlPath, inject) {
  const rel = normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '')
  const full = join(publicDir, rel)
  if (!full.startsWith(join(publicDir) + sep) && full !== join(publicDir)) return null
  if (!existsSync(full) || !statSync(full).isFile()) return null
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' }
  const ext = full.split('.').pop().toLowerCase()
  const type = types[ext.startsWith('.') ? ext : '.' + ext] ?? 'application/octet-stream'
  let body = readFileSync(full)
  /* migrate-public 留下的版本/构建占位符在此注入（.html/.js；__BUILD_DATE__ 缺省取服务启动日） */
  if (inject && (type.startsWith('text/') || type.includes('javascript'))) {
    const text = body.toString('utf8')
    if (text.includes('__VERSION_DISPLAY__') || text.includes('__BUILD_DATE__')) {
      body = Buffer.from(text
        .replaceAll('__VERSION_DISPLAY__', 'v' + (inject.version ?? ''))
        .replaceAll('__BUILD_DATE__', inject.buildDate ?? ''), 'utf8')
    }
  }
  return { body, type }
}

export function createHandler({ services, publicDir, version, auth, prefix = '', buildDate }) {
  const PREFIX = prefix.replace(/\/+$/, '')
  const INJECT = { version, buildDate: buildDate || new Date().toISOString().slice(0, 10) }
  return function handler(req, res) {
    const url = new URL(req.url, 'http://localhost')
    let path = url.pathname
    if (PREFIX && path.startsWith(PREFIX)) path = path.slice(PREFIX.length) || '/'
    const method = req.method || 'GET'
    const _log = (status) => { try { process.stderr.write(`[scc-serve] ${method} ${path} -> ${status}\n`) } catch { /* ignore */ } }

    /* 鉴权先行（宿主形态）：rejection 非 undefined = 未通过 */
    if (typeof auth === 'function') {
      let rejection = null
      try { rejection = auth(req) } catch { rejection = 'auth error' }
      if (rejection !== undefined && rejection !== null) return sendJson(res, 503, { ok: false, error: 'Authentication required' })
    }

    const ok = (body) => { _log(200); sendJson(res, 200, body) }
    const fail = (status, error) => { _log(status); sendJson(res, status, { ok: false, error }) }

    /* ---------- UI 静态（前缀） ---------- */
    if (path === '/ui' || path === '/ui/' || path.startsWith('/ui/')) {
      /* 尾斜杠与裸入口都要落到 index.html——外壳 iframe 的 src 就是 UI_ENTRY+'/ui/'（真机 404 教训） */
      let rel = (path === '/ui' || path === '/ui/') ? 'index.html' : path.slice('/ui/'.length)
      if (rel === '') rel = 'index.html'
      else if (rel.endsWith('/')) rel = rel + 'index.html'
      const file = resolveStatic(publicDir, rel, INJECT)
      if (!file) { _log(404); res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('404 not found（未知路径不回 index.html）') }
      _log(200)
      res.writeHead(200, { 'content-type': file.type, 'cache-control': 'no-store' })
      return res.end(file.body)
    }

    /* ---------- API（exact 表） ---------- */
    if (path === '/health') {
      if (method !== 'GET') return fail(405, 'Method not allowed')
      return ok({ ok: true, version, apiVersion: 'v1', capabilities: ['health', 'bootstrap', 'subjects', 'entries', 'privacy', 'trials', 'workspace', 'export'] })
    }
    if (path === '/bootstrap') {
      if (method !== 'GET') return fail(405, 'Method not allowed')
      try { return ok(services.bootstrap(url.searchParams.get('profile') || undefined)) }
      catch (error) { return fail(500, 'bootstrap 失败：' + error.message) }
    }
    if (path === '/trials') {
      if (method !== 'GET') return fail(405, 'Method not allowed')
      try {
        return ok(services.trialSearch({
          keyword: url.searchParams.get('keyword') ?? '',
          status: url.searchParams.get('status') ?? '',
          studyType: url.searchParams.get('studyType') ?? '',
          limit: Number(url.searchParams.get('limit') ?? 20)
        }))
      } catch (error) { return fail(500, '试验检索失败：' + error.message) }
    }
    if (path === '/settings/workspace') {
      if (method === 'GET') return ok({ ok: true, dir: services.getDataRoot() })
      if (method === 'POST') return readBody(req, res, (err, body) => {
        if (err) return
        const result = services.setDataRoot(body.dir ?? body.path ?? '')
        return result.ok ? ok(result) : fail(400, result.error)
      })
      return fail(405, 'Method not allowed')
    }
    if (path === '/subjects') {
      if (method === 'POST') return readBody(req, res, (err, body) => {
        if (err) return
        try {
          const result = services.createProfile(body)
          return result.ok ? ok(result) : fail(400, result.error)
        } catch (error) { return fail(500, '创建档案失败：' + error.message) }
      })
      if (method === 'DELETE') {
        const key = url.searchParams.get('key') ?? ''
        try {
          const result = services.deleteProfile(key)
          return result.ok ? ok(result) : fail(400, result.error)
        } catch (error) { return fail(500, '删除档案失败：' + error.message) }
      }
      if (method === 'GET') return ok({ ok: true, profiles: services.listProfiles() })
      return fail(405, 'Method not allowed')
    }
    const entryMatch = /^\/subjects\/([^/]+)\/([a-z]+)$/.exec(path)
    if (entryMatch) {
      if (method !== 'POST') return fail(405, 'Method not allowed')
      return readBody(req, res, (err, body) => {
        if (err) return
        try {
          const result = services.addEntry(entryMatch[1], entryMatch[2], body ?? {})
          return result.ok ? ok(result) : fail(400, result.error)
        } catch (error) { return fail(500, '写库失败：' + error.message) }
      })
    }
    if (path === '/privacy') {
      if (method !== 'POST') return fail(405, 'Method not allowed')
      return readBody(req, res, (err, body) => {
        if (err) return
        try {
          const result = services.setPrivacy(body.profileKey ?? body.key, body.kind ?? 'mind', body.id, Boolean(body.private ?? body.isPrivate))
          return result.ok ? ok(result) : fail(400, result.error)
        } catch (error) { return fail(500, '私密设置失败：' + error.message) }
      })
    }
    if (path === '/saved-trial' || path === '/saved-trial/delete') {
      if (method !== 'POST') return fail(405, 'Method not allowed')
      return readBody(req, res, (err, body) => {
        if (err) return
        try {
          const key = body.profileKey ?? body.key
          const result = path.endsWith('/delete')
            ? services.unsaveTrial(key, body.trialKey)
            : services.saveTrial(key, body)
          return result.ok ? ok(result) : fail(400, result.error)
        } catch (error) { return fail(500, '收藏操作失败：' + error.message) }
      })
    }
    if (path === '/export') {
      if (method !== 'GET') return fail(405, 'Method not allowed')
      try {
        const result = services.exportPreview(url.searchParams.get('profile') ?? '')
        return result.ok ? ok({ ok: true, text: result.text }) : fail(400, result.error)
      } catch (error) { return fail(500, '导出失败：' + error.message) }
    }

    _log(404)
    return fail(404, '未知 API 路径：' + path)
  }
}
