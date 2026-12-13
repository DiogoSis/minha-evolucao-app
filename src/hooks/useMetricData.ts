// One metric ready for the screens: daily series, 7-day average, stats and comparison (domain/series, comparison, body).
import { useMemo } from 'react';
import { useSamples } from './useData';
import {
  completeDays,
  type DailyPoint,
  dailySeries,
  inPeriod,
  movingAverage,
  type Period,
  seriesChange,
  stats,
} from '../domain/series';
import { bodySeries } from '../domain/body';
import { comparePrevious } from '../domain/comparison';
import type { BodyMetric, MetricType, Profile, UiPeriod } from '../domain/types';

/** Enough history for the "previous period" comparison of each UI period. */
const widePeriod = (period: UiPeriod): Period =>
  (({ '7d': '30d', '30d': '90d', '90d': '6m', all: 'all' }) as const)[period];

/**
 * One stored metric. `points` (chart) include today; for steps, today is partial, so `complete`, `stats`,
 * comparisons and averages use finished days only.
 */
export function useMetricData(metric: MetricType, period: UiPeriod, wide: Period = widePeriod(period)) {
  const main = useSamples(metric, wide);
  return useMemo(() => {
    const all = dailySeries(main.data);
    const finished = metric === 'steps' ? completeDays(all) : all;
    const points = inPeriod(all, period);
    const complete = inPeriod(finished, period);
    const dates = new Set(complete.map(p => p.date));
    const average7d = movingAverage(finished, 7).filter(p => dates.has(p.date));
    return {
      samples: main.data,
      all,
      finished,
      points,
      complete,
      average7d,
      stats: stats(complete),
      comparison: comparePrevious(finished, period),
      change: seriesChange(average7d),
      loading: main.loading,
      error: main.error,
      reload: main.reload,
    };
  }, [main.data, main.loading, main.error, main.reload, period, metric]);
}

export type MetricData = ReturnType<typeof useMetricData>;

/** A series derived from weight + profile (age taken at each weighing). Empty when the profile lacks a field. */
export function bodyData(
  weight: { all: readonly DailyPoint[]; finished: readonly DailyPoint[] },
  profile: Profile,
  metric: BodyMetric,
  period: UiPeriod,
) {
  const all = bodySeries(weight.all, profile, metric);
  const points = inPeriod(all, period);
  const dates = new Set(points.map(p => p.date));
  const average7d = inPeriod(bodySeries(movingAverage(weight.finished, 7), profile, metric), period).filter(p =>
    dates.has(p.date),
  );
  return {
    all,
    points,
    average7d,
    stats: stats(points),
    change: seriesChange(average7d),
    comparison: comparePrevious(all, period),
  };
}
