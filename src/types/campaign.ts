export type SectorKey = 'security' | 'education' | 'agriculture' | 'economy';

export type WorkspaceTab =
  | 'scorecard'
  | 'talking-points'
  | 'card-studio'
  | 'weekly-briefings'
  | 'web-research';

export interface Citation {
  title: string;
  uri: string;
}

export interface MetricIndicator {
  id: string;
  sector: SectorKey;
  title: string;
  unit: string;
  baselineYear: string;
  baselineValue: number;
  baselineDisplay: string;
  currentYear: string;
  currentValue: number;
  currentDisplay: string;
  deltaLabel: string;
  sourceName: string;
  sourceUrl?: string;
  sourceExcerpt?: string;
  lastVerified: string;
  contextNote: string;
  featured?: boolean;
}

export interface SocialScripts {
  xThread: string;
  facebook: string;
  whatsapp: string;
}

export interface TalkingPoint {
  id: string;
  sector: SectorKey;
  headline: string;
  claimSummary: string;
  evidenceMetricId?: string;
  pre2023Context: string;
  currentProgress: string;
  spokespersonNote: string;
  sourceCitation: string;
  scripts: SocialScripts;
  updatedAt: string;
}

export interface BriefingHighlight {
  sector: SectorKey;
  headline: string;
  detail: string;
  talkingPointAngle: string;
}

export interface WeeklyBriefing {
  id: string;
  weekLabel: string;
  dateRange: string;
  title: string;
  status: 'draft' | 'published';
  sectors: SectorKey[];
  executiveSummary: string;
  highlights: BriefingHighlight[];
  citations: Citation[];
  socialDigest: string;
  createdAt: string;
}

export interface WebResearchMetricCandidate {
  sector: SectorKey;
  title: string;
  unit: string;
  baselineYear: string;
  baselineValue: number;
  baselineDisplay: string;
  currentYear: string;
  currentValue: number;
  currentDisplay: string;
  deltaLabel: string;
  sourceName: string;
  sourceUrl?: string;
  sourceExcerpt?: string;
  contextNote: string;
}

export interface WebResearchDevelopment {
  title: string;
  sector: SectorKey;
  date: string;
  detail: string;
}

export interface WebResearchResult {
  id: string;
  query: string;
  sector: SectorKey | 'all';
  scannedAt: string;
  summary: string;
  extractedMetrics: WebResearchMetricCandidate[];
  keyDevelopments: WebResearchDevelopment[];
  citations: Citation[];
  provider?: string;
  cached?: boolean;
}

export interface MultiYearPoint {
  year: string;
  igrBillion: number;
  budgetBillion: number;
  capexPercent: number;
  administration: 'Pre-2023' | 'Transition' | 'Kefas Admin';
}

export interface WorkspaceState {
  indicators: MetricIndicator[];
  talkingPoints: TalkingPoint[];
  briefings: WeeklyBriefing[];
  researchHistory: WebResearchResult[];
}
