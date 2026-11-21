## 0.2.0-rc.21（2026-11-21 · 一图秀重制 + A 套补化验）

- 用户反馈「一图秀无模拟数据、无效果展现」→ 两个原因都修：
  ① **A 套零化验**（默认档案一打开就是空态）：补 6 条基础化验（WBC/HGB/PLT × 术前 10-27 / 术后 11-02 两时间点）——「记录少」不等于「没有记录」；零条覆盖改由 docs/symptoms 空集合承担。
  ② **图表视觉简陋**：参考 breast-cancer-workbench v0.4 `chartSVG` 重制 oneChart——980×380 固定画布、5 条网格、真实日期轴（≤6 刻度）、Catmull-Rom 平滑、逐点 circle（data-point-id/data-metric/title）、末点标签按 y 避让、顶部图例、治疗条 lane 分层 + **轴外治疗菱形标记**（不压缩数据轴）。
- 测试口径同步收紧：C1/C2/C4 只统计数据线 `path.chart-line[data-metric]` 与数据点 `circle.chart-dot[data-metric]`（装饰 path/圆不再误计）；store.test 的「A 零化验」断言改为新设计（≥4 条且 ≥2 时间点）。
- 回归：数值自检 24/24 · DP 10/10 · page-view 13/13 · 路由 34/34 · test 23/23 · check exit 0 · audit 40/40。
## 0.2.0-rc.20（2026-11-21 · 风格选择器不进开发版）

- 用户规则：按钮效果 / 色调选择器**只在 demo 确认阶段**存在，定稿后开发版不需要。已写入 AGENTS.md（本仓开发规则）。
- 实现方式升级：运行时 `querySelector(...).remove()` 改为**构建期剔除**——原型 `var SHOW_STYLE_PICKER = true`，migrate-public 置 `false`；`expected('app.js')` 断言产物含 false、不含 true；test/ui-parity 双向断言（原型 true / 开发版 false）。
- 原型保留选择器（M2 与用户确认用）；开发版与装机形态不出现。
## 0.2.0-rc.19（2026-11-21 · 回退单文件化 + GT 对比结论）

- **GT 对比结论（用户要求）**：GT `public/index.html` 用 7 个**普通子资源**（`href="style.css"` 等，无查询串），真机正常（GT LESSONS L152 记录用户在真机设置页填 MinerU Token）。→ 宿主 iframe **不丢子资源**，rc.17 的「单文件化」是基于错误归因的偏离，**已回退为多文件**（家族 69 仓 + GT 一致）。
- 真凶是我方两个 bug：
  ① rc.14-16 `CACHE_OLD` 正则 `[^"]*"` **吃掉 href 闭引号** → HTML 属性串错乱 → 后续标签未被解析（表现为"子资源只请求 3 个"）；
  ② rc.17 内联时 `String.replace(re, '<script>'+源码+'</script>')`，replacement 里的 **`$$` 被解释成单个 `$`** → `function $$()` 退化为 `$()` 覆盖真 `$` → 全站点击失效（真机症状：UI 显示、按钮全无效）。
- 保留：`?v=` cache-busting（解决标签页缓存，有真实价值）；`migrateApp` 用函数 replacement（`$$` 防护）。
- 验证（装机形态 http）：nav 9 · 导航切换 · 大字 · 疾病概要 · 0 pageerror。check CHAIN=0 · 22/22 · 探针全绿。
## 0.2.0-rc.18（2026-11-21 · 真机修复⑦：$$ 被吞 → 功能全失）

