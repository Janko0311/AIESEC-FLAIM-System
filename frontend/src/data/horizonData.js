export const HORIZON_DEADLINE = '2026-12-30T23:59:00+08:00';

export const horizonLinks = {
  overviewDoc:
    'https://docs.google.com/document/d/1pQZOl3bLLcp7QagaZ5x9LwbLzDmPBIUGL9-qnKK7Zno/edit?usp=sharing',
  proposalSheet:
    'https://docs.google.com/spreadsheets/d/1iuKl6t_AovZ0EwOeAPVvwffQ7Mm0vpExQh-IYxVeUfE/edit?usp=sharing',
  plSofpTemplate:
    'https://docs.google.com/spreadsheets/d/1AKXD-onky6erS-qwviNFx5qUzDyJl1XJ57IfPsxvGjs/edit?usp=sharing',
  reimbursementTracker:
    'https://docs.google.com/spreadsheets/d/1uXS1B-9aL74-DSfm2AONPw_z23c0iogGBOjRWx66SRQ/edit?usp=sharing',
  reportingStandards:
    'https://drive.google.com/drive/folders/1Cci05fpP3DVyO1yszdPoowfiqeEe6-U9?usp=sharing',
  aeppAppendices:
    'https://drive.google.com/drive/folders/1Q3Rdyvjp6q80nqWMT17CpcP6BuRl4Ya6?usp=sharing',
  safGuidelines:
    'https://drive.google.com/file/d/1LjnPlnAPGCHUf6onCn_gE4aOpBH_YfaQ/view?usp=sharing',
};

export const subTabs = [
  { id: 'overview', label: 'Overview & Workflow', mobileLabel: 'Overview' },
  { id: 'd1', label: 'D1: AHK Website (Janko)', mobileLabel: 'D1: Janko' },
  { id: 'd2', label: 'D2: Lead & EP Tracker (Henry)', mobileLabel: 'D2: Henry' },
  {
    id: 'd3',
    label: 'D3: Financial Risk Report (Sylvain & Linda)',
    mobileLabel: 'D3: Sylvain & Linda',
  },
];

export const milestones = [
  {
    id: 1,
    date: '2026 Dec W3',
    title: 'Project Release',
    description:
      'Project Horizon is released to the FLAIM team with deliverables, PICs and the overall workflow.',
    details: [
      'Read the Project Overview Doc to understand the full scope.',
      'Confirm deliverable owners: Janko (D1), Henry (D2), Sylvain & Linda (D3).',
      'Align on the proposal approach with your team before the 30 Dec deadline.',
    ],
  },
  {
    id: 2,
    date: '30 Dec 2026 (23:59)',
    title: 'Project Proposal Submission',
    current: true,
    description:
      'Break down tasks, mark Start/End dates, allocate PICs in the FLAIM tab of the Proposal Sheet & send the Word doc to Janko via WhatsApp.',
    details: [
      'Fill in the FLAIM tab of [Project Horizon] Project Proposal (rows 4–26): Deliverables, Task, PIC, Progress, Start Date, End Date.',
      'Write a Proposal Word Document explaining your project structure, execution plan and division of labour.',
      'Send the completed Word Document via WhatsApp to Janko (Project Leader) before 23:59 HKT on 30 Dec 2026.',
      'Note: the Google Sheet will be locked after 30 Dec 2026.',
    ],
  },
  {
    id: 3,
    date: '2026 Dec W4 - 2027 Feb W2',
    title: 'Bi-weekly Catch-up with Project Advisor',
    description:
      'Bi-weekly Catch-up with Project Advisor (Ms. Heidi Chan, Expansion VP FLAIM).',
    details: [
      'Hold bi-weekly progress check-ins with Ms. Heidi Chan, Expansion VP FLAIM.',
      'Share progress updates, blockers and upcoming milestones.',
      'Keep your tasks and dates updated in the Proposal Sheet.',
    ],
  },
  {
    id: 4,
    date: '13 Feb 2027',
    title: 'Final Deliverables & Presentation Deck Submission',
    description:
      'Upload the final deliverables and presentation deck to `00 | Submission Folder`.',
    details: [
      'Finalise all three deliverables (AHK Website, Lead & EP Tracker, Financial Risk Report).',
      'Prepare the final presentation deck.',
      'Upload everything to `00 | Submission Folder` before the deadline.',
    ],
  },
  {
    id: 5,
    date: "20-21 Feb 2027 (ICON'27)",
    title: 'Final Project Presentation',
    description: "Present the completed Project Horizon deliverables at ICON'27.",
    details: [
      'Deliver the final Project Horizon presentation at ICON’27.',
      'Walk through outcomes, impact and next steps for each deliverable.',
      'Celebrate a well-executed project with the FLAIM team!',
    ],
  },
];

