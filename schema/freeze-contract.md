# 冻结合同（freeze-contract）

> 2026-11-21 补记：0001 的 idx_entries_profile 原含 rowid 列（SQLite 不允许），在本迁移被任何装机库应用之前发现并修正（前向透明修正，未发布、无用户库）；0002 为 entries 附加索引。修正经 G3 签认补记。

- 本文件登记 `schema/0001_initial.sql` 的 sha256；`scripts/check-schema-words.mjs` 会核对账本与文件一致（不一致 = 冻结被改，闸门红）。
- G3 通过后冻结：改字段=新增迁移文件（`0002_*.sql` 起步），不改历史迁移。
- 字段语境、私密策略、来源、未知值、排序口径见文件头注释与 docs/SCHEMA.md。

| 文件 | sha256（登记时） |
| 0002_fix_entries_index.sql | 59a46b2c0985d54a8d9de47211bf9abc3bdb8f20713ebf5bdc5de9a1f15c270c |
| --- | --- |
| 0001_initial.sql | 2d6b9e09f1b4cc5150f3da578970971bd7f87f386e755886f92019b6fe2f7bb5 |