- 真机症状：UI 显示但**全部按钮无效**（导航/大字/档案/疾病概要都不响应）——app.js 抛 `$(...).addEventListener is not a function`，整站未初始化。
- **根因（自查实锤，非宿主问题）**：migrate-public 用 `String.replace(re, '<script>' + 源码 + '</script>')` 内联代码，replacement 字符串里的 **`$$` 被 String.replace 解释成一个字面 `$`**——app.js 的 `function $$(sel, root)` 退化并覆盖了真正的 `$`，`$()` 返回数组。
- 修复：所有插入代码的 replace 改**函数 replacement**（`sub(html, re, code)`）；加防回归闸门（内联产物缺 `function $$(sel, root)` 直接抛）。
- **归因更正**：rc.14-16 的「子资源只到 3 个」不是宿主丢请求，而是同批 CACHE_OLD 正则 `[^"]*"` 吃掉 href 闭引号 → HTML 属性串错乱 → 后续标签未被解析。GT 用 7 个普通子资源在真机正常（L152），可证宿主不丢子资源。
- 验证（装机形态同源 http）：nav 9 项渲染 · 导航切换 · 大字 · 档案切换 · 疾病概要面板 全通 · 0 pageerror。
## 0.2.0-rc.17（2026-11-21 · 真机修复⑥：UI 单文件化）

- 真机三轮证据链（激活✓→health✓→**子资源丢失**）：[scc-serve] 日志实证 7 个资源浏览器只请求 3 个（style.css/demo-data.js/primer.js 200，primer.css/primer-data.js/trial-match.js/app.js 从未发起）——宿主 iframe 加载层丢子资源请求。
- 修复：**public/index.html 单文件化**（migrate-public 组装：2 style + 5 script 全内联，JS 内容转义 </script> 防解析器提前闭合）——零子资源请求，该问题类消灭。原型保持多文件（单一事实源）。
- check-version-literal 升级：单文件形态下 version 全扫、date 只查非 script 区（内联内容的日期是演示语料/来源行，不是版本字面量）；demo 种子块打 inline-begin/end 标记。
- 回归：CHAIN=0 · 数值自检 24/24 · 探针全绿。
## 0.2.0-rc.16（2026-11-21 · 真机修复⑤：单注册 + 请求日志）

- 用户重启后激活成功、health 通、但其余路由 404——与 behcet 生产形态比对：我多注册了一个 exact /health，疑似与 prefix 注册在宿主路由表互相遮蔽。合并为**单 prefix 注册**（behcet 同款）。
- 服务端加请求日志（method path -> status → stderr → 宿主日志）：verify-desktop-load 现在能看到每个请求的真实去向，远程诊断闭环。
## 0.2.0-rc.15（2026-11-21 · rc.14 收尾）

- server 静态占位符注入已实现并有断言（注入 version=handler 传入值）；test 断言与注入值对齐。
- 其余同 rc.14：BOOT 失败原因上状态栏（远程可诊断）。
## 0.2.0-rc.14（2026-11-21 · 真机修复④：版本占位符注入）

- 用户真机截图文本显示裸 `__VERSION_DISPLAY__/__BUILD_DATE__`——migrate-public 留了占位但 server 静态服务**漏写注入**。
- 修复：resolveStatic 对 text/html、javascript 注入版本与构建日期；test/server 补注入断言（html+app.js 双点）。
- BOOT_BLOCK 失败原因上状态栏（远程可诊断：状态栏会写明 bootstrap 失败的真实 HTTP 状态）。
## 0.2.0-rc.13（2026-11-21 · 真机激活修复③：/ui/ 尾斜杠入口）

- 用户重启 Desktop 后**激活成功**（外壳渲染、健康检查拿到 rc.12），业务 iframe 404：外壳 iframe src=UI_ENTRY（`/ui/` 带尾斜杠），静态处理器只映射了裸 `/ui` → rel='' 把 publicDir 当文件 → 404。
- 修复：`/ui`、`/ui/`、`/ui/**` 三态统一落 index.html/子目录；test/server.test 补真机入口形态断言。
## 0.2.0-rc.12（2026-11-21 · 真机激活修复②：demo 种子随包化）

