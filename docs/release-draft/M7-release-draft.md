# M7 发布草稿（冻结待授权；未执行 tag/Release）

## 待执行命令（授权后逐条跑）
```bash
# tag
git tag v0.2.0-rc.11 && git push origin v0.2.0-rc.11
# release（gh）——notes 用下文 Release notes
gh release create v0.2.0-rc.11 release/xyb-community-squamous-cell-skin-cancer-workbench-0.2.0-rc.11.tgz \
  --title "小鳞宝 SquaPal 0.2.0-rc.11" --notes-file docs/release-draft/release-notes.md
```

## Release notes（草稿正文）
小鳞宝 SquaPal · 皮肤鳞状细胞癌患者工作台（品牌占位）0.2.0-rc.11（预发布）。

- 三条硬闸门全实现：新建患者档案落库（is_demo=0）、资料目录真入口（双端拒绝清单）、临床试验四段链路（快照 574 条 / 相关 147 / 逐通道终态）。
- 演示两套合成档案；免疫治疗期化验随访（CTCAE v5.0 绝对界限项对照）；皮损部位档案与高危特征二态标记。
- 装机：DSH Desktop profile 装机产物层已验（bundles 登记、installed 探针 ✓）；界面加载与实机走查待用户完整退出重开 Desktop 后补。
- 限制：0 患者访谈 / 0 临床审核（如实标注）；chictr_online 通道 FAILED 如实记录；注册状态未核实。

## sha256（打包存档）
b144c53f4ad7e8b7a657015e22d5f770b23042a47283e71efac48860710c891e  release/xyb-community-squamous-cell-skin-cancer-workbench-0.2.0-rc.11.tgz

## 冻结说明
- 本文件只是草稿；任务明确冻结 M7 tag/GitHub Release（无明确授权不发）。
