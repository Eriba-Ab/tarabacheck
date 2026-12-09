import { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { getSectorMeta, SECTORS } from '../data/verifiedBaseline';
import { wrapCanvasText } from '../lib/textWrap';
import type { MetricIndicator, SectorKey } from '../types/campaign';

interface SocialCardStudioProps {
  indicators: MetricIndicator[];
  initialIndicatorId?: string | null;
  onNotify: (message: string) => void;
}

type AspectPreset = 'square' | 'landscape' | 'portrait';
type CardTemplate = 'comparison' | 'spotlight' | 'brief';
type CardTheme = 'white' | 'slate';

const DIMENSIONS: Record<AspectPreset, { width: number; height: number; label: string; usage: string }> = {
  square: { width: 1080, height: 1080, label: '1:1 Square', usage: 'X · Instagram · WhatsApp' },
  landscape: { width: 1280, height: 720, label: '16:9 Landscape', usage: 'Facebook · X Feed · Press' },
  portrait: { width: 1080, height: 1350, label: '4:5 Portrait', usage: 'Mobile Feed · Instagram' },
};

export function SocialCardStudio({
  indicators,
  initialIndicatorId,
  onNotify,
}: SocialCardStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastLoadedIdRef = useRef<string | null>(null);

  const initialMetric = useMemo(() => {
    return (
      indicators.find((i) => i.id === initialIndicatorId) ??
      indicators[0] ??
      null
    );
  }, [indicators, initialIndicatorId]);

  const [selectedId, setSelectedId] = useState<string>(initialMetric?.id ?? '');
  const [aspect, setAspect] = useState<AspectPreset>('square');
  const [template, setTemplate] = useState<CardTemplate>('comparison');
  const [theme, setTheme] = useState<CardTheme>('white');
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);

  const [sector, setSector] = useState<SectorKey>(initialMetric?.sector ?? 'economy');
  const [headline, setHeadline] = useState<string>(
    initialMetric?.title ?? 'Taraba State Internally Generated Revenue',
  );
  const [subhead, setSubhead] = useState<string>(
    initialMetric?.contextNote ??
      'Verified pre-2023 vs. current performance under Governor Dr. Agbu Kefas.',
  );
  const [baselineLabel, setBaselineLabel] = useState<string>(
    initialMetric ? `Pre-2023 (${initialMetric.baselineYear})` : 'Pre-2023 Baseline',
  );
  const [baselineDisplay, setBaselineDisplay] = useState<string>(
    initialMetric?.baselineDisplay ?? '₦10.87B',
  );
  const [baselineNumeric, setBaselineNumeric] = useState<number>(
    initialMetric?.baselineValue ?? 10.87,
  );
  const [currentLabel, setCurrentLabel] = useState<string>(
    initialMetric ? `Current (${initialMetric.currentYear})` : 'Current Verified',
  );
  const [currentDisplay, setCurrentDisplay] = useState<string>(
    initialMetric?.currentDisplay ?? '₦26.46B',
  );
  const [currentNumeric, setCurrentNumeric] = useState<number>(
    initialMetric?.currentValue ?? 26.46,
  );
  const [deltaText, setDeltaText] = useState<string>(
    initialMetric?.deltaLabel ?? '+143.4% vs 2023',
  );
  const [sourceLine, setSourceLine] = useState<string>(
    initialMetric?.sourceName ?? 'NBS & BudgIT State of States / TSIRS',
  );

  // Wait for custom fonts so PNG exports don't use fallback system fonts on cold load
  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(() => {
        if (active) setFontsLoadedTick((t) => t + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!initialIndicatorId || initialIndicatorId === lastLoadedIdRef.current) return;
    const found = indicators.find((i) => i.id === initialIndicatorId);
    if (found) {
      lastLoadedIdRef.current = found.id;
      loadFromIndicator(found);
    }
  }, [initialIndicatorId, indicators]);

  function loadFromIndicator(ind: MetricIndicator) {
    setSelectedId(ind.id);
    setSector(ind.sector);
    setHeadline(ind.title);
    setSubhead(
      ind.contextNote ||
        `${ind.baselineDisplay} (${ind.baselineYear}) → ${ind.currentDisplay} (${ind.currentYear})`,
    );
    setBaselineLabel(`Pre-2023 (${ind.baselineYear})`);
    setBaselineDisplay(ind.baselineDisplay);
    setBaselineNumeric(ind.baselineValue);
    setCurrentLabel(`Dr. Agbu Kefas Admin (${ind.currentYear})`);
    setCurrentDisplay(ind.currentDisplay);
    setCurrentNumeric(ind.currentValue);
    setDeltaText(ind.deltaLabel);
    setSourceLine(ind.sourceName);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const measure = (text: string) => ctx.measureText(text).width;

    const { width, height } = DIMENSIONS[aspect];
    canvas.width = width;
    canvas.height = height;

    const isDark = theme === 'slate';
    const bg = isDark ? '#0F172A' : '#FFFFFF';
    const surface = isDark ? '#1E293B' : '#F8FAFC';
    const border = isDark ? '#334155' : '#E2E8F0';
    const inkPrimary = isDark ? '#F8FAFC' : '#0F172A';
    const inkMuted = isDark ? '#94A3B8' : '#475569';
    const emerald = isDark ? '#10B981' : '#047857';
    const emeraldSoft = isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5';
    const baselineBar = isDark ? '#64748B' : '#94A3B8';

    const padX = Math.round(width * 0.07);
    const padY = Math.round(height * 0.065);
    const contentW = width - padX * 2;

    // Background fill
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle top civic accent rule
    ctx.fillStyle = emerald;
    ctx.fillRect(0, 0, width, 10);

    // Subtle structural outer frame hairline
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    // Header Row: Kicker + Branding
    let cursorY = padY + 26;
    ctx.fillStyle = emerald;
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `TARABA STATE CIVIC SCORECARD  ·  ${getSectorMeta(sector).label.toUpperCase()}`,
      padX,
      cursorY,
    );

    // Right brand tag
    const rightMark = 'GOV. DR. AGBU KEFAS';
    ctx.fillStyle = inkMuted;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    const rmWidth = ctx.measureText(rightMark).width;
    ctx.fillText(rightMark, width - padX - rmWidth, cursorY);

    cursorY += 26;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, cursorY);
    ctx.lineTo(width - padX, cursorY);
    ctx.stroke();

    // Headline
    cursorY += aspect === 'landscape' ? 54 : 68;
    const headlineSize = aspect === 'landscape' ? 42 : 50;
    ctx.fillStyle = inkPrimary;
    ctx.font = `700 ${headlineSize}px "Plus Jakarta Sans", sans-serif`;
    const headLines = wrapCanvasText(measure, headline, contentW, 3);
    for (const line of headLines) {
      ctx.fillText(line, padX, cursorY);
      cursorY += Math.round(headlineSize * 1.18);
    }

    // Delta Highlight Strip
    cursorY += 6;
    ctx.font = '600 26px "JetBrains Mono", monospace';
    const deltaW = Math.min(contentW, ctx.measureText(deltaText).width + 44);
    ctx.fillStyle = emeraldSoft;
    ctx.fillRect(padX, cursorY - 30, deltaW, 48);
    ctx.strokeStyle = emerald;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, cursorY - 30, deltaW, 48);
    ctx.fillStyle = emerald;
    ctx.fillText(deltaText, padX + 22, cursorY + 3);

    cursorY += aspect === 'landscape' ? 56 : 74;

    // Center Visual Area based on Template
    const footerReserve = 128;
    const bodyAvailable = height - cursorY - footerReserve;

    if (template === 'comparison') {
      const boxH = Math.min(bodyAvailable - 20, aspect === 'landscape' ? 270 : 380);
      ctx.fillStyle = surface;
      ctx.fillRect(padX, cursorY, contentW, boxH);
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padX, cursorY, contentW, boxH);

      const innerX = padX + 36;
      const innerW = contentW - 72;
      const safeBase = Math.max(0, Number.isFinite(baselineNumeric) ? baselineNumeric : 0);
      const safeCurr = Math.max(0, Number.isFinite(currentNumeric) ? currentNumeric : 0);
      const maxVal = Math.max(safeBase, safeCurr, 1);
      const baseRatio = safeBase === 0 ? 0.04 : Math.max(0.08, Math.min(1, safeBase / maxVal));
      const currRatio = safeCurr === 0 ? 0.04 : Math.max(0.08, Math.min(1, safeCurr / maxVal));

      // Pre-2023 Bar Row
      const row1Y = cursorY + Math.round(boxH * 0.24);
      ctx.fillStyle = inkMuted;
      ctx.font = '500 22px "Public Sans", sans-serif';
      ctx.fillText(baselineLabel, innerX, row1Y);

      ctx.fillStyle = inkPrimary;
      ctx.font = '600 28px "JetBrains Mono", monospace';
      const baseTextW = ctx.measureText(baselineDisplay).width;
      ctx.fillText(baselineDisplay, innerX + innerW - baseTextW, row1Y);

      const barH = aspect === 'landscape' ? 30 : 40;
      const trackY1 = row1Y + 18;
      ctx.fillStyle = border;
      ctx.fillRect(innerX, trackY1, innerW, barH);
      ctx.fillStyle = baselineBar;
      ctx.fillRect(innerX, trackY1, Math.round(innerW * baseRatio), barH);

      // Current Bar Row
      const row2Y = trackY1 + barH + (aspect === 'landscape' ? 52 : 76);
      ctx.fillStyle = emerald;
      ctx.font = '600 22px "Public Sans", sans-serif';
      ctx.fillText(currentLabel, innerX, row2Y);

      ctx.fillStyle = emerald;
      ctx.font = '700 32px "JetBrains Mono", monospace';
      const currTextW = ctx.measureText(currentDisplay).width;
      ctx.fillText(currentDisplay, innerX + innerW - currTextW, row2Y);

      const trackY2 = row2Y + 18;
      ctx.fillStyle = border;
      ctx.fillRect(innerX, trackY2, innerW, barH);
      ctx.fillStyle = emerald;
      ctx.fillRect(innerX, trackY2, Math.round(innerW * currRatio), barH);

      cursorY += boxH + 30;
    } else if (template === 'spotlight') {
      const boxH = Math.min(bodyAvailable - 24, aspect === 'landscape' ? 240 : 340);
      const colGap = 24;
      const colW = (contentW - colGap) / 2;

      // Left box: Pre-2023
      ctx.fillStyle = surface;
      ctx.fillRect(padX, cursorY, colW, boxH);
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padX, cursorY, colW, boxH);

      ctx.fillStyle = inkMuted;
      ctx.font = '600 20px "Public Sans", sans-serif';
      ctx.fillText(baselineLabel, padX + 32, cursorY + 52);

      ctx.fillStyle = inkPrimary;
      ctx.font = `700 ${aspect === 'landscape' ? 48 : 56}px "JetBrains Mono", monospace`;
      ctx.fillText(baselineDisplay, padX + 32, cursorY + Math.round(boxH * 0.58));

      ctx.fillStyle = inkMuted;
      ctx.font = '400 20px "Public Sans", sans-serif';
      ctx.fillText('Pre-Tenure Baseline', padX + 32, cursorY + boxH - 36);

      // Right box: Current
      const rightX = padX + colW + colGap;
      ctx.fillStyle = emeraldSoft;
      ctx.fillRect(rightX, cursorY, colW, boxH);
      ctx.strokeStyle = emerald;
      ctx.lineWidth = 2;
      ctx.strokeRect(rightX, cursorY, colW, boxH);

      ctx.fillStyle = emerald;
      ctx.font = '600 20px "Public Sans", sans-serif';
      ctx.fillText(currentLabel, rightX + 32, cursorY + 52);

      ctx.fillStyle = emerald;
      ctx.font = `700 ${aspect === 'landscape' ? 48 : 56}px "JetBrains Mono", monospace`;
      ctx.fillText(currentDisplay, rightX + 32, cursorY + Math.round(boxH * 0.58));

      ctx.fillStyle = inkPrimary;
      ctx.font = '500 20px "Public Sans", sans-serif';
      ctx.fillText('Verified Current Figure', rightX + 32, cursorY + boxH - 36);

      cursorY += boxH + 34;
    } else {
      // Weekly Policy Card layout
      const boxH = Math.min(bodyAvailable - 20, aspect === 'landscape' ? 250 : 380);
      ctx.fillStyle = surface;
      ctx.fillRect(padX, cursorY, contentW, boxH);
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padX, cursorY, contentW, boxH);

      ctx.fillStyle = inkMuted;
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(`BEFORE: ${baselineDisplay}  →  NOW: ${currentDisplay}`, padX + 36, cursorY + 56);

      ctx.fillStyle = inkPrimary;
      ctx.font = '400 26px "Public Sans", sans-serif';
      const briefLines = wrapCanvasText(measure, subhead, contentW - 72, 6);
      let lineY = cursorY + 110;
      for (const line of briefLines) {
        ctx.fillText(line, padX + 36, lineY);
        lineY += 38;
      }

      cursorY += boxH + 24;
    }

    // Supporting context note below comparison/spotlight when space permits
    if (template !== 'brief' && cursorY < height - footerReserve - 40) {
      ctx.fillStyle = inkMuted;
      ctx.font = `400 ${aspect === 'landscape' ? 21 : 24}px "Public Sans", sans-serif`;
      const contextLines = wrapCanvasText(
        measure,
        subhead,
        contentW,
        aspect === 'landscape' ? 2 : 4,
      );
      let textY = cursorY + 18;
      for (const line of contextLines) {
        if (textY > height - footerReserve - 10) break;
        ctx.fillText(line, padX, textY);
        textY += 34;
      }
    }

    // Footer Attribution Bar
    const footerY = height - 96;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, footerY);
    ctx.lineTo(width - padX, footerY);
    ctx.stroke();

    ctx.fillStyle = inkMuted;
    ctx.font = '500 19px "Public Sans", sans-serif';
    const srcLines = wrapCanvasText(measure, `Source: ${sourceLine}`, contentW - 220, 1);
    ctx.fillText(srcLines[0] || `Source: ${sourceLine}`, padX, footerY + 38);

    ctx.fillStyle = emerald;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    const tag = '#TarabaState';
    const tagW = ctx.measureText(tag).width;
    ctx.fillText(tag, width - padX - tagW, footerY + 38);
  }, [
    aspect,
    template,
    theme,
    sector,
    headline,
    subhead,
    baselineLabel,
    baselineDisplay,
    baselineNumeric,
    currentLabel,
    currentDisplay,
    currentNumeric,
    deltaText,
    sourceLine,
    fontsLoadedTick,
  ]);

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png', 1.0);
    const link = document.createElement('a');
    const slug = headline
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42);
    link.download = `taraba-${sector}-${slug || 'scorecard'}-${aspect}.png`;
    link.href = dataUrl;
    link.click();
    onNotify('Downloaded high-resolution PNG social card.');
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left: Configuration Form */}
      <section className="space-y-5 border border-slate-200 bg-white p-5 xl:col-span-5">
        <div className="border-b border-slate-200 pb-3.5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Social Graphic Card Builder
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Load any verified scorecard indicator or customize text and bar scales to export a print-sharp PNG.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Load From Verified Scorecard
          </label>
          <select
            value={selectedId}
            onChange={(e) => {
              const found = indicators.find((i) => i.id === e.target.value);
              if (found) {
                lastLoadedIdRef.current = found.id;
                loadFromIndicator(found);
              }
            }}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
          >
            {indicators.map((ind) => (
              <option key={ind.id} value={ind.id}>
                [{getSectorMeta(ind.sector).shortLabel}] {ind.title} ({ind.currentDisplay})
              </option>
            ))}
          </select>
        </div>

        {/* Aspect Ratio + Template + Theme */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Aspect Format</label>
            <div className="mt-1 grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1">
              {(Object.keys(DIMENSIONS) as AspectPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAspect(key)}
                  className={`rounded py-1.5 text-[11px] font-medium transition-colors ${
                    aspect === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {DIMENSIONS[key].label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Card Surface</label>
            <div className="mt-1 grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTheme('white')}
                className={`rounded py-1.5 text-[11px] font-medium transition-colors ${
                  theme === 'white'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Crisp White
              </button>
              <button
                type="button"
                onClick={() => setTheme('slate')}
                className={`rounded py-1.5 text-[11px] font-medium transition-colors ${
                  theme === 'slate'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Deep Slate
              </button>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Card Layout</label>
          <div className="mt-1 grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1">
            {(
              [
                { id: 'comparison', label: 'Comparison Bars' },
                { id: 'spotlight', label: 'Stat Split' },
                { id: 'brief', label: 'Policy Brief' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTemplate(opt.id)}
                className={`whitespace-nowrap rounded py-1.5 text-[11px] font-medium transition-colors ${
                  template === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Sector Header</label>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value as SectorKey)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              {SECTORS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Highlight Callout</label>
            <input
              type="text"
              value={deltaText}
              onChange={(e) => setDeltaText(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Card Headline</label>
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-xs font-medium text-slate-600">Pre-2023 Label</label>
            <input
              type="text"
              value={baselineLabel}
              onChange={(e) => setBaselineLabel(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Pre-2023 Text</label>
            <input
              type="text"
              value={baselineDisplay}
              onChange={(e) => setBaselineDisplay(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Bar Scale</label>
            <input
              type="number"
              step="any"
              value={baselineNumeric}
              onChange={(e) => setBaselineNumeric(Number(e.target.value) || 0)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-emerald-800">Current Label</label>
            <input
              type="text"
              value={currentLabel}
              onChange={(e) => setCurrentLabel(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-emerald-800">Current Text</label>
            <input
              type="text"
              value={currentDisplay}
              onChange={(e) => setCurrentDisplay(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-emerald-800">Bar Scale</label>
            <input
              type="number"
              step="any"
              value={currentNumeric}
              onChange={(e) => setCurrentNumeric(Number(e.target.value) || 0)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Supporting Context</label>
          <textarea
            rows={2}
            value={subhead}
            onChange={(e) => setSubhead(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Source Citation Footer</label>
          <input
            type="text"
            value={sourceLine}
            onChange={(e) => setSourceLine(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
          />
        </div>
      </section>

      {/* Right: Live High-DPI Canvas Preview & Download */}
      <section className="flex flex-col border border-slate-200 bg-slate-50 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="font-display text-sm font-semibold text-slate-900">
              Live Export Preview
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
              {DIMENSIONS[aspect].width} × {DIMENSIONS[aspect].height}px · {DIMENSIONS[aspect].usage}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800"
          >
            <Download className="h-4 w-4" />
            Download PNG
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-[540px] border border-slate-300 bg-white shadow-sm">
            <canvas
              ref={canvasRef}
              className="block h-auto w-full"
              aria-label="Live preview of downloadable Taraba State social graphic card"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
