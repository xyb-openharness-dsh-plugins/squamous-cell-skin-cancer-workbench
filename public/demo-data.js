/* 小鳞宝 SquaPal · 演示数据（合成示例，唯一源）
 * 红线：全部为合成示例，不含真实病历、不含可用登记号；界面上必须可见「合成示例」标注。
 * 两套档案：A 刚确诊/术后随访（记录少、多处未知）；B 长期随访+免疫治疗（记录多、指标跨可比组）。
 * 切换档案时整页联动（Q10），每套覆盖 零条/单条/多条/缺字段/未知日期/私密项/无原件（Q11）。
 * trials：trials 里只放明示虚构的 2 条（fictional:true，无可用登记号）；
 *         realSample 4 条为「快照示例·虚构」，M4 接入真实快照后由快照数据替换（不冒充已查）。
 */
;(function (global) {
  'use strict'

  var snapshotMeta = {
    loaded: 574,
    relevant: 147,
    snapshotDate: '2026-11-21',
    source: 'unified-trial-mcp 四通道快照（research/ 四件套，manifest 为准）',
    channels: [
      { id: 'chinadrugtrials', state: 'SUCCESS' },
      { id: 'xyb_chinadrugtrials_archive', state: 'NO_RESULTS' },
      { id: 'chictr_online', state: 'FAILED' },
      { id: 'chictr_pancreatic_archive', state: 'NEEDS_SETUP' },
      { id: 'ctv', state: 'SUCCESS' },
      { id: 'ictrp', state: 'SUCCESS' }
    ],
    note: '候选池口径以 manifest 为准：检索词命中才进池，不是全库扫描；相关 0 不代表「没有研究」，通道召回有限。'
  }

  var profiles = {
    A: {
      profileKey: 'demo-a',
      name: '合成示例 A（术后随访）',
      tag: '术后随访',
      isDemo: true,
      demoNote: '合成示例：刚确诊、记录少、多处未知',
      createdOn: '2026-11-02',
      summary: {
        diagnosisText: '皮肤鳞状细胞癌（左耳后，手术切除术后，病理高危特征待确认）',
        confirmedOn: '2026-10-28',
        lastVisit: '2026-11-02',
        nextVisitPlan: '待确认（随访频率以医生医嘱为准）'
      },
      facts: [
        { key: 'age', label: '年龄', value: '68', status: 'confirmed' },
        { key: 'sex', label: '性别', value: '男', status: 'confirmed' },
        { key: 'diagnosis', label: '诊断（医生原话）', value: '皮肤鳞状细胞癌，左耳后', status: 'confirmed' },
        { key: 'histology', label: '病理类型', value: '鳞状细胞癌（高分化）', status: 'confirmed' },
        { key: 'high_risk_features', label: '病理高危特征', value: '', status: 'pending' },
        { key: 'immunosuppression', label: '免疫抑制状态', value: '无（自述）', status: 'pending' },
        { key: 'prior_treatment', label: '已接受治疗', value: '广泛切除术（2026-10-28）', status: 'confirmed' },
        { key: 'region', label: '所在地区', value: '', status: 'pending' }
      ],
      lesions: [
        {
          id: 'l-a1',
          site: '左耳后',
          diameterText: '1.2 cm',
          procedure: '广泛切除术',
          procedureDate: '2026-10-28',
          pathologySummary: '鳞状细胞癌，高分化；切缘情况待病理补充报告',
          riskFlags: [
            { key: 'diameter_ge2cm', label: '直径 ≥2 cm', status: 'no', source: '自述 1.2cm' },
            { key: 'deep_invasion', label: '深部侵犯', status: 'pending', source: '待病理补充报告' },
            { key: 'pni', label: '神经周围侵犯', status: 'pending', source: '待病理补充报告' },
            { key: 'lvi', label: '淋巴血管侵犯', status: 'pending', source: '待病理补充报告' },
            { key: 'poor_differentiation', label: '低分化/未分化', status: 'no', source: '病理口述高分化' }
          ],
          followUpPlan: '待医生确认',
          isPrivate: false,
          source: '患者口述（合成示例）'
        }
      ],
      /* A 套＝刚确诊、记录少但仍应有术后基础化验（不能是 0 条——否则一图秀/指标卡全空，
         「记录少」不等于「没有记录」；两时间点 × 两指标＝能看出一次变化） */
      labs: [
        { id: 'lb-a1', date: '2026-10-27', group: 'cbc', metric: 'WBC', value: 7.8, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false, note: '术前常规（合成示例）' },
        { id: 'lb-a2', date: '2026-10-27', group: 'cbc', metric: 'HGB', value: 138, unit: 'g/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false, note: '术前常规（合成示例）' },
        { id: 'lb-a3', date: '2026-10-27', group: 'cbc', metric: 'PLT', value: 225, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false, note: '术前常规（合成示例）' },
        { id: 'lb-a4', date: '2026-11-02', group: 'cbc', metric: 'WBC', value: 6.4, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false, note: '术后复查（合成示例）' },
        { id: 'lb-a5', date: '2026-11-02', group: 'cbc', metric: 'HGB', value: 126, unit: 'g/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false, note: '术后复查（合成示例）' },
        { id: 'lb-a6', date: '2026-11-02', group: 'cbc', metric: 'PLT', value: 198, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false, note: '术后复查（合成示例）' }
      ],
      labGroups: [
        { key: 'cbc', name: '血常规', metrics: ['ANC', 'WBC', 'HGB', 'PLT'] },
        { key: 'chem', name: '肝肾功能', metrics: ['ALT', 'CRE'] },
        { key: 'endo', name: '内分泌（免疫治疗相关）', metrics: ['TSH'] }
      ],
      treatments: [
        {
          id: 't-a1',
          type: '手术',
          name: '左耳后皮肤鳞癌广泛切除术',
          startDate: '2026-10-28',
          endDate: null,
          site: '左耳后',
          detail: '局麻下广泛切除，术后伤口愈合中（合成示例）',
          isPrivate: false,
          source: '出院小结口述（合成示例）'
        }
      ],
      symptoms: [],
      questions: [
        { id: 'q-a1', text: '我的病理报告里有哪些高危特征？对复查频率意味着什么？', asked: false, isPrivate: false, createdOn: '2026-11-05' },
        { id: 'q-a2', text: '下次复查是多久以后？要做皮肤镜还是照片对比？', asked: false, isPrivate: false, createdOn: '2026-11-05' }
      ],
      hospitals: [
        { id: 'h-a1', date: '2026-10-28', dept: '皮肤外科', doctor: '', summary: '手术日（合成示例）', isPrivate: false }
      ],
      reports: [
        { id: 'r-a1', name: '术后病理报告', date: '2026-10-28', org: '', hasOriginal: false, note: '原件未取得，据患者口述登记（合成示例）', isPrivate: false }
      ],
      docs: [],
      mind: {
        behaviors: [
          { id: 'b-a1', date: '2026-11-06', tag: '防晒', detail: '外出使用 SPF50+，宽檐帽（合成示例）', isPrivate: false },
          { id: 'b-a2', date: '2026-11-09', tag: '皮肤自检', detail: '检查双耳、面部、手背，未见新生物（合成示例）', isPrivate: false }
        ],
        feelings: [
          { id: 'f-a1', date: '2026-11-07', mood: '有点担心', detail: '等病理补充报告，怕需要二次手术', isPrivate: true, privateReason: '个人情绪记录默认私密' }
        ]
      },
      savedTrials: [],
      demoTrials: [
        {
          trialKey: 'DEMO-SCC-001',
          fictional: true,
          title: '【虚构示例】局部晚期皮肤鳞癌新辅助免疫治疗 research 研究',
          studyType: '干预性研究',
          phase: 'II 期',
          region: '多中心（示例）',
          status: '招募中（示例）',
          summary: '用于演示匹配链路形态；无真实登记号，非真实研究。',
          snapshotDate: '2026-11-20'
        },
        {
          trialKey: 'DEMO-SCC-002',
          fictional: true,
          title: '【虚构示例】皮肤鳞癌术后随访登记研究',
          studyType: '观察性研究',
          phase: '不适用（登记研究）',
          region: '单中心（示例）',
          status: '招募中（示例）',
          summary: '用于演示观察性登记研究形态；无真实登记号。',
          snapshotDate: '2026-11-20'
        }
      ],
      realSample: [
        { trialKey: 'DEMO-SNAP-001', fictional: true, title: '【快照示例·虚构】老年皮肤鳞癌患者生活质量队列', studyType: '观察性研究', phase: '不适用', region: '华东（示例）', status: '进行中（示例）', snapshotDate: '2026-11-20' },
        { trialKey: 'DEMO-SNAP-002', fictional: true, title: '【快照示例·虚构】皮肤鳞癌光动力治疗探索', studyType: '干预性研究', phase: 'I/II 期', region: '华南（示例）', status: '招募中（示例）', snapshotDate: '2026-11-20' },
        { trialKey: 'DEMO-SNAP-003', fictional: true, title: '【快照示例·虚构】免疫治疗相关皮肤不良事件管理研究', studyType: '干预性研究', phase: 'II 期', region: '华北（示例）', status: '尚未招募（示例）', snapshotDate: '2026-11-20' },
        { trialKey: 'DEMO-SNAP-004', fictional: true, title: '【快照示例·虚构】移植受者皮肤肿瘤随访登记', studyType: '观察性研究', phase: '不适用', region: '多中心（示例）', status: '进行中（示例）', snapshotDate: '2026-11-20' }
      ]
    },
    B: {
      profileKey: 'demo-b',
      name: '合成示例 B（长期随访·免疫治疗）',
      tag: '免疫治疗中',
      isDemo: true,
      demoNote: '合成示例：两年随访、记录多、指标跨方法/机构可比组',
      createdOn: '2024-03-15',
      summary: {
        diagnosisText: '皮肤鳞状细胞癌（鼻尖，Mohs 术后复发，现免疫治疗随访中）',
        confirmedOn: '2024-03-10',
        lastVisit: '2026-11-12',
        nextVisitPlan: '约 6 周后复查（以医生医嘱为准，【待核】）'
      },
      facts: [
        { key: 'age', label: '年龄', value: '74', status: 'confirmed' },
        { key: 'sex', label: '性别', value: '男', status: 'confirmed' },
        { key: 'diagnosis', label: '诊断（医生原话）', value: '鼻尖皮肤鳞状细胞癌，术后复发', status: 'confirmed' },
        { key: 'histology', label: '病理类型', value: '鳞状细胞癌（中分化）', status: 'confirmed' },
        { key: 'high_risk_features', label: '病理高危特征', value: '神经周围侵犯（医生告知）', status: 'confirmed' },
        { key: 'immunosuppression', label: '免疫抑制状态', value: '无', status: 'confirmed' },
        { key: 'prior_treatment', label: '已接受治疗', value: 'Mohs 手术（2024-03）→ 复发 → 放疗（2025-06）→ 免疫治疗（2026-05 起）', status: 'confirmed' },
        { key: 'region', label: '所在地区', value: '江苏', status: 'confirmed' }
      ],
      lesions: [
        {
          id: 'l-b1',
          site: '鼻尖',
          diameterText: '1.8 cm（初发时）',
          procedure: 'Mohs 显微外科手术',
          procedureDate: '2024-03-12',
          pathologySummary: '鳞状细胞癌，中分化；2025-05 复发灶活检同型',
          riskFlags: [
            { key: 'diameter_ge2cm', label: '直径 ≥2 cm', status: 'no', source: '初发 1.8cm（自述）' },
            { key: 'deep_invasion', label: '深部侵犯', status: 'pending', source: '待核对病理原文' },
            { key: 'pni', label: '神经周围侵犯', status: 'yes', source: '医生告知（2024-04 复诊）' },
            { key: 'lvi', label: '淋巴血管侵犯', status: 'no', source: '病理口述' },
            { key: 'poor_differentiation', label: '低分化/未分化', status: 'no', source: '病理口述中分化' }
          ],
          followUpPlan: '皮肤科每 3 个月检查（口述，【待核】）',
          isPrivate: false,
          source: '患者口述与出院小结（合成示例）'
        },
        {
          id: 'l-b2',
          site: '左颊（新发皮损，随访中）',
          diameterText: '',
          procedure: '未手术（随访观察）',
          procedureDate: null,
          pathologySummary: '2026-09 活检待报告',
          riskFlags: [
            { key: 'diameter_ge2cm', label: '直径 ≥2 cm', status: 'pending', source: '未测量' },
            { key: 'deep_invasion', label: '深部侵犯', status: 'pending', source: '未活检确认' },
            { key: 'pni', label: '神经周围侵犯', status: 'pending', source: '未活检确认' },
            { key: 'lvi', label: '淋巴血管侵犯', status: 'pending', source: '未活检确认' },
            { key: 'poor_differentiation', label: '低分化/未分化', status: 'pending', source: '未活检确认' }
          ],
          followUpPlan: '每 6 周随访时由医生评估（口述，【待核】）',
          isPrivate: false,
          source: '患者口述（合成示例）'
        }
      ],
      labs: [
        { id: 'lb-b1', date: '2026-05-20', group: 'cbc', metric: 'ANC', value: 3.2, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b2', date: '2026-05-20', group: 'cbc', metric: 'WBC', value: 6.1, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b3', date: '2026-05-20', group: 'cbc', metric: 'HGB', value: 132, unit: 'g/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b4', date: '2026-05-20', group: 'cbc', metric: 'PLT', value: 210, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b5', date: '2026-07-01', group: 'cbc', metric: 'ANC', value: 1.4, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b6', date: '2026-07-01', group: 'cbc', metric: 'HGB', value: 118, unit: 'g/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b7', date: '2026-07-01', group: 'cbc', metric: 'PLT', value: 95, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b8', date: '2026-08-15', group: 'cbc', metric: 'ANC', value: 0.8, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b9', date: '2026-08-15', group: 'cbc', metric: 'WBC', value: 2.3, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b10', date: '2026-08-15', group: 'cbc', metric: 'HGB', value: 109, unit: 'g/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b11', date: '2026-08-15', group: 'cbc', metric: 'PLT', value: 88, unit: '×10^9/L', method: '五分类血球仪', org: '市一院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b12', date: '2026-08-15', group: 'cbc', metric: 'TSH', value: 8.6, unit: 'mIU/L', method: '化学发光', org: '市一院', refText: '参考范围见报告原件', isPrivate: false, note: '免疫治疗相关甲状腺功能事件，医生已告知随访' },
        { id: 'lb-b13', date: '2026-10-09', group: 'cbc', metric: 'ANC', value: 1.9, unit: '×10^9/L', method: '五分类血球仪', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b14', date: '2026-10-09', group: 'cbc', metric: 'HGB', value: 121, unit: 'g/L', method: '五分类血球仪', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b15', date: '2026-10-09', group: 'cbc', metric: 'PLT', value: 160, unit: '×10^9/L', method: '五分类血球仪', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b16', date: '2026-10-09', group: 'cbc', metric: 'TSH', value: 5.2, unit: 'mIU/L', method: '化学发光', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b17', date: '2026-10-09', group: 'cbc', metric: 'ALT', value: 42, unit: 'U/L', method: '速率法', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b18', date: '2026-11-12', group: 'cbc', metric: 'ANC', value: 2.4, unit: '×10^9/L', method: '五分类血球仪', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b19', date: '2026-11-12', group: 'cbc', metric: 'HGB', value: 126, unit: 'g/L', method: '五分类血球仪', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b20', date: '2026-11-12', group: 'cbc', metric: 'PLT', value: 178, unit: '×10^9/L', method: '五分类血球仪', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: false },
        { id: 'lb-b21', date: '2026-11-12', group: 'cbc', metric: 'TSH', value: 4.8, unit: 'mIU/L', method: '化学发光', org: '省肿瘤医院', refText: '参考范围见报告原件', isPrivate: true, privateReason: '内分泌随访项标记私密（示例）' }
      ],
      labGroups: [
        { key: 'cbc', name: '血常规', metrics: ['ANC', 'WBC', 'HGB', 'PLT'] },
        { key: 'chem', name: '肝肾功能', metrics: ['ALT', 'CRE'] },
        { key: 'endo', name: '内分泌（免疫治疗相关）', metrics: ['TSH'] }
      ],
      treatments: [
        { id: 't-b1', type: '手术', name: '鼻尖皮肤鳞癌 Mohs 手术', startDate: '2024-03-12', endDate: '2024-03-12', site: '鼻尖', detail: 'Mohs 显微外科切除（合成示例）', isPrivate: false, source: '出院小结（合成示例）' },
        { id: 't-b2', type: '放疗', name: '鼻部放疗疗程', startDate: '2025-06-10', endDate: '2025-07-18', site: '鼻部', detail: '术后复发灶放疗，共 30 次（口述，合成示例）', isPrivate: false, source: '放疗记录口述（合成示例）' },
        { id: 't-b3', type: '免疫治疗', name: 'PD-1 单抗治疗周期 1–6', startDate: '2026-05-20', endDate: null, site: '全身', detail: '每 6 周一次输注，已完成 6 周期（口述，合成示例）；周期随访化验见化验页', isPrivate: false, source: '患者口述（合成示例）' }
      ],
      symptoms: [
        { id: 's-b1', date: '2026-08-16', kind: '乏力', detail: '化疗后两天明显乏力，休息后缓解（合成示例）', isPrivate: false },
        { id: 's-b2', date: '2026-08-20', kind: '皮肤干燥', detail: '放疗区域皮肤干燥脱屑，保湿后缓解（合成示例）', isPrivate: false },
        { id: 's-b3', date: '2026-08-16', kind: '心慌怕热', detail: '8 月中旬起怕热心慌，化验见 TSH 升高，医生已告知随访', isPrivate: false }
      ],
      questions: [
        { id: 'q-b1', text: '左颊新发皮损需要马上处理吗？', asked: true, isPrivate: false, createdOn: '2026-10-01' },
        { id: 'q-b2', text: 'TSH 升高需要长期服药吗？', asked: true, isPrivate: false, createdOn: '2026-10-01' },
        { id: 'q-b3', text: '免疫治疗总共要做多久？停药标准是什么？', asked: false, isPrivate: false, createdOn: '2026-11-12' },
        { id: 'q-b4', text: '有没有适合我的临床研究？', asked: false, isPrivate: false, createdOn: '2026-11-12' }
      ],
      hospitals: [
        { id: 'h-b1', date: '2026-05-20', dept: '肿瘤内科', doctor: '', summary: '免疫治疗第 1 周期（合成示例）', isPrivate: false },
        { id: 'h-b2', date: '2026-08-15', dept: '肿瘤内科', doctor: '', summary: '第 3 周期；告知甲状腺功能事件（合成示例）', isPrivate: false },
        { id: 'h-b3', date: '2026-11-12', dept: '肿瘤内科', doctor: '', summary: '第 6 周期评估（合成示例）', isPrivate: false }
      ],
      reports: [
        { id: 'r-b1', name: '2026-08 胸腹 CT', date: '2026-08-14', org: '市一院', hasOriginal: true, note: '原件在患者手机（合成示例）', isPrivate: false },
        { id: 'r-b2', name: '2025 放疗计划记录', date: '2025-06-10', org: '市一院', hasOriginal: false, note: '原件未取得，据口述登记（合成示例）', isPrivate: false },
        { id: 'r-b3', name: '2026-09 左颊活检病理', date: '2026-09-28', org: '', hasOriginal: false, note: '报告未取，日期为送检日（合成示例）', isPrivate: false }
      ],
      docs: [
        { id: 'd-b1', name: '出院小结（2024-03 手术）', date: '2024-03-15', note: '本地登记，未解析（合成示例）', isPrivate: false }
      ],
      mind: {
        behaviors: [
          { id: 'b-b1', date: '2026-11-01', tag: '防晒', detail: '晨间 SPF50+，午后补涂一次（合成示例）', isPrivate: false },
          { id: 'b-b2', date: '2026-11-03', tag: '皮肤自检', detail: '重点看左颊皮损大小变化，拍照记录（合成示例）', isPrivate: false },
          { id: 'b-b3', date: '2026-11-08', tag: '防晒', detail: '阴天未补涂（合成示例）', isPrivate: false },
          { id: 'b-b4', date: '2026-11-15', tag: '皮肤自检', detail: '左颊皮损未增大（自述，合成示例）', isPrivate: false }
        ],
        feelings: [
          { id: 'f-b1', date: '2026-08-17', mood: '焦虑', detail: '担心乏力是病情变化', isPrivate: true, privateReason: '个人情绪记录默认私密' },
          { id: 'f-b2', date: '2026-11-12', mood: '平稳', detail: '第 6 周期评估后安心一些', isPrivate: false }
        ]
      },
      savedTrials: [
        { trialKey: 'DEMO-SCC-001', savedOn: '2026-11-12', state: '准备问' }
      ],
      demoTrials: [
        {
          trialKey: 'DEMO-SCC-001',
          fictional: true,
          title: '【虚构示例】局部晚期皮肤鳞癌新辅助免疫治疗 research 研究',
          studyType: '干预性研究',
          phase: 'II 期',
          region: '多中心（示例）',
          status: '招募中（示例）',
          summary: '用于演示匹配链路形态；无真实登记号，非真实研究。',
          snapshotDate: '2026-11-20'
        },
        {
          trialKey: 'DEMO-SCC-002',
          fictional: true,
          title: '【虚构示例】皮肤鳞癌术后随访登记研究',
          studyType: '观察性研究',
          phase: '不适用（登记研究）',
          region: '单中心（示例）',
          status: '招募中（示例）',
          summary: '用于演示观察性登记研究形态；无真实登记号。',
          snapshotDate: '2026-11-20'
        }
      ],
      realSample: [
        { trialKey: 'DEMO-SNAP-001', fictional: true, title: '【快照示例·虚构】老年皮肤鳞癌患者生活质量队列', studyType: '观察性研究', phase: '不适用', region: '华东（示例）', status: '进行中（示例）', snapshotDate: '2026-11-20' },
        { trialKey: 'DEMO-SNAP-002', fictional: true, title: '【快照示例·虚构】皮肤鳞癌光动力治疗探索', studyType: '干预性研究', phase: 'I/II 期', region: '华南（示例）', status: '招募中（示例）', snapshotDate: '2026-11-20' },
        { trialKey: 'DEMO-SNAP-003', fictional: true, title: '【快照示例·虚构】免疫治疗相关皮肤不良事件管理研究', studyType: '干预性研究', phase: 'II 期', region: '华北（示例）', status: '尚未招募（示例）', snapshotDate: '2026-11-20' },
        { trialKey: 'DEMO-SNAP-004', fictional: true, title: '【快照示例·虚构】移植受者皮肤肿瘤随访登记', studyType: '观察性研究', phase: '不适用', region: '多中心（示例）', status: '进行中（示例）', snapshotDate: '2026-11-20' }
      ]
    }
  }

  var api = {
    snapshotMeta: snapshotMeta,
    profiles: profiles,
    order: ['A', 'B'],
    getProfile: function (key) { return profiles[key] || profiles.A },
    allTrials: function (key) {
      var p = profiles[key] || profiles.A
      return (p.demoTrials || []).concat(p.realSample || [])
    }
  }

  global.DEMO_DATA = api
})(window)
