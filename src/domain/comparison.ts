// Period comparisons and the direction of a change. Pure (tested in Node).
import { dayKey, dayNumber } from './dates.ts';
import { mean } from './math.ts';
import type { DailyPoint } from './series.ts';
import type { AnyMetric, Goal, UiPeriod } from './types.ts';

export type PeriodComparison = {
  current: number | null;
  previous: number | null;
  delta: number | null;
  deltaPercent: number | null;
};

/** Mean of the points whose day number is in [from, to]. */
function windowMean(points: readonly DailyPoint[], from: number, to: number): number | null {
  return mean(
    points
      .filter(p => {
        const n = dayNumber(p.date);
        return n >= from && n <= to;
      })
      .map(p => p.value),
  );
}

const firstDay = (points: readonly DailyPoint[]) => Math.min(...points.map(p => dayNumber(p.date)));

function compare(current: number | null, previous: number | null): PeriodComparison {
  const delta = current != null && previous != null ? current - previous : null;
  return { current, previous, delta, deltaPercent: delta != null && previous ? (delta / previous) * 100 : null };
}

/** Last `days` days (today included) vs. the `days` days before them. */
function rolling(points: readonly DailyPoint[], days: number, today: number): PeriodComparison {
  return compare(windowMean(points, today - days + 1, today), windowMean(points, today - 2 * days + 1, today - days));
}

/**
 * Mean of the current window vs. the previous one. 'week' = last 7 days vs. the 7 before (rolling),
 * 'month' = last 30 vs. the 30 before, 'all' = latest 7 days vs. the first 7 days with data.
 */
export function comparePeriods(
  points: readonly DailyPoint[],
  period: 'week' | 'month' | 'all',
  now: Date = new Date(),
): PeriodComparison {
  const today = dayNumber(dayKey(now));
  if (period !== 'all') return rolling(points, period === 'week' ? 7 : 30, today);
  const current = windowMean(points, today - 6, today);
  if (!points.length) return compare(current, null);
  const first = firstDay(points);
  return compare(current, windowMean(points, first, first + 6));
}

const UI_PERIOD_DAYS = { '7d': 7, '30d': 30, '90d': 90 } as const;

/**
 * Mean of the current UI period vs. the previous one of the same length. 'all' compares the first 4 weeks
 * with data against the last 4 weeks (only when they do not overlap).
 */
export function comparePrevious(
  points: readonly DailyPoint[],
  period: UiPeriod,
  now: Date = new Date(),
): PeriodComparison {
  const today = dayNumber(dayKey(now));
  if (period !== 'all') return rolling(points, UI_PERIOD_DAYS[period], today);
  if (!points.length) return compare(null, null);
  const first = firstDay(points);
  const current = windowMean(points, today - 27, today);
  return compare(current, first + 27 < today - 27 ? windowMean(points, first, first + 27) : null);
}

/** |Δ| below this counts as "estável". */
export const STABLE_THRESHOLD: Record<AnyMetric, number> = {
  weight: 0.2,
  steps: 300,
  bmi: 0.1,
  bmr: 10,
  body_fat: 0.3,
  lean_mass: 0.2,
};

export type Direction = 'toward' | 'away' | 'stable' | 'none';
/** Direction of a change relative to the goal. Without a goal (or for "manter") only "stable" vs. "none". */
export function trendDirection(
  metric: AnyMetric,
  delta: number | null,
  goal?: Pick<Goal, 'direction'> | null,
): Direction {
  if (delta == null) return 'none';
  if (Math.abs(delta) < STABLE_THRESHOLD[metric]) return 'stable';
  if (!goal || goal.direction === 'keep') return 'none';
  return (goal.direction === 'down') === delta < 0 ? 'toward' : 'away';
}
