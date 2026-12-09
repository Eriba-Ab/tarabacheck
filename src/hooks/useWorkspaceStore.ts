import { useCallback, useEffect, useRef, useState } from 'react';
import { WorkspaceStateSchema } from '../../shared/schemas';
import {
  INITIAL_BRIEFINGS,
  INITIAL_INDICATORS,
  INITIAL_TALKING_POINTS,
} from '../data/verifiedBaseline';
import { apiFetch } from '../lib/api';
import type {
  MetricIndicator,
  TalkingPoint,
  WebResearchResult,
  WeeklyBriefing,
  WorkspaceState,
} from '../types/campaign';

const EMPTY_BASELINE: WorkspaceState = {
  indicators: INITIAL_INDICATORS,
  talkingPoints: INITIAL_TALKING_POINTS,
  briefings: INITIAL_BRIEFINGS,
  researchHistory: [],
};

export function useWorkspaceStore(enabled: boolean) {
  const [state, setState] = useState<WorkspaceState>(EMPTY_BASELINE);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const stateRef = useRef<WorkspaceState>(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const reloadWorkspace = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    setSyncError(null);
    try {
      const serverState = await apiFetch<WorkspaceState>('/api/workspace');
      setState(serverState);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Unable to load workspace from server.');
    } finally {
      setIsLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void reloadWorkspace();
  }, [reloadWorkspace]);

  const upsertIndicator = useCallback(async (indicator: MetricIndicator): Promise<boolean> => {
    const previous = stateRef.current;
    setSyncError(null);
    setState((prev) => {
      const exists = prev.indicators.some((i) => i.id === indicator.id);
      return {
        ...prev,
        indicators: exists
          ? prev.indicators.map((i) => (i.id === indicator.id ? indicator : i))
          : [indicator, ...prev.indicators],
      };
    });

    try {
      const saved = await apiFetch<MetricIndicator>(
        `/api/workspace/indicators/${encodeURIComponent(indicator.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(indicator),
        },
      );
      setState((prev) => ({
        ...prev,
        indicators: prev.indicators.map((i) => (i.id === saved.id ? saved : i)),
      }));
      return true;
    } catch (err) {
      setState(previous);
      setSyncError(err instanceof Error ? err.message : 'Failed to save indicator.');
      return false;
    }
  }, []);

  const deleteIndicator = useCallback(async (id: string): Promise<boolean> => {
    const previous = stateRef.current;
    setSyncError(null);
    setState((prev) => ({
      ...prev,
      indicators: prev.indicators.filter((i) => i.id !== id),
    }));

    try {
      await apiFetch(`/api/workspace/indicators/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return true;
    } catch (err) {
      setState(previous);
      setSyncError(err instanceof Error ? err.message : 'Failed to delete indicator.');
      return false;
    }
  }, []);

  const upsertTalkingPoint = useCallback(async (point: TalkingPoint): Promise<boolean> => {
    const previous = stateRef.current;
    setSyncError(null);
    setState((prev) => {
      const exists = prev.talkingPoints.some((p) => p.id === point.id);
      return {
        ...prev,
        talkingPoints: exists
          ? prev.talkingPoints.map((p) => (p.id === point.id ? point : p))
          : [point, ...prev.talkingPoints],
      };
    });

    try {
      const saved = await apiFetch<TalkingPoint>(
        `/api/workspace/talking-points/${encodeURIComponent(point.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(point),
        },
      );
      setState((prev) => ({
        ...prev,
        talkingPoints: prev.talkingPoints.map((p) => (p.id === saved.id ? saved : p)),
      }));
      return true;
    } catch (err) {
      setState(previous);
      setSyncError(err instanceof Error ? err.message : 'Failed to save talking point.');
      return false;
    }
  }, []);

  const deleteTalkingPoint = useCallback(async (id: string): Promise<boolean> => {
    const previous = stateRef.current;
    setSyncError(null);
    setState((prev) => ({
      ...prev,
      talkingPoints: prev.talkingPoints.filter((p) => p.id !== id),
    }));

    try {
      await apiFetch(`/api/workspace/talking-points/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return true;
    } catch (err) {
      setState(previous);
      setSyncError(err instanceof Error ? err.message : 'Failed to delete talking point.');
      return false;
    }
  }, []);

  const upsertBriefing = useCallback(async (briefing: WeeklyBriefing): Promise<boolean> => {
    const previous = stateRef.current;
    setSyncError(null);
    setState((prev) => {
      const exists = prev.briefings.some((b) => b.id === briefing.id);
      return {
        ...prev,
        briefings: exists
          ? prev.briefings.map((b) => (b.id === briefing.id ? briefing : b))
          : [briefing, ...prev.briefings],
      };
    });

    try {
      const saved = await apiFetch<WeeklyBriefing>(
        `/api/workspace/briefings/${encodeURIComponent(briefing.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(briefing),
        },
      );
      setState((prev) => ({
        ...prev,
        briefings: prev.briefings.map((b) => (b.id === saved.id ? saved : b)),
      }));
      return true;
    } catch (err) {
      setState(previous);
      setSyncError(err instanceof Error ? err.message : 'Failed to save briefing.');
      return false;
    }
  }, []);

  const deleteBriefing = useCallback(async (id: string): Promise<boolean> => {
    const previous = stateRef.current;
    setSyncError(null);
    setState((prev) => ({
      ...prev,
      briefings: prev.briefings.filter((b) => b.id !== id),
    }));

    try {
      await apiFetch(`/api/workspace/briefings/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return true;
    } catch (err) {
      setState(previous);
      setSyncError(err instanceof Error ? err.message : 'Failed to delete briefing.');
      return false;
    }
  }, []);

  const addResearchResult = useCallback((result: WebResearchResult) => {
    setState((prev) => ({
      ...prev,
      researchHistory: [result, ...prev.researchHistory.filter((r) => r.id !== result.id)].slice(
        0,
        25,
      ),
    }));
  }, []);

  const exportWorkspaceJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(stateRef.current, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taraba-progress-desk-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const importWorkspaceJson = useCallback(
    async (jsonText: string): Promise<{ ok: boolean; message: string }> => {
      try {
        const raw = JSON.parse(jsonText) as unknown;
        const parsed = WorkspaceStateSchema.safeParse(raw);
        if (!parsed.success) {
          return {
            ok: false,
            message: 'Backup JSON failed schema validation (invalid sectors, URLs, or fields).',
          };
        }
        const res = await apiFetch<{ ok: boolean; state: WorkspaceState }>('/api/workspace/import', {
          method: 'POST',
          body: JSON.stringify(parsed.data),
        });
        setState(res.state);
        setSyncError(null);
        return { ok: true, message: 'Workspace backup validated and restored.' };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Could not parse or restore JSON backup.',
        };
      }
    },
    [],
  );

  const resetToVerifiedBaseline = useCallback(async (): Promise<boolean> => {
    setSyncError(null);
    try {
      const res = await apiFetch<{ ok: boolean; state: WorkspaceState }>('/api/workspace/reset', {
        method: 'POST',
      });
      setState(res.state);
      return true;
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to reset baseline.');
      return false;
    }
  }, []);

  return {
    state,
    isLoading,
    syncError,
    reloadWorkspace,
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
