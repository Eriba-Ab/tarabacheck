import type {
  MetricIndicator,
  MultiYearPoint,
  SectorKey,
  TalkingPoint,
  WeeklyBriefing,
} from '../types/campaign';

export interface SectorMeta {
  key: SectorKey;
  label: string;
  shortLabel: string;
  leadSummary: string;
  pre2023Snapshot: string;
  currentFocus: string;
}

export const SECTORS: SectorMeta[] = [
  {
    key: 'economy',
    label: 'Economy & Fiscal',
    shortLabel: 'Economy',
    leadSummary:
      'Independent revenue expansion, digital tax reforms (TSIRS / TSA / e-TCC), capital-weighted budgets, and TARAVEST investor mobilization.',
    pre2023Snapshot:
      'Historically ranked near the bottom nationally in IGR (₦10.24B in 2022; ₦10.87B in 2023 per NBS) with roughly 90% FAAC reliance and smaller recurrent-heavy budgets.',
    currentFocus:
      'IGR scaled to ₦26.46B in 2025 (+64.78% YoY per BudgIT/TSIRS), while capital expenditure rose to 70.4% of the ₦653.63B 2026 budget.',
  },
  {
    key: 'education',
    label: 'Education',
    shortLabel: 'Education',
    leadSummary:
      'State of Emergency on Education, free & compulsory public basic education, WAEC/NECO fee relief, 60+ model schools, and TESIS pupil tracking.',
    pre2023Snapshot:
      'High household fee barriers left primary enrolment at 760,597 and secondary enrolment at 100,950, with aging rural classrooms and mounting exam fee defaults.',
    currentFocus:
      'Enrolment surged to over 1,049,000 primary pupils (+37.9%) and 186,235 secondary students (+84.5%), backed by 50% College of Nursing tuition relief.',
  },
  {
    key: 'agriculture',
    label: 'Agriculture',
    shortLabel: 'Agriculture',
    leadSummary:
      'Dr. Agbu Kefas Agricultural Mechanization Project deploying 850 tractors, youth operator training, and Special Agricultural Processing Zones.',
    pre2023Snapshot:
      'Taraba’s agrarian majority relied overwhelmingly on manual labor and seasonal subsistence tillage with severe post-harvest losses and minimal state tractor fleets.',
    currentFocus:
      '850 procured tractors and implements distributed across all 16 LGAs with hundreds of trained local youth mechanics and commercial agro-processing clusters.',
  },
  {
    key: 'security',
    label: 'Security',
    shortLabel: 'Security',
    leadSummary:
      'Joint security coordination (Army, Police, DSS, NSCDC), Taraba Marshal community support, patrol vehicles/motorbikes, and rural school perimeter safety.',
    pre2023Snapshot:
      'Recurring kidnapping corridors, rural border vulnerabilities, and communal flashpoints disrupted farming cycles and school attendance across multiple LGAs.',
    currentFocus:
      'Dedicated logistics (Hilux patrol vehicles & motorbikes), rapid response synergy, and supplementary security appropriations safeguarding schools and farm belts.',
  },
];

export const SECTOR_MAP: Record<SectorKey, SectorMeta> = {
  economy: SECTORS[0],
  education: SECTORS[1],
  agriculture: SECTORS[2],
  security: SECTORS[3],
};

export function getSectorMeta(sector: string | undefined): SectorMeta {
  if (sector && sector in SECTOR_MAP) {
    return SECTOR_MAP[sector as SectorKey];
  }
  return SECTORS[0];
}

export const MULTI_YEAR_FISCAL_SERIES: MultiYearPoint[] = [
  {
    year: '2022',
    igrBillion: 10.24,
    budgetBillion: 149.7,
    capexPercent: 42.0,
    administration: 'Pre-2023',
  },
  {
    year: '2023',
    igrBillion: 10.87,
    budgetBillion: 172.7,
    capexPercent: 46.5,
    administration: 'Transition',
  },
  {
    year: '2024',
    igrBillion: 16.78,
    budgetBillion: 313.38,
    capexPercent: 64.1,
    administration: 'Kefas Admin',
  },
  {
    year: '2025',
    igrBillion: 26.46,
    budgetBillion: 431.39,
    capexPercent: 67.5,
    administration: 'Kefas Admin',
  },
  {
    year: '2026',
    igrBillion: 26.46,
    budgetBillion: 653.63,
    capexPercent: 70.4,
    administration: 'Kefas Admin',
  },
];

