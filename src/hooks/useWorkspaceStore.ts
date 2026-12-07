import { useCallback, useEffect, useState } from 'react';
import {
  INITIAL_BRIEFINGS,
  INITIAL_INDICATORS,
  INITIAL_TALKING_POINTS,
} from '../data/verifiedBaseline';
import type {
  MetricIndicator,
  TalkingPoint,
  WebResearchResult,
  WeeklyBriefing,
  WorkspaceState,
} from '../types/campaign';

const STORAGE_KEY = 'taraba_progress_desk_v1';

function loadInitialState(): WorkspaceState {
  if (typeof window === 'undefined') {
    return {
      indicators: INITIAL_INDICATORS,
      talkingPoints: INITIAL_TALKING_POINTS,
      briefings: INITIAL_BRIEFINGS,
      researchHistory: [],
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        indicators: INITIAL_INDICATORS,
        talkingPoints: INITIAL_TALKING_POINTS,
        briefings: INITIAL_BRIEFINGS,
        researchHistory: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    return {
      indicators:
        Array.isArray(parsed.indicators) && parsed.indicators.length > 0
          ? parsed.indicators
          : INITIAL_INDICATORS,
      talkingPoints:
        Array.isArray(parsed.talkingPoints) && parsed.talkingPoints.length > 0
          ? parsed.talkingPoints
          : INITIAL_TALKING_POINTS,
      briefings:
        Array.isArray(parsed.briefings) && parsed.briefings.length > 0
          ? parsed.briefings
          : INITIAL_BRIEFINGS,
      researchHistory: Array.isArray(parsed.researchHistory) ? parsed.researchHistory : [],
    };
  } catch {
    return {
      indicators: INITIAL_INDICATORS,
      talkingPoints: INITIAL_TALKING_POINTS,
      briefings: INITIAL_BRIEFINGS,
      researchHistory: [],
    };
  }
}

export function useWorkspaceStore() {
  const [state, setState] = useState<WorkspaceState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state]);

  const upsertIndicator = useCallback((indicator: MetricIndicator) => {
    setState((prev) => {
      const exists = prev.indicators.some((i) => i.id === indicator.id);
      return {
        ...prev,
        indicators: exists
          ? prev.indicators.map((i) => (i.id === indicator.id ? indicator : i))
          : [indicator, ...prev.indicators],
      };
    });
  }, []);

  const deleteIndicator = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      indicators: prev.indicators.filter((i) => i.id !== id),
    }));
  }, []);

  const upsertTalkingPoint = useCallback((point: TalkingPoint) => {
    setState((prev) => {
      const exists = prev.talkingPoints.some((p) => p.id === point.id);
      return {
        ...prev,
        talkingPoints: exists
          ? prev.talkingPoints.map((p) => (p.id === point.id ? point : p))
          : [point, ...prev.talkingPoints],
      };
    });
  }, []);

  const deleteTalkingPoint = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      talkingPoints: prev.talkingPoints.filter((p) => p.id !== id),
    }));
  }, []);

  const upsertBriefing = useCallback((briefing: WeeklyBriefing) => {
    setState((prev) => {
      const exists = prev.briefings.some((b) => b.id === briefing.id);
      return {
        ...prev,
        briefings: exists
          ? prev.briefings.map((b) => (b.id === briefing.id ? briefing : b))
          : [briefing, ...prev.briefings],
      };
    });
  }, []);

  const deleteBriefing = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      briefings: prev.briefings.filter((b) => b.id !== id),
    }));
  }, []);

  const addResearchResult = useCallback((result: WebResearchResult) => {
    setState((prev) => ({
      ...prev,
      researchHistory: [result, ...prev.researchHistory].slice(0, 12),
    }));
  }, []);

  const exportWorkspaceJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taraba-progress-desk-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importWorkspaceJson = useCallback((jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<WorkspaceState>;
      if (!Array.isArray(parsed.indicators) || !Array.isArray(parsed.talkingPoints)) {
        return { ok: false, message: 'Invalid workspace backup format.' };
      }
      setState({
        indicators: parsed.indicators,
        talkingPoints: parsed.talkingPoints,
        briefings: Array.isArray(parsed.briefings) ? parsed.briefings : INITIAL_BRIEFINGS,
        researchHistory: Array.isArray(parsed.researchHistory) ? parsed.researchHistory : [],
      });
      return { ok: true, message: 'Workspace backup restored.' };
    } catch {
      return { ok: false, message: 'Could not parse JSON file.' };
    }
  }, []);

  const resetToVerifiedBaseline = useCallback(() => {
    setState({
      indicators: INITIAL_INDICATORS,
      talkingPoints: INITIAL_TALKING_POINTS,
      briefings: INITIAL_BRIEFINGS,
      researchHistory: [],
    });
  }, []);

  return {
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
  };
}
