// Helpers shared by the screens: formatters, chart adapters, device visibility, watch (Health Connect) state and goal progress.
import { useMemo } from 'react';
import { GoalProgress } from '../components/GoalProgress';
import { useConnections, useSampleCounts, useSamples, useSync } from '../health/useHealth';
import { METRIC_LABELS, fmtValue } from '../format';
import { isDemo } from '../runtime';
import type { ChartPoint } from '../components/LineChart';
import { goalProgress, goalReachedAt } from '../domain/goals';
import { completeDays, type DailyPoint, dailySeries } from '../domain/series';
import { type CardVisibility, cardVisibility, METRIC_DEVICE } from '../domain/devices';
import type { BodyMetric, DeviceKind, Goal, MetricType } from '../domain/types';
import { toDate } from '../domain/dates';

/** Value formatter for charts and goals ("81,20 kg", "8.432 passos", "24,3"). */
export const formatterFor = (metric: MetricType | BodyMetric) => (v: number) => fmtValue(metric, v);
export const toChart = (points: readonly DailyPoint[]): ChartPoint[] =>
  points.map(p => ({ t: toDate(p.date).getTime(), v: p.value }));

/** Plain names for every stored type (for lists and exports). */
export const TYPE_LABELS: Record<MetricType, string> = { weight: 'Peso', steps: 'Passos' };
export const DEVICE_LABELS: Record<DeviceKind, string> = { scale: 'Balança', watch: 'Relógio' };
/** Shown on cards of a device that was disconnected but still has saved data. */
export const historyText = (device: DeviceKind) =>
  `${DEVICE_LABELS[device]} desconectad${device === 'scale' ? 'a' : 'o'} · histórico preservado`;

/**
 * Whether a metric's card shows: 'active' (device connected), 'history' (disconnected, data kept) or 'hidden'.
 * While the first reads are in progress a disconnected metric stays hidden, so cards don't flash.
 */
export function useVisibility(metric: MetricType): {
  visibility: CardVisibility;
  connected: boolean;
  hasData: boolean;
  loading: boolean;
} {
  const connections = useConnections();
  const counts = useSampleCounts();
  const connected = !!connections.data?.[METRIC_DEVICE[metric]];
  const hasData = counts.data.some(c => c.type === metric && c.count > 0);
  return {
    visibility: cardVisibility(connected, hasData),
    connected,
    hasData,
    loading: connections.loading || counts.loading,
  };
}

export type WatchState = 'ok' | 'unavailable' | 'no_permission' | 'no_data';
/** Whether the watch data can be expected: Health Connect available, permitted and already delivering. */
export function useWatchState(): WatchState {
  const sync = useSync();
  const counts = useSampleCounts();
  if (isDemo) return 'ok';
  if (sync.availability && !sync.availability.available) return 'unavailable';
  if (sync.granted && sync.granted.length === 0) return 'no_permission';
  if (!counts.loading && !counts.data.some(c => c.source === 'health_connect')) return 'no_data';
  return 'ok';
}

/** Card text for an empty watch metric, by state. */
export function watchEmptyText(state: WatchState, fallback: string): string {
  if (state === 'no_permission' || state === 'unavailable') return 'Permita o acesso ao Health Connect em Ajustes.';
  if (state === 'no_data')
    return 'Nenhum dado do relógio ainda. Confira se o app do relógio grava passos no Health Connect.';
  return fallback;
}

/** GoalProgress fed with every sample since the goal started (steps: only finished days). */
export function GoalProgressFor({ goal, onEdit }: { goal: Goal; onEdit?: () => void }) {
  const metric = goal.type as MetricType;
  const { data } = useSamples(goal.type, { from: goal.startAt });
  const points = useMemo(
    () => (goal.type === 'steps' ? completeDays(dailySeries(data)) : dailySeries(data)),
    [data, goal.type],
  );
  const progress = useMemo(() => goalProgress(goal, points), [goal, points]);
  if (!progress) return null;
  return (
    <GoalProgress
      goal={goal}
      metricLabel={METRIC_LABELS[metric]?.short ?? TYPE_LABELS[goal.type]}
      startValue={progress.start}
      currentValue={progress.current}
      percent={progress.percent}
      ratePerWeek={progress.ratePerWeek}
      projectedAt={progress.projectedDate}
      formatValue={formatterFor(metric)}
      onEdit={onEdit}
      achievedAt={progress.achieved ? goalReachedAt(goal, points) : null}
    />
  );
}
