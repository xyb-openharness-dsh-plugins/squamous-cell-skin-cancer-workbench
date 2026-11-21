#!/usr/bin/node
/**
 * public/ 定点移植（小鳞宝 SquaPal 版）：**复制原型 → 定点替换**，不手抄。
 *
 * 替换点（只有这些，其它与原型逐字符相同——ui-parity 口径，check-ui-parity.mjs 断言）：
 *   1. index.html：加 noindex；「HTML 交互原型」声明条改开发版措辞（版本占位由 server.js 注入）；
 *   2. app.js：SCC_APP 版本号走占位符；boot 后追加 BOOT_BLOCK——宿主形态拉
 *      /bootstrap（读模型还原 demo 形状，parity 由测试断言），file:// 与拉取失败一律回退演示数据。
 *   3. style.css / demo-data.js / primer-data.js / primer.js / primer.css / trial-match.js：逐字节复制。
 *
 * 用法：node scripts/migrate-public.mjs [--check]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, 'prototypes/v0.2');
const OUT = join(ROOT, 'public');
const CHECK = process.argv.includes('--check');
export const FILES = ['index.html', 'app.js'];
export const OUT_EXPORT = OUT;
export const BYTE_COPY = ['style.css', 'demo-data.js', 'primer-data.js', 'primer.js', 'primer.css', 'trial-match.js'];

const TITLE_OLD = '<title>小鳞宝 SquaPal · 皮肤鳞状细胞癌工作台（原型 v0.2 · 合成示例）</title>';
const TITLE_NEW = '<title>小鳞宝 SquaPal · 皮肤鳞状细胞癌工作台</title>\n<meta name="robots" content="noindex,nofollow">';
const BAR_OLD = '  <strong>HTML 交互原型 v0.2</strong>\n  <span>全部为合成示例数据，未接入宿主、未连接数据库；正式版以开发版为准。</span>\n  <span class="proto-version">prototype v0.2 · 2026-11-20</span>';
const BAR_NEW = '  <strong>开发版</strong>\n  <span>本机数据 · 不上传 · AI 面板由宿主提供 · 演示档案仍为合成示例直到导入真实资料</span>\n  <span class="proto-version">版本 <b>__VERSION_DISPLAY__</b> · 构建 __BUILD_DATE__</span>';
const APPVER_OLD = "window.SCC_APP = { state: state, version: 'v0.2', oneChart: oneChart, pv: pv, hydrate: hydrateFromBootstrap }";
const APPVER_NEW = "window.SCC_APP = { state: state, version: '__VERSION_DISPLAY__', oneChart: oneChart, pv: pv, hydrate: hydrateFromBootstrap }";

const BOOT_BLOCK = `

/* ── 开发版数据源（scripts/migrate-public.mjs 注入点；原型无此块）──
   宿主形态优先 /bootstrap（读模型还原 demo 形状，parity 由测试断言）；
   file:// 与拉取失败回退演示数据：不裸 throw、不白屏。
   宿主形态的目录选择/AI 对话由外壳接管；本页演示态 AI 坞保留（宿主形态无碍，只是备用入口）。 */
