-- 小鳞宝 SquaPal · 业务库初建（0001_initial.sql）
-- 口径（docs/SCHEMA.md）：
--   * 档案/记录/试验定义是事实；页面布局、读模型、派生判断不入库（Q38：无判读列）。
--   * 显式 NULL（不用空串冒充未知）；ORDER BY rowid；私密行级标记 is_private。
--   * 派生值（CTCAE 对照、随访节律、统计数）读取时算，不落库。
--   * 未知/待确认用 status='pending' 表达，不做风险判定。

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ---------- 档案（2 张） ----------
CREATE TABLE IF NOT EXISTS subjects (
  profile_key TEXT PRIMARY KEY,          -- 不依赖姓名：同名不同人是两个人
  name        TEXT NOT NULL,
  tag         TEXT,                      -- 自定义标签，可空
  meta        TEXT,                      -- JSON：照护者等扩展信息，可空
  action_plan TEXT,                      -- 医生已确认的行动计划原话（患者抄录），可空
  is_demo     INTEGER NOT NULL DEFAULT 0,-- demo 档案=1：不可删、不被覆盖、不与新档案混写
  created_on  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profile_facts (
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key) ON DELETE CASCADE,
  fact_key    TEXT NOT NULL,             -- age/sex/histology/high_risk_features/immunosuppression/prior_treatment/region...
  value       TEXT,                      -- 患者原话或抄录；空=未填（显式 NULL）
  status      TEXT NOT NULL DEFAULT 'pending', -- confirmed / pending：只有 confirmed 参与试验匹配（TR1）
  source      TEXT,                      -- 该值的来源（患者自述/医生告知/报告）
  updated_on  TEXT,
  PRIMARY KEY (profile_key, fact_key)
);

-- ---------- 指标定义目录（1 张；观察值在 entries，定义与记录分离） ----------
CREATE TABLE IF NOT EXISTS metric_defs (
  metric_code  TEXT PRIMARY KEY,         -- ANC / WBC / HGB / PLT / ALT / CRE / TSH
  display_name TEXT NOT NULL,
  unit_default TEXT,
  group_key    TEXT NOT NULL,            -- cbc / chem / endo（组名与一图秀同一来源）
  ctcae_graded INTEGER NOT NULL DEFAULT 0, -- 1=CTCAE v5.0 有绝对数值界限，启用对照徽章
  sort_no      INTEGER NOT NULL DEFAULT 0
);

-- ---------- 通用记录（1 张；八类 kind + 本病种 lesion） ----------
-- kind: lab / treatment / question / hospital / report / doc / mind / bleed(症状槽位) / lesion
CREATE TABLE IF NOT EXISTS entries (
  id          TEXT PRIMARY KEY,          -- 合成 id：'e' + rowid 补零（与读模型 synthId 同规则，可对回 rowid）
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  data        TEXT NOT NULL,             -- JSON（服务层按 kind 校验字段；空值显式 null）
  is_private  INTEGER NOT NULL DEFAULT 0,
  created_on  TEXT NOT NULL,
  updated_on  TEXT,
  in_use      INTEGER NOT NULL DEFAULT 1 -- 更正=新版本行；旧版本 in_use=0 保留历史（IP8 无裸删除）
);
CREATE INDEX IF NOT EXISTS idx_entries_profile ON entries(profile_key, kind, rowid);

-- ---------- 临床试验收藏（1 张；快照本体在 research/<slug>/ 的 sqlite，不入业务库） ----------
CREATE TABLE IF NOT EXISTS saved_trial (
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key) ON DELETE CASCADE,
  trial_key     TEXT NOT NULL,
  title         TEXT,
  study_type    TEXT,
  state         TEXT NOT NULL DEFAULT '在跟', -- 在跟 / 准备问 / 已归档（手工标记，不画假进度条）
  source_url    TEXT,
  snapshot_date TEXT,
  saved_on      TEXT NOT NULL,
  PRIMARY KEY (profile_key, trial_key)
);

-- ---------- 系统设置（1 张；config.root 用户选择持久化） ----------
CREATE TABLE IF NOT EXISTS app_setting (
  key        TEXT PRIMARY KEY,           -- data_root / mineru_token 等
  value      TEXT,
  updated_on TEXT
);

-- ---------- 导入作业（2 张；MinerU 默认不接入 D-6，表为合同占位，服务未启用时恒空） ----------
CREATE TABLE IF NOT EXISTS import_jobs (
  job_id      TEXT PRIMARY KEY,
  profile_key TEXT REFERENCES subjects(profile_key) ON DELETE CASCADE,
  file_name   TEXT,
  status      TEXT NOT NULL DEFAULT 'pending', -- pending/done/failed（无云解析时只做本地登记 done）
  created_on  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS import_candidates (
  job_id    TEXT NOT NULL REFERENCES import_jobs(job_id) ON DELETE CASCADE,
  cand_id   TEXT PRIMARY KEY,
  kind      TEXT,
  payload   TEXT,                        -- JSON 候选：解析结果永远只是候选，逐项确认才进事实层
  accepted  INTEGER NOT NULL DEFAULT 0,
  created_on TEXT NOT NULL
);

-- ---------- 导出日志（1 张；三出口审计） ----------
CREATE TABLE IF NOT EXISTS exports_log (
  export_id  TEXT PRIMARY KEY,
  profile_key TEXT REFERENCES subjects(profile_key) ON DELETE CASCADE,
  scope      TEXT NOT NULL,              -- questions / summary / full
  private_excluded INTEGER NOT NULL DEFAULT 0,
  created_on TEXT NOT NULL
);
