import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MULTI_YEAR_FISCAL_SERIES, SECTOR_MAP } from '../data/verifiedBaseline';
import type { MetricIndicator, SectorKey } from '../types/campaign';

interface ComparisonChartsProps {
  indicators: MetricIndicator[];
  activeSector: SectorKey | 'all';
  onOpenCardStudio: (indicatorId: string) => void;
}

type ChartView = 'igr' | 'budget' | 'education' | 'sector-compare';

export function ComparisonCharts({
  indicators,
  activeSector,
  onOpenCardStudio,
}: ComparisonChartsProps) {
  const [selectedChart, setSelectedChart] = useState<ChartView>('igr');

  const effectiveChart: ChartView = useMemo(() => {
    if (activeSector === 'education') return 'education';
    if (activeSector === 'agriculture' || activeSector === 'security') return 'sector-compare';
    return selectedChart;
  }, [activeSector, selectedChart]);

  const igrIndicator = indicators.find((i) => i.id === 'econ-igr');
  const budgetIndicator = indicators.find((i) => i.id === 'econ-budget');
  const capexIndicator = indicators.find((i) => i.id === 'econ-capex');
  const primaryEdu = indicators.find((i) => i.id === 'edu-primary');
  const secondaryEdu = indicators.find((i) => i.id === 'edu-secondary');

  const igrSeries = useMemo(() => {
    return MULTI_YEAR_FISCAL_SERIES.filter((d) => d.year !== '2026').map((d) => {
      if (d.year === '2025' && igrIndicator) {
        return { ...d, igrBillion: igrIndicator.currentValue };
      }
      if (d.year === '2023' && igrIndicator) {
        return { ...d, igrBillion: igrIndicator.baselineValue };
      }
      return d;
    });
  }, [igrIndicator]);

  const budgetSeries = useMemo(() => {
    return MULTI_YEAR_FISCAL_SERIES.map((d) => {
      if (d.year === '2026') {
        return {
          ...d,
          budgetBillion: budgetIndicator ? budgetIndicator.currentValue : d.budgetBillion,
          capexPercent: capexIndicator ? capexIndicator.currentValue : d.capexPercent,
        };
      }
      if (d.year === '2022') {
        return {
          ...d,
          budgetBillion: budgetIndicator ? budgetIndicator.baselineValue : d.budgetBillion,
          capexPercent: capexIndicator ? capexIndicator.baselineValue : d.capexPercent,
        };
      }
      return d;
    });
  }, [budgetIndicator, capexIndicator]);

  const educationData = useMemo(
    () => [
      {
        level: 'Primary Pupils',
        baseline: primaryEdu?.baselineValue ?? 760597,
        current: primaryEdu?.currentValue ?? 1049000,
      },
      {
        level: 'Secondary Students',
        baseline: secondaryEdu?.baselineValue ?? 100950,
        current: secondaryEdu?.currentValue ?? 186235,
      },
    ],
    [primaryEdu, secondaryEdu],
  );

  const sectorCompareData = useMemo(() => {
    const filtered =
      activeSector === 'all'
        ? indicators.filter((i) => i.sector === 'agriculture' || i.sector === 'security')
        : indicators.filter((i) => i.sector === activeSector);

    return filtered.slice(0, 5).map((item) => {
      const maxVal = Math.max(item.baselineValue, item.currentValue, 1);
      return {
        id: item.id,
        name: item.title.length > 30 ? `${item.title.slice(0, 29)}…` : item.title,
        fullTitle: item.title,
        sector: SECTOR_MAP[item.sector].shortLabel,
        baselineNormalized: Math.round((item.baselineValue / maxVal) * 100),
        currentNormalized: Math.round((item.currentValue / maxVal) * 100),
        baselineDisplay: item.baselineDisplay,
        currentDisplay: item.currentDisplay,
        deltaLabel: item.deltaLabel,
      };
    });
  }, [indicators, activeSector]);

  const chartTabs: Array<{ id: ChartView; label: string }> = [
    { id: 'igr', label: 'IGR Trend (2022–2025)' },
    { id: 'budget', label: 'Budget & CapEx (2022–2026)' },
    { id: 'education', label: 'Education Enrolment' },
    { id: 'sector-compare', label: 'Sector Scale Index' },
  ];

  const linkedIndicatorId =
    effectiveChart === 'igr'
      ? 'econ-igr'
      : effectiveChart === 'budget'
      ? 'econ-budget'
      : effectiveChart === 'education'
      ? 'edu-primary'
      : sectorCompareData[0]?.id || 'agri-tractors';

  return (
    <section className="border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Pre-2023 vs. Current Visual Comparisons
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Grey bars indicate pre-2023 baseline years · Civic emerald indicates Governor Dr. Agbu Kefas tenure
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            {chartTabs.map((tab) => {
              const active = effectiveChart === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedChart(tab.id)}
                  className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onOpenCardStudio(linkedIndicatorId)}
            className="whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-900"
          >
            Export PNG Card
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="p-5 lg:col-span-8">
          <div className="h-[300px] w-full">
            {effectiveChart === 'igr' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={igrSeries} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="year"
                    tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `₦${v}B`}
                    tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [`₦${Number(value).toFixed(2)} Billion`, 'Annual IGR']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: 6,
                      fontSize: 12,
                      fontFamily: 'Public Sans',
                    }}
                  />
                  <Bar dataKey="igrBillion" radius={[3, 3, 0, 0]} maxBarSize={56}>
                    {igrSeries.map((entry) => (
                      <Cell
                        key={entry.year}
                        fill={entry.administration === 'Kefas Admin' ? '#047857' : '#94A3B8'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}

            {effectiveChart === 'budget' && (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={budgetSeries} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="year"
                    tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tickFormatter={(v) => `₦${v}B`}
                    tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#B45309', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => {
                      const label = String(name);
                      if (label === 'CapEx Share (%)') return [`${Number(value).toFixed(1)}%`, label];
                      return [`₦${Number(value).toFixed(2)}B`, label];
                    }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    yAxisId="left"
                    dataKey="budgetBillion"
                    name="Approved Budget (₦B)"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={48}
                  >
                    {budgetSeries.map((entry) => (
                      <Cell
                        key={entry.year}
                        fill={entry.administration === 'Kefas Admin' ? '#047857' : '#94A3B8'}
                      />
                    ))}
                  </Bar>
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="capexPercent"
                    name="CapEx Share (%)"
                    stroke="#B45309"
                    strokeWidth={2.25}
                    dot={{ r: 4, fill: '#B45309' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}

            {effectiveChart === 'education' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={educationData} margin={{ top: 12, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="level"
                    tick={{ fill: '#334155', fontSize: 12, fontFamily: 'Public Sans' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k`}
                    tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      Number(value).toLocaleString(),
                      String(name),
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="baseline"
                    name="Pre-Policy Baseline (2023)"
                    fill="#94A3B8"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={56}
                  />
                  <Bar
                    dataKey="current"
                    name="Current Enrolment (Free Education)"
                    fill="#047857"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={56}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}

            {effectiveChart === 'sector-compare' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sectorCompareData}
                  layout="vertical"
                  margin={{ top: 8, right: 20, left: 12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#475569', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={165}
                    tick={{ fill: '#334155', fontSize: 11, fontFamily: 'Public Sans' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown, props: { payload?: { baselineDisplay?: string; currentDisplay?: string } }) => {
                      const label = String(name);
                      if (label === 'Pre-2023 Baseline') {
                        return [props.payload?.baselineDisplay ?? `${value}%`, label];
                      }
                      return [props.payload?.currentDisplay ?? `${value}%`, label];
                    }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="baselineNormalized"
                    name="Pre-2023 Baseline"
                    fill="#94A3B8"
                    radius={[0, 3, 3, 0]}
                    barSize={12}
                  />
                  <Bar
                    dataKey="currentNormalized"
                    name="Current Scale (2024–2026)"
                    fill="#047857"
                    radius={[0, 3, 3, 0]}
                    barSize={12}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between bg-slate-50/70 p-5 lg:col-span-4">
          {effectiveChart === 'igr' && (
            <div>
              <p className="text-xs font-medium text-slate-500">Economy &amp; Fiscal · Verified Highlight</p>
              <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900">
                +143.4% Two-Year IGR Turnaround
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Taraba moved from the lowest national IGR in 2023 (
                <span className="font-mono tabular-nums font-medium text-slate-900">₦10.87B</span>,
                NBS) to{' '}
                <span className="font-mono tabular-nums font-medium text-emerald-700">₦26.46B</span>{' '}
                in 2025 (+64.78% YoY, 11th fastest nationally per BudgIT &amp; TSIRS).
              </p>
              <dl className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">2022 Baseline (NBS)</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-800">₦10.24B</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">2023 Transition (NBS)</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-800">₦10.87B</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">2024 Reform Year</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-800">₦16.1B–17.46B</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">2025 Verified (BudgIT/TSIRS)</dt>
                  <dd className="font-mono tabular-nums font-semibold text-emerald-700">₦26.46B</dd>
                </div>
              </dl>
            </div>
          )}

          {effectiveChart === 'budget' && (
            <div>
              <p className="text-xs font-medium text-slate-500">Appropriations · Capital Pivot</p>
              <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900">
                70.4% Capital Expenditure Share in 2026
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Approved state appropriations scaled from{' '}
                <span className="font-mono tabular-nums font-medium text-slate-900">₦149.7B</span>{' '}
                (2022) to{' '}
                <span className="font-mono tabular-nums font-medium text-emerald-700">₦653.63B</span>{' '}
                (2026), shifting ₦460.4B toward physical infrastructure and Economic Affairs (31.9%).
              </p>
              <dl className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">2022 Approved Budget</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-800">₦149.70B</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">2024 First Full Kefas Budget</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-800">₦313.38B (64.1% CapEx)</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">2026 "Development We Can See"</dt>
                  <dd className="font-mono tabular-nums font-semibold text-emerald-700">₦653.63B (70.4% CapEx)</dd>
                </div>
              </dl>
            </div>
          )}

          {effectiveChart === 'education' && (
            <div>
              <p className="text-xs font-medium text-slate-500">Education · Free &amp; Compulsory Policy</p>
              <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900">
                +373,688 Additional Pupils &amp; Students
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Abolishing public school fees, absorbing WAEC/NECO fees, and building 60+ model schools lifted primary enrolment by{' '}
                <span className="font-mono tabular-nums font-medium text-emerald-700">37.9%</span>{' '}
                and secondary enrolment by{' '}
                <span className="font-mono tabular-nums font-medium text-emerald-700">84.5%</span>.
              </p>
              <dl className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Primary Baseline → Current</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-800">760.6k → 1.049M+</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Secondary Baseline → Current</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-800">100.9k → 186.2k</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Tracking &amp; Tertiary Relief</dt>
                  <dd className="font-mono tabular-nums font-semibold text-emerald-700">TESIS · 50% Nursing Cut</dd>
                </div>
              </dl>
            </div>
          )}

          {effectiveChart === 'sector-compare' && (
            <div>
              <p className="text-xs font-medium text-slate-500">
                Normalized Index · Pre-2023 vs. Current Scale
              </p>
              <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900">
                Operational Expansion Across LGAs
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Bars normalize each indicator to its peak observed scale (100%) so diverse units—850 tractors, 16-LGA Taraba Marshal coverage, and ₦148.26B supplementary security backing—compare cleanly side by side.
              </p>
              <p className="mt-3 text-xs text-slate-500">
                Hover any bar to inspect exact pre-2023 and current figures before exporting to PNG.
              </p>
            </div>
          )}

          <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-500">
            Updates live whenever you edit indicators in the scorecard ledger below.
          </div>
        </div>
      </div>
    </section>
  );
}