export const deliverables = [
  {
    id: 'd1',
    tag: 'Deliverable 1',
    title: 'AHK WordPress Website',
    pic: 'Janko',
    status: '90% Ready (Codebase Done - Pending WP Migration & Testing)',
    tone: 'ready',
    progress: 90,
    view: 'd1',
    icon: '🌐',
    summary:
      '3D Vite frontend is ready; remaining work is WordPress theme integration, REST API blog feed and launch QA.',
  },
  {
    id: 'd2',
    tag: 'Deliverable 2',
    title: 'Internal Lead & EP Tracker',
    pic: 'Henry',
    status: 'Proposal Phase',
    tone: 'proposal',
    progress: 15,
    view: 'd2',
    icon: '📊',
    summary:
      'Proposal only for 30 Dec: system architecture, dashboard, lead/EP trackers, privacy model and timeline.',
    reminder:
      'REMINDER FOR HENRY: Submit a Proposal (Word Doc + Sheet timeline) by Dec 30 — DO NOT build the prototype yet!',
  },
  {
    id: 'd3',
    tag: 'Deliverable 3',
    title: 'Financial Risk Report (As at 30 Nov)',
    pic: 'Sylvain & Linda',
    status: 'Proposal Phase',
    tone: 'proposal',
    progress: 10,
    view: 'd3',
    icon: '📈',
    summary:
      'P&L + SOFP as at 30 Nov 2026, revenue maximization discussion and scenario risk analysis.',
  },
];

