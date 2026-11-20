# 开发计划 DEV-PLAN（M0–M9）

病种：皮肤鳞状细胞癌 CSCC（NCCN #46 · 2.2025 · T2 · W4 皮肤族）。认领 issue：.github#91。

## 选型理由（BACKLOG 自动领取，2026-11-20 实况核验）

1. 意向病种成人 ALL（#22）已被认领：issue #55（claimed，机器人回执）。
2. MDS（#25）已建仓且走到 M9（mds-workbench，11-10 ai-pane 修复提交）；MPN（#26）已建仓（mpn-workbench）。
3. 未认领池实况（org repo list + issue 列表交叉）：W2 尾部（HCL/SM/Castleman，罕见、🩺 资料薄）、W4 皮肤族（#41/#43/#44/#45/#46/#47/#48 全部无仓无 issue）、W5 CNS 除 GBM（范围模糊）。
4. 选 **#46 皮肤鳞状细胞癌**：十万级规模（皮肤族第二常见恶性肿瘤）、随访**部分天然结构化**（免疫治疗期按周期化验 + CTCAE 可对照项；术后随访以皮损部位/影像为单元）、皮肤族完全空白（与 melanoma-workbench 病种边界清晰、与 head-neck 黏膜 SCC 不重叠）、ClinicalTrials.gov 相关研究量充足（晚线 IO 试验活跃）。
5. 与已有仓差异化：皮损部位档案（部位+术式+病理高危特征）、光防护行为线、移植/免疫抑制高危人群随访密度、治疗期 irAE 化验随访——四条均为家族内首次。

## 参考基准（第 3 节第 2 步选定）

| 基准 | 仓 | 拿什么 |
| --- | --- | --- |
| 客户端链路底本 | cervical-workbench prototypes/v0.2（默认样板） | 客户端 src→build→lib 链路、顶栏、面板接线 |
| 成熟视觉基准 | breast-cancer-workbench prototypes/v0.4 | 首页 hero、五 Tab、分类眉题、卡片、最近报告表 |
| 病种近邻 | melanoma-workbench prototypes/v0.2（皮肤 T0） | 皮肤族随访表达（皮损/照片/日光），只抄结构不抄病种语义 |
| 结构对照 | aml-workbench prototypes/v0.2 #mind | 导航分组、心智负担线 |
| 最近完整夜间跑 | mds-workbench v0.2.1 | M5–M9 落地形态与闸门痕迹对照 |

只抄结构与元素体系，不抄病种语义；跨仓 fork 复制=返工（M0 验收项）。

## 里程碑与验收

| 里程碑 | 关键交付 | 验收 |
| --- | --- | --- |
| M0 | 本文件 + 文档九件原创 CSCC 版 + 基线 npm run check 记录 | staticPass，无跨仓残留 |
| M1 | 医学约束/用户研究/家族对比三路 → DIFF-MATRIX 全量 + 一级重名率 ≤70% 实测 | G1 自动签认（待晨审追认） |
| M2 | demo 两套合成档案 + prototypes/v0.2 四件套 + 探针（URL 指向本仓）+ 独立评审 P0 清零 | G2 自动签认 |
| M3 | schema/0001_initial.sql + freeze-contract sha256 | G3 自动签认 |
| M4 | fetch-<slug>-trials-2026.mjs 四通道 → research/<slug>/ 四件套 + 相关条数 | manifest 逐通道终态；去 --if-present |
| M5 | 七步移植 + 写入闭环八类 + 试验线三子页 + test 五套 | V1 自动签认 |
| M6 | pack → 装 profiles/web → 用户重启 Desktop 后实机走查 | V2/V3：装机产物层实测；界面加载与实机点击=未验证（用户重开后补） |
| M7 | tag/Release 草稿 → docs/release-draft/ | 不真发（冻结） |
| M8 | BACKLOG 状态行回填 patch/PR body 草稿 → docs/release-draft/ | 不真发（冻结） |
| M9 | 新坑进本文件族 + 通用坑进 starter LESSONS + 检查器追加 | 回流 commit ≥1 条下一轮直接受益项 |

## 时间盒

23:25 开工 → 08:00 收尾。到期停止开新里程碑；额度/鉴权/套餐错误同一处最多重试 2 次即停；网络抖动换路径可重试（记录依据）。
