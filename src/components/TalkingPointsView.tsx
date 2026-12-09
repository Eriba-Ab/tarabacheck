import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { getSectorMeta, SECTORS } from '../data/verifiedBaseline';
import { apiFetch } from '../lib/api';
import type { MetricIndicator, SectorKey, TalkingPoint } from '../types/campaign';
import { ConfirmDialog } from './ConfirmDialog';

interface TalkingPointsViewProps {
  talkingPoints: TalkingPoint[];
  indicators: MetricIndicator[];
  selectedPointId: string | null;
  onSelectPoint: (id: string) => void;
  onSavePoint: (point: TalkingPoint) => Promise<boolean> | boolean | void;
  onDeletePoint: (id: string) => Promise<void> | void;
  onOpenCardStudio: (indicatorId: string) => void;
  onNotify: (message: string) => void;
}

type ChannelTab = 'xThread' | 'facebook' | 'whatsapp';
type ScriptTone = 'balanced' | 'formal' | 'grassroots';

export function TalkingPointsView({
  talkingPoints,
  indicators,
  selectedPointId,
  onSelectPoint,
  onSavePoint,
  onDeletePoint,
  onOpenCardStudio,
  onNotify,
}: TalkingPointsViewProps) {
  const [sectorFilter, setSectorFilter] = useState<SectorKey | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [channel, setChannel] = useState<ChannelTab>('xThread');
  const [tone, setTone] = useState<ScriptTone>('balanced');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [pendingSwitchId, setPendingSwitchId] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const filteredPoints = useMemo(() => {
    return talkingPoints.filter((tp) => {
      const matchesSector = sectorFilter === 'all' || tp.sector === sectorFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        tp.headline.toLowerCase().includes(q) ||
        tp.claimSummary.toLowerCase().includes(q) ||
        tp.sourceCitation.toLowerCase().includes(q);
      return matchesSector && matchesQuery;
    });
  }, [talkingPoints, sectorFilter, searchQuery]);

  const activePoint = useMemo(() => {
    return (
      talkingPoints.find((tp) => tp.id === selectedPointId) ??
      filteredPoints[0] ??
      talkingPoints[0] ??
      null
    );
  }, [talkingPoints, filteredPoints, selectedPointId]);

  const [draft, setDraft] = useState<TalkingPoint | null>(activePoint);

  useEffect(() => {
    setDraft(activePoint);
    setGenError('');
    setIsDirty(false);
  }, [activePoint]);

  const linkedIndicator = useMemo(() => {
    if (!draft?.evidenceMetricId) return null;
    return indicators.find((i) => i.id === draft.evidenceMetricId) ?? null;
  }, [draft, indicators]);

  function updateDraft(next: TalkingPoint) {
    setDraft(next);
    setIsDirty(true);
  }

  function requestSelectPoint(id: string) {
    if (draft && id === draft.id) return;
    if (isDirty) {
      setPendingSwitchId(id);
      return;
    }
    onSelectPoint(id);
  }

  async function handleCreateNew() {
    const chosenSector: SectorKey = sectorFilter === 'all' ? 'economy' : sectorFilter;
    const newPoint: TalkingPoint = {
      id: `tp-${Date.now()}`,
      sector: chosenSector,
      headline: 'New Campaign Talking Point',
      claimSummary: 'Summarize the core measurable comparison between pre-2023 and current progress.',
      pre2023Context: 'Describe the verified pre-May 2023 baseline.',
      currentProgress: 'Describe the current administration policy milestone and verified data.',
      spokespersonNote: 'Key context or anticipated journalist question for internal media prep.',
      sourceCitation: 'Taraba State Government / Verified Public Source',
      scripts: {
        xThread: '1/3 Draft your concise, source-backed X thread here. #TarabaState',
        facebook: 'Draft your structured Facebook comparison post here.',
        whatsapp: '*TARABA UPDATE*\n\nDraft your scannable WhatsApp broadcast here.',
      },
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const ok = await onSavePoint(newPoint);
    if (ok !== false) {
      setIsDirty(false);
      onSelectPoint(newPoint.id);
      onNotify('Created new talking point draft.');
    }
  }

  async function handleSaveDraft() {
    if (!draft) return;
    const updated: TalkingPoint = {
      ...draft,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const ok = await onSavePoint(updated);
    if (ok !== false) {
      setDraft(updated);
      setIsDirty(false);
      onNotify('Talking point and social scripts saved.');
    }
  }

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('Copied script to clipboard.');
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('Clipboard access blocked in this browser context.');
    }
  }

  async function handleRegenerateScripts() {
    if (!draft) return;
    setIsGenerating(true);
    setGenError('');
    try {
      const data = await apiFetch<{
        xThread?: string;
        facebook?: string;
        whatsapp?: string;
        provider?: string;
      }>('/api/scripts/generate', {
        method: 'POST',
        body: JSON.stringify({
          sector: getSectorMeta(draft.sector).label,
          headline: draft.headline,
          pre2023Context: draft.pre2023Context,
          currentProgress: draft.currentProgress,
          baselineDisplay: linkedIndicator?.baselineDisplay,
          currentDisplay: linkedIndicator?.currentDisplay,
          deltaLabel: linkedIndicator?.deltaLabel,
          sourceCitation: draft.sourceCitation,
          spokespersonNote: draft.spokespersonNote,
          tone,
        }),
      });
      const nextDraft: TalkingPoint = {
        ...draft,
        scripts: {
          xThread: data.xThread || draft.scripts.xThread,
          facebook: data.facebook || draft.scripts.facebook,
          whatsapp: data.whatsapp || draft.scripts.whatsapp,
        },
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setDraft(nextDraft);
      setIsDirty(false);
      await onSavePoint(nextDraft);
      onNotify(
        `Generated fresh grounded scripts${data.provider ? ` via ${data.provider}` : ''}.`,
      );
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setIsGenerating(false);
    }
  }

  const activeScriptText = draft ? draft.scripts[channel] : '';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Rail: Talking Points Index */}
      <aside className="flex flex-col border border-slate-200 bg-white lg:col-span-4">
        <div className="border-b border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Talking Points Bank
            </h2>
            <button
              type="button"
              onClick={handleCreateNew}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              New Point
            </button>
          </div>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search talking points..."
              className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setSectorFilter('all')}
              className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                sectorFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            {SECTORS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSectorFilter(s.key)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                  sectorFilter === s.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[680px] divide-y divide-slate-200 overflow-y-auto">
          {filteredPoints.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No talking points match this filter.
            </div>
          ) : (
            filteredPoints.map((tp) => {
              const isSelected = draft?.id === tp.id;
              return (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => requestSelectPoint(tp.id)}
                  className={`block w-full px-4 py-3.5 text-left transition-colors ${
                    isSelected ? 'bg-emerald-50/60' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] text-slate-500">
                    <span className="font-medium text-emerald-800">
                      {getSectorMeta(tp.sector).shortLabel}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{tp.updatedAt}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold leading-snug text-slate-900">
                    {tp.headline}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{tp.claimSummary}</p>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Workbench: Talking Point Editor & Social Scripts */}
      <section className="border border-slate-200 bg-white lg:col-span-8">
        {!draft ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">Select or create a talking point</p>
            <p className="mt-1 text-xs text-slate-500">
              Draft verified pre-2023 vs. current comparisons and export scripts for X, Facebook, and WhatsApp.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {/* Header & Save Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
              <div className="flex items-center gap-3">
                <select
                  value={draft.sector}
                  onChange={(e) =>
                    updateDraft({ ...draft, sector: e.target.value as SectorKey })
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
                >
                  {SECTORS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  Updated {draft.updatedAt}
                </span>
                {isDirty && (
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    Unsaved edits
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {linkedIndicator && (
                  <button
                    type="button"
                    onClick={() => onOpenCardStudio(linkedIndicator.id)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    PNG Card
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="whitespace-nowrap shrink-0 rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  title="Delete talking point"
                  className="rounded-md border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Core Narrative & Evidence Framing */}
            <div className="space-y-4 p-6">
              <div>
                <label className="block text-xs font-medium text-slate-500">Headline Claim</label>
                <input
                  type="text"
                  value={draft.headline}
                  onChange={(e) => updateDraft({ ...draft, headline: e.target.value })}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-display text-base font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              {linkedIndicator && (
                <div className="grid grid-cols-1 gap-4 border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-slate-500">
                      Pre-2023 Baseline ({linkedIndicator.baselineYear})
                    </p>
                    <p className="mt-0.5 font-mono text-base font-medium text-slate-800 tabular-nums">
                      {linkedIndicator.baselineDisplay}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">
                      Current Verified ({linkedIndicator.currentYear})
                    </p>
                    <p className="mt-0.5 font-mono text-base font-semibold text-emerald-700 tabular-nums">
                      {linkedIndicator.currentDisplay}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Measured Change</p>
                    <p className="mt-0.5 font-mono text-sm font-medium text-emerald-800 tabular-nums">
                      {linkedIndicator.deltaLabel}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Pre-2023 Context
                  </label>
                  <textarea
                    rows={3}
                    value={draft.pre2023Context}
                    onChange={(e) => updateDraft({ ...draft, pre2023Context: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-800">
                    Dr. Agbu Kefas Administration Progress
                  </label>
                  <textarea
                    rows={3}
                    value={draft.currentProgress}
                    onChange={(e) => updateDraft({ ...draft, currentProgress: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Verified Source Citation
                  </label>
                  <input
                    type="text"
                    value={draft.sourceCitation}
                    onChange={(e) => updateDraft({ ...draft, sourceCitation: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-amber-800">
                    Internal Spokesperson / Q&amp;A Prep Note
                  </label>
                  <input
                    type="text"
                    value={draft.spokespersonNote}
                    onChange={(e) => updateDraft({ ...draft, spokespersonNote: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Copy-Ready Channel Scripts Studio */}
            <div className="p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
                  {(
                    [
                      { id: 'xThread', label: 'X Thread' },
                      { id: 'facebook', label: 'Facebook Post' },
                      { id: 'whatsapp', label: 'WhatsApp Broadcast' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setChannel(tab.id)}
                      className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                        channel === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value as ScriptTone)}
                    aria-label="Script tone"
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="balanced">Tone: Civic Factual</option>
                    <option value="formal">Tone: Formal Press</option>
                    <option value="grassroots">Tone: Grassroots Ward</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleRegenerateScripts}
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 disabled:opacity-60"
                  >
                    {isGenerating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {isGenerating ? 'Drafting...' : 'Draft Grounded Scripts'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(activeScriptText, `${draft.id}-${channel}`)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {copiedKey === `${draft.id}-${channel}` ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Script
                      </>
                    )}
                  </button>
                </div>
              </div>

              {genError && (
                <div className="mt-3 border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {genError}
                </div>
              )}

              <textarea
                rows={10}
                value={activeScriptText}
                onChange={(e) =>
                  updateDraft({
                    ...draft,
                    scripts: {
                      ...draft.scripts,
                      [channel]: e.target.value,
                    },
                  })
                }
                className="mt-3 w-full rounded-md border border-slate-300 bg-slate-50/40 p-4 font-sans text-sm leading-relaxed text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
              />

              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>Edits are saved to the workspace when you click Save Changes.</span>
                <span className="font-mono tabular-nums">
                  {activeScriptText.length} characters ·{' '}
                  {activeScriptText.trim() ? activeScriptText.trim().split(/\s+/).length : 0} words
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingSwitchId)}
        title="Discard Unsaved Talking Point Edits?"
        description="You have unsaved edits on the current talking point. Switching now will discard those edits."
        confirmLabel="Discard & Switch"
        onCancel={() => setPendingSwitchId(null)}
        onConfirm={() => {
          if (pendingSwitchId) {
            setIsDirty(false);
            onSelectPoint(pendingSwitchId);
          }
          setPendingSwitchId(null);
        }}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Talking Point?"
        description={
          draft
            ? `Remove "${draft.headline}" and its social scripts from the Talking Points Bank?`
            : ''
        }
        confirmLabel="Delete Talking Point"
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          if (draft) {
            setIsDirty(false);
            await onDeletePoint(draft.id);
          }
        }}
      />
    </div>
  );
}
