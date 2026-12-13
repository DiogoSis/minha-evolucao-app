// Thin React hooks over storage + evolution. All reload automatically after any write (see ./events).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { isDemo } from '../runtime';
import {
  clearDemoData,
  deleteGoal as removeGoal,
  getConnections,
  getProfile,
  getSyncState,
  listGoals,
  listSamples,
  resetSyncState,
  sampleCounts,
  saveConnections,
  saveGoal as storeGoal,
  saveProfile,
  saveSamples,
  setSyncState,
  type SampleCount,
} from '../storage';
import { onDataChanged } from './events';
import { healthSource } from './healthSource';
import { PERMISSION_DENIED_MESSAGE, type Availability, type PermissionResult } from './source';
import { syncHealth, type SyncResult } from './sync';
import {
  comparePeriods,
  dailySeries,
  dailySummary,
  milestones,
  movingAverage,
  periodRange,
  slope,
  stepsWeightObservations,
  type DailyPoint,
  type DailySummary,
  type Milestone,
  type Observation,
  type Period,
  type PeriodComparison,
} from './evolution';
import { METRIC_DEVICE } from './view';
import {
  EMPTY_PROFILE,
  type Connections,
  type DataTopic,
  type DeviceKind,
  type Goal,
  type HealthSample,
  type MetricType,
  type Profile,
} from './types';

export type AsyncState<T> = { data: T; loading: boolean; error: string | null; reload: () => Promise<void> };