export const proposalSheetRows = [
  {
    row: 4,
    deliverable: 'D1: AHK Website',
    task: 'Proposal Word Doc & FLAIM sheet timeline',
    pic: 'Janko',
    progress: '50%',
    startDate: '2026-12-28',
    endDate: '2026-12-30',
  },
  {
    row: 5,
    deliverable: 'D1: AHK Website',
    task: 'Connect Stories & Blog to WP REST API + set base path',
    pic: 'Janko',
    progress: '30%',
    startDate: '2027-01-04',
    endDate: '2027-01-15',
  },
  {
    row: 6,
    deliverable: 'D1: AHK Website',
    task: 'Create page-hsuhk-home.php template & static homepage',
    pic: 'Janko',
    progress: '0%',
    startDate: '2027-01-11',
    endDate: '2027-01-18',
  },
  {
    row: 7,
    deliverable: 'D1: AHK Website',
    task: 'Run npm run build & upload dist/ to WP theme folder',
    pic: 'Janko',
    progress: '0%',
    startDate: '2027-01-18',
    endDate: '2027-01-22',
  },
  {
    row: 8,
    deliverable: 'D1: AHK Website',
    task: 'Verify mandatory AHK content & mobile responsiveness',
    pic: 'Janko',
    progress: '0%',
    startDate: '2027-01-22',
    endDate: '2027-01-28',
  },
  {
    row: 9,
    deliverable: 'D1: AHK Website',
    task: 'Handover Stories & Blog publishing SOP to MC',
    pic: 'Janko',
    progress: '0%',
    startDate: '2027-01-28',
    endDate: '2027-01-31',
  },
  {
    row: 10,
    deliverable: 'D1: AHK Website',
    task: 'Bi-weekly catch-up with Ms. Heidi Chan',
    pic: 'Janko',
    progress: '0%',
    startDate: '2026-12-29',
    endDate: '2027-02-10',
  },
  {
    row: 11,
    deliverable: 'D2: Lead & EP Tracker',
    task: 'Draft Proposal Word Doc (system structure & fields)',
    pic: 'Henry',
    progress: '40%',
    startDate: '2026-12-28',
    endDate: '2026-12-30',
  },
  {
    row: 12,
    deliverable: 'D2: Lead & EP Tracker',
    task: 'Fill FLAIM tab timeline for all proposal tasks',
    pic: 'Henry',
    progress: '0%',
    startDate: '2026-12-28',
    endDate: '2026-12-30',
  },
  {
    row: 13,
    deliverable: 'D2: Lead & EP Tracker',
    task: 'Design Google Sheets backend schema & access roles',
    pic: 'Henry',
    progress: '0%',
    startDate: '2027-01-04',
    endDate: '2027-01-15',
  },
  {
    row: 14,
    deliverable: 'D2: Lead & EP Tracker',
    task: 'Build Google Apps Script Web App shell',
    pic: 'Henry',
    progress: '0%',
    startDate: '2027-01-11',
    endDate: '2027-01-25',
  },
  {
    row: 15,
    deliverable: 'D2: Lead & EP Tracker',
    task: 'Build Mandatory Dashboard (funnel counts)',
    pic: 'Henry',
    progress: '0%',
    startDate: '2027-01-18',
    endDate: '2027-01-29',
  },
  {
    row: 16,
    deliverable: 'D2: Lead & EP Tracker',
    task: 'Build Lead Tracker with CC progress & follow-ups',
    pic: 'Henry',
    progress: '0%',
    startDate: '2027-01-25',
    endDate: '2027-02-05',
  },
  {
    row: 17,
    deliverable: 'D2: Lead & EP Tracker',
    task: 'Build EP Tracker with role-based privacy controls',
    pic: 'Henry',
    progress: '0%',
    startDate: '2027-02-01',
    endDate: '2027-02-10',
  },
  {
    row: 18,
    deliverable: 'D2: Lead & EP Tracker',
    task: 'UAT, testing, documentation & presentation deck',
    pic: 'Henry',
    progress: '0%',
    startDate: '2027-02-05',
    endDate: '2027-02-13',
  },
  {
    row: 19,
    deliverable: 'D3: Financial Risk Report',
    task: 'Draft Proposal Word Doc (report framework & division)',
    pic: 'Sylvain & Linda',
    progress: '30%',
    startDate: '2026-12-28',
    endDate: '2026-12-30',
  },
  {
    row: 20,
    deliverable: 'D3: Financial Risk Report',
    task: 'Fill FLAIM tab timeline for all proposal tasks',
    pic: 'Sylvain & Linda',
    progress: '0%',
    startDate: '2026-12-28',
    endDate: '2026-12-30',
  },
  {
    row: 21,
    deliverable: 'D3: Financial Risk Report',
    task: 'Prepare P&L (accrual) & SOFP as at 30 Nov 2026',
    pic: 'Sylvain & Linda',
    progress: '0%',
    startDate: '2027-01-04',
    endDate: '2027-01-18',
  },
  {
    row: 22,
    deliverable: 'D3: Financial Risk Report',
    task: 'Cross-check with Reimbursement Tracker & EP Tracker',
    pic: 'Sylvain & Linda',
    progress: '0%',
    startDate: '2027-01-11',
    endDate: '2027-01-22',
  },
  {
    row: 23,
    deliverable: 'D3: Financial Risk Report',
    task: 'Build GFB-standard charts & area breakdowns',
    pic: 'Sylvain & Linda',
    progress: '0%',
    startDate: '2027-01-18',
    endDate: '2027-01-29',
  },
  {
    row: 24,
    deliverable: 'D3: Financial Risk Report',
    task: 'Revenue Maximization (SAF funding, EP conversion)',
    pic: 'Sylvain & Linda',
    progress: '0%',
    startDate: '2027-01-25',
    endDate: '2027-02-03',
  },
  {
    row: 25,
    deliverable: 'D3: Financial Risk Report',
    task: 'Scenario Risk Analysis (A/B/C) & mitigation reserves',
    pic: 'Sylvain & Linda',
    progress: '0%',
    startDate: '2027-02-01',
    endDate: '2027-02-08',
  },
  {
    row: 26,
    deliverable: 'D3: Financial Risk Report',
    task: 'Final review & upload to 00 | Submission Folder',
    pic: 'Sylvain & Linda',
    progress: '0%',
    startDate: '2027-02-08',
    endDate: '2027-02-13',
  },
];

