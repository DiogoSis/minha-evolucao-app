// Composes the data hooks with the pure helpers of src/health/view.ts and body.ts for one metric.
import { useMemo } from 'react';
import { dailySeries, movingAverage, type DailyPoint, type Period } from '../health/evolution';
import { bodySeries } from '../health/body';
import { useSamples } from '../health/useHealth';
import { comparePrevious, completeDays, inPeriod, seriesChange, stats } from '../health/view';
import type { BodyMetric, MetricType, Profile } from '../health/types';
import type { UiPeriod } from '../format';

/** Enough history for the "previous period" comparison of each UI period. */
export const widePeriod = (period: UiPeriod): Period =>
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
