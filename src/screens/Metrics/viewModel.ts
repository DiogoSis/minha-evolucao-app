// Decisions of the Métricas screen. Pure (tested in Node).
import { missingFor } from '../../domain/body/index.ts';
import { dayKey } from '../../domain/dates.ts';
import type { WatchState } from '../../domain/devices.ts';
import {
  BODY_METRICS,
  type AnyMetric,
  type HealthSample,
  type MetricType,
  type Profile,
  type StepsData,
} from '../../domain/types.ts';
import { fmtWeekdayDate, originLabel } from '../../ui/format.ts';

/**
 * Chips: the stored series that are visible (both when nothing is connected yet) plus, with weight visible,
 * the derived ones the profile allows.
 */
export function metricChips(showWeight: boolean, showSteps: boolean, profile: Profile): AnyMetric[] {
  const stored: AnyMetric[] =
    showWeight || showSteps
      ? [...(showWeight ? ['weight' as const] : []), ...(showSteps ? ['steps' as const] : [])]
      : ['weight', 'steps'];
  return [...stored, ...(showWeight ? BODY_METRICS.filter(m => !missingFor(m, profile).length) : [])];
}

export type MetricEmpty = 'weigh_first' | 'scale_off' | 'watch_off' | 'no_permission' | 'no_steps';

/** Which empty state the chart card shows for a stored metric without data. */
export function metricEmpty(
  metric: MetricType,
  scaleConnected: boolean,
  watchConnected: boolean,
  watch: WatchState,
): MetricEmpty {
  if (metric === 'weight') return scaleConnected ? 'weigh_first' : 'scale_off';
  if (!watchConnected) return 'watch_off';
  return watch === 'no_permission' ? 'no_permission' : 'no_steps';
}

/** Sources whose records can be deleted here (watch data would come back on the next sync). */
export const isDeletable = (sample: HealthSample) => ['scale', 'manual', 'demo'].includes(sample.source);

/** When a history row happened: the day for steps ("hoje (parcial)"), date and time for weighings. */
export function historyWhen(metric: MetricType, sample: HealthSample, today: string): string {
  if (metric !== 'steps') return new Date(sample.startAt).toLocaleString('pt-BR');
  const day = dayKey(sample.startAt);
  return day === today ? 'hoje (parcial)' : fmtWeekdayDate(day);
}

/** Where a history row came from; steps list every app that contributed to the day. */
export function historyOrigin(metric: MetricType, sample: HealthSample): string {
  if (metric !== 'steps') return originLabel(sample.source, sample.origin);
  const origins = (sample.data as StepsData | undefined)?.origins ?? (sample.origin ? [sample.origin] : []);
  return origins.length
    ? [...new Set(origins.map(o => originLabel(sample.source, o)))].join(', ')
    : originLabel(sample.source, sample.origin);
}