- 用户重启 Desktop 后真机日志实锤：激活失败 `ENOENT .../prototypes/v0.2/demo-data.js`——装机 tgz 不含 prototypes/，而 store 种子从源码树路径读 → 服务路由没注册 → 外壳健康检查 404（「服务连接失败」）。
- 修复：loadDemoData 读取顺序 public/demo-data.js（随包副本，单一源不变）→ prototypes（开发态兜底），缺失时报可读错误。
- 教训 L160：源码树路径在装机副本上是 ENOENT=激活失败；smoke-activate 桩件在源码树跑，抓不到这类——装机核验必须跑 verify-desktop-load。
## 0.2.0-rc.11（2026-11-21 · M1 调研收口：核实事实入档）

- 定向核查三项（WebSearch×3，2026-11-21）：NCCN 当前 **1.2027**（官网核实，BACKLOG 口径 2.2025 过时）；**《中国皮肤鳞状细胞癌诊疗指南（2026版）》**题录核实（中华皮肤科杂志 DOI 10.35541/cjd.20250707，2021 共识升级为指南）；cemiplimab **NMPA 未检索到获批**（FDA 2018-09 CSCC / 2025-10 辅助，EMA 2025-11 辅助——境外 ≠ 国内可及）。
- primer 证据表/全景/趋势按核实事实升级（DOI https 链接、NMPA 检索日期口径、趋势补两条带日期事实）；CLINICAL-DATA 台账/USER-RESEARCH/PROTOTYPE-REVIEW（用户风格确认）/DEV-REQUIREMENTS D-1 同步。
- 遗留如实：2026 指南全文 PDF 未取得——随访间隔等具体数值继续【待核】。
## 0.2.0-rc.10（2026-11-21 · 色调体系 + 页内风格选择器扩展）

- 用户反馈「design mode 框选太绕」→ 选择器做进页面（rc.9）后继续扩展为**两组互动**：
  - **按钮效果** A paper / B outline / C keycap（默认）/ D jelly / E brush / F sticker
  - **色调**（选择器右侧新增）暖纸（默认）/ 淡绿 mint / 淡粉 rose / 淡紫 lilac——`html[data-tone]` 令牌覆盖（底色/暖墨/分隔线/品牌/图表 s1/阴影全套随色调），点选整站即时换。
- 提示词与 starter 模板同步（style-picker.js + 色调令牌）。
- 回归：DP 10/10 · page-view 13/13 · 路由 34/34 · 数值自检 24/24 · ui-parity ✓。
## 0.2.0-rc.9（2026-11-21 · 页内风格选择器）

- 用户反馈「design mode 框选太绕、看不到风格选择」→ 把选择器做进页面：看板 hero 卡挂「按钮风格预览」胶囊行（A–F 六变体，点选即时切换全站按钮并高亮当前项）——这就是 M2 互动确认的实际形态，零门槛。
- 作用域：仅原型演示控件；public/开发版由 migrate-public 在 BOOT_BLOCK 移除（风格已固化）。
- 回归：DP 10/10 · page-view 13/13 · 路由 34/34 · 数值自检 24/24 · ui-parity ✓。
## 0.2.0-rc.8（2026-11-21 · 静态资源 cache-busting）

- 用户标签页长期开着、`#view=` 同文档跳转不重拉 CSS → 页面停在旧样式（rc.4 贴纸），新 keycap/变体全看不到。
- 修复：原型与 public 的全部静态资源（2 css + 5 js）挂 `?v=<版本>`；public 由 server 注入 `__VERSION_DISPLAY__`——**升版即自动失效缓存**。升版固定动作新增：index.html 的 ?v= 同步。
- migrate-public 白名单替换点 +1（CACHE_OLD 正则），ui-parity 覆盖。
## 0.2.0-rc.7（2026-11-21 · 变体全量可切）

- 补 data-variant="paper"（A）变体块：A–F 六种按钮效果全部可切，keycap（C）保持默认。
- starter 同步（564d297）：四份开发提示词 M2 接入「按钮风格互动确认」（互动选择、默认 C keycap）；配方补 paper 变体。
## 0.2.0-rc.6（2026-11-21 · 用户采纳按钮变体 C）

