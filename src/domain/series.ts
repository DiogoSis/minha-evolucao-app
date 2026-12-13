// Daily series over HealthSample[]: grouping, periods, averages and stats. Pure (tested in Node).
import { dayKey, dayNumber, weekKey } from './dates.ts';
import { mean, sum } from './math.ts';
import type { HealthSample, MetricType, UiPeriod } from './types.ts';

export type DailyPoint = { date: string; value: number };
export type Aggregation = 'mean' | 'last' | 'min' | 'max' | 'sum';
export type Period = '7d' | '30d' | '90d' | '6m' | '1y' | 'all' | { from: Date | string; to?: Date | string };

const PERIOD_DAYS = { '7d': 7, '30d': 30, '90d': 90, '6m': 182, '1y': 365 } as const;

/** Range for a period. `from` is local midnight N-1 days ago so "7d" covers 7 calendar days including today. */
export function periodRange(period: Period, now: Date = new Date()): { from?: Date; to: Date } {
  if (typeof period === 'object') return { from: new Date(period.from), to: period.to ? new Date(period.to) : now };
  if (period === 'all') return { to: now };
  const days = PERIOD_DAYS[period];
  return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)), to: now };
}

export const DEFAULT_AGGREGATION: Record<MetricType, Aggregation> = { weight: 'last', steps: 'sum' };

const byStart = (a: HealthSample, b: HealthSample) => a.startAt.localeCompare(b.startAt);
const byDate = (a: DailyPoint, b: DailyPoint) => a.date.localeCompare(b.date);

function aggregate(list: readonly HealthSample[], how: Aggregation): number {
  const values = list.map(s => s.value);
  switch (how) {
    case 'last':
      return [...list].sort(byStart).at(-1)!.value;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
    case 'sum':
      return sum(values);
    default:
      return mean(values)!;
  }
}

/** One point per local day (by startAt). Weight keeps the day's last weighing; steps add up. */
export function dailySeries(samples: readonly HealthSample[], how?: Aggregation): DailyPoint[] {
  const groups = new Map<string, HealthSample[]>();
  for (const s of samples) {
    const key = dayKey(s.startAt);
    const list = groups.get(key);
    if (list) list.push(s);
    else groups.set(key, [s]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({ date, value: aggregate(list, how ?? DEFAULT_AGGREGATION[list[0].type]) }));
}

/** Trailing moving average over `days` CALENDAR days (gaps are not filled). */
export function movingAverage(points: readonly DailyPoint[], days = 7): DailyPoint[] {
  const sorted = [...points].sort(byDate);
  return sorted.map((point, i) => {
    const limit = dayNumber(point.date) - (days - 1);
    const window: number[] = [];
    for (let j = i; j >= 0 && dayNumber(sorted[j].date) >= limit; j--) window.push(sorted[j].value);
    return { date: point.date, value: mean(window)! };
  });
}

/** Least-squares slope expressed per `perDays` days (7 → per week, 30 → per month). Null with < 2 distinct days. */
export function slope(points: readonly DailyPoint[], perDays = 7): number | null {
  if (points.length < 2) return null;
  const xs = points.map(p => dayNumber(p.date)),
    ys = points.map(p => p.value);
  const mx = mean(xs)!,
    my = mean(ys)!;
  let num = 0,
    den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? null : (num / den) * perDays;
}

/** Points whose day falls inside the UI period (local calendar days, today included). */
export function inPeriod(points: readonly DailyPoint[], period: UiPeriod, now: Date = new Date()): DailyPoint[] {
  const { from } = periodRange(period, now);
  if (!from) return [...points];
  const key = dayKey(from);
  return points.filter(p => p.date >= key);
}

/** Drops today's (still partial) point — for means, comparisons and goals of steps. */
export function completeDays(points: readonly DailyPoint[], now: Date = new Date()): DailyPoint[] {
  const today = dayKey(now);
  return points.filter(p => p.date < today);
}

export type Stats = { mean: number; min: number; max: number; first: number; last: number; count: number };
export function stats(points: readonly DailyPoint[]): Stats | null {
  if (!points.length) return null;
  const values = points.map(p => p.value);
  return {
    mean: mean(values)!,
    min: Math.min(...values),
    max: Math.max(...values),
    first: values[0],
    last: values.at(-1)!,
    count: values.length,
  };
}

/** Change between the first and last point of a series (e.g. the 7-day average inside a period). */
export const seriesChange = (points: readonly DailyPoint[]) =>
  points.length >= 2 ? points.at(-1)!.value - points[0].value : null;

/** Sum of the values of a series. */
export const seriesTotal = (points: readonly DailyPoint[]) => sum(points.map(p => p.value));

/** More than `limit` points → weekly means (Monday key). */
export function weeklyMeans(points: readonly DailyPoint[], limit = 45): { points: DailyPoint[]; weekly: boolean } {
  if (points.length <= limit) return { points: [...points], weekly: false };
  const weeks = new Map<string, number[]>();
  for (const p of points) {
    const k = weekKey(p.date);
    weeks.set(k, [...(weeks.get(k) ?? []), p.value]);
  }
  return {
    points: [...weeks.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, list]) => ({ date, value: mean(list)! })),
    weekly: true,
  };
}