/** Loads `load()` now and again whenever one of `topics` changes. Keeps the previous data while reloading. */
function useLiveQuery<T>(load: () => Promise<T>, initial: T, topics: readonly DataTopic[], key: string): AsyncState<T> {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const generation = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++generation.current;
    setLoading(true);
    try {
      const value = await loadRef.current();
      if (mine === generation.current) {
        setData(value);
        setError(null);
      }
    } catch {
      if (mine === generation.current) setError('Não foi possível carregar seus dados. Tente novamente.');
    } finally {
      if (mine === generation.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void reload();
    const wanted = new Set(topics);
    const unsubscribe = onDataChanged(changed => {
      if ([...changed].some(t => wanted.has(t))) void reload();
    });
    return () => {
      unsubscribe();
      generation.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reload]);
  return { data, loading, error, reload };
}

const periodKey = (period: Period) =>
  typeof period === 'object' ? `${String(period.from)}|${String(period.to ?? '')}` : period;

/** Samples of one metric within a period ('7d' | '30d' | '90d' | '6m' | '1y' | 'all' | {from, to}), oldest first. */
export function useSamples(type: MetricType, period: Period = '30d'): AsyncState<HealthSample[]> {
  const key = `${type}|${periodKey(period)}`;
  return useLiveQuery(
    () => {
      const { from, to } = periodRange(period);
      // 'to' is "now" at load time; open-ended so later saves are included.
      return listSamples(type, from, typeof period === 'object' && period.to ? to : undefined);
    },
    [],
    [type],
    key,
  );
}

export type Trend = {
  points: DailyPoint[];
  average7d: DailyPoint[];
  slopePerWeek: number | null;
  slopePerMonth: number | null;
  week: PeriodComparison;
  month: PeriodComparison;
};

/** Daily series + 7-day moving average + slope + week/month comparisons for one metric. */
export function useTrend(type: MetricType, period: Period = '90d'): AsyncState<HealthSample[]> & { trend: Trend } {
  // Comparisons need up to 60 days even when the chart period is shorter.
  const wide = typeof period === 'string' && ['7d', '30d'].includes(period) ? '90d' : period;
  const state = useSamples(type, wide);
  const trend = useMemo<Trend>(() => {
    const now = new Date();
    const all = dailySeries(state.data);
    const { from } = periodRange(period, now);
    const fromKey = from ? from.toISOString() : '';
    const inPeriod = from ? dailySeries(state.data.filter(s => s.startAt >= fromKey)) : all;
    const average7d = movingAverage(all, 7).filter(p => inPeriod.some(q => q.date === p.date));
    return {
      points: inPeriod,
      average7d,
      slopePerWeek: slope(inPeriod, 7),
      slopePerMonth: slope(inPeriod, 30),
      week: comparePeriods(all, 'week', now),
      month: comparePeriods(all, 'month', now),
    };
  }, [state.data, periodKey(period)]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, trend };
}

/** Goals (all, or of one metric) plus save/delete. */
export function useGoals(
  type?: MetricType,
): AsyncState<Goal[]> & { saveGoal: (goal: Goal) => Promise<void>; deleteGoal: (id: string) => Promise<void> } {
  const state = useLiveQuery(() => listGoals(type), [], ['goals'], type ?? 'all');
  return { ...state, saveGoal: storeGoal, deleteGoal: removeGoal };
}

/** Which devices the user uses (null = never chosen → onboarding). */
export function useConnections(): AsyncState<Connections | null> & { save: (c: Connections) => Promise<void> } {
  const state = useLiveQuery(getConnections, null, ['settings'], 'connections');
  return { ...state, save: saveConnections };
}

/** Optional profile (height, birth date, sex); EMPTY_PROFILE until filled. */
export function useProfile(): AsyncState<Profile> & { save: (p: Profile) => Promise<void> } {
  const state = useLiveQuery(getProfile, EMPTY_PROFILE, ['settings'], 'profile');
  return { ...state, save: saveProfile };
}

/** "Hoje": last weight (with 7-day delta) and today's steps (partial) with the 7-day average. */
export function useDailySummary(): AsyncState<DailySummary | null> {
  return useLiveQuery(
    async () => {
      const from = new Date(Date.now() - 45 * 86_400_000);
      const [weight, steps] = await Promise.all([listSamples('weight', from), listSamples('steps', from)]);
      return dailySummary({ weight, steps }, new Date());
    },
    null,
    ['weight', 'steps'],
    'summary',
  );
}

/** Milestones (first weighing, streaks, goal steps) and steps × weight observations. */
export function useInsights(): AsyncState<{ milestones: Milestone[]; observations: Observation[] }> {
  return useLiveQuery(
    async () => {
      const [weight, steps, goals] = await Promise.all([
        listSamples('weight'),
        listSamples('steps', new Date(Date.now() - 180 * 86_400_000)),
        listGoals('weight'),
      ]);
      return { milestones: milestones(weight, goals), observations: stepsWeightObservations(weight, steps) };
    },
    { milestones: [], observations: [] },
    ['weight', 'steps', 'goals'],
    'insights',
  );
}

/** Sample counts per (type, source), newest record date and origin. Reloads after any data change. */
export function useSampleCounts(): AsyncState<SampleCount[]> {
  return useLiveQuery(sampleCounts, [], ['weight', 'steps', 'sync'], 'counts');
}

// ---- Sync (shared module state: one sync at a time for the whole app) -----

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';
export type SyncSnapshot = {
  status: SyncStatus;
  lastSyncedAt: string | null;
  imported: number | null;
  error: string | null;
  availability: Availability | null;
  granted: MetricType[] | null;
};

let snapshot: SyncSnapshot = {
  status: 'idle',
  lastSyncedAt: null,
  imported: null,
  error: null,
  availability: null,
  granted: null,
};
const syncListeners = new Set<() => void>();
const update = (patch: Partial<SyncSnapshot>) => {
  snapshot = { ...snapshot, ...patch };
  syncListeners.forEach(l => l());
};
let running: Promise<SyncResult> | null = null;
let primed = false,
  autoSynced = false;

async function prime() {
  if (primed) return;
  primed = true;
  try {
    const [lastSyncedAt, availability] = await Promise.all([getSyncState(healthSource.id), healthSource.available()]);
    const granted = availability.available ? await healthSource.grantedPermissions() : [];
    update({ lastSyncedAt, availability, granted });
  } catch {
    primed = false;
  }
}

const NO_CONNECTIONS: Connections = { scale: false, watch: false };
/** Re-sync when the app comes back to the foreground and the last sync is older than this. */
export const RESYNC_AFTER_MS = 15 * 60_000;
const NOT_CONNECTED_MESSAGE = 'Conecte o relógio em Ajustes › Conexões para sincronizar os passos.';

/** Watch connected (demo: any device, since the demo source also provides weight). */
const wantsSync = (c: Connections | null) => !!c && (isDemo ? c.scale || c.watch : c.watch);

/**
 * Runs one incremental sync (shared; concurrent calls get the same promise). Never throws.
 * Samples of a device the user has not connected are dropped (matters for demo weight).
 */
export function runSync(): Promise<SyncResult> {
  if (running) return running;
  update({ status: 'syncing', error: null });
  running = (async (): Promise<SyncResult> => {
    const connections = await getConnections().catch(() => null);
    if (!healthSource.metrics.some(m => connections?.[METRIC_DEVICE[m]]))
      return { imported: 0, error: NOT_CONNECTED_MESSAGE };
    const keep = (s: HealthSample) => !!connections?.[METRIC_DEVICE[s.type]];
    return syncHealth(healthSource, {
      getSyncState,
      setSyncState,
      saveSamples: samples => saveSamples(samples.filter(keep)),
    });
  })()
    .then(result => {
      update(
        result.error
          ? { status: 'error', error: result.error, imported: 0 }
          : { status: 'success', imported: result.imported, lastSyncedAt: result.syncedAt ?? snapshot.lastSyncedAt },
      );
      return result;
    })
    .finally(() => {
      running = null;
    });
  return running;
}

/** Asks for Health Connect read permissions; on success, syncs right away. */
export async function requestHealthPermissions(): Promise<PermissionResult & { error?: string }> {
  try {
    const result = await healthSource.requestPermissions();
    update({ granted: result.granted, error: result.granted.length ? null : PERMISSION_DENIED_MESSAGE });
    if (result.granted.length) void runSync();
    return result.granted.length ? result : { ...result, error: PERMISSION_DENIED_MESSAGE };
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'HealthSourceError'
        ? error.message
        : 'Não foi possível abrir as permissões do Health Connect. Tente de novo.';
    update({ error: message });
    return { granted: [], denied: [...healthSource.metrics], error: message };
  }
}

async function setConnection(kind: DeviceKind, on: boolean): Promise<void> {
  const current = (await getConnections()) ?? NO_CONNECTIONS;
  await saveConnections({ ...current, [kind]: on });
}

/** Demo: re-read the whole window so data of a newly connected device is backfilled. */
async function resyncDemo(): Promise<void> {
  if (running) await running;
  await resetSyncState('demo');
  update({ lastSyncedAt: null });
  await runSync();
}

/** Marks the watch as connected, then asks for Health Connect permissions (syncs once granted). */
export async function connectWatch(): Promise<void> {
  await setConnection('watch', true);
  if (isDemo) return resyncDemo();
  await prime();
  const granted = snapshot.availability?.available ? await healthSource.grantedPermissions().catch(() => []) : [];
  if (granted.length) {
    update({ granted });
    void runSync();
    return;
  }
  await requestHealthPermissions();
}

/** Marks the scale as connected (BLE pairing happens on the weigh screen). */
export async function connectScale(): Promise<void> {
  await setConnection('scale', true);
  if (isDemo) await resyncDemo();
}

/** Stops capture/sync for a device. Its data and the sync cursor stay. */
export function disconnect(kind: DeviceKind): Promise<void> {
  return setConnection(kind, false);
}

const isStale = () => !snapshot.lastSyncedAt || Date.now() - Date.parse(snapshot.lastSyncedAt) > RESYNC_AFTER_MS;

/** Auto-sync: once per launch, and again on return to the app when stale. Only with the watch connected. */
async function autoSync(onResume: boolean): Promise<void> {
  await prime();
  if (onResume && snapshot.availability?.available) {
    try {
      update({ granted: await healthSource.grantedPermissions() });
    } catch {
      /* keep previous */
    }
  }
  if (onResume ? !isStale() : autoSynced) return;
  if (!snapshot.availability?.available || !snapshot.granted?.length) return;
  if (!wantsSync(await getConnections().catch(() => null))) return;
  autoSynced = true;
  void runSync();
}

/**
 * Sync status and actions. `auto: true` syncs once per app launch and when the app returns to the
 * foreground after 15 min, only if the watch is connected (in Expo Go: any device, demo data).
 */
export function useSync(options: { auto?: boolean } = {}) {
  const state = useSyncExternalStore(
    listener => {
      syncListeners.add(listener);
      return () => {
        syncListeners.delete(listener);
      };
    },
    () => snapshot,
    () => snapshot,
  );
  useEffect(() => {
    void prime();
    if (!options.auto) return;
    void autoSync(false);
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active') void autoSync(true);
    });
    return () => subscription.remove();
  }, [options.auto]);
  return {
    ...state,
    isDemo,
    sourceName: healthSource.name,
    metrics: healthSource.metrics,
    sync: runSync,
    requestPermissions: requestHealthPermissions,
    openSettings: () => healthSource.openSettings(),
    clearDemoData,
    connectWatch,
    connectScale,
    disconnect,
  };
}
