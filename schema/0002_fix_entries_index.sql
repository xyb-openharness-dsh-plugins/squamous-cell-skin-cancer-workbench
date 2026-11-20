-- 0002 · 修复 0001 的索引缺陷（前向修复，不改历史迁移）
-- 0001 里 idx_entries_profile 含 rowid 列，SQLite 不允许对 rowid 建索引列。
-- 本迁移 DROP 后按可执行形态重建；entries 表结构不变（冻结契约字段不动）。
DROP INDEX IF EXISTS idx_entries_profile;
CREATE INDEX IF NOT EXISTS idx_entries_profile ON entries(profile_key, kind);
CREATE INDEX IF NOT EXISTS idx_entries_created ON entries(profile_key, created_on);