export const d1Checklist = [
  {
    id: 'd1-1',
    done: true,
    text: 'Frontend 3D Vite Codebase (`HTML/JS/CSS + a320_takeoff_scene.glb`) completed.',
  },
  {
    id: 'd1-2',
    done: false,
    text: "Modify `Stories & Blog` section to fetch dynamically via WordPress REST API (`/wp-json/wp/v2/posts?per_page=3&_embed`) & set `base: './'` in `vite.config.js`.",
  },
  {
    id: 'd1-3',
    done: false,
    text: 'Run `npm run build` and upload `dist/` to `/wp-content/themes/[theme-name]/hsuhk-3d-app/`.',
  },
  {
    id: 'd1-4',
    done: false,
    text: 'Create `page-hsuhk-home.php` template (`Template Name: AIESEC HSUHK 3D Home`) and set as Static Homepage in WP Settings.',
  },
  {
    id: 'd1-5',
    done: false,
    text: 'Verify mandatory AHK content (About HSUHK, Phone/Location, LC Structure: oGX/BM/FLAIM/TM, Sign-up CTA link) & mobile responsiveness.',
  },
  {
    id: 'd1-6',
    done: false,
    text: 'Handover non-technical Stories & Blog publishing SOP to MC for Session 2728 launch.',
  },
];

export const d2Blueprint = [
  {
    id: 1,
    title: 'System Architecture',
    description:
      'Google Apps Script Web App + Google Sheets backend (solving broken/delayed AHK sheets).',
    wireframe: 'architecture',
    wireframeNote: 'Apps Script Web App ⇄ Google Sheets backend',
  },
  {
    id: 2,
    title: 'Module 1 - Mandatory Dashboard',
    description:
      'Visual funnel counts (Leads -> CC Scheduled/Done -> EP Sign-ups -> Approved).',
    wireframe: 'funnel',
    wireframeNote: 'Leads → CC → EP Sign-ups → Approved',
  },
  {
    id: 3,
    title: 'Module 2 - Lead Tracker (with CC Progress)',
    description:
      'Lead stages, Consultant Chat (CC) status, follow-up tracking.',
    wireframe: 'tracker',
    wireframeNote: 'Lead stage · CC scheduled/done · Follow-up',
  },
  {
    id: 4,
    title: 'Module 3 - EP Tracker & Role-Based Privacy',
    description:
      'Clean EP status tracking + hiding restricted/confidential screening questions from general members (inspired by the HSU Member Screening 2627 tool).',
    wireframe: 'privacy',
    wireframeNote: 'General member view hides restricted fields',
  },
  {
    id: 5,
    title: 'Timeline & HR Allocation',
    description: 'Map tasks from Jan 2027 to Feb 13, 2027.',
    wireframe: 'timeline',
    wireframeNote: 'Jan 2027 → 13 Feb 2027',
  },
];

export const d3Resources = [
  {
    icon: '📈',
    label: 'FLAIM P&L & SOFP Template',
    description: 'Profit & Loss and Statement of Financial Position workbook',
    url: horizonLinks.plSofpTemplate,
    tone: 'blue',
  },
  {
    icon: '🧾',
    label: '2627 HSU FLAIM Reimbursement Master Tracker',
    description: 'Master reimbursement records for cross-checking',
    url: horizonLinks.reimbursementTracker,
    tone: 'cyan',
  },
  {
    icon: '📚',
    label: 'AIESEC Reporting Standards (Folder)',
    description: 'GFB reporting formats, categories & visual standards',
    url: horizonLinks.reportingStandards,
    tone: 'indigo',
  },
  {
    icon: '📄',
    label: 'AEPP Contract Appendices',
    description: 'Refund terms and contract appendices for scenario planning',
    url: horizonLinks.aeppAppendices,
    tone: 'indigo',
  },
  {
    icon: '🎓',
    label: 'HSUHK SAF Funding Guidelines (PDF)',
    description: 'Student Activities Fund application guidelines',
    url: horizonLinks.safGuidelines,
    tone: 'amber',
  },
];

export const d3Parts = [
  {
    id: 'part1',
    part: 'Part 1',
    title: 'Financial Statements (As at 30 Nov 2026)',
    icon: '📑',
    accent: 'blue',
    points: [
      'Profit & Loss Statement (Accrual basis) + Statement of Financial Position (Balance Sheet: Assets = Liabilities + Equity).',
      'Cross-checked with Reimbursement Master Tracker & EP Tracker.',
      'Include visual charts/area breakdowns per AIESEC GFB Reporting Standards (don\u2019t just paste raw tables).',
    ],
    visual: 'statements',
  },
  {
    id: 'part2',
    part: 'Part 2',
    title: 'Revenue Maximization Discussion',
    icon: '💡',
    accent: 'cyan',
    points: [
      'Strategies for non-profit sustainability.',
      'Applying for HSUHK Student Activities Fund (SAF).',
      'Improving EP conversion and fee collection.',
    ],
    visual: 'revenue',
  },
  {
    id: 'part3',
    part: 'Part 3',
    title: 'Scenario Risk Analysis (Intangible Non-Profit Service)',
    icon: '⚠️',
    accent: 'amber',
    points: [],
    scenarios: [
      {
        key: 'A',
        name: 'Scenario A (Low oGX Performance)',
        detail: 'Cash flow shortfalls & fixed cost coverage.',
        tone: 'red',
      },
      {
        key: 'B',
        name: 'Scenario B (High Performance)',
        detail: 'Operational bottlenecks, delivery/invoice delays.',
        tone: 'amber',
      },
      {
        key: 'C',
        name: 'Scenario C (Crisis & Refunds)',
        detail:
          'Sudden EP refund requests (AEPP contract terms) & external/internal financial shocks + mitigation reserves.',
        tone: 'purple',
      },
    ],
  },
];