export const INITIAL_INDICATORS: MetricIndicator[] = [
  // ECONOMY
  {
    id: 'econ-igr',
    sector: 'economy',
    title: 'Annual Internally Generated Revenue (IGR)',
    unit: '₦ Billion',
    baselineYear: '2022–2023',
    baselineValue: 10.87,
    baselineDisplay: '₦10.87B',
    currentYear: '2025',
    currentValue: 26.46,
    currentDisplay: '₦26.46B',
    deltaLabel: '+143.4% vs 2023',
    sourceName: 'NBS (2022–2023) & BudgIT State of States / TSIRS (2025)',
    sourceUrl: 'https://nigerianstat.gov.ng',
    lastVerified: '2026-11-18',
    contextNote:
      'Taraba ranked 36th in 2023 IGR (₦10.87B) before digital e-TCC and TSA enforcement lifted 2024 to ₦16.1B–₦17.46B and 2025 to ₦26.46B (+64.78% YoY, 11th nationally in growth rate). Note: Federal allocation dependence still requires multi-year revenue diversification.',
    featured: true,
  },
  {
    id: 'econ-budget',
    sector: 'economy',
    title: 'Approved Annual State Budget Size',
    unit: '₦ Billion',
    baselineYear: '2022',
    baselineValue: 149.7,
    baselineDisplay: '₦149.70B',
    currentYear: '2026',
    currentValue: 653.63,
    currentDisplay: '₦653.63B',
    deltaLabel: '4.37x expansion',
    sourceName: 'Taraba State Approved Appropriations (2022–2026) / Leadership / Punch',
    sourceUrl: 'https://tarabastate.gov.ng',
    lastVerified: '2026-11-24',
    contextNote:
      'Scaled from ₦149.7B (2022) and ₦172.7B (2023) to ₦313.38B (2024), ₦431.39B (2025), and ₦653.63B (2026, "Development We Can See"). Media prep: pair nominal naira growth with actual capital execution milestones.',
    featured: true,
  },
  {
    id: 'econ-capex',
    sector: 'economy',
    title: 'Capital Expenditure (CapEx) Budget Share',
    unit: '% of Budget',
    baselineYear: '2022',
    baselineValue: 42.0,
    baselineDisplay: '42.0%',
    currentYear: '2026',
    currentValue: 70.4,
    currentDisplay: '70.4% (₦460.4B)',
    deltaLabel: '+28.4 pts CapEx shift',
    sourceName: 'Taraba State 2026 Approved Budget Breakdown / Open Government Portal',
    sourceUrl: 'https://tarabastate.gov.ng',
    lastVerified: '2026-11-24',
    contextNote:
      'Economic Affairs commands ~31.9% of total 2026 expenditure, channeling funds into Jalingo township roads, Danbaba Suntai Airport runway remodeling, and TARAVEST enabling infrastructure.',
  },

  // EDUCATION
  {
    id: 'edu-primary',
    sector: 'education',
    title: 'Public Primary School Enrolment',
    unit: 'Pupils',
    baselineYear: 'Pre-Policy (2023)',
    baselineValue: 760597,
    baselineDisplay: '760,597',
    currentYear: '2025–2026',
    currentValue: 1049000,
    currentDisplay: '1,049,000+',
    deltaLabel: '+37.9% (+288,403 pupils)',
    sourceName: 'Taraba State Ministry of Basic & Secondary Education',
    sourceUrl: 'https://tarabastate.gov.ng',
    lastVerified: '2026-11-20',
    contextNote:
      'Driven by the State of Emergency on Education, abolition of tuition/levies, free uniforms/materials, and TESIS digital student tracking. Spokesperson prep: emphasize ongoing teacher recruitment to keep classroom ratios balanced.',
    featured: true,
  },
  {
    id: 'edu-secondary',
    sector: 'education',
    title: 'Public Secondary School Enrolment',
    unit: 'Students',
    baselineYear: 'Pre-Policy (2023)',
    baselineValue: 100950,
    baselineDisplay: '100,950',
    currentYear: '2025–2026',
    currentValue: 186235,
    currentDisplay: '186,235',
    deltaLabel: '+84.5% (+85,285 students)',
    sourceName: 'Taraba State Ministry of Basic & Secondary Education',
    sourceUrl: 'https://tarabastate.gov.ng',
    lastVerified: '2026-11-20',
    contextNote:
      'Backed by state coverage of WAEC and NECO external examination fees for eligible public school candidates, reducing dropout pressure on rural families.',
  },
  {
    id: 'edu-model-schools',
    sector: 'education',
    title: 'New Model / Smart Schools & Tertiary Fee Relief',
    unit: 'Model Schools',
    baselineYear: 'Pre-2023',
    baselineValue: 0,
    baselineDisplay: 'Legacy Stock Only',
    currentYear: '2023–2026',
    currentValue: 60,
    currentDisplay: '60+ New Schools',
    deltaLabel: '60+ built + 50% Nursing fee cut',
    sourceName: 'Taraba Ministry of Education / Vanguard / The Voice',
    sourceUrl: 'https://vanguardngr.com',
    lastVerified: '2026-11-15',
    contextNote:
      'Includes widespread classroom renovations across LGAs plus a 50% tuition reduction at Taraba State College of Nursing and Midwifery alongside Taraba State University upgrades.',
  },

  // AGRICULTURE
  {
    id: 'agri-tractors',
    sector: 'agriculture',
    title: 'Mechanization Fleet Deployed Across 16 LGAs',
    unit: 'Tractors',
    baselineYear: 'Pre-2023',
    baselineValue: 40,
    baselineDisplay: 'Limited Legacy Units',
    currentYear: '2024–2026',
    currentValue: 850,
    currentDisplay: '850 Tractors + Implements',
    deltaLabel: '850 new units procured',
    sourceName: 'Dr. Agbu Kefas Agricultural Mechanization Project / State Releases',
    sourceUrl: 'https://tarabastate.gov.ng',
    lastVerified: '2026-11-22',
    contextNote:
      'Multi-billion naira procurement of 850 tractors with harrows, ploughs, and accessories targeting transition from subsistence hand-hoe farming to commercial cluster cultivation across all 16 LGAs.',
    featured: true,
  },
  {
    id: 'agri-youth-ops',
    sector: 'agriculture',
    title: 'Trained Local Youth Tractor Operators & Mechanics',
    unit: 'Trained Youth',
    baselineYear: 'Pre-2023',
    baselineValue: 0,
    baselineDisplay: 'No State Fleet Pipeline',
    currentYear: '2025–2026',
    currentValue: 500,
    currentDisplay: '500+ Youth Technicians',
    deltaLabel: 'Local maintenance workforce',
    sourceName: 'Taraba Ministry of Agriculture & Food Security / Fresh Angle',
    lastVerified: '2026-11-12',
    contextNote:
      'Addresses the historic failure point of Nigerian state tractor schemes—equipment breakdown—by embedding local repair technicians inside rural farming clusters.',
  },
  {
    id: 'agri-lgas-sapz',
    sector: 'agriculture',
    title: 'LGA Mechanization Coverage & Agro-Processing Zones',
    unit: 'LGAs Covered',
    baselineYear: 'Pre-2023',
    baselineValue: 4,
    baselineDisplay: 'Ad-hoc Pilot Pockets',
    currentYear: '2026',
    currentValue: 16,
    currentDisplay: 'All 16 LGAs + Processing Zones',
    deltaLabel: '100% LGA allocation coverage',
    sourceName: 'TARAVEST Agricultural Brief / Taraba State Government',
    lastVerified: '2026-11-19',
    contextNote:
      'Pairs mechanized cultivation with Special Agricultural Processing Zones and TARAVEST investor showcases for rice, sesame, tea (Mambilla), and cassava value chains.',
  },

  // SECURITY
  {
    id: 'sec-supplementary',
    sector: 'security',
    title: 'Executive Supplementary Budget Backing Security & Priorities',
    unit: '₦ Billion',
    baselineYear: '2022–2023',
    baselineValue: 24.0,
    baselineDisplay: 'Constrained Ad-Hoc Votes',
    currentYear: '2026',
    currentValue: 148.26,
    currentDisplay: '₦148.26B Supplementary Package',
    deltaLabel: 'Expanded tactical funding',
    sourceName: 'Taraba State House of Assembly / Channels TV (2026)',
    sourceUrl: 'https://channelstv.com',
    lastVerified: '2026-11-26',
    contextNote:
      'Executive supplementary proposal forwarded to the State Assembly in 2026 to reinforce emerging state priorities and operational security logistics across border and agrarian corridors.',
    featured: true,
  },
  {
    id: 'sec-logistics',
    sector: 'security',
    title: 'Joint Security & Taraba Marshal Operational Coverage',
    unit: 'LGAs Supported',
    baselineYear: 'Pre-2023',
    baselineValue: 6,
    baselineDisplay: 'Urban-Concentrated Patrols',
    currentYear: '2024–2026',
    currentValue: 16,
    currentDisplay: '16 LGAs (Hilux & Motorbikes)',
    deltaLabel: 'Statewide rapid-response reach',
    sourceName: 'Leadership / Taraba State Security Briefings',
    sourceUrl: 'https://leadership.ng',
    lastVerified: '2026-11-21',
    contextNote:
      'Governor Kefas (retired Army Lt. Col.) deployed operational Hilux patrol vehicles and tactical motorbikes to Army, Police, DSS, NSCDC, and Taraba Marshal community outfits.',
  },
  {
    id: 'sec-school-safety',
    sector: 'security',
    title: 'Safe Learning Perimeter & Rural Corridor Monitoring',
    unit: 'Senatorial Zones',
    baselineYear: 'Pre-2023',
    baselineValue: 1,
    baselineDisplay: 'Fragmented Rural Coverage',
    currentYear: '2025–2026',
    currentValue: 3,
    currentDisplay: 'All 3 Senatorial Zones',
    deltaLabel: 'Integrated school & farm protection',
    sourceName: 'Punch / Taraba Joint Security Committee',
    sourceUrl: 'https://punchng.com',
    lastVerified: '2026-11-16',
    contextNote:
      'Links security patrol schedules with rural school clusters to protect the 373,000+ additional pupils enrolled under Free Education. Context note: sustaining peace along interstate borders remains a continuous operational priority.',
  },
];

