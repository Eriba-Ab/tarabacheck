import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { sanitizeHttpUrl } from '../../shared/url';
import { getSectorMeta, SECTORS } from '../data/verifiedBaseline';
import { apiFetch } from '../lib/api';
import type {
  MetricIndicator,
  SectorKey,
  WebResearchMetricCandidate,
  WebResearchResult,
} from '../types/campaign';

interface WebResearchViewProps {
  initialSector: SectorKey | 'all';
  indicators: MetricIndicator[];
  researchHistory: WebResearchResult[];
  onSaveResult: (result: WebResearchResult) => void;
  onAdoptIndicator: (indicator: MetricIndicator) => Promise<boolean> | boolean | void;
  onNotify: (message: string) => void;
}

const PRESET_QUERIES: Array<{ sector: SectorKey; label: string; query: string }> = [
  {
    sector: 'economy',
    label: 'IGR & Budget Execution',
    query:
      'Taraba State Internally Generated Revenue IGR 2023 2024 2025 2026 NBS BudgIT TSIRS Governor Agbu Kefas',
  },
  {
    sector: 'education',
    label: 'Free Education & Enrolment',
    query:
      'Taraba State free education enrolment statistics TESIS model schools WAEC NECO Agbu Kefas 2023 2025 2026',
  },
  {
    sector: 'agriculture',
    label: '850 Tractors & TARAVEST',
    query:
      'Taraba State 850 tractors mechanization TARAVEST Special Agricultural Processing Zones Agbu Kefas',
  },
  {
    sector: 'security',
    label: 'Security & Taraba Marshal',
    query:
      'Taraba State security patrol vehicles Taraba Marshal supplementary budget rural safety Agbu Kefas 2024 2025 2026',
  },
];