export const faqCategories = [
  '全部问题',
  '交稿与死线',
  'Henry 专属',
  'Sylvain & Linda 专属',
  'Janko 专属',
];

export const faqs = [
  {
    id: 'sheet-guide',
    category: '填表指南',
    kind: 'sheet-guide',
    featured: true,
    pinned: true,
    question:
      '🙋‍♂️ 必看：这个 Google 表格是什么？你是谁、该填哪一行？点我手把手教你！',
    blocks: [],
    actions: [],
  },
  {
    id: 'q1',
    category: '交稿与死线',
    question: '📅 12月30日之前我到底要交什么？怎么交？',
    blocks: [
      {
        type: 'p',
        text: '**截止时间：** `2026年12月30日 23:59`（逾期 Google Sheet 会被锁定！）。',
      },
      { type: 'p', text: '**需要完成的两件事：**' },
      {
        type: 'list',
        ordered: true,
        items: [
          '在 **[Project Horizon] Project Proposal** 表格的 `FLAIM` 分页中，填好你负责项目的 **Task（任务拆解）、PIC（负责人）、Start Date & End Date（起止日期）**。',
          '撰写一份 **Proposal Word Document**（说明你的项目结构、执行计划与分工），在 12/30 23:59 前通过 **WhatsApp 发给 Project Leader (Janko)**。',
        ],
      },
    ],
    actions: [
      {
        label: '📊 打开 Proposal 表格',
        url: horizonLinks.proposalSheet,
        external: true,
      },
      {
        label: '📄 查看 Project Overview',
        url: horizonLinks.overviewDoc,
        external: true,
      },
    ],
  },
  {
    id: 'q2',
    category: 'Henry 专属',
    question: '💻 Henry 专属：我现在就要把 Lead & EP Tracker 做出来吗？',
    blocks: [
      { type: 'p', text: '**❌ 不需要！千万别现在写代码做 Prototype！**' },
      {
        type: 'p',
        text: '**12/30 只需要交 Proposal（Word 文档）**。你只需要在 Word 里写清楚你打算怎么设计这个系统即可。',
      },
      { type: 'p', text: '**Proposal 建议包含的 4 个部分：**' },
      {
        type: 'list',
        ordered: true,
        items: [
          '**系统架构：** 用 Google Apps Script 网页端连接 Google Sheets，解决原本 AHK 表格卡顿、公式损坏的问题。',
          '**Mandatory Dashboard（数据看板）：** 展示 Lead 数量、CC 进度、EP 转化漏斗。',
          '**Lead Tracker & EP Tracker：** 记录 Lead 阶段、Consultant Chat (CC) 预约/完成状态，以及 EP 进度。',
          '**权限隔离设计：** 参考 Member Screening 工具，对普通成员隐藏敏感/限制级筛选问题。',
        ],
      },
    ],
    actions: [
      {
        label: '📊 打开 Proposal 表格填写排期',
        url: horizonLinks.proposalSheet,
        external: true,
      },
      { label: '前往 D2 查看 Proposal 蓝图', tab: 'd2', external: false },
    ],
  },
  {
    id: 'q3',
    category: 'Sylvain & Linda 专属',
    question: '📊 Sylvain & Linda 专属：Financial Risk Report 要包含什么？参考文件在哪里？',
    blocks: [
      {
        type: 'p',
        text: '**12/30 先交 Proposal Word 文档**（规划报告框架与分工），最终报告在 **2027年2月13日** 前完成（数据截止至 **2026年11月30日**）。',
      },
      { type: 'p', text: '**报告必须包含 3 大核心板块：**' },
      {
        type: 'list',
        ordered: true,
        items: [
          '**两份财务报表（截至 11月30日）：** Profit & Loss (P&L 损益表) + Statement of Financial Position (资产负债表)，需核对报销记录与 EP Tracker，并按 AIESEC 标准制作可视化图表。',
          '**创收讨论 (Revenue Maximization)：** 探讨如何申请恒大 **SAF 学生组织资助**、提升转化与收款效率。',
          '**情景风险分析 (Scenario Risk Analysis)：** 针对非营利无形服务（Exchange），分析 **oGX 表现低迷（现金流短缺）**、**表现过高（运营与发票压力）**、**EP 突发退款/危机** 下的应对与资金储备方案。',
        ],
      },
    ],
    actions: [
      {
        label: '📈 FLAIM P&L & SOFP Template',
        url: horizonLinks.plSofpTemplate,
        external: true,
      },
      {
        label: '🧾 Reimbursement Master Tracker',
        url: horizonLinks.reimbursementTracker,
        external: true,
      },
      {
        label: '🎓 SAF Funding Guidelines',
        url: horizonLinks.safGuidelines,
        external: true,
      },
      { label: '前往 D3 资源中心', tab: 'd3', external: false },
    ],
  },
  {
    id: 'q6',
    category: 'Sylvain & Linda 专属',
    kind: 'vpn-tutorial',
    question:
      '🇨🇳 Sylvain 专属：在内地打不开 Google 表格？手把手教你用 Mac 连 HSUHK VPN',
    blocks: [],
    actions: [],
  },
  {
    id: 'q4',
    category: 'Janko 专属',
    question: '🌐 Janko 专属：AHK WordPress Website 目前的进度和待办是什么？',
    blocks: [
      {
        type: 'p',
        text: '**当前进度：** 前端 3D Vite Codebase（`HTML/JS/CSS + a320_takeoff_scene.glb`）已完成，整体约 **90% Ready**，接下来是 WordPress 迁移与测试。',
      },
      { type: 'p', text: '**还需要完成：**' },
      {
        type: 'list',
        ordered: false,
        items: [
          "把 `Stories & Blog` 改为通过 WordPress REST API 动态获取（`/wp-json/wp/v2/posts?per_page=3&_embed`），并在 `vite.config.js` 设置 `base: './'`。",
          '运行 `npm run build`，将 `dist/` 上传到 `/wp-content/themes/[theme-name]/hsuhk-3d-app/`。',
          '创建 `page-hsuhk-home.php` 模板（`Template Name: AIESEC HSUHK 3D Home`），并在 WP 设置中设为静态首页。',
          '检查 AHK 必填内容（About HSUHK、电话/地址、LC Structure: oGX/BM/FLAIM/TM、Sign-up CTA 链接）与手机端适配。',
          '向 MC 交接非技术版的 Stories & Blog 发布 SOP，准备 Session 2728 上线。',
        ],
      },
    ],
    actions: [
      { label: '前往 D1 查看完整清单', tab: 'd1', external: false },
      {
        label: '📊 打开 Proposal Gantt Chart',
        url: horizonLinks.proposalSheet,
        external: true,
      },
    ],
  },
  {
    id: 'q5',
    category: '交稿与死线',
    question: '🗓️ 整个 Project Horizon 的时间线是怎样的？',
    blocks: [
      { type: 'p', text: '**Project Horizon 共有 5 个关键里程碑：**' },
      {
        type: 'list',
        ordered: true,
        items: [
          '`2026 Dec W3` — **Project Release**（项目发布）',
          '`30 Dec 2026 (23:59)` — **Project Proposal Submission（当前阶段）**：拆解任务、填好起止日期与 PIC，并把 Proposal Word 文档发给 Janko。',
          '`2026 Dec W4 - 2027 Feb W2` — **Bi-weekly Catch-up with Project Advisor**（Ms. Heidi Chan, Expansion VP FLAIM）。',
          '`13 Feb 2027` — **Final Deliverables & Presentation Deck Submission**（上传至 `00 | Submission Folder`）。',
          "`20-21 Feb 2027 (ICON'27)` — **Final Project Presentation**。",
        ],
      },
    ],
    actions: [
      {
        label: '📊 打开 Proposal 表格',
        url: horizonLinks.proposalSheet,
        external: true,
      },
      {
        label: '📄 查看 Project Overview',
        url: horizonLinks.overviewDoc,
        external: true,
      },
    ],
  },
];
