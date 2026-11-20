#!/usr/bin/env node
/* M4 · 临床库采集：皮肤鳞状细胞癌（CSCC）试验快照四件套
 * 唯一入口 unified-trial-mcp（MCP stdio），四通道（chinadrugtrials / ctv / ictrp / chictr_online）。
 * 通道终态原样进 manifest（SUCCESS / NO_RESULTS / FAILED / TIMEOUT / NEEDS_SETUP）；
 * FAILED/TIMEOUT 不算「查过」、不计覆盖率。
 * 相关条数单独统计（标题/研究对象关键词），写进 manifest 与 demo-data.snapshotMeta.relevant。
 * 用法：node scripts/fetch-scc-trials-2026.mjs [--dry-run] [--output-dir=research/scc-2026-<时间戳>]
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flattenSourceStatuses, serializeTrialRecord, writeTrialSnapshot } from './trial-snapshot-storage.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const UTS_CLI = process.env.UNIFIED_TRIAL_CLI ?? '/Users/qinxiaoqiang/Downloads/unified_search_trials/dist/src/cli/main.js'
const RESEARCH_DIR = join(ROOT, 'research')
const DRY = process.argv.includes('--dry-run')
const dateStamp = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10).replaceAll('-', '')
const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)
const defaultOutDir = join(RESEARCH_DIR, `scc-${dateStamp}-${timestamp}`)
const outputArg = process.argv.find((a) => a.startsWith('--output-dir='))?.slice('--output-dir='.length)
const OUT_DIR = resolve(outputArg || defaultOutDir)
const SNAPSHOT_DATE = dateStamp.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3')
const relativeOutput = relative(RESEARCH_DIR, OUT_DIR)
if (!relativeOutput || relativeOutput.startsWith('..') || isAbsolute(relativeOutput)) {
  throw new Error('--output-dir must point to a new directory inside this project research/ folder')
}

/* 采集口径（docs/CLINICAL-DATA-2026.md §二 预登记；改口径两处同改） */
const QUERIES = [
  { keyword: '皮肤鳞状细胞癌', note: '中文标准名' },
  { keyword: '皮肤鳞癌', note: '中文简称' },
  { keyword: 'cutaneous squamous cell carcinoma', note: '英文标准名' },
  { keyword: 'squamous cell skin cancer', note: 'NCCN 题名口径' },
  { keyword: 'cSCC', note: '英文缩写（宽口径，去重靠 recordId/登记号）' }
]
const PER_SOURCE_LIMIT = 200
/* 相关条数判据：题目或概要里同时出现「皮肤/皮/skin/cutaneous」与「鳞/squamous/scc」——
   与 demo-data.snapshotMeta.relevant 同一算法（两处同改）。 */
function isRelevant(rec) {
  const t = `${rec.title ?? ''} ${rec.summary ?? ''} ${rec.conditionsText ?? ''}`.toLowerCase()
  const skin = /皮肤|cutaneous|skin/.test(t)
  const scc = /鳞|squamous|\bscc\b/.test(t)
  return skin && scc
}

class McpClient {
  constructor() {
    this.nextId = 1
    this.pending = new Map()
    this.buf = ''
    this.child = spawn(process.execPath, [UTS_CLI, 'serve'], { stdio: ['pipe', 'pipe', 'pipe'] })
    this.child.stdout.setEncoding('utf8')
    this.child.stdout.on('data', (c) => this.#onChunk(c))
    this.child.stderr.setEncoding('utf8')
    this.child.stderr.on('data', (c) => process.stderr.write(c.length > 500 ? c.slice(0, 500) + '…\n' : c))
  }
  #onChunk(c) {
    this.buf += c
    let i
    while ((i = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, i).trim()
      this.buf = this.buf.slice(i + 1)
      if (!line) continue
      let msg
      try { msg = JSON.parse(line) } catch { continue }
      if (msg.id != null && this.pending.has(msg.id)) {
        const { resolve, reject, timer } = this.pending.get(msg.id)
        clearTimeout(timer)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message ?? JSON.stringify(msg.error)))
        else resolve(msg.result)
      }
    }
  }
  request(method, params, timeoutMs = 180000) {
    const id = this.nextId++
    return new Promise((resolveP, rejectP) => {
      const timer = setTimeout(() => { this.pending.delete(id); rejectP(new Error(`timeout ${method} (${timeoutMs}ms)`)) }, timeoutMs)
      this.pending.set(id, { resolve: resolveP, reject: rejectP, timer })
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
    })
  }
  async init() {
    await this.request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'scc-workbench-fetch', version: '0.1.0' } })
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n')
  }
  async callTool(name, args) {
    const res = await this.request('tools/call', { name, arguments: args })
    const texts = (res.content ?? []).filter((c) => c.type === 'text').map((c) => c.text)
    try { return JSON.parse(texts.join('')) } catch { return { raw: texts.join('') } }
  }
  close() { try { this.child.stdin.end() } catch { /* already closed */ } this.child.kill('SIGTERM') }
}