export function WebResearchView({
  initialSector,
  indicators,
  researchHistory,
  onSaveResult,
  onAdoptIndicator,
  onNotify,
}: WebResearchViewProps) {
  const [sector, setSector] = useState<SectorKey | 'all'>(initialSector);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeResult, setActiveResult] = useState<WebResearchResult | null>(
    researchHistory[0] ?? null,
  );

  useEffect(() => {
    setSector(initialSector);
  }, [initialSector]);

  async function runScan(targetSector: SectorKey | 'all', targetQuery: string) {
    setIsLoading(true);
    setError('');
    try {
      const data = await apiFetch<WebResearchResult>('/api/research/scan', {
        method: 'POST',
        body: JSON.stringify({
          sector: targetSector,
          query: targetQuery,
        }),
      });
      const normalized: WebResearchResult = {
        id: data.id || `scan-${Date.now()}`,
        query: data.query || targetQuery,
        sector: targetSector,
        scannedAt: data.scannedAt || new Date().toISOString(),
        summary: data.summary || '',
        extractedMetrics: Array.isArray(data.extractedMetrics) ? data.extractedMetrics : [],
        keyDevelopments: Array.isArray(data.keyDevelopments) ? data.keyDevelopments : [],
        citations: Array.isArray(data.citations) ? data.citations : [],
        provider: data.provider,
        cached: data.cached,
      };
      setActiveResult(normalized);
      onSaveResult(normalized);
      onNotify(
        `Web scan complete · ${normalized.citations.length} citations${
          normalized.provider ? ` (${normalized.provider}${normalized.cached ? ', cached' : ''})` : ''
        }.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach live web search service.');
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runScan(sector, query.trim());
  }

  function isCandidateAdopted(candidate: WebResearchMetricCandidate): boolean {
    const titleLower = candidate.title.trim().toLowerCase();
    return indicators.some(
      (ind) =>
        ind.title.trim().toLowerCase() === titleLower &&
        ind.currentDisplay.trim().toLowerCase() === candidate.currentDisplay.trim().toLowerCase(),
    );
  }

  async function handleAdopt(candidate: WebResearchMetricCandidate) {
    const validSector: SectorKey = ['security', 'education', 'agriculture', 'economy'].includes(
      candidate.sector,
    )
      ? candidate.sector
      : sector === 'all'
      ? 'economy'
      : sector;

    const safeCandidateUrl = sanitizeHttpUrl(candidate.sourceUrl);

    const indicator: MetricIndicator = {
      id: `web-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sector: validSector,
      title: candidate.title || 'Verified Web Indicator',
      unit: candidate.unit || 'Units',
      baselineYear: candidate.baselineYear || 'Pre-2023',
      baselineValue: Number(candidate.baselineValue) || 0,
      baselineDisplay: candidate.baselineDisplay || 'Pre-2023 Baseline',
      currentYear: candidate.currentYear || '2026',
      currentValue: Number(candidate.currentValue) || 0,
      currentDisplay: candidate.currentDisplay || 'Current Figure',
      deltaLabel: candidate.deltaLabel || 'Web verified',
      sourceName: candidate.sourceName || 'Live Web Source',
      sourceUrl: safeCandidateUrl,
      sourceExcerpt: candidate.sourceExcerpt,
      lastVerified: new Date().toISOString().slice(0, 10),
      contextNote: candidate.contextNote || '',
    };

    const ok = await onAdoptIndicator(indicator);
    if (ok !== false) {
      onNotify(`Adopted "${indicator.title}" into the Civic Scorecard.`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Live Web Query Console */}
      <section className="border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Live Web Data &amp; Citation Scanner
          </h2>
          <p className="text-xs text-slate-500">
            Queries live public web sources (NBS, BudgIT, Taraba State portals, and Nigerian press) for pre-2023 vs. current figures with clickable source citations.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 lg:flex-row">
          <select
            value={sector}
            onChange={(e) => setSector(e.target.value as SectorKey | 'all')}
            aria-label="Research sector"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none lg:w-44"
          >
            <option value="all">All 4 Sectors</option>
            {SECTORS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>

          <input
            type="text"
            maxLength={400}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter a specific Taraba State metric, budget item, or policy topic to verify..."
            className="flex-1 rounded-md border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
          />

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Globe className="h-4 w-4" />
            )}
            {isLoading ? 'Scanning Live Web...' : 'Run Live Web Scan'}
          </button>
        </form>

        {/* Quick Preset Sector Scans */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Quick scans:</span>
          {PRESET_QUERIES.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={isLoading}
              onClick={() => {
                setSector(preset.sector);
                setQuery(preset.query);
                runScan(preset.sector, preset.query);
              }}
              className="whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => runScan(sector, query.trim())}
              className="inline-flex items-center gap-1 font-medium underline"
            >
              <RotateCcw className="h-3 w-3" />
              Retry Scan
            </button>
          </div>
        )}
      </section>

      {/* Results Area */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {isLoading ? (
            <div className="space-y-4 border border-slate-200 bg-white p-6">
              <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
              <div className="h-16 w-full animate-pulse rounded bg-slate-100" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="h-28 animate-pulse rounded bg-slate-100" />
                <div className="h-28 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ) : !activeResult ? (
            <div className="border border-slate-200 bg-white px-6 py-14 text-center">
              <p className="font-display text-sm font-semibold text-slate-900">
                No live web scan run in this session yet
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                Choose a quick scan preset above or type a custom Taraba State research query to pull fresh cited statistics and adopt them into your Civic Scorecard.
              </p>
            </div>
          ) : (
            <>
              {/* Synthesis Overview */}
              <section className="border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-medium text-emerald-800">
                    {activeResult.sector === 'all'
                      ? 'All Sectors'
                      : getSectorMeta(activeResult.sector).label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Scanned {new Date(activeResult.scannedAt).toLocaleString()}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeResult.citations.length} citations
                  </span>
                  {activeResult.provider && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                        {activeResult.provider}
                        {activeResult.cached ? ' · cached' : ''}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900">
                  Grounded Research Synthesis
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {activeResult.summary}
                </p>
              </section>

              {/* Candidate Metrics Ready to Adopt */}
              {activeResult.extractedMetrics.length > 0 && (
                <section className="border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-3.5">
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Candidate Pre-2023 vs. Current Indicators
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Verify numbers and source excerpts against retrieved links before adopting them into your scorecard.
                    </p>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {activeResult.extractedMetrics.map((m, idx) => {
                      const key = `${activeResult.id}-${idx}`;
                      const isAdopted = isCandidateAdopted(m);
                      const safeMetricUrl = sanitizeHttpUrl(m.sourceUrl);
                      return (
                        <div
                          key={key}
                          className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start"
                        >
                          <div className="flex-1">
                            <div className="text-[11px] text-slate-500">
                              <span className="font-medium text-emerald-800">
                                {getSectorMeta(m.sector).shortLabel}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span>{m.sourceName}</span>
                              {safeMetricUrl && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <a
                                    href={safeMetricUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 font-medium text-emerald-700 hover:underline"
                                  >
                                    Direct link
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                </>
                              )}
                            </div>
                            <p className="mt-0.5 text-sm font-semibold text-slate-900">{m.title}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                              <span className="text-slate-600">
                                {m.baselineYear}:{' '}
                                <strong className="font-mono text-slate-900 tabular-nums">
                                  {m.baselineDisplay}
                                </strong>
                              </span>
                              <span className="text-slate-400">→</span>
                              <span className="text-slate-600">
                                {m.currentYear}:{' '}
                                <strong className="font-mono text-emerald-700 tabular-nums">
                                  {m.currentDisplay}
                                </strong>
                              </span>
                              <span className="font-mono font-medium text-emerald-800 tabular-nums">
                                ({m.deltaLabel})
                              </span>
                            </div>
                            {m.sourceExcerpt && (
                              <p className="mt-1.5 border-l-2 border-emerald-200 pl-2 text-[11px] italic text-slate-500">
                                “{m.sourceExcerpt}”
                              </p>
                            )}
                            {m.contextNote && (
                              <p className="mt-1.5 text-xs text-slate-600">{m.contextNote}</p>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isAdopted}
                            onClick={() => handleAdopt(m)}
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                              isAdopted
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'bg-emerald-700 text-white hover:bg-emerald-800'
                            }`}
                          >
                            {isAdopted ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Adopted
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" />
                                Adopt to Scorecard
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Key Verified Developments */}
              {activeResult.keyDevelopments.length > 0 && (
                <section className="border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-3.5">
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Key Verified Developments
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {activeResult.keyDevelopments.map((dev, idx) => (
                      <div key={idx} className="px-5 py-3.5">
                        <div className="text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">
                            {getSectorMeta(dev.sector).shortLabel}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{dev.date}</span>
                        </div>
                        <p className="mt-0.5 text-sm font-medium text-slate-900">{dev.title}</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">{dev.detail}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Right Rail: Retrieved Web Citations & Scan History */}
        <aside className="space-y-6 lg:col-span-4">
          <section className="border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Retrieved Web Citations
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Direct URLs returned by live web search grounding.
            </p>
            {activeResult && activeResult.citations.length > 0 ? (
              <ul className="mt-3 divide-y divide-slate-100 text-xs">
                {activeResult.citations.map((c, idx) => {
                  const safeUri = sanitizeHttpUrl(c.uri);
                  if (!safeUri) return null;
                  return (
                    <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                      <a
                        href={safeUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-start justify-between gap-2 text-slate-700 hover:text-emerald-700"
                      >
                        <span className="leading-snug group-hover:underline">{c.title}</span>
                        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-emerald-700" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-slate-400">
                Run a web scan to display live source links here.
              </p>
            )}
          </section>

          <section className="border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Recent Scan History
            </h3>
            {researchHistory.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">No saved scans yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {researchHistory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveResult(item)}
                    className={`block w-full py-2.5 text-left transition-colors first:pt-0 last:pb-0 ${
                      activeResult?.id === item.id ? 'text-emerald-800' : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <p className="line-clamp-2 text-xs font-medium">{item.query}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(item.scannedAt).toLocaleDateString()} · {item.citations.length} links
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
