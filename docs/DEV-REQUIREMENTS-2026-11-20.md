# 开发需求约束 DEV-REQUIREMENTS（2026-11-20）

> 病种：皮肤鳞状细胞癌（Cutaneous Squamous Cell Carcinoma, CSCC）· NCCN #46 · T2 · W4 皮肤族
> 认领：issue xyb-openharness-dsh-plugins/.github#91（/claim 机器人回执，claimed 标签由机器人添加）
> 运行模式：**夜间无人值守**（不提问、不停等）。所有默认值集中在本文件 §五，待晨审追认。

## 一、身份与边界

- 工作台名：小鳞宝 SquaPal（**品牌占位**，待用户/维护者追认）。
- 服务主体：皮肤鳞状细胞癌患者本人与协助记录的家属照护者；器官移植/长期免疫抑制等高危人群优先覆盖其"随访更密"的需求（不自动判级）。
- 病种边界：只做**皮肤原发**鳞状细胞癌（含唇/外阴等皮肤结构原发鳞癌的随访通用部分）；**不含**头颈黏膜鳞癌（head-neck-workbench 边界）、不含基底细胞癌独立随访（NCCN #45 未认领，留待独立仓）、不含黑色素瘤（melanoma-workbench）。
- 红线：只做信息整理与就诊准备；不做诊断、不做治疗建议、不做分期判定、不做预后表述。

## 二、错误来源与本仓规避（继承家族教训）

| 来源 | 教训 | 本仓对策 |
| --- | --- | --- |
| 2026-11-12 双仓返工 | 配置目录只是说明弹窗 | D1 真调 uiWorkspace.pickDirectory()，双端拒绝清单，config.root 落盘 |
| 2026-11-12 双仓返工 | 试验线被推断裁剪 | 先跑通道拿数字，四段链路全做；禁"候选池会长期是个位数"类推断词 |
| 2026-11-12 全家体检 | 只有合成档案没有新建入口 | PC1–PC7：档案级新建 + POST subjects + is_demo=0 |
| mds-workbench 0.2.x | 面板会话判定 | 沿用宿主归属判定 ownsSession，不再 Boolean(conversation) |
| 探针跑错仓 | 探针默认指向 starter examples | DP 探针必须 --url 指向本仓原型 URL，报告写实际 URL |
| rc.12 真机激活 | 装机 tgz 不含 prototypes/，demo 种子读源码树 → ENOENT 激活失败→面板 404 | 种子改读随包 public/demo-data.js（loadDemoData 双路径）；装机核验必跑 verify-desktop-load（smoke-activate 桩件抓不到） |
| rc.13 真机 UI 入口 | 外壳 iframe src=UI_ENTRY 带尾斜杠 `/ui/`，静态处理器只映射裸 `/ui` → 业务区 404 | `/ui`、`/ui/`、`/ui/**` 三态统一落 index.html/子目录；test 用外壳真实入口 URL 断言（不造测试专有形态） |

## 三、数据边界

- 业务数据根：`config.root: !!js dshHomePath('squamous-cell-skin-cancer-workbench')`（DSH Desktop userData 下）。
- 患者真实资料目录：本次无人值守**不指定**（须用户明确选择），默认不启用资料目录联动，只在设置页保留选择入口。
- demo 数据：两套合成档案（A/B），全部标"合成示例"；不含真实病历、不含可用登记号。
- 试验快照：`research/<slug>/` 四件套，快照日期写入 manifest；相关条数单独统计。

## 四、验收闸口（本仓必须全绿）

1. `check-data-dir`（真选择动作 + 双端拒绝清单 + config.root 读通）
2. `check-trial-chain`（四段齐 + 快照口径卡头）
3. `check-trial-snapshot`（M4 后去掉 --if-present，强制对账）
4. `check-trial-matching`（分母纪律）
5. `check-patient-create`（档案级新建 + INSERT + 多档案 + demo 标记）
6. `check-agent-pane-contract`（九条面板契约）
7. `npm run check` 全链 + `npm test` + `dsh-wb-cli audit`

## 五、可回退默认值（无人值守夜间模式，全部待晨审追认）

| # | 决策点 | 默认值 | 理由 | 回退方式 |
| --- | --- | --- | --- | --- |
| D-1 | 品牌名 | 小鳞宝 SquaPal（占位）；**风格（治愈暖纸+keycap+色调体系）已于 2026-11-21 经用户确认** | 家族命名惯例 | 品牌名用户改名时四处版本同源处一并改 |
| D-2 | 病种 | CSCC（NCCN #46） | 成人 ALL/MDS/MPN 均已被认领（issue #55/#63/#84）；CSCC 十万级规模、皮肤族无仓、随访部分结构化 | 维护者可改派 |
| D-3 | 仓库可见性 | --private | 夜间无人值守冻结对外动作，发布授权另给 | 授权后转 public |
| D-4 | 布局 | business-first，businessWidth 0.65 | init 默认 + 家族惯例 | 原型确认时调整 |
| D-5 | 患者资料目录 | 不绑定（未选择） | 目录必须用户本人选，主目录/桌面/下载根/tmp 硬拒 | 设置页首次选择即启用 |
| D-6 | MinerU 云解析 | 不接入 | 无 Token、无显式授权；导入线只做本地文件登记 | 设置页填 Token 后启用 |
| D-7 | 记忆/推荐等高级能力 | 不启用 | 未过临床审核；只保留候选与待核占位 | G 签认后启用 |
| D-8 | M7/M8 | 只备草稿到 docs/release-draft/，不真发 | 任务明令冻结 | 授权后按草稿执行 |
| D-9 | 试验通道 | 四通道（chinadrugtrials/ctv/ictrp/chictr_online）经 unified-trial-mcp | 35 号标准 | 通道失败如实记 FAILED |
| D-10 | CTCAE 版本 | v5.0（绝对数值界限项才启用） | 23 号口径 | 版本升级时迁移 |
