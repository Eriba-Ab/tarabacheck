import { useRef, useState, type ChangeEvent } from 'react';
import {
  BarChart3,
  CalendarClock,
  Download,
  Globe,
  Image as ImageIcon,
  Menu,
  MessageSquareText,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { SECTOR_MAP } from './data/verifiedBaseline';
import { useWorkspaceStore } from './hooks/useWorkspaceStore';
import { ScorecardView } from './components/ScorecardView';
import { TalkingPointsView } from './components/TalkingPointsView';
import { SocialCardStudio } from './components/SocialCardStudio';
import { WeeklyBriefingsView } from './components/WeeklyBriefingsView';
import { WebResearchView } from './components/WebResearchView';
import type { MetricIndicator, SectorKey, TalkingPoint, WorkspaceTab } from './types/campaign';

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  breadcrumb: string;
  icon: typeof BarChart3;
}> = [
  {
    id: 'scorecard',
    label: 'Civic Scorecard',
    breadcrumb: 'Civic Scorecard · Pre-2023 vs. Current',
    icon: BarChart3,
  },
  {
    id: 'talking-points',
    label: 'Talking Points & Scripts',
    breadcrumb: 'Talking Points · X, Facebook & WhatsApp',
    icon: MessageSquareText,
  },
  {
    id: 'card-studio',
    label: 'PNG Social Card Studio',
    breadcrumb: 'Social Card Studio · Export Graphics',
    icon: ImageIcon,
  },
  {
    id: 'weekly-briefings',
    label: 'Weekly Policy Briefings',
    breadcrumb: 'Weekly Policy Briefings · Archive & Publisher',
    icon: CalendarClock,
  },
  {
    id: 'web-research',
    label: 'Live Web Research',
    breadcrumb: 'Live Web Research · Grounded Citations',
    icon: Globe,
  },
];

