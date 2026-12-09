import { z } from 'zod';
import { sanitizeHttpUrl } from '../../shared/url.ts';
import type {
  BriefingHighlight,
  Citation,
  SectorKey,
  SocialScripts,
  WebResearchDevelopment,
  WebResearchMetricCandidate,
} from '../../src/types/campaign.ts';

export type ProviderName = 'gemini' | 'groq-tavily';
export type AiProviderMode = ProviderName | 'auto';

export interface ResearchScanInput {
  sector: SectorKey | 'all';
  targetQuery: string;
  sectorLabel: string;
}

export interface ResearchScanOutput {
  query: string;
  sector: SectorKey | 'all';
  scannedAt: string;
  summary: string;
  extractedMetrics: WebResearchMetricCandidate[];
  keyDevelopments: WebResearchDevelopment[];
  citations: Citation[];
}

export interface ScriptGenerateInput {
  sector?: string;
  headline: string;
  pre2023Context?: string;
  currentProgress?: string;
  baselineDisplay?: string;
  currentDisplay?: string;
  deltaLabel?: string;
  sourceCitation?: string;
  spokespersonNote?: string;
  tone: 'balanced' | 'formal' | 'grassroots';
}

export interface WeeklyScanInput {
  focusTopic: string;
  weekLabel: string;
}

export interface WeeklyScanOutput {
  title: string;
  sectors: SectorKey[];
  executiveSummary: string;
  highlights: BriefingHighlight[];
  socialDigest: string;
  citations: Citation[];
}

export interface ProviderConfigStatus {
  ready: boolean;
  reason?: string;
  capabilities: {
    scripts: boolean;
    webSearch: boolean;
  };
}

export interface AiProvider {
  readonly name: ProviderName;
  isConfigured(): ProviderConfigStatus;
  runResearchScan(input: ResearchScanInput, signal?: AbortSignal): Promise<ResearchScanOutput>;
  generateSocialScripts(input: ScriptGenerateInput, signal?: AbortSignal): Promise<SocialScripts>;
  runWeeklyBriefingScan(input: WeeklyScanInput, signal?: AbortSignal): Promise<WeeklyScanOutput>;
}

export class AiProviderError extends Error {
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(message: string, statusCode = 502, retryable = false) {
    super(message);
    this.name = 'AiProviderError';
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

const VALID_SECTORS: readonly SectorKey[] = ['security', 'education', 'agriculture', 'economy'];

export function normalizeSector(raw: unknown, fallback: SectorKey = 'economy'): SectorKey {
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase() as SectorKey;
    if (VALID_SECTORS.includes(lower)) return lower;
  }
  return fallback;
}

/**
 * Extracts a JSON object from LLM text output.
 * Prefers fenced ```json blocks and falls back to scanning balanced top-level { ... } braces.
 */
export function extractJsonBlock<T = Record<string, unknown>>(rawText: string): T | null {
  if (!rawText || typeof rawText !== 'string') return null;

  const fencedMatches = rawText.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi);
  for (const match of fencedMatches) {
    const inner = match[1]?.trim();
    if (!inner) continue;
    try {
      const parsed = JSON.parse(inner) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as T;
      }
    } catch {
      // Try next candidate
    }
  }

  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < rawText.length; i++) {
    const ch = rawText[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === '}' && depth > 0) {
      depth--;
      if (depth === 0 && start !== -1) {
        const slice = rawText.slice(start, i + 1);
        try {
          const parsed = JSON.parse(slice) as unknown;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as T;
          }
        } catch {
          // Continue scanning for next balanced block
        }
        start = -1;
      }
    }
  }

  return null;
}

export function sanitizeCitations(rawCitations: Array<{ title?: unknown; uri?: unknown }>): Citation[] {
  const seen = new Set<string>();
  const citations: Citation[] = [];

  for (const item of rawCitations) {
    const safeUri = sanitizeHttpUrl(item.uri);
    if (!safeUri || seen.has(safeUri)) continue;
    seen.add(safeUri);
    const title =
      typeof item.title === 'string' && item.title.trim()
        ? item.title.trim().slice(0, 300)
        : safeUri;
    citations.push({ title, uri: safeUri });
  }

  return citations;
}

