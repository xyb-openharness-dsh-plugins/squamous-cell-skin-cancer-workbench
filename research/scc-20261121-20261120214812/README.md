# CSCC 试验快照（2026-11-21）

- 采集工具：unified-trial-mcp（MCP stdio），四通道 chinadrugtrials / ctv / ictrp / chictr_online
- 本四件套：manifest.json（口径+sha256+逐通道终态）、trials-2026.jsonl（574 行）、scc_trials_2026.sqlite（574 行）、本 README
- 相关条数：147（title+summary 命中 皮肤|cutaneous|skin 且 鳞|squamous|scc）——检索词命中才进池，相关 0 ≠ 没有研究
- FAILED/TIMEOUT 通道不算「查过」、不计覆盖率；逐通道终态见 manifest.json 与 sqlite source_statuses 表
- 登记状态未核实：登记 ≠ 有效 ≠ 安全 ≠ 可入组；快照会过期
- 身份合并：仅同一登记号（NCT/ChiCTR/CDE 等）合并，其余并排保留来源
