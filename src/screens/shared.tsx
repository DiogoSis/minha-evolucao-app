// Helpers shared by the screens: formatters, chart adapters, device texts and goal progress.
import { useMemo } from 'react';
import { GoalProgress } from '../components/GoalProgress';
import { useSamples } from '../hooks/useData';
import type { WatchState } from '../hooks/useDevices';
import { METRIC_LABELS, fmtValue } from '../format';
import type { ChartPoint } from '../components/LineChart';
import { goalProgress, goalReachedAt } from '../domain/goals';
import { completeDays, type DailyPoint, dailySeries } from '../domain/series';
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