export default function App() {
  const {
    state,
    upsertIndicator,
    deleteIndicator,
    upsertTalkingPoint,
    deleteTalkingPoint,
    upsertBriefing,
    deleteBriefing,
    addResearchResult,
    exportWorkspaceJson,
    importWorkspaceJson,
    resetToVerifiedBaseline,
  } = useWorkspaceStore();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('scorecard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cardStudioIndicatorId, setCardStudioIndicatorId] = useState<string | null>(null);
  const [selectedTalkingPointId, setSelectedTalkingPointId] = useState<string | null>(
    state.talkingPoints[0]?.id ?? null,
  );
  const [researchInitialSector, setResearchInitialSector] = useState<SectorKey | 'all'>('all');
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2800);
  }

  function handleOpenCardStudio(indicatorId: string) {
    setCardStudioIndicatorId(indicatorId);
    setActiveTab('card-studio');
  }

  function handleOpenTalkingPointForIndicator(indicator: MetricIndicator) {
    const existing = state.talkingPoints.find((tp) => tp.evidenceMetricId === indicator.id);
    if (existing) {
      setSelectedTalkingPointId(existing.id);
      setActiveTab('talking-points');
      return;
    }

    const drafted: TalkingPoint = {
      id: `tp-${Date.now()}`,
      sector: indicator.sector,
      headline: `${indicator.title}: ${indicator.baselineDisplay} to ${indicator.currentDisplay}`,
      claimSummary: `${indicator.title} moved from ${indicator.baselineDisplay} (${indicator.baselineYear}) to ${indicator.currentDisplay} (${indicator.currentYear}) — ${indicator.deltaLabel}.`,
      evidenceMetricId: indicator.id,
      pre2023Context: `Pre-2023 baseline stood at ${indicator.baselineDisplay} (${indicator.baselineYear}).`,
      currentProgress: `Current verified figure is ${indicator.currentDisplay} (${indicator.currentYear}), reflecting ${indicator.deltaLabel}.`,
      spokespersonNote: indicator.contextNote || 'Cite the verified source directly during press briefings.',
      sourceCitation: indicator.sourceName,
      scripts: {
        xThread: `1/3 ${indicator.title} in Taraba State: ${indicator.baselineDisplay} (${indicator.baselineYear}) → ${indicator.currentDisplay} (${indicator.currentYear}) under Governor Dr. Agbu Kefas. #TarabaState\n\n2/3 Measured change: ${indicator.deltaLabel}. ${indicator.contextNote}\n\n3/3 Verified Source: ${indicator.sourceName}. #MovingForward`,
        facebook: `${indicator.title.toUpperCase()} — VERIFIED COMPARISON\n\n• Pre-2023 (${indicator.baselineYear}): ${indicator.baselineDisplay}\n• Current (${indicator.currentYear}): ${indicator.currentDisplay}\n• Change: ${indicator.deltaLabel}\n\n${indicator.contextNote}\n\nSource: ${indicator.sourceName}.`,
        whatsapp: `*TARABA ${SECTOR_MAP[indicator.sector].shortLabel.toUpperCase()} FACT CHECK*\n\n*${indicator.title}*\n• Before (${indicator.baselineYear}): ${indicator.baselineDisplay}\n• Now (${indicator.currentYear}): *${indicator.currentDisplay}* (${indicator.deltaLabel})\n\n_Source: ${indicator.sourceName}_`,
      },
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    upsertTalkingPoint(drafted);
    setSelectedTalkingPointId(drafted.id);
    setActiveTab('talking-points');
    notify('Created a linked talking point from indicator.');
  }

  function handleOpenWebResearch(sector: SectorKey | 'all') {
    setResearchInitialSector(sector);
    setActiveTab('web-research');
  }

  function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = importWorkspaceJson(text);
      notify(result.message);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-50">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
          <span className="font-display text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Taraba Progress Desk
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
            className="rounded p-1 text-slate-500 hover:bg-slate-200 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-200 px-5 py-3.5">
          <p className="text-xs font-semibold text-slate-800">Gov. Dr. Agbu Kefas Media Desk</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Internal Communications · Taraba State
          </p>
        </div>

        <nav className="space-y-0.5 p-3" aria-label="Workspace sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mx-3 mt-4 border-t border-slate-200 pt-4">
          <p className="px-2 text-[11px] font-medium text-slate-500">Workspace Ledger</p>
          <dl className="mt-2 space-y-1.5 px-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">Indicators</dt>
              <dd className="font-mono font-medium text-slate-900 tabular-nums">
                {state.indicators.length}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Talking Points</dt>
              <dd className="font-mono font-medium text-slate-900 tabular-nums">
                {state.talkingPoints.length}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Weekly Briefs</dt>
              <dd className="font-mono font-medium text-slate-900 tabular-nums">
                {state.briefings.length}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Data Backup Controls */}
      <div className="space-y-1.5 border-t border-slate-200 p-3">
        <button
          type="button"
          onClick={() => {
            exportWorkspaceJson();
            notify('Exported workspace backup JSON.');
          }}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          Export Data Backup
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
        >
          <Upload className="h-3.5 w-3.5 shrink-0" />
          Import Backup JSON
        </button>
        <button
          type="button"
          onClick={() => {
            resetToVerifiedBaseline();
            notify('Restored verified baseline statistics.');
          }}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          Reset Baseline
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          onChange={handleImportFile}
          className="hidden"
        />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-white text-slate-900">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 border-r border-slate-200 bg-slate-50 shadow-xl">
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="Close drawer backdrop"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-slate-900/30"
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Contextual Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-display text-sm font-semibold text-slate-900">
              {currentNav.breadcrumb}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => handleOpenWebResearch('all')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800"
            >
              <Globe className="h-3.5 w-3.5" />
              Scan Web
            </button>
          </div>
        </header>

        {/* Active Workspace Viewport */}
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 lg:px-8">
          {activeTab === 'scorecard' && (
            <ScorecardView
              indicators={state.indicators}
              onSaveIndicator={(ind) => {
                upsertIndicator(ind);
                notify('Indicator saved to scorecard.');
              }}
              onDeleteIndicator={(id) => {
                deleteIndicator(id);
                notify('Indicator removed from scorecard.');
              }}
              onOpenCardStudio={handleOpenCardStudio}
              onOpenTalkingPointForIndicator={handleOpenTalkingPointForIndicator}
              onOpenWebResearch={handleOpenWebResearch}
            />
          )}

          {activeTab === 'talking-points' && (
            <TalkingPointsView
              talkingPoints={state.talkingPoints}
              indicators={state.indicators}
              selectedPointId={selectedTalkingPointId}
              onSelectPoint={setSelectedTalkingPointId}
              onSavePoint={upsertTalkingPoint}
              onDeletePoint={(id) => {
                deleteTalkingPoint(id);
                notify('Talking point removed.');
              }}
              onOpenCardStudio={handleOpenCardStudio}
              onNotify={notify}
            />
          )}

          {activeTab === 'card-studio' && (
            <SocialCardStudio
              indicators={state.indicators}
              initialIndicatorId={cardStudioIndicatorId}
              onNotify={notify}
            />
          )}

          {activeTab === 'weekly-briefings' && (
            <WeeklyBriefingsView
              briefings={state.briefings}
              onSaveBriefing={upsertBriefing}
              onDeleteBriefing={(id) => {
                deleteBriefing(id);
                notify('Weekly briefing removed.');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'web-research' && (
            <WebResearchView
              initialSector={researchInitialSector}
              researchHistory={state.researchHistory}
              onSaveResult={addResearchResult}
              onAdoptIndicator={upsertIndicator}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed right-5 bottom-5 z-50 border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
