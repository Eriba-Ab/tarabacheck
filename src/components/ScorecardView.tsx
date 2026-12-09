import { useMemo, useState } from 'react';
import {
  ExternalLink,
  Image as ImageIcon,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { sanitizeHttpUrl } from '../../shared/url';
import { getSectorMeta, SECTORS } from '../data/verifiedBaseline';
import type { MetricIndicator, SectorKey } from '../types/campaign';
import { ComparisonCharts } from './ComparisonCharts';
import { ConfirmDialog } from './ConfirmDialog';
import { IndicatorModal } from './IndicatorModal';

interface ScorecardViewProps {
  indicators: MetricIndicator[];
  onSaveIndicator: (indicator: MetricIndicator) => Promise<void> | void;
  onDeleteIndicator: (id: string) => Promise<void> | void;
  onOpenCardStudio: (indicatorId: string) => void;
  onOpenTalkingPointForIndicator: (indicator: MetricIndicator) => void;
  onOpenWebResearch: (sector: SectorKey | 'all') => void;
}

export function ScorecardView({
  indicators,
  onSaveIndicator,
  onDeleteIndicator,
  onOpenCardStudio,
  onOpenTalkingPointForIndicator,
  onOpenWebResearch,
}: ScorecardViewProps) {
  const [activeSector, setActiveSector] = useState<SectorKey | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingIndicator, setEditingIndicator] = useState<MetricIndicator | null>(null);
  const [deletingIndicator, setDeletingIndicator] = useState<MetricIndicator | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const sectorSummaries = useMemo(() => {
    return SECTORS.map((sector) => {
      const sectorItems = indicators.filter((i) => i.sector === sector.key);
      const flagship = sectorItems.find((i) => i.featured) ?? sectorItems[0];
      return {
        sector,
        count: sectorItems.length,
        flagship,
      };
    });
  }, [indicators]);

  const filteredIndicators = useMemo(() => {
    return indicators.filter((item) => {
      const matchesSector = activeSector === 'all' || item.sector === activeSector;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.sourceName.toLowerCase().includes(q) ||
        item.contextNote.toLowerCase().includes(q) ||
        item.currentDisplay.toLowerCase().includes(q);
      return matchesSector && matchesQuery;
    });
  }, [indicators, activeSector, searchQuery]);

  const activeSectorMeta = activeSector !== 'all' ? getSectorMeta(activeSector) : null;

  return (
    <div className="space-y-6">
      {/* 4-Pillar Civic Scorecard Summary Strip */}
      <section aria-label="Four policy pillars summary">
        <div className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-2 xl:grid-cols-4">
          {sectorSummaries.map(({ sector, count, flagship }) => {
            const isSelected = activeSector === sector.key;
            return (
              <button
                key={sector.key}
                type="button"
                onClick={() =>
                  setActiveSector((prev) => (prev === sector.key ? 'all' : sector.key))
                }
                className={`flex flex-col justify-between bg-white p-5 text-left transition-colors hover:bg-slate-50 ${
                  isSelected ? 'ring-2 ring-inset ring-emerald-700' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{sector.label}</span>
                    <span className="font-mono tabular-nums">{count} metrics</span>
                  </div>
                  {flagship ? (
                    <>
                      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                        {flagship.currentDisplay}
                      </p>
                      <p className="mt-1 text-xs font-medium text-emerald-700">
                        {flagship.deltaLabel}
                      </p>
                      <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                        {flagship.title}
                      </p>
                    </>
                  ) : (
                    <p className="mt-3 text-sm text-slate-400">No metrics recorded</p>
                  )}
                </div>
                {flagship && (
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                    <span className="truncate pr-2">
                      Pre-2023: <span className="font-mono tabular-nums">{flagship.baselineDisplay}</span>
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">{flagship.currentYear}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Sector Narrative Strip when filtered */}
      {activeSectorMeta && (
        <section className="grid grid-cols-1 gap-6 border border-slate-200 bg-slate-50/60 p-5 md:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {activeSectorMeta.label} · Pre-May 2023 Baseline Context
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {activeSectorMeta.pre2023Snapshot}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-emerald-800">
              Dr. Agbu Kefas Administration (2023–2026)
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {activeSectorMeta.currentFocus}
            </p>
          </div>
        </section>
      )}

      {/* Interactive Comparison Charts */}
      <ComparisonCharts
        indicators={indicators}
        activeSector={activeSector}
        onOpenCardStudio={onOpenCardStudio}
      />

      {/* Verified Comparative Metric Ledger */}
      <section className="border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveSector('all')}
                className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeSector === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Sectors
              </button>
              {SECTORS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setActiveSector(s.key)}
                  className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeSector === s.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter indicators or sources..."
                className="w-56 rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => onOpenWebResearch(activeSector)}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900"
            >
              Verify via Web Scan
            </button>
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Indicator
            </button>
          </div>
        </div>

        {filteredIndicators.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">No matching indicators found</p>
            <p className="mt-1 text-xs text-slate-500">
              Clear your search filter, run a live web scan, or log a new verified metric.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveSector('all');
                }}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Add Indicator
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                  <th className="px-5 py-3">Indicator &amp; Media-Prep Context</th>
                  <th className="px-4 py-3 text-right">Pre-2023 Baseline</th>
                  <th className="px-4 py-3 text-right">Current Verified</th>
                  <th className="px-4 py-3">Change</th>
                  <th className="px-4 py-3">Source Attribution</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredIndicators.map((item) => {
                  const safeUrl = sanitizeHttpUrl(item.sourceUrl);
                  return (
                    <tr key={item.id} className="align-top transition-colors hover:bg-slate-50/70">
                      <td className="max-w-md px-5 py-3.5">
                        <div className="text-xs text-slate-500">
                          <span>{getSectorMeta(item.sector).shortLabel}</span>
                          <span aria-hidden="true"> · </span>
                          <span>Verified {item.lastVerified}</span>
                        </div>
                        <p className="mt-0.5 font-medium text-slate-900">{item.title}</p>
                        {item.contextNote && (
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {item.contextNote}
                          </p>
                        )}
                        {item.sourceExcerpt && (
                          <p className="mt-1.5 border-l-2 border-emerald-200 pl-2 text-[11px] italic text-slate-500">
                            “{item.sourceExcerpt}”
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="font-mono text-sm font-medium text-slate-700 tabular-nums">
                          {item.baselineDisplay}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{item.baselineYear}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="font-mono text-sm font-semibold text-emerald-800 tabular-nums">
                          {item.currentDisplay}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{item.currentYear}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="font-mono text-xs font-medium text-emerald-700 tabular-nums">
                          {item.deltaLabel}
                        </span>
                      </td>
                      <td className="max-w-[220px] px-4 py-3.5 text-xs text-slate-600">
                        <p className="leading-snug">{item.sourceName}</p>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                          >
                            Source link
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenCardStudio(item.id)}
                            title="Create downloadable PNG graphic card"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                          >
                            <ImageIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenTalkingPointForIndicator(item)}
                            title="Open or draft talking points & social scripts"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                          >
                            <MessageSquareText className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingIndicator(item)}
                            title="Edit indicator"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingIndicator(item)}
                            title="Delete indicator"
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {(isAdding || editingIndicator) && (
        <IndicatorModal
          initial={editingIndicator}
          defaultSector={activeSector === 'all' ? 'economy' : activeSector}
          onSave={onSaveIndicator}
          onClose={() => {
            setIsAdding(false);
            setEditingIndicator(null);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingIndicator)}
        title="Delete Scorecard Indicator?"
        description={
          deletingIndicator
            ? `Remove "${deletingIndicator.title}" from the Civic Scorecard? You can re-add it manually or restore the baseline later.`
            : ''
        }
        confirmLabel="Delete Indicator"
        onCancel={() => setDeletingIndicator(null)}
        onConfirm={async () => {
          if (deletingIndicator) {
            await onDeleteIndicator(deletingIndicator.id);
          }
          setDeletingIndicator(null);
        }}
      />
    </div>
  );
}