- 用户从六种实时变体中采纳 **C keycap（键帽下沉）** 并升为基础样式：全部按钮（顶栏/hero/表单/空态/整页）白纸面 + 暖线描边 + 底部 2px 实影；按下整体下沉 2px、实影收起；主按钮实影用深一号绿。
- 三级层级保留：主=实心草木绿+深绿实影（每屏唯一）/ 次=键帽 / 幽灵=透明无影。
- 变体框架保留（data-variant 可切回 paper/outline/jelly/brush/sticker）；keycap 变体块升默认后为空操作。
- 回归：check exit0 · ui-parity ✓ · 数值自检 24/24 · 探针全绿。
## 0.2.0-rc.5（2026-11-21 · 按钮系统重制）

- 用户反馈「按钮太丑」→ 根因：顶栏「设置/大字/AI 对话」三个按钮**没有任何 class**，一直吃浏览器 UA 默认样式（灰盒、方角、系统字体）。
- 按钮系统重做（动作全胶囊 + 三级层级）：主=实心草木绿（每屏唯一：AI 对话/主操作）、次=暖纸贴纸（solid soft 无框）、幽灵=透明+暖 hover；active 微下沉 + hover 过渡；pv-btn/subtab/ver-chip 同系统；form 提交按钮自动继承。
- fact-list dt 加 nowrap 防标签折行；家族合同零破坏（42px 高度/focus ring/aria-pressed 断言全保留）。
- 回归：check exit0 · audit 40/40 · 探针 10/10+13/13+34/34 · 数值自检 24/24 · HTTP PR 5/5。
## 0.2.0-rc.4（2026-11-21 · 视觉基因重制）

- 用户反馈「设计太丑」→ 按 taste 四层种子库重制视觉：
  - **主基因=吉卜力手绘亲和**（治愈）：米白纸底 #faf7f0、草木绿 #4a7c59 替换品牌紫、暖墨文字 #4a4238、暖分隔线 #e7dfcf、阴影一律暖色（禁纯黑灰）、衬线标题（Noto Serif SC）做手作人文感。
  - **辅基因=瑞士平面**（信息骨架）：左对齐统治、1px 分隔、唯一强调色纪律（绿 ≤10% 面积）、tabular 数字、色值全部集中 :root（check Q7）。
  - 图表四色换暖系（草木绿/天空蓝/赭/暖金）；语义状态暖色调（terracotta danger 替换正红）。
  - 卡片 meta/来源行防截断；hero 事实列 240px 起。
- 家族合同零破坏：194px 3D 卡/断点/42px 按钮/focus-visible/footer 贴底/类名词汇全保留；ui-parity、五件门禁、DP/page-view/全量路由/数值自检 24/24/HTTP PR 全部复跑绿。
## 0.2.0-rc.3（2026-11-21 · 真机激活失败修复）

- **真机实锤**：DSH Desktop HMR 日志 `squamous-cell-skin-cancer-workbench-main: Error: cannot get property "config" without inject`——apply 写成 `ctx.config`。家族教训（behcet dsh/index.js 注释，2026-10-25）重新生效：**config 是 apply 的第二个参数** `apply(ctx, config = {})`。
- 其余不变；重启 Desktop 后激活预期通过（V2/V3 待用户重开后走查）。
## 0.2.0-rc.2（2026-11-21 · D2/D3 验收自修轮）

- 独立体检（D2）四态：通过 6 / 失败 2（低危）/ P0=0；两项全修：
  - AI 上下文出口：aiDiscuss 携带本页公开事实（visiblePrivate 同一谓词；最近化验/皮损部位/建档确认数/快照口径；无判定词）——三出口过滤闭合。
  - 色值全 token 化：--on-brand/--ok-bg/--warn-bg/--danger-bg/--shadow-panel 入 :root，组件零硬编码色值。