function resolveMetricCitationUrl(
  candidate: Record<string, unknown>,
  citations: Citation[],
): string | undefined {
  const direct = sanitizeHttpUrl(candidate.sourceUrl);
  if (direct) return direct;

  const idxRaw = candidate.citationIndex;
  if (typeof idxRaw === 'number' && Number.isInteger(idxRaw) && idxRaw >= 1 && idxRaw <= citations.length) {
    return citations[idxRaw - 1]?.uri;
  }

  const sourceName = typeof candidate.sourceName === 'string' ? candidate.sourceName.toLowerCase() : '';
  if (sourceName && citations.length > 0) {
    const match = citations.find((c) => {
      const titleLower = c.title.toLowerCase();
      try {
        const host = new URL(c.uri).hostname.replace(/^www\./, '').toLowerCase();
        const domainRoot = host.split('.')[0] ?? '';
        return (
          (domainRoot.length >= 4 && sourceName.includes(domainRoot)) ||
          titleLower.includes(sourceName.slice(0, 12))
        );
      } catch {
        return false;
      }
    });
    if (match) return match.uri;
  }

  return undefined;
}

export function parseResearchScanPayload(
  rawText: string,
  input: ResearchScanInput,
  citations: Citation[],
): ResearchScanOutput {
  const parsed = extractJsonBlock<{
    summary?: unknown;
    extractedMetrics?: unknown;
    keyDevelopments?: unknown;
  }>(rawText);

  const fallbackSector: SectorKey = input.sector === 'all' ? 'economy' : input.sector;

  const extractedMetrics: WebResearchMetricCandidate[] = Array.isArray(parsed?.extractedMetrics)
    ? parsed.extractedMetrics
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 10)
        .map((m) => {
          const baseVal = Number(m.baselineValue);
          const currVal = Number(m.currentValue);
          return {
            sector: normalizeSector(m.sector, fallbackSector),
            title: typeof m.title === 'string' && m.title.trim() ? m.title.trim().slice(0, 240) : 'Verified Indicator',
            unit: typeof m.unit === 'string' && m.unit.trim() ? m.unit.trim().slice(0, 80) : 'Units',
            baselineYear:
              typeof m.baselineYear === 'string' && m.baselineYear.trim()
                ? m.baselineYear.trim().slice(0, 60)
                : 'Pre-2023',
            baselineValue: Number.isFinite(baseVal) ? baseVal : 0,
            baselineDisplay:
              typeof m.baselineDisplay === 'string' && m.baselineDisplay.trim()
                ? m.baselineDisplay.trim().slice(0, 120)
                : 'Not specified',
            currentYear:
              typeof m.currentYear === 'string' && m.currentYear.trim()
                ? m.currentYear.trim().slice(0, 60)
                : '2026',
            currentValue: Number.isFinite(currVal) ? currVal : 0,
            currentDisplay:
              typeof m.currentDisplay === 'string' && m.currentDisplay.trim()
                ? m.currentDisplay.trim().slice(0, 120)
                : 'Not specified',
            deltaLabel:
              typeof m.deltaLabel === 'string' && m.deltaLabel.trim()
                ? m.deltaLabel.trim().slice(0, 120)
                : 'Reported change',
            sourceName:
              typeof m.sourceName === 'string' && m.sourceName.trim()
                ? m.sourceName.trim().slice(0, 300)
                : 'Retrieved Web Source',
            sourceUrl: resolveMetricCitationUrl(m, citations),
            sourceExcerpt:
              typeof m.sourceExcerpt === 'string' && m.sourceExcerpt.trim()
                ? m.sourceExcerpt.trim().slice(0, 500)
                : undefined,
            contextNote:
              typeof m.contextNote === 'string' ? m.contextNote.trim().slice(0, 1500) : '',
          };
        })
    : [];

  const keyDevelopments: WebResearchDevelopment[] = Array.isArray(parsed?.keyDevelopments)
    ? parsed.keyDevelopments
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 10)
        .map((d) => ({
          title: typeof d.title === 'string' && d.title.trim() ? d.title.trim().slice(0, 300) : 'Verified Development',
          sector: normalizeSector(d.sector, fallbackSector),
          date: typeof d.date === 'string' && d.date.trim() ? d.date.trim().slice(0, 80) : 'Recent',
          detail: typeof d.detail === 'string' ? d.detail.trim().slice(0, 2000) : '',
        }))
    : [];

  const summary =
    typeof parsed?.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim().slice(0, 5000)
      : rawText.replace(/```(?:json)?[\s\S]*?```/gi, '').trim().slice(0, 3000) ||
        'Live search completed. Review the source citations below.';

  return {
    query: input.targetQuery,
    sector: input.sector,
    scannedAt: new Date().toISOString(),
    summary,
    extractedMetrics,
    keyDevelopments,
    citations,
  };
}

