# 差异化矩阵 DIFF-MATRIX（v0 · 2026-11-20 夜间版；M1 全量 + 重名率实测）

> 目标：与家族样板的一级导航重名率 ≤70%（实测口径：本仓一级 key 与对照仓一级 key 的交集 ÷ 本仓一级数）。防"换名复用"：以下差异点逐条挂场景→功能→验收。

## 对照仓

| 对照 | 仓 | 版本 | 用途 |
| --- | --- | --- | --- |
| 成熟视觉基准 | breast-cancer-workbench（小粉宝） | prototypes/v0.4 | 结构对照，26 号口径 |
| 病种近邻 | melanoma-workbench（小痣宝，皮肤 T0） | 0.3.7 / prototypes/v0.2 | 皮肤族结构对照 |
| 客户端链路底本 | cervical-workbench | prototypes/v0.2 | 客户端链路 |

## 差异点（场景→功能→验收）

| # | 差异点 | 场景 | 功能 | 验收 |
| --- | --- | --- | --- | --- |
| DIF-1 | 皮损部位档案 | 多灶患者记不清哪个部位切过（USER-RESEARCH §2.2） | lesion kind：部位(结构化选择)+日期+术式+病理高危特征二态标记；整页详情 | 探针：部位字段入库可筛选；详情整页双入口 |
| DIF-2 | 高危特征待确认卡 | 移植/免疫抑制者不知自己属高危 | 高危特征清单逐项「待确认/已确认」，不自动分级 | schema 无判定列；页面无自动风险词 |
| DIF-3 | 光防护行为线 | 防晒/自检没有抓手 | mind kind 行为标签+日历带 | 行为记录版本链；导出默认排除私密 |
| DIF-4 | IO 治疗期化验随访 | 免疫治疗期周期抽血看不懂 | 指标卡+CTCAE v5.0 绝对界限项对照+可比组 | MT 断言；不同方法不合并不连线 |
| DIF-5 | 皮肤族试验池口径 | 找 CSCC 相关研究 | 四段链路+快照口径卡头 | check-trial-chain 绿；相关条数单独统计 |

## 与近邻（melanoma）的语义边界

- 黑色素瘤：ABCD/甲/黏膜亚型、前哨淋巴结、BRAF/辅助干扰素时代语义——**不搬**。
- CSCC：高危特征（≥2cm/深度/分化/神经血管侵犯/免疫抑制）、光防护、移植人群——本仓语义。
- 共用家族结构（指标卡/一图秀/折叠卡/三子页试验线/整页视图）不算重名，属家族基线。

## 一级导航重名率（2026-11-21 实测）

- 本仓一级（prototypes/v0.2/app.js PAGES）：home 看板 / lesions 皮损 / labs 化验 / treatments 治疗 / visits 就诊 / reports 报告 / clinical 临床研究 / mind 感受与行为 / settings 设置（9 个）。
- 对照 melanoma（v0.2 app.js:49 PAGES，10 个：dash/self/stage/treatment/irae/followup/chart/care/mind/docs）：**key 交集 {mind} = 1/9 = 11.1%**（treatments≠treatment；名称交集 {看板} 同 11.1%）。
- 对照 breast（v0.4 app.js:33 PAGES，8 个：dashboard/records/timeline/clinical/nutrition/mind/care/review）：**key 交集 {clinical, mind} = 2/9 = 22.2%**。
- 实测读法：melanoma `prototypes/v0.2/app.js:49-60`；breast `prototypes/v0.4/app.js:33-37`。≤70% 达标（两条都远低于线）。