export const INITIAL_TALKING_POINTS: TalkingPoint[] = [
  {
    id: 'tp-econ-igr',
    sector: 'economy',
    headline: 'From 36th in IGR to ₦26.46 Billion: Taraba’s Fiscal Turnaround',
    claimSummary:
      'Taraba State expanded Internally Generated Revenue from ₦10.87B in 2023 (lowest nationally per NBS) to ₦26.46B in 2025—a 143.4% jump over two years driven by TSA enforcement and digital tax reforms.',
    evidenceMetricId: 'econ-igr',
    pre2023Context:
      'Before May 2023, revenue leakages and manual cash collection kept Taraba’s IGR around ₦10.24B (2022) and ₦10.87B (2023), leaving the state over 90% dependent on federal FAAC disbursements.',
    currentProgress:
      'Under Governor Dr. Agbu Kefas, TSIRS digitalized tax clearance (e-TCC), dismantled illegal roadblocks, and enforced the Treasury Single Account—driving 64.78% YoY growth in 2025 (11th fastest nationally per BudgIT).',
    spokespersonNote:
      'If asked whether Taraba still relies on FAAC, acknowledge honestly that federal allocations remain significant, while emphasizing that scaling independent revenue past ₦26B in two years proves systemic fiscal discipline.',
    sourceCitation: 'National Bureau of Statistics (2022–2023) & BudgIT State of States / TSIRS (2025)',
    scripts: {
      xThread: `1/4 In 2023, NBS data placed Taraba State at ₦10.87B in Internally Generated Revenue—the lowest in Nigeria. Two years into Governor Dr. Agbu Kefas’s fiscal reforms, independent revenue reached ₦26.46B in 2025 (BudgIT / TSIRS). #TarabaState

2/4 How did Taraba achieve a +64.78% single-year IGR jump in 2025 (11th fastest growth rate nationally)? Not by burdening poor households—by plugging leakages.

3/4 Key reforms under TSIRS:
• Full Treasury Single Account (TSA) enforcement
• Digital e-TCC tax collection
• Removal of illegal revenue roadblocks choking local traders

4/4 Stronger internal revenue means more funding for schools, roads, and rural farms—backed by a 70.4% capital share in Taraba’s 2026 budget. Source: NBS & BudgIT State of States. #MovingForward`,
      facebook: `THE NUMBERS SPEAK: HOW TARABA DOUBLED ITS INTERNAL REVENUE IN TWO YEARS

When Dr. Agbu Kefas assumed office in May 2023, Taraba State faced a stark fiscal reality. Official National Bureau of Statistics (NBS) figures recorded Taraba’s Internally Generated Revenue (IGR) at ₦10.24 billion in 2022 and ₦10.87 billion in 2023—the lowest of all 36 states.

BEFORE 2023 vs. NOW (Verified Public Data):
• 2022–2023 Baseline: ₦10.24B → ₦10.87B (NBS)
• 2024 Turnaround: ₦16.1B–₦17.46B (BudgIT / State Financial Statements)
• 2025 Milestone: ₦26.46B (+64.78% year-on-year, 11th fastest growth nationally per BudgIT & TSIRS)

This progress came from modernizing governance: enforcing the Treasury Single Account (TSA), rolling out digital tax clearance (e-TCC), and eliminating illegal roadblocks that frustrated farmers and transporters. Every extra naira retained inside Taraba strengthens our capacity to build classrooms, repair roads, and pay workers promptly.

Sources: National Bureau of Statistics (NBS), BudgIT State of States Report, Taraba State Internal Revenue Service (TSIRS).`,
      whatsapp: `*TARABA FACT SHEET: ₦10.87B → ₦26.46B IGR GROWTH*

Before May 2023, Taraba recorded the lowest internal revenue in Nigeria (*₦10.87B* in 2023, NBS).

*What changed under Gov. Dr. Agbu Kefas:*
• Enforced Treasury Single Account (TSA) to stop cash leakages
• Launched digital tax systems (e-TCC) via TSIRS
• Cleared illegal revenue roadblocks affecting traders & farmers

*Verified Result (BudgIT / TSIRS):*
• 2023 IGR: *₦10.87 Billion*
• 2025 IGR: *₦26.46 Billion* (+143.4% in two years; 11th fastest growth in Nigeria)

_Sources: NBS & BudgIT State of States Report. Share with verified facts._`,
    },
    updatedAt: '2026-12-01',
  },
  {
    id: 'tp-econ-budget',
    sector: 'economy',
    headline: '70.4% Capital Allocation in 2026: Shifting Taraba From Overhead to Infrastructure',
    claimSummary:
      'Taraba’s approved budget grew from ₦149.7B in 2022 to ₦653.63B in 2026 ("Development We Can See"), with 70.4% (₦460.4B) dedicated to capital projects and 31.9% to Economic Affairs.',
    evidenceMetricId: 'econ-capex',
    pre2023Context:
      'Prior budgets (₦149.7B in 2022) were heavily weighted toward routine administrative overheads, leaving flagship infrastructure like urban roads and airport facilities stalled.',
    currentProgress:
      'Consecutive capital-dominant budgets in 2024 (64.1% CapEx), 2025 (₦431.39B), and 2026 (70.4% CapEx) fund Jalingo township roads, Danbaba Suntai Airport runway remodeling, and TARAVEST investment readiness.',
    spokespersonNote:
      'Always anchor budget-size talking points with visible physical projects (airport runway, Jalingo roads, 60+ model schools, prompt salaries) so citizens connect budget figures to lived outcomes.',
    sourceCitation: 'Taraba State Approved Appropriations (2022–2026) / Leadership / Punch',
    scripts: {
      xThread: `1/4 Budgets show where a government’s priorities truly lie. In 2026, Governor Dr. Agbu Kefas signed a ₦653.63B budget with 70.4% (₦460.4B) dedicated strictly to Capital Expenditure. #TarabaState

2/4 Compare the trajectory:
• 2022: ₦149.7B (recurrent-heavy)
• 2024: ₦313.38B (64.1% CapEx)
• 2025: ₦431.39B
• 2026: ₦653.63B (70.4% CapEx)

3/4 Economic Affairs takes 31.9% of the 2026 budget—backing Jalingo township roads, Danbaba Suntai Airport runway remodeling, agricultural processing zones, and TARAVEST investor pipelines.

4/4 Alongside prompt monthly salary payments and legacy gratuity clearance, Taraba is building physical assets that outlast any single term. Source: Taraba State Budget Portal & Leadership.`,
      facebook: `DEVELOPMENT WE CAN SEE: WHY 70.4% OF TARABA’S 2026 BUDGET GOES TO CAPITAL PROJECTS

For decades, state budgets across Nigeria were swallowed by routine overhead, leaving little for roads, schools, and economic assets. Under Governor Dr. Agbu Kefas, Taraba State has flipped that script.

THE FISCAL SHIFT (2022 vs. 2026):
• 2022 Approved Budget: ₦149.7 billion
• 2024 Approved Budget: ₦313.38 billion (64.1% Capital)
• 2025 Approved Budget: ₦431.39 billion ("Budget of Transformation")
• 2026 Approved Budget: ₦653.63 billion — 70.4% (₦460.4B) Capital Expenditure

With nearly a third (31.9%) focused on Economic Affairs, funds are powering township road rehabilitation across the three senatorial zones, the Danbaba Suntai Airport runway remodeling, and the TARAVEST investment drive—while civil servants continue receiving prompt monthly salaries.

Sources: Taraba State Government Open Budget Portal, Leadership, Punch.`,
      whatsapp: `*TARABA 2026 BUDGET BREAKDOWN: INFRASTRUCTURE FIRST*

Governor Dr. Agbu Kefas signed Taraba’s *₦653.63B* 2026 Budget with a decisive focus on physical development:

• *70.4% (₦460.4B)* allocated to Capital Projects
• *31.9%* directed to Economic Affairs (roads, agriculture, power & transport)
• Up from *₦149.7B* in 2022 and *₦313.38B* in 2024

*Visible Results:* Jalingo township roads, Danbaba Suntai Airport runway upgrade, 60+ new model schools, and prompt worker salaries.

_Source: Taraba State Approved Appropriations (2022–2026)._`,
    },
    updatedAt: '2026-11-30',
  },
  {
    id: 'tp-edu-enrolment',
    sector: 'education',
    headline: 'Over 373,000 Additional Children Back in Classrooms Under Free Education',
    claimSummary:
      'Following Governor Kefas’s State of Emergency on Education, public primary enrolment rose 37.9% (760,597 to 1,049,000+) and secondary enrolment jumped 84.5% (100,950 to 186,235).',
    evidenceMetricId: 'edu-primary',
    pre2023Context:
      'Prior to May 2023, tuition fees, levies, and external exam costs forced hundreds of thousands of Taraba children out of public classrooms, especially in rural LGAs.',
    currentProgress:
      'Abolishing fees, absorbing WAEC/NECO registration costs, distributing instructional materials, building 60+ model schools, and deploying TESIS student IDs brought over 373,688 additional pupils and students back into school.',
    spokespersonNote:
      'When media ask about classroom crowding after the enrolment surge, highlight the 60+ newly constructed model/smart schools, ongoing legacy classroom renovations, and TESIS demographic tracking.',
    sourceCitation: 'Taraba State Ministry of Basic & Secondary Education',
    scripts: {
      xThread: `1/4 When Governor Dr. Agbu Kefas declared a State of Emergency on Education in 2023, skeptics asked if Free Education would actually move the needle. Here are the verified Ministry numbers: #TarabaState

2/4 Public Primary School Enrolment:
• Pre-policy baseline: 760,597 pupils
• Current: 1,049,000+ pupils
• Gain: +288,403 children (+37.9%)

3/4 Public Secondary School Enrolment:
• Pre-policy baseline: 100,950 students
• Current: 186,235 students
• Gain: +85,285 students (+84.5%)

4/4 Backed by WAEC/NECO fee coverage, 60+ new model schools, TESIS tracking, and a 50% tuition cut at the College of Nursing—this is human capital investment in action. Source: Taraba Ministry of Basic & Secondary Education.`,
      facebook: `OVER 373,000 ADDITIONAL CHILDREN IN CLASSROOMS: TARABA’S FREE EDUCATION IMPACT

Education is the clearest equalizer for Taraba’s future. Immediately upon taking office in May 2023, Governor Dr. Agbu Kefas declared a State of Emergency on Education and abolished tuition fees across public primary and secondary schools.

BEFORE THE POLICY vs. CURRENT DATA (Taraba Ministry of Basic & Secondary Education):
• Primary Enrolment: 760,597 → 1,049,000+ pupils (+37.9% / +288,403 children)
• Secondary Enrolment: 100,950 → 186,235 students (+84.5% / +85,285 students)

Beyond tuition relief, the administration absorbs WAEC and NECO fees for eligible students, constructed over 60 new model/smart schools, introduced the TESIS student tracking system, and cut tuition by 50% at the Taraba State College of Nursing and Midwifery.

Source: Taraba State Ministry of Basic and Secondary Education.`,
      whatsapp: `*EDUCATION MILESTONE: +373,000 MORE TARABA CHILDREN IN SCHOOL*

Before May 2023, school fees and exam levies kept thousands of Taraba youths out of classrooms.

*Verified Enrolment Surge (Ministry of Basic & Secondary Education):*
• Primary Pupils: *760,597 → 1,049,000+* (+37.9%)
• Secondary Students: *100,950 → 186,235* (+84.5%)

*What Families Receive:*
• Zero tuition in public primary & secondary schools
• WAEC & NECO exam fees settled for eligible students
• 60+ new model/smart schools built & renovated
• 50% tuition cut at Taraba College of Nursing

_Source: Taraba State Ministry of Basic & Secondary Education._`,
    },
    updatedAt: '2026-11-29',
  },
  {
    id: 'tp-edu-tertiary',
    sector: 'education',
    headline: 'TESIS Student Tracking & 60+ Model Schools Modernizing Public Learning',
    claimSummary:
      'Alongside 60+ new model/smart schools and legacy renovations, Taraba launched TESIS (Taraba Education Student Identification System) and cut College of Nursing tuition by 50%.',
    evidenceMetricId: 'edu-model-schools',
    pre2023Context:
      'Public schools lacked centralized pupil progression tracking and suffered from multi-year infrastructure neglect across rural wards.',
    currentProgress:
      'TESIS gives education planners real-time demographic data to allocate teachers and desks accurately, while 60+ model schools and tertiary subsidies broaden access from primary through nursing and university training.',
    spokespersonNote:
      'Emphasize that TESIS prevents ghost enrolment counts—making Taraba’s enrolment figures auditable.',
    sourceCitation: 'Taraba Ministry of Education / Vanguard / Premium Reporters',
    scripts: {
      xThread: `1/3 Free education only works long-term when backed by real infrastructure and verified data. Taraba State is doing both under Governor Dr. Agbu Kefas. #TarabaState

2/3 Over 60 new model/smart schools have been built alongside renovations across LGAs, while the new TESIS student ID system tracks enrolment and student progression accurately.

3/3 At the tertiary level, a 50% tuition reduction at Taraba State College of Nursing & Midwifery is opening healthcare careers to families across the state. Source: Taraba Ministry of Education & Vanguard.`,
      facebook: `BUILDING SCHOOLS THAT LAST: 60+ MODEL SCHOOLS & DATA-DRIVEN EDUCATION

Opening classroom doors is step one; building modern, accountable schools is step two. To support the surge of over 373,000 additional pupils under Free Education, Governor Dr. Agbu Kefas’s administration has built over 60 new model and smart schools while renovating legacy classrooms statewide.

Equally important is the launch of the Taraba Education Student Identification System (TESIS), allowing the Ministry of Education to track enrolment accurately and plan teacher and furniture deployments using verified data—complemented by a 50% fee reduction at the Taraba State College of Nursing and Midwifery.

Sources: Taraba State Ministry of Basic & Secondary Education, Vanguard.`,
      whatsapp: `*MODERNIZING TARABA SCHOOLS: BEYOND FREE TUITION*

To match our surge in student enrolment, Gov. Dr. Agbu Kefas’s administration is investing in quality & data:
• *60+ new model/smart schools* constructed across LGAs
• *TESIS digital ID system* tracking real pupil enrolment & progression
• *50% tuition cut* at Taraba State College of Nursing & Midwifery

_Sources: Taraba Ministry of Education & Vanguard._`,
    },
    updatedAt: '2026-11-27',
  },
  {
    id: 'tp-agri-tractors',
    sector: 'agriculture',
    headline: '850 Tractors Across 16 LGAs: Ending Subsistence Hand-Hoe Farming in Taraba',
    claimSummary:
      'Under the Dr. Agbu Kefas Agricultural Mechanization Project, Taraba procured 850 tractors with full implements and trained hundreds of local youths to operate and maintain the fleet.',
    evidenceMetricId: 'agri-tractors',
    pre2023Context:
      'Despite Taraba’s vast arable land and reputation as Nature’s Gift to the Nation, pre-2023 farming depended heavily on manual labor with severe land-preparation bottlenecks.',
    currentProgress:
      '850 procured tractors and matching implements deployed across all 16 LGAs, paired with hundreds of locally trained youth mechanics and Special Agricultural Processing Zones.',
    spokespersonNote:
      'Highlight the youth maintenance training component—journalists frequently ask how states prevent tractors from breaking down after one season.',
    sourceCitation: 'Dr. Agbu Kefas Agricultural Mechanization Project / Taraba Ministry of Agriculture',
    scripts: {
      xThread: `1/4 Taraba is an agrarian powerhouse—yet for decades, farmers relied almost entirely on back-breaking manual hoes. That era is changing under Governor Dr. Agbu Kefas. #TarabaState

2/4 Under the Agricultural Mechanization Project, the state procured and launched 850 tractors complete with ploughs, harrows, and implements for deployment across all 16 LGAs.

3/4 Crucially, hundreds of Taraba youths were trained in tractor operation, repair, and maintenance—creating rural jobs while keeping the fleet working season after season.

4/4 Paired with Special Agricultural Processing Zones and TARAVEST investor drives, Taraba is turning arable land into commercial wealth and food security. Source: Taraba State Government.`,
      facebook: `850 TRACTORS, 16 LGAs, HUNDREDS OF TRAINED YOUTHS: TARABA’S AGRICULTURAL SHIFT

Agriculture employs the majority of Taraba citizens, yet pre-2023 farming was held back by labor-intensive manual cultivation and limited access to heavy machinery.

Under the Dr. Agbu Kefas Agricultural Mechanization Project, the state procured and launched 850 tractors alongside farming implements for deployment across rural farming clusters in all 16 Local Government Areas. To ensure long-term sustainability, hundreds of local youths have been trained as certified operators and repair mechanics—preventing the downtime that stalled past agricultural programs.

Combined with Special Agricultural Processing Zones and the TARAVEST investment initiative, Taraba is moving from subsistence harvests to year-round agribusiness value chains.

Sources: Taraba State Government, Ministry of Agriculture & Food Security.`,
      whatsapp: `*AGRICULTURE UPDATE: 850 TRACTORS DEPLOYED FOR TARABA FARMERS*

Taraba is moving from manual hoes to modern mechanized farming under Gov. Dr. Agbu Kefas:

• *850 tractors* + accessories procured for farmers across all *16 LGAs*
• *500+ Taraba youths* trained in tractor operation & mechanical repairs
• *Special Agricultural Processing Zones* & *TARAVEST* connecting farmers to commercial buyers

_Source: Taraba State Agricultural Mechanization Project._`,
    },
    updatedAt: '2026-11-28',
  },
  {
    id: 'tp-agri-taravest',
    sector: 'agriculture',
    headline: 'TARAVEST & Agro-Processing Zones: Unlocking Commercial Value in Every LGA',
    claimSummary:
      'The TARAVEST investment initiative and Special Agricultural Processing Zones position Taraba’s rice, sesame, cassava, and Mambilla tea belts for private capital and local processing.',
    evidenceMetricId: 'agri-lgas-sapz',
    pre2023Context:
      'Raw farm produce routinely left Taraba unprocessed at low farm-gate prices, exporting jobs and margins to neighboring states.',
    currentProgress:
      'Structured investor engagement through TARAVEST and dedicated processing zones aim to keep grading, milling, and packaging jobs inside Taraba.',
    spokespersonNote:
      'Frame TARAVEST as a pipeline that converts Taraba’s comparative advantage in agriculture, mining, and tourism into structured investor commitments.',
    sourceCitation: 'TARAVEST Official Brief / Taraba State Government',
    scripts: {
      xThread: `1/3 Growing food is only half the equation—processing it locally is where wealth and jobs multiply. #TarabaState

2/3 Through TARAVEST and Special Agricultural Processing Zones, Governor Dr. Agbu Kefas’s administration is connecting Taraba’s 16 LGAs to domestic and global agribusiness partners.

3/3 Combined with 850 tractors and upgraded transport links including Danbaba Suntai Airport runway remodeling, Taraba is building an end-to-end agro-industrial corridor. Source: Taraba State Government.`,
      facebook: `FROM RAW HARVEST TO VALUE-ADDED WEALTH: THE TARAVEST VISION

For years, Taraba farmers harvested top-grade rice, sesame, maize, and Mambilla tea only to lose value because processing happened outside the state.

Through the TARAVEST investment promotion initiative and Special Agricultural Processing Zones, Governor Dr. Agbu Kefas is engaging private-sector investors and development partners to establish local processing, storage, and logistics capacity across Taraba’s agricultural belts—backed by 850 tractors and capital upgrades to roads and the Danbaba Suntai Airport runway.

Source: Taraba State Government / TARAVEST Committee.`,
      whatsapp: `*TARAVEST & AGRO-PROCESSING: KEEPING FARM WEALTH IN TARABA*

Why Taraba is pairing 850 tractors with *TARAVEST* & *Special Agricultural Processing Zones*:
• Process rice, sesame, cassava & tea locally instead of selling cheap raw crops
• Attract private investors across agriculture, mining, power & tourism
• Create rural youth jobs along the entire farm-to-market chain

_Source: Taraba State Government._`,
    },
    updatedAt: '2026-11-25',
  },
  {
    id: 'tp-sec-architecture',
    sector: 'security',
    headline: 'Operational Logistics & Joint Command Synergy Protecting Rural Communities',
    claimSummary:
      'Drawing on his military security background, Governor Kefas reinforced joint agency synergy (Army, Police, DSS, NSCDC), equipped Taraba Marshal with Hilux vehicles and motorbikes, and backed security in the ₦148.26B 2026 supplementary proposal.',
    evidenceMetricId: 'sec-logistics',
    pre2023Context:
      'Prior to May 2023, kidnapping hotspots and rural communal clashes threatened farm harvests and disrupted travel across rural LGAs.',
    currentProgress:
      'Consistent deployment of Hilux patrol vehicles and motorbikes, strengthened traditional-ruler intelligence links, and expanded tactical appropriations across all 16 LGAs.',
    spokespersonNote:
      'Maintain a measured, serious tone on security—avoid claiming crime is "100% eliminated." Emphasize sustained operational funding, faster response times, and proactive school/farm protection.',
    sourceCitation: 'Leadership / Channels TV / Taraba State Security Council Briefings',
    scripts: {
      xThread: `1/4 Security is the foundation of every farm harvest and every open classroom. Drawing on his career as a retired Army Lt. Col., Governor Dr. Agbu Kefas has prioritized practical security logistics since Day 1. #TarabaState

2/4 Across all 16 LGAs, the state has strengthened joint operations between the Army, Police, DSS, and NSCDC while equipping the Taraba Marshal community framework with Hilux patrol vehicles and motorbikes.

3/4 In 2026, an executive supplementary appropriation of ₦148.26B was submitted to the Assembly to further bolster security and emerging state priorities (Channels TV).

4/4 Securing rural farm corridors and school perimeters remains an active, daily commitment—protecting both farmers and the 373,000+ children newly enrolled in school. Source: Leadership & Channels TV.`,
      facebook: `SECURING FARMS, COMMUNITIES & SCHOOLS: TARABA’S PRACTICAL SECURITY STRATEGY

Progress in agriculture and education depends on safety. Bringing firsthand military experience as a retired Nigerian Army Lieutenant Colonel, Governor Dr. Agbu Kefas has focused on tangible logistics and interagency coordination rather than rhetoric.

KEY SECURITY ACTIONS (2023–2026):
• Equipped joint conventional agencies (Army, Police, DSS, NSCDC) and Taraba Marshal community personnel with Hilux patrol vehicles and tactical motorbikes across LGAs
• Strengthened grassroots intelligence collaboration with traditional and community leaders to curb kidnapping and localized clashes
• Backed ongoing security operations in the 2026 fiscal framework, including the ₦148.26 billion executive supplementary proposal covering emerging priorities and security

While safeguarding rural borders requires constant vigilance, sustained investment in rapid response is helping farmers return confidently to their fields and keeping rural classrooms open.

Sources: Leadership, Channels TV, Punch.`,
      whatsapp: `*SECURITY UPDATE: PROTECTING TARABA’S FARMS & SCHOOLS*

Peace is the foundation for development. Under Gov. Dr. Agbu Kefas (rtd. Lt. Col.):
• *Hilux patrol vehicles & motorbikes* deployed to joint security agencies & *Taraba Marshal* across all 16 LGAs
• Closer coordination with traditional & community leaders to curb rural kidnapping
• Strengthened security funding in the 2026 *₦148.26B* supplementary appropriation (Channels TV)
• Rural school perimeter safety protecting children returning under Free Education

_Sources: Leadership, Channels TV & Punch._`,
    },
    updatedAt: '2026-11-30',
  },
  {
    id: 'tp-sec-schools',
    sector: 'security',
    headline: 'Safe Learning Perimeters Safeguarding Taraba’s Education Boom',
    claimSummary:
      'Targeted security coverage across all three senatorial zones protects rural and vulnerable school perimeters as enrolment climbs above 1.23 million combined primary and secondary students.',
    evidenceMetricId: 'sec-school-safety',
    pre2023Context:
      'Fear of rural insecurity previously deterred parents from sending children—especially girls—to distant secondary schools.',
    currentProgress:
      'Coordinated patrols and community vigilance networks surrounding rural school clusters give parents confidence to take full advantage of Free Education.',
    spokespersonNote:
      'Connect Security directly to Education and Agriculture—safe corridors explain why parents enrolled 373,000+ additional children.',
    sourceCitation: 'Punch / Taraba State Joint Security Committee',
    scripts: {
      xThread: `1/3 Free Education brought over 373,000 additional children back to Taraba’s classrooms—and keeping those classrooms safe is a top operational priority. #TarabaState

2/3 Governor Dr. Agbu Kefas’s administration extended coordinated security patrols and community vigilance across rural school perimeters in all 3 senatorial zones.

3/3 When parents know schools are protected and fees are removed, enrolment thrives. Source: Punch & Taraba Ministry of Basic Education.`,
      facebook: `KEEPING RURAL CLASSROOMS SAFE ACROSS ALL THREE SENATORIAL ZONES

When Taraba abolished public school fees and enrolment surged past 1.23 million primary and secondary students, protecting those classrooms became essential.

Through coordinated deployments linking security agencies, Taraba Marshal outfits, and community leaders around vulnerable rural school perimeters, the Kefas administration is giving parents across Northern, Central, and Southern Taraba the confidence to keep their children in school.

Sources: Punch, Taraba State Ministry of Basic and Secondary Education.`,
      whatsapp: `*SAFE SCHOOLS, GROWING ENROLMENT*

With over *1.23 million* pupils and students now in Taraba public schools, rural safety matters more than ever:
• Coordinated patrols & community vigilance around rural school perimeters across all 3 senatorial zones
• Protecting both our children’s learning and our farmers’ harvest corridors

_Source: Punch & Taraba Joint Security Committee._`,
    },
    updatedAt: '2026-11-26',
  },
];

