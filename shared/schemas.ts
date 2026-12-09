import { z } from 'zod';
import { isValidHttpUrl, sanitizeHttpUrl } from './url.ts';

export const SectorKeySchema = z.enum(['security', 'education', 'agriculture', 'economy']);

export const CitationSchema = z.object({
  title: z.string().trim().min(1).max(300),
  uri: z
    .string()
    .trim()
    .max(2048)
    .refine(isValidHttpUrl, 'Must be a valid http(s) URL')
    .transform((v) => sanitizeHttpUrl(v) as string),
});

export const MetricIndicatorSchema = z.object({
  id: z.string().trim().min(1).max(120),
  sector: SectorKeySchema,
  title: z.string().trim().min(1).max(240),
  unit: z.string().trim().min(1).max(80),
  baselineYear: z.string().trim().min(1).max(60),
  baselineValue: z.number().finite(),
  baselineDisplay: z.string().trim().min(1).max(120),
  currentYear: z.string().trim().min(1).max(60),
  currentValue: z.number().finite(),
  currentDisplay: z.string().trim().min(1).max(120),
  deltaLabel: z.string().trim().min(1).max(120),
  sourceName: z.string().trim().min(1).max(300),
  sourceUrl: z
    .string()
    .trim()
    .max(2048)
    .optional()
    .transform((v) => (v ? sanitizeHttpUrl(v) : undefined)),
  sourceExcerpt: z.string().trim().max(500).optional(),
  lastVerified: z.string().trim().min(1).max(40),
  contextNote: z.string().trim().max(2000).default(''),
  featured: z.boolean().optional(),
});

export const SocialScriptsSchema = z.object({
  xThread: z.string().max(5000),
  facebook: z.string().max(8000),
  whatsapp: z.string().max(5000),
});

export const TalkingPointSchema = z.object({
  id: z.string().trim().min(1).max(120),
  sector: SectorKeySchema,
  headline: z.string().trim().min(1).max(300),
  claimSummary: z.string().trim().max(2000),
  evidenceMetricId: z.string().trim().max(120).optional(),
  pre2023Context: z.string().trim().max(2000),
  currentProgress: z.string().trim().max(2000),
  spokespersonNote: z.string().trim().max(2000),
  sourceCitation: z.string().trim().max(400),
  scripts: SocialScriptsSchema,
  updatedAt: z.string().trim().min(1).max(40),
});

export const BriefingHighlightSchema = z.object({
  sector: SectorKeySchema,
  headline: z.string().trim().max(300),
  detail: z.string().trim().max(2000),
  talkingPointAngle: z.string().trim().max(1000),
});

export const WeeklyBriefingSchema = z.object({
  id: z.string().trim().min(1).max(120),
  weekLabel: z.string().trim().min(1).max(80),
  dateRange: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(300),
  status: z.enum(['draft', 'published']),
  sectors: z.array(SectorKeySchema).min(1).max(4),
  executiveSummary: z.string().trim().min(1).max(4000),
  highlights: z.array(BriefingHighlightSchema).max(20),
  citations: z.array(CitationSchema).max(30),
  socialDigest: z.string().max(6000),
  createdAt: z.string().trim().min(1).max(40),
});

export const WebResearchMetricCandidateSchema = z.object({
  sector: SectorKeySchema,
  title: z.string().trim().min(1).max(240),
  unit: z.string().trim().min(1).max(80),
  baselineYear: z.string().trim().min(1).max(60),
  baselineValue: z.number().finite(),
  baselineDisplay: z.string().trim().min(1).max(120),
  currentYear: z.string().trim().min(1).max(60),
  currentValue: z.number().finite(),
  currentDisplay: z.string().trim().min(1).max(120),
  deltaLabel: z.string().trim().min(1).max(120),
  sourceName: z.string().trim().min(1).max(300),
  sourceUrl: z
    .string()
    .trim()
    .max(2048)
    .optional()
    .transform((v) => (v ? sanitizeHttpUrl(v) : undefined)),
  sourceExcerpt: z.string().trim().max(500).optional(),
  contextNote: z.string().trim().max(1500),
});

export const WebResearchDevelopmentSchema = z.object({
  title: z.string().trim().min(1).max(300),
  sector: SectorKeySchema,
  date: z.string().trim().max(80),
  detail: z.string().trim().max(2000),
});

export const WebResearchResultSchema = z.object({
  id: z.string().trim().min(1).max(120),
  query: z.string().trim().min(1).max(500),
  sector: z.enum(['all', 'security', 'education', 'agriculture', 'economy']),
  scannedAt: z.string().trim().min(1).max(60),
  summary: z.string().trim().max(5000),
  extractedMetrics: z.array(WebResearchMetricCandidateSchema).max(15),
  keyDevelopments: z.array(WebResearchDevelopmentSchema).max(15),
  citations: z.array(CitationSchema).max(30),
  provider: z.string().trim().max(60).optional(),
  cached: z.boolean().optional(),
});

export const WorkspaceStateSchema = z.object({
  indicators: z.array(MetricIndicatorSchema).max(500),
  talkingPoints: z.array(TalkingPointSchema).max(500),
  briefings: z.array(WeeklyBriefingSchema).max(500),
  researchHistory: z.array(WebResearchResultSchema).max(50).default([]),
});

// API Request Schemas
export const ResearchScanRequestSchema = z.object({
  sector: z.enum(['all', 'security', 'education', 'agriculture', 'economy']).default('all'),
  query: z.string().trim().max(400).default(''),
});

export const ScriptGenerateRequestSchema = z.object({
  sector: z.string().trim().max(80).optional(),
  headline: z.string().trim().min(1, 'A talking point headline is required.').max(240),
  pre2023Context: z.string().trim().max(1500).optional(),
  currentProgress: z.string().trim().max(1500).optional(),
  baselineDisplay: z.string().trim().max(120).optional(),
  currentDisplay: z.string().trim().max(120).optional(),
  deltaLabel: z.string().trim().max(120).optional(),
  sourceCitation: z.string().trim().max(300).optional(),
  spokespersonNote: z.string().trim().max(1500).optional(),
  tone: z.enum(['balanced', 'formal', 'grassroots']).default('balanced'),
});

export const WeeklyScanRequestSchema = z.object({
  focusTopic: z.string().trim().max(300).default(''),
  weekLabel: z.string().trim().max(80).default('Weekly Policy Update'),
});

export const LoginRequestSchema = z.object({
  username: z.string().trim().min(1).max(80).default('desk'),
  password: z.string().min(1).max(200),
});