const ScriptsOutputSchema = z.object({
  xThread: z.string().trim().min(1),
  facebook: z.string().trim().min(1),
  whatsapp: z.string().trim().min(1),
});

export function parseSocialScriptsPayload(rawText: string): SocialScripts {
  const parsed = extractJsonBlock<Record<string, unknown>>(rawText);
  if (!parsed) {
    throw new AiProviderError('AI provider returned malformed JSON for social scripts.', 502, true);
  }
  const result = ScriptsOutputSchema.safeParse(parsed);
  if (!result.success) {
    throw new AiProviderError('AI provider returned incomplete social scripts.', 502, true);
  }
  return result.data;
}

export function parseWeeklyScanPayload(
  rawText: string,
  input: WeeklyScanInput,
  citations: Citation[],
): WeeklyScanOutput {
  const parsed = extractJsonBlock<{
    title?: unknown;
    sectors?: unknown;
    executiveSummary?: unknown;
    highlights?: unknown;
    socialDigest?: unknown;
  }>(rawText);

  const highlights: BriefingHighlight[] = Array.isArray(parsed?.highlights)
    ? parsed.highlights
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 10)
        .map((h) => ({
          sector: normalizeSector(h.sector, 'economy'),
          headline:
            typeof h.headline === 'string' && h.headline.trim()
              ? h.headline.trim().slice(0, 300)
              : 'Policy Highlight',
          detail: typeof h.detail === 'string' ? h.detail.trim().slice(0, 2000) : '',
          talkingPointAngle:
            typeof h.talkingPointAngle === 'string' ? h.talkingPointAngle.trim().slice(0, 1000) : '',
        }))
    : [];

  const sectorsFromHighlights = Array.from(new Set(highlights.map((h) => h.sector)));
  const rawSectors = Array.isArray(parsed?.sectors)
    ? Array.from(new Set(parsed.sectors.map((s) => normalizeSector(s))))
    : [];
  const sectors: SectorKey[] =
    sectorsFromHighlights.length > 0
      ? sectorsFromHighlights
      : rawSectors.length > 0
      ? rawSectors
      : ['economy', 'education'];

  const executiveSummary =
    typeof parsed?.executiveSummary === 'string' && parsed.executiveSummary.trim()
      ? parsed.executiveSummary.trim().slice(0, 4000)
      : rawText.replace(/```(?:json)?[\s\S]*?```/gi, '').trim().slice(0, 3000) ||
        'Weekly web scan completed.';

  return {
    title:
      typeof parsed?.title === 'string' && parsed.title.trim()
        ? parsed.title.trim().slice(0, 300)
        : `${input.weekLabel}: Taraba Policy & Sector Digest`,
    sectors,
    executiveSummary,
    highlights,
    socialDigest:
      typeof parsed?.socialDigest === 'string' ? parsed.socialDigest.trim().slice(0, 6000) : '',
    citations,
  };
}
