import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { sanitizeHttpUrl } from '../../shared/url';
import { getSectorMeta, SECTORS } from '../data/verifiedBaseline';
import { apiFetch } from '../lib/api';
import { getCurrentWeekDefaults } from '../lib/dateUtils';
import type { BriefingHighlight, SectorKey, WeeklyBriefing } from '../types/campaign';
import { ConfirmDialog } from './ConfirmDialog';

interface WeeklyBriefingsViewProps {
  briefings: WeeklyBriefing[];
  onSaveBriefing: (briefing: WeeklyBriefing) => Promise<boolean> | boolean | void;
  onDeleteBriefing: (id: string) => Promise<void> | void;
  onNotify: (message: string) => void;
}

export function WeeklyBriefingsView({
  briefings,
  onSaveBriefing,
  onDeleteBriefing,
  onNotify,
}: WeeklyBriefingsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(briefings[0]?.id ?? '');
  const [isComposing, setIsComposing] = useState(false);
  const [editingBriefingId, setEditingBriefingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingBriefing, setDeletingBriefing] = useState<WeeklyBriefing | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const defaults = useMemo(() => getCurrentWeekDefaults(), []);

  // Composer state
  const [weekLabel, setWeekLabel] = useState(defaults.weekLabel);
  const [dateRange, setDateRange] = useState(defaults.dateRange);
  const [focusTopic, setFocusTopic] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftDigest, setDraftDigest] = useState('');
  const [draftHighlights, setDraftHighlights] = useState<BriefingHighlight[]>([
    {
      sector: 'economy',
      headline: '',
      detail: '',
      talkingPointAngle: '',
    },
  ]);
  const [draftCitations, setDraftCitations] = useState<Array<{ title: string; uri: string }>>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const filteredBriefings = useMemo(() => {
    return briefings.filter((b) => {
      const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.weekLabel.toLowerCase().includes(q) ||
        b.executiveSummary.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [briefings, statusFilter, searchQuery]);

  const activeBriefing = useMemo(() => {
    return (
      briefings.find((b) => b.id === selectedId) ??
      filteredBriefings[0] ??
      briefings[0] ??
      null
    );
  }, [briefings, filteredBriefings, selectedId]);

  function openNewComposer() {
    const fresh = getCurrentWeekDefaults();
    setEditingBriefingId(null);
    setWeekLabel(fresh.weekLabel);
    setDateRange(fresh.dateRange);
    setFocusTopic('');
    setDraftTitle('');
    setDraftSummary('');
    setDraftDigest('');
    setDraftHighlights([{ sector: 'economy', headline: '', detail: '', talkingPointAngle: '' }]);
    setDraftCitations([]);
    setScanError('');
    setIsComposing(true);
  }

  function openEditComposer(briefing: WeeklyBriefing) {
    setEditingBriefingId(briefing.id);
    setWeekLabel(briefing.weekLabel);
    setDateRange(briefing.dateRange);
    setFocusTopic('');
    setDraftTitle(briefing.title);
    setDraftSummary(briefing.executiveSummary);
    setDraftDigest(briefing.socialDigest);
    setDraftHighlights(
      briefing.highlights.length > 0
        ? briefing.highlights
        : [{ sector: 'economy', headline: '', detail: '', talkingPointAngle: '' }],
    );
    setDraftCitations(briefing.citations);
    setScanError('');
    setIsComposing(true);
  }

  async function handleCopyDigest(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify('Copied weekly WhatsApp/press digest.');
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Clipboard copy blocked in this browser.');
    }
  }

  async function handleLiveWeeklyScan() {
    setIsScanning(true);
    setScanError('');
    try {
      const data = await apiFetch<{
        title?: string;
        executiveSummary?: string;
        socialDigest?: string;
        highlights?: Array<Record<string, string>>;
        citations?: Array<{ title: string; uri: string }>;
        provider?: string;
        cached?: boolean;
      }>('/api/briefings/weekly-scan', {
        method: 'POST',
        body: JSON.stringify({ focusTopic, weekLabel }),
      });

      setDraftTitle(data.title || `${weekLabel}: Taraba Policy Digest`);
      setDraftSummary(data.executiveSummary || '');
      setDraftDigest(data.socialDigest || '');
      if (Array.isArray(data.highlights) && data.highlights.length > 0) {
        const sanitized: BriefingHighlight[] = data.highlights.map((h) => ({
          sector: (['security', 'education', 'agriculture', 'economy'].includes(h.sector)
            ? h.sector
            : 'economy') as SectorKey,
          headline: h.headline || 'Policy Highlight',
          detail: h.detail || '',
          talkingPointAngle: h.talkingPointAngle || '',
        }));
        setDraftHighlights(sanitized);
      }
      if (Array.isArray(data.citations)) {
        setDraftCitations(
          data.citations
            .map((c) => ({ title: c.title, uri: sanitizeHttpUrl(c.uri) || '' }))
            .filter((c) => Boolean(c.uri)),
        );
      }
      onNotify(
        `Pulled live web citations${data.provider ? ` via ${data.provider}${data.cached ? ' (cached)' : ''}` : ''}.`,
      );
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to scan web right now.');
    } finally {
      setIsScanning(false);
    }
  }

  async function handleSaveNewBriefing(publishStatus: 'draft' | 'published') {
    if (!draftTitle.trim() || !draftSummary.trim()) {
      setScanError('Please enter a briefing title and executive summary before saving.');
      return;
    }
    const validHighlights = draftHighlights.filter((h) => h.headline.trim() || h.detail.trim());
    const sectorsSet = new Set<SectorKey>(validHighlights.map((h) => h.sector));
    if (sectorsSet.size === 0) sectorsSet.add('economy');

    const safeCitations = draftCitations
      .map((c) => ({ title: c.title.trim() || 'Web Source', uri: sanitizeHttpUrl(c.uri) || '' }))
      .filter((c) => Boolean(c.uri));

    const existing = editingBriefingId
      ? briefings.find((b) => b.id === editingBriefingId)
      : undefined;

    const savedBriefing: WeeklyBriefing = {
      id: existing?.id ?? `brief-${Date.now()}`,
      weekLabel: weekLabel.trim() || 'Weekly Update',
      dateRange: dateRange.trim() || new Date().toISOString().slice(0, 10),
      title: draftTitle.trim(),
      status: publishStatus,
      sectors: Array.from(sectorsSet),
      executiveSummary: draftSummary.trim(),
      highlights: validHighlights,
      citations: safeCitations,
      socialDigest:
        draftDigest.trim() ||
        `*${weekLabel} — ${draftTitle}*\n\n${draftSummary.trim()}`,
      createdAt: existing?.createdAt ?? new Date().toISOString().slice(0, 10),
    };

    const ok = await onSaveBriefing(savedBriefing);
    if (ok !== false) {
      setSelectedId(savedBriefing.id);
      setIsComposing(false);
      setEditingBriefingId(null);
      onNotify(
        publishStatus === 'published'
          ? 'Weekly policy briefing published to archive.'
          : 'Weekly briefing saved as draft.',
      );
    }
  }

  async function toggleStatus(briefing: WeeklyBriefing) {
    const nextStatus = briefing.status === 'published' ? 'draft' : 'published';
    const ok = await onSaveBriefing({ ...briefing, status: nextStatus });
    if (ok !== false) {
      onNotify(nextStatus === 'published' ? 'Briefing published.' : 'Moved back to draft.');
    }
  }

  return (
    <div className="space-y-6">
      {isComposing ? (
        <section className="border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {editingBriefingId ? 'Edit Weekly Policy Briefing' : 'Compose Weekly Policy Briefing'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Pull fresh cited web updates for Taraba State or author manually before publishing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsComposing(false);
                setEditingBriefingId(null);
              }}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to Archive
            </button>
          </div>

          <div className="space-y-5 p-6">
            {/* Live Web Pull Box */}
            <div className="border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-800">
                Auto-Populate From Live Web Sources
              </p>
              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  maxLength={300}
                  value={focusTopic}
                  onChange={(e) => setFocusTopic(e.target.value)}
                  placeholder="Optional focus (e.g., Taraba road projects, tractors, or education update)..."
                  className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleLiveWeeklyScan}
                  disabled={isScanning}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {isScanning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Globe className="h-3.5 w-3.5" />
                  )}
                  {isScanning ? 'Scanning Web...' : 'Pull This Week’s Updates'}
                </button>
              </div>
              {scanError && (
                <p className="mt-2 text-xs text-red-700">{scanError}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Week Label</label>
                <input
                  type="text"
                  value={weekLabel}
                  onChange={(e) => setWeekLabel(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Date Range</label>
                <input
                  type="text"
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Briefing Title</label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g., Rural Infrastructure & School Rollout Update"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Executive Summary</label>
              <textarea
                rows={3}
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                placeholder="Summarize key policy developments and media priorities for this week."
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800">Sector Highlights</label>
                <button
                  type="button"
                  onClick={() =>
                    setDraftHighlights((prev) => [
                      ...prev,
                      { sector: 'education', headline: '', detail: '', talkingPointAngle: '' },
                    ])
                  }
                  className="text-xs font-medium text-emerald-700 hover:underline"
                >
                  + Add Highlight
                </button>
              </div>
              {draftHighlights.map((hl, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-3 border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <select
                      value={hl.sector}
                      onChange={(e) =>
                        setDraftHighlights((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, sector: e.target.value as SectorKey } : item,
                          ),
                        )
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    >
                      {SECTORS.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-9">
                    <input
                      type="text"
                      value={hl.headline}
                      onChange={(e) =>
                        setDraftHighlights((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, headline: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Highlight headline"
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <textarea
                      rows={2}
                      value={hl.detail}
                      onChange={(e) =>
                        setDraftHighlights((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, detail: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Verified detail with source attribution"
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <textarea
                      rows={2}
                      value={hl.talkingPointAngle}
                      onChange={(e) =>
                        setDraftHighlights((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, talkingPointAngle: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Recommended spokesperson angle"
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                WhatsApp / Press Broadcast Digest
              </label>
              <textarea
                rows={4}
                value={draftDigest}
                onChange={(e) => setDraftDigest(e.target.value)}
                placeholder="Ready-to-forward weekly summary for spokespersons and media coordinators."
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            {draftCitations.length > 0 && (
              <div className="border-t border-slate-200 pt-3">
                <p className="text-xs font-medium text-slate-600">
                  Attached Web Citations ({draftCitations.length})
                </p>
                <ul className="mt-1.5 space-y-1 text-xs">
                  {draftCitations.map((c, idx) => {
                    const safeUri = sanitizeHttpUrl(c.uri);
                    if (!safeUri) return null;
                    return (
                      <li key={idx}>
                        <a
                          href={safeUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                        >
                          {c.title}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => handleSaveNewBriefing('draft')}
                className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => handleSaveNewBriefing('published')}
                className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Publish Weekly Brief
              </button>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Archive Sidebar */}
          <aside className="flex flex-col border border-slate-200 bg-white lg:col-span-4">
            <div className="border-b border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Policy Briefing Archive
                </h2>
                <button
                  type="button"
                  onClick={openNewComposer}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Brief
                </button>
              </div>
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search weekly briefs..."
                  className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div className="mt-2.5 flex items-center gap-1 rounded-md bg-slate-100 p-1">
                {(['all', 'published', 'draft'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`flex-1 rounded py-1 text-xs font-medium capitalize transition-colors ${
                      statusFilter === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[640px] divide-y divide-slate-200 overflow-y-auto">
              {filteredBriefings.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No weekly policy briefings found.
                </div>
              ) : (
                filteredBriefings.map((b) => {
                  const active = activeBriefing?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedId(b.id)}
                      className={`block w-full px-4 py-3.5 text-left transition-colors ${
                        active ? 'bg-emerald-50/60' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-mono tabular-nums">{b.weekLabel}</span>
                        <span
                          className={
                            b.status === 'published'
                              ? 'font-medium text-emerald-700'
                              : 'font-medium text-amber-700'
                          }
                        >
                          {b.status === 'published' ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold leading-snug text-slate-900">
                        {b.title}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {b.dateRange} · {b.sectors.map((s) => getSectorMeta(s).shortLabel).join(', ')}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Briefing Reader & Publisher Actions */}
          <section className="border border-slate-200 bg-white lg:col-span-8">
            {!activeBriefing ? (
              <div className="p-12 text-center">
                <p className="text-sm font-medium text-slate-800">No briefing selected</p>
                <button
                  type="button"
                  onClick={openNewComposer}
                  className="mt-3 rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  Compose Weekly Brief
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
                  <div>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono tabular-nums">{activeBriefing.weekLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{activeBriefing.dateRange}</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          activeBriefing.status === 'published'
                            ? 'font-medium text-emerald-700'
                            : 'font-medium text-amber-700'
                        }
                      >
                        {activeBriefing.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold text-slate-900">
                      {activeBriefing.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditComposer(activeBriefing)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(activeBriefing)}
                      className="whitespace-nowrap shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {activeBriefing.status === 'published' ? 'Move to Draft' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyDigest(activeBriefing.socialDigest, activeBriefing.id)
                      }
                      className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      {copiedId === activeBriefing.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Digest
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBriefing(activeBriefing)}
                      title="Delete briefing"
                      className="rounded-md border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-6 p-6">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500">Executive Summary</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                      {activeBriefing.executiveSummary}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-500">
                      Policy Highlights &amp; Spokesperson Angles
                    </h3>
                    <div className="mt-3 divide-y divide-slate-200 border border-slate-200">
                      {activeBriefing.highlights.map((hl, idx) => (
                        <div key={idx} className="p-4">
                          <div className="text-xs font-medium text-emerald-800">
                            {getSectorMeta(hl.sector).label}
                          </div>
                          <p className="mt-0.5 font-display text-sm font-semibold text-slate-900">
                            {hl.headline}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-700">
                            {hl.detail}
                          </p>
                          {hl.talkingPointAngle && (
                            <p className="mt-2 text-xs text-slate-600">
                              <span className="font-semibold text-slate-800">Media Angle:</span>{' '}
                              {hl.talkingPointAngle}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-500">
                      Formatted WhatsApp &amp; Press Digest
                    </h3>
                    <pre className="mt-2 whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-relaxed text-slate-800">
                      {activeBriefing.socialDigest}
                    </pre>
                  </div>

                  {activeBriefing.citations.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500">Verified Citations</h3>
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {activeBriefing.citations.map((c, idx) => {
                          const safeUri = sanitizeHttpUrl(c.uri);
                          if (!safeUri) return null;
                          return (
                            <li key={idx}>
                              <a
                                href={safeUri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline"
                              >
                                {c.title}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingBriefing)}
        title="Delete Weekly Policy Briefing?"
        description={
          deletingBriefing
            ? `Permanently delete "${deletingBriefing.title}" (${deletingBriefing.weekLabel}) from the briefing archive?`
            : ''
        }
        confirmLabel="Delete Briefing"
        onCancel={() => setDeletingBriefing(null)}
        onConfirm={async () => {
          if (deletingBriefing) {
            await onDeleteBriefing(deletingBriefing.id);
          }
          setDeletingBriefing(null);
        }}
      />
    </div>
  );
}
