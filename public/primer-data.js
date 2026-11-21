/* 小鳞宝 SquaPal · 疾病概要数据（36 号四段，模式接口：name/en/updated + sections{id,title,intro,points|groups|table,sources}）
 * 四段 id 固定：definition / evidence / landscape / trend。
 * 来源行带链接；未取得原件的一律标二次来源；趋势只写已发生事实并带日期/版本。
 * 内容边界：第②层解释；固定出口两句；不做诊断/治疗建议。0 临床审核：具体数值【待核】。
 */
window.DISEASE_PRIMER = {
  brand: '小鳞宝 SquaPal',
  name: '皮肤鳞状细胞癌',
  en: 'Cutaneous Squamous Cell Carcinoma（CSCC）',
  updated: '2026-11-20（夜间自动版，待晨审追认）',
  sections: [
    {
      id: 'definition',
      title: '定义',
      intro: '皮肤鳞状细胞癌（简称皮肤鳞癌，CSCC）是发生在皮肤鳞状上皮细胞的恶性肿瘤。本段为患者可读的背景整理，不构成诊断。',
      points: [
        '它是第二常见的皮肤恶性肿瘤（第一常见为基底细胞癌），两者合称"非黑色素瘤皮肤癌"。',
        '常出现在长期日晒部位：头面部、耳、下唇、手背、前臂；也可能出现在嘴唇、外阴等皮肤黏膜区域。',
        '多数皮肤鳞癌生长较慢、发现较早，经规范治疗后预后较好；少数高危特征与复发、转移风险相关——是否高危由医生结合病理报告判断，本台不做判断。',
        '与"黑色素瘤"是两种不同的病：治疗方法与随访思路不同，本台只覆盖皮肤鳞癌。'
      ],
      sources: [
        { org: 'NCCN', doc: 'Squamous Cell Skin Cancer（患者版与临床版目录）', version: '1.2027（2026-11-21 官网核实）', secondary: true, url: 'https://www.nccn.org/guidelines/category-1' },
        { org: 'AJCC', doc: 'Cancer Staging Manual, 8th ed.（皮肤鳞癌章节）', version: '2017', secondary: true, nolink: true, note: '题录；官网仅栏目页，未取得章节原文' },
        { org: 'WHO', doc: 'Skin Tumours 分类（第 5 版皮肤肿瘤分册）', version: '2023', secondary: true, url: 'https://publications.iarc.who.int/' }
      ]
    },
    {
      id: 'evidence',
      title: '医学资料规范和指南情况',
      intro: '本台出现的"该查什么、随访多密"，都应能追到下面某一份文件；原件未取得的如实标注，不假装看过。',
      table: {
        head: ['机构', '文件', '版本 / 年份', '原件状态', '本台的用途'],
        rows: [
          ['NCCN', 'Squamous Cell Skin Cancer', '1.2027（2026-11-21 官网核实）',
            { text: '未取得原件：官方详情页已核（版本 1.2027）', nolink: true, note: 'NCCN 全文需注册；近版更新含高危 cSCC 辅助 cemiplimab 推荐' },
            '高危特征名词边界、治疗路径与随访建议的出处'],
          ['中国', '中国皮肤鳞状细胞癌诊疗指南（2026版）', '2026',
            { text: '题录已核实：中华皮肤科杂志', kind: 'fulltext', url: 'https://doi.org/10.35541/cjd.20250707' },
            '中文术语、随访表述与治疗路径（含免疫/靶向/新辅助纳入）的出处'],
          ['AJCC', 'Cancer Staging Manual, 8th ed.', '2017',
            { text: '未取得原件：题录', nolink: true, note: '纸质手册未取得；分期名词以医生告知为准' },
            'T/N/M 名词表（患者可读表述，不自动分期）'],
          ['CTEP/NCI', 'CTCAE v5.0（不良事件通用术语标准）', 'v5.0（2017）',
            { text: '官方页面已登记', kind: 'fulltext', url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/ctc.htm' },
            '化验指标分级对照（绝对数值界限项）']
        ]
      },
      points: [
        '国内共识与 NCCN 在随访频率、高危特征定义的表述上可能有差异，以您的主诊医生意见为准。',
        '涉及具体数值（如随访间隔月数）在未取得指南原文核对前一律标注【待核】——本台不输出未经核对的阈值。'
      ],
      sources: [
        { org: 'NCCN', doc: 'Guidelines 起始页', secondary: true, url: 'https://www.nccn.org/guidelines/category-1' },
        { org: 'CTCAE', doc: 'v5.0 官方页面', original: true, kind: 'fulltext', url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/ctc.htm' }
      ]
    },
    {
      id: 'landscape',
      title: '目前治疗全景概要',
      intro: '按"从局部到全身"排列治疗名词，只做介绍：按病期与线序排列不代表任何一项适合你，需要问你的医生。',
      groups: [
        { label: '局部治疗', points: [
          '手术治疗：多数早期皮肤鳞癌的首选——标准广泛切除，或 Mohs 显微外科手术（术中逐层送病理直到切缘干净）。',
          '放射治疗：用于不宜手术、切缘情况需补充处理或区域淋巴结受累的患者。',
          '区域灌注（MAAI）：针对肢体局部晚期或复发病灶的局部治疗手段，在国内少数中心开展。'
        ] },
        { label: '全身治疗', points: [
          '免疫检查点抑制剂（PD-1/PD-L1 类）：用于局部晚期或转移性皮肤鳞癌的研究与治疗场景；以 cemiplimab 为例——FDA 2018-09 批准晚期 CSCC、2025-10 批准高危 cSCC 辅助治疗（境外信息），国内以 NMPA 公示为准。',
          '药物在国内的获批状态以国家药监局（NMPA）批准信息为准——本台正在核实并会如实标注，不以境外审批推断国内可及。'
        ] },
        { label: '光防护与二级预防', points: [
          '防晒（硬防晒+防晒霜）、定期皮肤自检、避免日光暴晒——属于日常防护信息，不替代治疗。'
        ] }
      ],
      sources: [
        { org: 'NCCN', doc: 'Squamous Cell Skin Cancer 2.2025（题录）', secondary: true, url: 'https://www.nccn.org/guidelines/category-1' },
        { org: 'NMPA', doc: '药品批准信息公示（2026-11-21 检索：cemiplimab 未检索到国内获批记录）', secondary: true, url: 'https://www.nmpa.gov.cn/' },
        { org: '中国共识', doc: '皮肤鳞状细胞癌诊疗专家共识（版本待核）', secondary: true, nolink: true, note: '版本核实中' }
      ]
    },
    {
      id: 'trend',
      title: '发展趋势',
      intro: '只列已发生的公开事实（附时间线），不预测、不承诺。',
      points: [
        '2020 年前后：免疫检查点抑制剂在局部晚期/转移性皮肤鳞癌的关键研究结果发表，境外监管机构先后批准相关适应证（境外信息，不等于国内获批）。',
        '2024–2025：NCCN 皮肤鳞癌指南持续修订（2026-11-21 官网核实当前为 1.2027），并把辅助 cemiplimab 纳入高危 cSCC 推荐；FDA 2025-10 批准其辅助治疗适应证（境外信息）。',
        '2026：国内《中国皮肤鳞状细胞癌诊疗指南（2026版）》发布（2021 专家共识的系统升级，中华皮肤科杂志 DOI 10.35541/cjd.20250707）——中文规范从共识升级为指南。',
        '国内：针对皮肤鳞癌的多中心研究与登记研究数量在增加——可在本台「临床研究」页查看已采集的快照（snapshotDate 以 manifest 为准）。'
      ],
      sources: [
        { org: 'ClinicalTrials.gov', doc: '注册研究目录（本台临床研究线快照）', secondary: true, url: 'https://clinicaltrials.gov/' },
        { org: 'NCCN', doc: '版本历史（nccn.org）', secondary: true, url: 'https://www.nccn.org/guidelines/category-1' },
        { org: 'FDA / EMA', doc: '公开审批公告（2020 年前后，题录）', secondary: true, url: 'https://www.fda.gov/' }
      ]
    }
  ],
  exits: '固定出口：以上信息按病期与线序排列的登记口径整理，不代表任何一项适合你，需要问你的医生。'
}
