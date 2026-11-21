# 小鳞宝 SquaPal · 皮肤鳞状细胞癌工作台（品牌占位）

> 品牌名为占位，待维护者/用户追认（docs/DEV-REQUIREMENTS-2026-11-20.md §五 D-1）。
> 认领：[issue #91](https://github.com/xyb-openharness-dsh-plugins/.github/issues/91)（/claim 机器人回执，claimed 标签由机器人添加）。

## 疾病概要

### 定义

皮肤鳞状细胞癌（CSCC）是第二常见的皮肤恶性肿瘤，常发生在长期日晒部位（头面部、耳、下唇、手背等）；是否高危由医生结合病理判断，本台不做判断。

### 医学资料规范和指南情况

国际主要规范为 NCCN《Squamous Cell Skin Cancer》（题录版本 2.2025，未取得原件）；国内有皮肤鳞状细胞癌诊疗专家共识（版本核实中）；分级对照依据 CTCAE v5.0（原文随包分发）。原件未取得的都在界面上如实标注。

### 目前治疗全景概要

按从局部到全身排列——手术（广泛切除 / Mohs）、放疗、区域灌注（MAAI）、免疫检查点抑制剂（局部晚期/转移性）；中国获批状态以 NMPA 公示为准（本台核实中，不用境外审批推断）。全景介绍不代表任何一项适合你，需要问你的医生。

### 发展趋势

只列已发生事实——免疫治疗关键研究 2020 年前后发表并获境外批准；NCCN 近两年按季度修订；国内皮肤鳞癌多中心/登记研究在增加（本台临床研究页可查快照）。

> 完整四段（每段带来源行）在工作台顶栏「?」整页面板。本工作台只做**信息整理与就诊准备**：皮损部位档案、随访节律、治疗期化验整理、就诊问题清单；不做诊断、不做治疗建议。

## 关键功能（原型 v0.2 实渲截图）

| | |
| --- | --- |
| ![看板](docs/shots/v0.2-home-a.png) | ![指标卡](docs/shots/v0.2-labs-cards-b.png) |
| **看板**：表达面与指标面两栏并置，疾病概要与化验记录整页双入口 | **指标卡**：按类别分组、真 3D 翻转（固定 194px）、CTCAE v5.0 对照徽章 |
| ![一图秀](docs/shots/v0.2-onechart-b.png) | ![临床研究](docs/shots/v0.2-clinical-match-b.png) |
| **一图秀**：每条指标按全期归一化（不可比明示）、可比组断线、治疗条分层 | **临床研究**：35 号四段链路，候选池口径卡头、n/m 分母、逐条证据链 |
| ![治疗折叠卡（展开）](docs/shots/v0.2-treatment-fold-open.png) | ![治疗折叠卡（收起）](docs/shots/v0.2-treatment-fold-closed.png) |
| **治疗折叠卡**：一次手术/放疗疗程/IO 周期一个单元（展开态） | 同上（收起态），打印时全部展开 |

## 怎么用

1. 双击打开 `prototypes/v0.2/index.html`（或装进 DSH Desktop 后从列表进入）。
2. 顶栏「新建我的档案」创建自己的档案（装机的开发版写入本机数据库）；demo 档案带「演示」标记、不可删。
3. 「皮损」记部位与病理高危特征（只做"已确认/待确认"标记，不自动判风险）；「化验」录指标看趋势与 CTCAE 对照；「临床研究」按建档→检索→匹配→收藏四步找研究。
4. 就诊前打开「就诊准备」整理问题清单，可导出 .txt（私密项默认不含）。

## 数据与口径

- 全部演示数据为**合成示例**（两套档案：A 刚确诊记录少 / B 长期随访+免疫治疗记录多），不含真实病历与可用登记号。
- 指标分级只对照 **CTCAE v5.0 有绝对数值界限**的项（中性粒细胞/白细胞/血红蛋白/血小板）；G1 界限依赖个人参考范围，未取得不近似、不标。
- 方法/机构变化拆可比组：不合并、不连线、不算差值；派生判断（风险、分期、疗效）一律不入库不展示。
- 临床研究页候选池来自本地快照（`research/`），卡头写明"已载/相关/快照日期，不是全库扫描"；登记状态未核实，不是入组资格。

## 开发

> **本仓是家族「治愈暖纸 Healing Paper」风格类型的标准参考实现**（style-picker.js + buttons-pill-system.css + healing-paper 令牌的模板来源，已沉淀 xyb-workbench-starter assets）；新增按钮变体/色调欢迎按 [docs/08-TASTE-SEED.md](docs/08-TASTE-SEED.md) 五基因口径提 PR。

## 开发

```bash
npm install && npm run check && npm test   # 静态合同 + 测试
npm run build                              # src → lib/client.js + public（原型逐字符）
```

- 部署目标：DSH Desktop（`io.dsh.desktop`）本机 profile；`cordis.patch.yml` 注入 `config.root: dshHomePath('squamous-cell-skin-cancer-workbench')`。
- 版本：`VERSION` / `package.json` / 顶栏 ver-chip / README 截图标注 四处同源（0.1.0 起）。
- 文档：[SPEC](docs/SPEC.md) · [DEV-PLAN](docs/DEV-PLAN.md) · [SCENARIOS](docs/SCENARIOS.md) · [PATIENT-FLOW](docs/PATIENT-FLOW.md) · [INTERACTION-DESIGN](docs/INTERACTION-DESIGN.md) · [DIFF-MATRIX](docs/DIFF-MATRIX.md) · [CLINICAL-DATA](docs/CLINICAL-DATA-2026.md) · [USER-RESEARCH](docs/USER-RESEARCH.md) · [DEV-REQUIREMENTS](docs/DEV-REQUIREMENTS-2026-11-20.md)

（原型阶段：`prototype v0.2`；装机后本节按实机截图增补。）
