# 冻结合同（freeze-contract）

- 本文件登记 `schema/0001_initial.sql` 的 sha256；`scripts/check-schema-words.mjs` 会核对账本与文件一致（不一致 = 冻结被改，闸门红）。
- G3 通过后冻结：改字段=新增迁移文件（`0002_*.sql` 起步），不改历史迁移。
- 字段语境、私密策略、来源、未知值、排序口径见文件头注释与 docs/SCHEMA.md。

| 文件 | sha256（登记时） |
| --- | --- |
| 0001_initial.sql | 238e162f838ee72dfcb505e8abcae810704cd53c57fefe89415fba085105ea49 |
