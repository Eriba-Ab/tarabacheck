import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { sanitizeHttpUrl } from '../../shared/url';
import { SECTORS } from '../data/verifiedBaseline';
import type { MetricIndicator, SectorKey } from '../types/campaign';

interface IndicatorModalProps {
  initial?: MetricIndicator | null;
  defaultSector?: SectorKey;
  onSave: (indicator: MetricIndicator) => Promise<void> | void;
  onClose: () => void;
}

export function IndicatorModal({
  initial,
  defaultSector = 'economy',
  onSave,
  onClose,
}: IndicatorModalProps) {
  const [sector, setSector] = useState<SectorKey>(initial?.sector ?? defaultSector);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [baselineYear, setBaselineYear] = useState(initial?.baselineYear ?? 'Pre-2023');
  const [baselineValue, setBaselineValue] = useState(
    initial ? String(initial.baselineValue) : '',
  );
  const [baselineDisplay, setBaselineDisplay] = useState(initial?.baselineDisplay ?? '');
  const [currentYear, setCurrentYear] = useState(initial?.currentYear ?? '2026');
  const [currentValue, setCurrentValue] = useState(
    initial ? String(initial.currentValue) : '',
  );
  const [currentDisplay, setCurrentDisplay] = useState(initial?.currentDisplay ?? '');
  const [deltaLabel, setDeltaLabel] = useState(initial?.deltaLabel ?? '');
  const [sourceName, setSourceName] = useState(initial?.sourceName ?? '');
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? '');
  const [contextNote, setContextNote] = useState(initial?.contextNote ?? '');
  const [markVerifiedToday, setMarkVerifiedToday] = useState(!initial);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !baselineDisplay.trim() || !currentDisplay.trim() || !sourceName.trim()) {
      setError('Indicator title, pre-2023 figure, current figure, and source attribution are required.');
      return;
    }

    const trimmedUrl = sourceUrl.trim();
    const safeUrl = trimmedUrl ? sanitizeHttpUrl(trimmedUrl) : undefined;
    if (trimmedUrl && !safeUrl) {
      setError('Source URL must be a valid http:// or https:// web address.');
      return;
    }

    const parsedBase = Number(baselineValue) || 0;
    const parsedCurr = Number(currentValue) || 0;
    const computedDelta =
      deltaLabel.trim() ||
      (parsedBase > 0 && parsedCurr > 0
        ? `${parsedCurr >= parsedBase ? '+' : ''}${(((parsedCurr - parsedBase) / parsedBase) * 100).toFixed(1)}%`
        : 'Updated figure');

    const valuesChanged =
      !initial ||
      initial.baselineDisplay !== baselineDisplay.trim() ||
      initial.currentDisplay !== currentDisplay.trim() ||
      initial.baselineValue !== parsedBase ||
      initial.currentValue !== parsedCurr;

    const lastVerified =
      markVerifiedToday || valuesChanged || !initial?.lastVerified
        ? new Date().toISOString().slice(0, 10)
        : initial.lastVerified;

    await onSave({
      id: initial?.id ?? `custom-${Date.now()}`,
      sector,
      title: title.trim(),
      unit: unit.trim() || 'Units',
      baselineYear: baselineYear.trim() || 'Pre-2023',
      baselineValue: parsedBase,
      baselineDisplay: baselineDisplay.trim(),
      currentYear: currentYear.trim() || '2026',
      currentValue: parsedCurr,
      currentDisplay: currentDisplay.trim(),
      deltaLabel: computedDelta,
      sourceName: sourceName.trim(),
      sourceUrl: safeUrl,
      sourceExcerpt: initial?.sourceExcerpt,
      lastVerified,
      contextNote: contextNote.trim(),
      featured: initial?.featured ?? false,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="indicator-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="indicator-modal-title" className="font-display text-base font-semibold text-slate-900">
            {initial ? 'Edit Verified Indicator' : 'Add Scorecard Indicator'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Policy Sector</label>
              <select
                value={sector}
                onChange={(e) => setSector(e.target.value as SectorKey)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {SECTORS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Unit of Measure</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g., ₦ Billion, Pupils, Tractors, LGAs"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Indicator Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Public Secondary School Enrolment"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Pre-2023 Period</label>
              <input
                type="text"
                value={baselineYear}
                onChange={(e) => setBaselineYear(e.target.value)}
                placeholder="e.g., 2022"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Baseline Display Text</label>
              <input
                type="text"
                value={baselineDisplay}
                onChange={(e) => setBaselineDisplay(e.target.value)}
                placeholder="e.g., ₦10.87B"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Numeric Value (Charts)</label>
              <input
                type="number"
                step="any"
                value={baselineValue}
                onChange={(e) => setBaselineValue(e.target.value)}
                placeholder="e.g., 10.87"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Current Period</label>
              <input
                type="text"
                value={currentYear}
                onChange={(e) => setCurrentYear(e.target.value)}
                placeholder="e.g., 2025–2026"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Current Display Text</label>
              <input
                type="text"
                value={currentDisplay}
                onChange={(e) => setCurrentDisplay(e.target.value)}
                placeholder="e.g., ₦26.46B"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Numeric Value (Charts)</label>
              <input
                type="number"
                step="any"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                placeholder="e.g., 26.46"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Measured Change Label</label>
              <input
                type="text"
                value={deltaLabel}
                onChange={(e) => setDeltaLabel(e.target.value)}
                placeholder="e.g., +143.4% vs 2023"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Source Attribution</label>
              <input
                type="text"
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="e.g., NBS / BudgIT / Ministry of Education"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Source URL (Optional)</label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Spokesperson Context &amp; Media-Prep Note
            </label>
            <textarea
              rows={3}
              value={contextNote}
              onChange={(e) => setContextNote(e.target.value)}
              placeholder="Include methodology, key context, or anticipated press questions."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          {initial && (
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={markVerifiedToday}
                onChange={(e) => setMarkVerifiedToday(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              Mark as re-verified today (otherwise preserves {initial.lastVerified} unless values change)
            </label>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Save Indicator
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