export const INITIAL_BRIEFINGS: WeeklyBriefing[] = [
  {
    id: 'brief-w49-2026',
    weekLabel: 'Week 49 · 2026',
    dateRange: 'Nov 30 – Dec 6, 2026',
    title: '2026 Capital Execution & Supplementary Security Appropriations',
    status: 'published',
    sectors: ['economy', 'security'],
    executiveSummary:
      'This week’s communications focus on connecting Taraba’s ₦653.63B 2026 budget (70.4% CapEx) and the ₦148.26B executive supplementary package to visible security logistics and urban infrastructure milestones.',
    highlights: [
      {
        sector: 'economy',
        headline: '70.4% Capital Share Anchors Economic Affairs',
        detail:
          'Approved 2026 budget allocates ₦460.4B to capital expenditure with 31.9% directed to Economic Affairs, supporting Jalingo township roads and airport runway upgrades.',
        talkingPointAngle:
          'Contrast 2022’s ₦149.7B recurrent-heavy budget with 2026’s capital-led framework while highlighting prompt civil service salary payments.',
      },
      {
        sector: 'security',
        headline: 'Supplementary Fiscal Backing for Rural Rapid Response',
        detail:
          'The ₦148.26B executive supplementary proposal strengthens operational security resources and emerging state priorities across all 16 LGAs.',
        talkingPointAngle:
          'Emphasize proactive funding for joint agency operations and Taraba Marshal logistics across border and farming corridors.',
      },
    ],
    citations: [
      { title: 'Channels TV — Taraba 2026 Supplementary Budget Coverage', uri: 'https://channelstv.com' },
      { title: 'Leadership — Taraba 2026 Approved Budget Breakdown', uri: 'https://leadership.ng' },
    ],
    socialDigest: `*TARABA WEEKLY POLICY BRIEF (Week 49 · 2026)*

1. *Economy:* 70.4% (₦460.4B) of Taraba’s ₦653.63B 2026 budget is dedicated to capital infrastructure—roads, airport upgrade & agribusiness.
2. *Security:* Executive supplementary package of ₦148.26B reinforces rapid-response logistics across all 16 LGAs.

_Verified Sources: Taraba State Budget Portal, Leadership, Channels TV._`,
    createdAt: '2026-12-05',
  },
  {
    id: 'brief-w48-2026',
    weekLabel: 'Week 48 · 2026',
    dateRange: 'Nov 23 – Nov 29, 2026',
    title: 'BudgIT IGR Milestone Briefing: Scaling Past ₦26.46 Billion',
    status: 'published',
    sectors: ['economy'],
    executiveSummary:
      'Media messaging spotlighted Taraba’s climb from ₦10.87B IGR in 2023 (36th nationally) to ₦26.46B in 2025—a 64.78% single-year jump ranking 11th in national growth rate.',
    highlights: [
      {
        sector: 'economy',
        headline: 'TSIRS Digital Collection & TSA Enforcement Deliver 143% Two-Year Gain',
        detail:
          'Independent revenue rose by ₦10.40B in 2025 alone following e-TCC digitalization and elimination of illegal revenue roadblocks.',
        talkingPointAngle:
          'Frame IGR growth around transparency and blocking leakages rather than raising tax rates on ordinary citizens.',
      },
    ],
    citations: [
      { title: 'BudgIT State of States Fiscal Report', uri: 'https://budgit.org' },
      { title: 'National Bureau of Statistics (NBS) IGR Series', uri: 'https://nigerianstat.gov.ng' },
    ],
    socialDigest: `*TARABA WEEKLY POLICY BRIEF (Week 48 · 2026)*

• *IGR Turnaround:* Taraba rose from *₦10.87B* (2023, NBS) to *₦26.46B* (2025, BudgIT/TSIRS)—ranking 11th nationwide in IGR growth rate (+64.78% YoY).
• Powered by digital e-TCC, Treasury Single Account enforcement, and clearing illegal roadblocks.

_Sources: NBS & BudgIT State of States._`,
    createdAt: '2026-11-28',
  },
  {
    id: 'brief-w47-2026',
    weekLabel: 'Week 47 · 2026',
    dateRange: 'Nov 16 – Nov 22, 2026',
    title: 'Free Education Enrolment Verification & TESIS Rollout',
    status: 'published',
    sectors: ['education', 'security'],
    executiveSummary:
      'Consolidated Ministry figures confirmed 1,049,000+ primary pupils (+37.9%) and 186,235 secondary students (+84.5%), reinforced by 60+ model schools and rural school safety patrols.',
    highlights: [
      {
        sector: 'education',
        headline: '373,688 Additional Pupils & Students Enrolled Post-2023',
        detail:
          'Fee abolition, WAEC/NECO coverage, and TESIS digital tracking transformed public basic school participation across all LGAs.',
        talkingPointAngle:
          'Pair enrolment numbers with the 60+ new model/smart schools and 50% Nursing College tuition reduction.',
      },
      {
        sector: 'security',
        headline: 'Safe Learning Perimeters Across All 3 Senatorial Zones',
        detail:
          'Coordinated rural patrols safeguard vulnerable school clusters so families maintain confidence in daily attendance.',
        talkingPointAngle:
          'Demonstrate how security investments directly protect human-capital gains in education.',
      },
    ],
    citations: [
      { title: 'Taraba State Ministry of Basic & Secondary Education', uri: 'https://tarabastate.gov.ng' },
      { title: 'Punch — Rural School Security & Free Education Coverage', uri: 'https://punchng.com' },
    ],
    socialDigest: `*TARABA WEEKLY POLICY BRIEF (Week 47 · 2026)*

• *Primary Enrolment:* 760,597 → *1,049,000+* (+37.9%)
• *Secondary Enrolment:* 100,950 → *186,235* (+84.5%)
• *Infrastructure & Safety:* 60+ new model schools, TESIS student IDs & rural school perimeter patrols across all 3 senatorial zones.

_Sources: Taraba Ministry of Basic & Secondary Education, Punch._`,
    createdAt: '2026-11-21',
  },
  {
    id: 'brief-w46-2026',
    weekLabel: 'Week 46 · 2026',
    dateRange: 'Nov 9 – Nov 15, 2026',
    title: '850-Tractor Mechanization Fleet & TARAVEST Agribusiness Readiness',
    status: 'published',
    sectors: ['agriculture'],
    executiveSummary:
      'Spotlights rural deployment of the 850-tractor mechanization fleet, youth technician maintenance teams, and TARAVEST investor pipelines across Taraba’s 16 LGAs.',
    highlights: [
      {
        sector: 'agriculture',
        headline: 'Youth Technicians Anchor 850-Tractor Fleet Sustainability',
        detail:
          'Hundreds of Taraba youths trained in tractor operation and repair are embedded within rural farming clusters across the 16 LGAs.',
        talkingPointAngle:
          'Emphasize local maintenance ownership and commercial agro-processing zones as the differentiator over legacy tractor giveaways.',
      },
    ],
    citations: [
      { title: 'Taraba State Government — TARAVEST & Mechanization Brief', uri: 'https://tarabastate.gov.ng' },
    ],
    socialDigest: `*TARABA WEEKLY POLICY BRIEF (Week 46 · 2026)*

• *Mechanization:* 850 tractors + implements deployed across all 16 LGAs
• *Youth Jobs:* 500+ local youths trained in operation & maintenance
• *Value Chains:* Special Agricultural Processing Zones & TARAVEST driving agribusiness investment

_Source: Taraba State Government._`,
    createdAt: '2026-11-14',
  },
];
