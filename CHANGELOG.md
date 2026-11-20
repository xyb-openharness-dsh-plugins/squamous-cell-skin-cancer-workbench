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