;(function () {
  if (location.protocol === 'file:') return; /* 独立双击打开：走演示态，页面已明说未接通 */
  window.SCC_API_BASE = ''; /* 开发版显式开同源 API（原型文件本身恒演示态，此处是唯一注入点） */
  var slug = 'squamous-cell-skin-cancer-workbench'
  fetch('/api/' + slug + '/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  }).then(function (b) {
    if (!b || !b.ok || !b.profiles || !Object.keys(b.profiles).length || !b.snapshotMeta) throw new Error('bootstrap 形状不符')
    window.DEMO_DATA.profiles = b.profiles
    window.DEMO_DATA.order = b.order || Object.keys(b.profiles)
    window.DEMO_DATA.snapshotMeta = b.snapshotMeta
    if (b.trialPool && b.trialPool.length) window.DEMO_DATA.trialPool = b.trialPool
    var app = window.SCC_APP
    if (app && app.state) {
      app.state.profileKey = b.current && b.profiles[b.current] ? b.current : window.DEMO_DATA.order[0]
      app.state.view = 'home'
      app.state.sub = null
      app.state.flipped = {}
      if (app.hydrate) app.hydrate()
      if (app.pv) app.pv.close()
      window.dispatchEvent(new Event('hashchange'))
    }
    console.info('[workbench] 已切换到本机数据库数据（' + window.DEMO_DATA.order.length + ' 个档案）')
  }).catch(function (e) {
    var reason = '演示数据（bootstrap 不可用：' + String((e && e.message) || e) + '）'
    var st = document.getElementById('topbar-status')
    if (st) st.textContent = '本页数据来源：' + reason
    console.warn('[workbench] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e))
  });
})();`;

function migrateIndex(s) {
  return s
    .replace(TITLE_OLD, TITLE_NEW)
    .replace(BAR_OLD, BAR_NEW);
}

const PICKER_ON = 'var SHOW_STYLE_PICKER = true';
const PICKER_OFF = 'var SHOW_STYLE_PICKER = false';
function migrateApp(s) {
  /* 风格选择器只在原型 demo 确认阶段存在：开发版构建期置 false（并在 expected 里断言） */
  if (!s.includes(PICKER_ON)) throw new Error('migrate-public: 未找到 SHOW_STYLE_PICKER 开关（原型已改？）');
  return s.replace(PICKER_ON, () => PICKER_OFF).replace(APPVER_OLD, () => APPVER_NEW) + BOOT_BLOCK;
}

/* 多文件形态（rc.19 回退）：rc.17 单文件化基于错误归因——「子资源只到 3 个」其实是我方
   CACHE_OLD 正则吃掉 href 闭引号导致 HTML 属性串错乱，不是宿主丢请求（GT 用 7 个普通子资源
   在真机正常，L152 可证）。家族 69 个兄弟仓 + GT 均为多文件形态，回退到该默认。 */
function assembleInline() {
  const read = (f) => readFileSync(join(SRC, f), 'utf8');
  /* 多文件：只做定点替换，引用保持外部（cache-busting ?v= 由源内联的 ?v= 保留） */
  const html = migrateIndex(read('index.html'));
  return html;
}

export function expected(name) {
  if (name === 'index.html') return assembleInline();
  const src = readFileSync(join(SRC, name), 'utf8');
  if (name === 'app.js') {
    const out = migrateApp(src);
    /* 闸门：开发版产物不得含风格选择器开关为 true 或控件引用（定稿后开发版无选择器） */
    if (/var SHOW_STYLE_PICKER = true/.test(out)) throw new Error('开发版仍开启风格选择器（SHOW_STYLE_PICKER 应为 false）');
    if (!out.includes(PICKER_OFF)) throw new Error('开发版缺少 SHOW_STYLE_PICKER = false 开关');
    return out;
  }
  throw new Error('unexpected file: ' + name);
}

function build() {
  mkdirSync(OUT, { recursive: true });
  for (const f of BYTE_COPY) writeFileSync(join(OUT, f), readFileSync(join(SRC, f)));
  for (const f of FILES) writeFileSync(join(OUT, f), expected(f), 'utf8');
}

function check() {
  const problems = [];
  for (const f of [...FILES, ...BYTE_COPY]) {
    let pub = null;
    try { pub = readFileSync(join(OUT, f)); } catch { problems.push(`public/${f} 缺失`); continue; }
    const want = FILES.includes(f) ? Buffer.from(expected(f), 'utf8') : readFileSync(join(SRC, f));
    if (!pub.equals(want)) problems.push(`public/${f} 与定点移植产物不一致`);
  }
  if (problems.length) { console.error('✗ migrate-public --check 不一致：\n  ' + problems.join('\n  ')); process.exit(1); }
  console.log('✓ migrate-public --check：public/ 与定点移植产物一致');
}

/* 直接调用时执行；测试/检查器 import 时只取上面的纯函数 */
const INVOKED_DIRECTLY = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
/* Windows/软链兜底：路径比较失败时退回 argv 特征判断 */
const _invoked = INVOKED_DIRECTLY || (process.argv[1] && process.argv[1].endsWith('migrate-public.mjs'));
if (_invoked) {
  if (CHECK) check();
  else build();
}