- D3 验收自修（AUTOFIX E③/D③）：全部 rec-form 三态保存（保存 / 保存并关闭 / 取消），保存并继续录入时折叠组保持展开且焦点回首字段；MT 翻转 computed transform matrix3d 断言入数值自检（24/24）。
- apiBase 语义修正：SCC_API_BASE 未注入=演示态、''=同源（public 由 BOOT_BLOCK 显式注入）、原型文件本身恒演示态（http 静态托管不再探测 API——修掉探针 E0 的 404 噪音）。
- 回归：check exit0 · 22/22 · DP 10/10 · page-view 13/13 · 全量路由 34/34 · 数值自检 24/24 · HTTP PR1–PR4 5/5 · audit 40/40。
# Changelog

## 0.2.0-rc.1（2026-11-21 · M5 开发版）

- 三条硬闸门全实现并绿：
  - 患者档案写入闭环：顶栏/侧栏「新建我的档案」→ POST /api/<pkg>/subjects → INSERT INTO subjects(is_demo=0)；八类记录（lab/treatment/question/hospital/report/doc/mind/bleed）+ 病种专属 lesion 全走 API 落库，reload 持久（PR2/PR3 探针过）；私密双寻址（合成 id / feelN 索引）+ 导出三出口过滤（PR4 过）；demo 两套 is_demo=1 不可删。
  - 资料目录真入口：外壳 lib/client.js 调 uiWorkspace.pickDirectory → 前端拒绝清单 → POST /settings/workspace → 服务端二次校验（主目录/桌面/下载根/tmp）→ app_setting('data_root') 持久化（重启后优先用户目录，打不开回滚默认库）；iframe 经 postMessage 桥接；「未真实挂载」文案只存在于宿主无选择能力的降级分支。
  - 临床试验四段链路：建档（只有 confirmed 字段参与）→ 检索（关键词/状态/地区/阶段，无分数）→ 匹配（pct=符合÷已对照、待确认不进分母、可对照<2 不给百分数、四档分层、hard 单列、逐条证据链三态、不是入组资格声明）→ 收藏 saved_trial 三态零副作用。候选池口径卡头：已载 574 / 相关 147 / 快照日期 / 不是全库扫描；chictr_online FAILED 如实展示。
- M4 快照：unified-trial-mcp 四通道 574 条（相关 147），research/scc-20261121-*/ 四件套（manifest+jsonl+sqlite+README），manifest 逐通道终态与 sha256；check-trial-snapshot 去 --if-present 强制对账。
- 原型 v0.2（prototypes，M2/G2）：9 一级导航 / 16 叶子路由 / 35 号三子页 / 36 号四段概要（P 探针 10/10、self-test 红）/ 32 号整页视图（A 探针 13/13、self-test 红）/ 24 号 3D 指标卡 194px / 16 号一图秀（全期归一化、可比组断线、C1/C2/C11 数值断言）/ 两套合成档案切换不串档；独立评审 P0×1+P1×5+P2×5 全修。
- 开发版：customFrame 外壳（业务 iframe 右侧原生 AI 面板，ownsSession/newSession/defaultWorkspace/subscribe 九条契约，check-agent-pane-contract 绿）；public/ 由 prototypes 定点移植（ui-parity 六件逐字节+两件白名单）。
- schema：0001 九表 + 0002 索引修复（0001 的 rowid 索引缺陷在未发布前前向修正，freeze-contract 补记）；check-schema-words 绿。
- 测试 22 项（write-api 四组 / trial-line 四组 / server / store / ui-parity / pack-contents）+ 探针三件（DP/page-view/全量路由 34/34）+ 数值自检 23/23 + HTTP 形态 PR1–PR4 5/5。

## 0.1.0（2026-11-20 · init 骨架）

- dsh-wb-cli init：261 文件骨架 + cordis.patch.yml config.root 接线 + 文档九件。