function registryKeys(rec) {
  const keys = []
  for (const rn of rec.registryNumbers ?? []) {
    const v = rn?.value?.trim?.()
    if (v) keys.push(`${rn.registry}:${v}`.toUpperCase())
  }
  return keys.filter((v, i, a) => a.indexOf(v) === i)
}

async function main() {
  if (!DRY) {
    if (existsSync(OUT_DIR)) throw new Error(`Refusing to overwrite existing snapshot directory: ${OUT_DIR}`)
    mkdirSync(RESEARCH_DIR, { recursive: true })
  }
  const cli = new McpClient()
  await cli.init()

  const statusSnapshot = await cli.callTool('get_source_status', {})
  if (DRY) {
    console.log('[dry-run] 计划：', JSON.stringify({ UTS_CLI, QUERIES, PER_SOURCE_LIMIT, SNAPSHOT_DATE }))
    console.log('[dry-run] 来源状态：', JSON.stringify((statusSnapshot.sources ?? statusSnapshot), null, 2).slice(0, 4000))
    cli.close()
    return
  }

  const allRecords = new Map()
  const perQuery = []
  for (const q of QUERIES) {
    process.stdout.write(`检索 "${q.keyword}" … `)
    let res
    try {
      res = await cli.callTool('search_trials', { keyword: q.keyword, limit: PER_SOURCE_LIMIT })
    } catch (e) {
      perQuery.push({ query: q.keyword, error: String(e.message).slice(0, 200), statuses: [] })
      console.log('失败：' + e.message)
      continue
    }
    perQuery.push({
      query: q.keyword,
      statuses: (res.statuses ?? []).map((s) => ({ sourceId: s.sourceId ?? null, state: s.state ?? null, reasonCode: s.reasonCode ?? null })),
      coverage: res.coverage ?? null,
      completeness: res.completeness ?? null,
      totalRecords: res.totalRecords ?? null
    })
    for (const r of res.records ?? []) {
      if (r.recordId && !allRecords.has(r.recordId)) allRecords.set(r.recordId, r)
    }
    console.log(`${(res.records ?? []).length} 条；终态 ${(res.statuses ?? []).map((s) => `${s.sourceId}:${s.state}`).join(' ')}`)
  }
  cli.close()

  /* 身份合并：仅同一登记号合并；无登记号按 recordId 独立保留 */
  const byKey = new Map()
  const entries = []
  for (const [rid, rec] of allRecords) {
    const keys = registryKeys(rec)
    const hit = keys.map((k) => byKey.get(k)).find(Boolean)
    if (hit) {
      hit.mergedSources.push(rid)
      for (const k of keys) byKey.set(k, hit)
    } else {
      const entry = { recordId: rid, mergedSources: [rid], rec }
      entries.push(entry)
      for (const k of keys) byKey.set(k, entry)
    }
  }
  const merged = [...new Map(entries.map((e) => [e.recordId, e])).values()]
  merged.sort((a, b) => String(a.recordId).localeCompare(String(b.recordId)))

  const records = merged.map(({ recordId, mergedSources, rec }) => serializeTrialRecord(recordId, mergedSources, rec, SNAPSHOT_DATE))
  /* 相关条数：在序列化后的稳定字段上算（title/summary），与 demo-data 同口径 */
  const relevantCount = records.filter((r) => isRelevant(r)).length

  const sourceStatuses = flattenSourceStatuses(perQuery)
  const manifest = writeTrialSnapshot({
    outDir: OUT_DIR,
    records,
    sourceStatuses,
    manifest: {
      topic: 'scc', year: '2026', snapshotDate: SNAPSHOT_DATE,
      tool: `unified-trial-mcp @ ${UTS_CLI}`,
      queries: QUERIES, perSourceLimit: PER_SOURCE_LIMIT,
      relevantCount,
      relevantRule: 'title+summary 命中 (皮肤|cutaneous|skin) 且 (鳞|squamous|scc)；检索词命中才进池，相关 0 ≠ 没有研究',
      channels: (() => {
        const agg = new Map()
        const rank = { SUCCESS: 3, NO_RESULTS: 2, FAILED: 1, ERROR: 1, NEEDS_SETUP: 0 }
        for (const st of sourceStatuses) {
          const id = st.source_id || 'unknown'
          const cur = agg.get(id)
          if (!cur || (rank[st.state] ?? -1) > (rank[cur] ?? -1)) agg.set(id, st.state)
        }
        return [...agg.entries()].map(([id, state]) => ({ id, state }))
      })(),
      honesty: {
        offlineCorpora: 'ChiCTR/CDE/CTV 离线语料仅胰腺癌覆盖；CSCC 依赖在线通道终态，见 source_statuses 表',
        statusWording: '登记 ≠ 有效 ≠ 安全 ≠ 可入组；状态一律「登记状态，未核实」',
        mergeRule: '仅同一登记号（NCT/ChiCTR/CDE 等）合并，其余并排保留来源'
      }
    }
  })
  if (manifest.recordCount !== records.length || manifest.dbCount !== records.length) {
    console.error(`一致性断言失败：manifest=${manifest.recordCount} jsonl=${records.length} sqlite=${manifest.dbCount}`)
    process.exit(1)
  }
  /* 回填 demo-data.snapshotMeta（三处同口径：manifest / demo-data / 界面卡头） */
  patchDemoSnapshotMeta({
    loaded: manifest.recordCount,
    relevant: relevantCount,
    snapshotDate: SNAPSHOT_DATE,
    channels: (() => {
      const agg = new Map()
      const rank = { SUCCESS: 3, NO_RESULTS: 2, FAILED: 1, ERROR: 1, NEEDS_SETUP: 0 }
      for (const st of sourceStatuses) {
        const id = st.source_id || 'unknown'
        const cur = agg.get(id)
        if (!cur || (rank[st.state] ?? -1) > (rank[cur] ?? -1)) agg.set(id, st.state)
      }
      return [...agg.entries()].map(([id, state]) => ({ id, state }))
    })()
  })
  writeFileSync(join(OUT_DIR, 'README.md'), [
    '# CSCC 试验快照（' + SNAPSHOT_DATE + '）',
    '',
    '- 采集工具：unified-trial-mcp（MCP stdio），四通道 chinadrugtrials / ctv / ictrp / chictr_online',
    '- 本四件套：manifest.json（口径+sha256+逐通道终态）、trials-2026.jsonl（' + records.length + ' 行）、' + manifest.topic + '_trials_' + manifest.year + '.sqlite（' + manifest.dbCount + ' 行）、本 README',
    '- 相关条数：' + relevantCount + '（title+summary 命中 皮肤|cutaneous|skin 且 鳞|squamous|scc）——检索词命中才进池，相关 0 ≠ 没有研究',
    '- FAILED/TIMEOUT 通道不算「查过」、不计覆盖率；逐通道终态见 manifest.json 与 sqlite source_statuses 表',
    '- 登记状态未核实：登记 ≠ 有效 ≠ 安全 ≠ 可入组；快照会过期',
    '- 身份合并：仅同一登记号（NCT/ChiCTR/CDE 等）合并，其余并排保留来源',
    ''
  ].join('\n'))
  console.log(`完成：${records.length} 条（合并前 ${allRecords.size} 条）相关 ${relevantCount} 条 → ${relativeOutput}`)
}

function patchDemoSnapshotMeta(meta) {
  const p = join(ROOT, 'prototypes', 'v0.2', 'demo-data.js')
  let s = readFileSync(p, 'utf8')
  const block = `  var snapshotMeta = {
    loaded: ${meta.loaded},
    relevant: ${meta.relevant},
    snapshotDate: '${meta.snapshotDate}',
    source: 'unified-trial-mcp 四通道快照（research/ 四件套，manifest 为准）',
    channels: [
${meta.channels.map((c) => `      { id: '${c.id}', state: '${c.state}' }`).join(',\n')}
    ],
    note: '候选池口径以 manifest 为准：检索词命中才进池，不是全库扫描；相关 0 不代表「没有研究」，通道召回有限。'
  }`
  const re = /  var snapshotMeta = \{[\s\S]*?\n  \}/
  if (!re.test(s)) throw new Error('demo-data.js snapshotMeta 块未找到')
  s = s.replace(re, block)
  writeFileSync(p, s)
  console.log('demo-data.js snapshotMeta 已回填：', JSON.stringify(meta))
}

main().catch((e) => { console.error(e); process.exit(1) })
