// Pure helpers that shape evolution.ts results for the screens (tested in Node). No React, no storage.
import {
  addDays,
  dailySeries,
  dayKey,
  dayNumber,
  periodRange,
  weekKey,
  type DailyPoint,
  type PeriodComparison,
} from './evolution.ts';
import type { BodyMetric, DeviceKind, Goal, MetricType } from './types.ts';
import { STABLE_THRESHOLD, type UiMetric, type UiPeriod } from '../format.ts';

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** Points whose day falls inside the UI period (local calendar days, today included). */
export function inPeriod(points: readonly DailyPoint[], period: UiPeriod, now: Date = new Date()): DailyPoint[] {
  const { from } = periodRange(period, now);
  if (!from) return [...points];
  const key = dayKey(from);
  return points.filter(p => p.date >= key);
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

/**
 * Mean of the current period vs. the previous one of the same length. 'all' compares the first 4 weeks
 * with data against the last 4 weeks (only when they do not overlap).
 */
export function comparePrevious(
  points: readonly DailyPoint[],
  period: UiPeriod,
  now: Date = new Date(),
): PeriodComparison {
  const today = dayNumber(dayKey(now));
  const between = (a: number, b: number) =>
    points
      .filter(p => {
        const n = dayNumber(p.date);
        return n >= a && n <= b;
      })
      .map(p => p.value);
  let current: number | null, previous: number | null;
  if (period === 'all') {
    if (!points.length) return { current: null, previous: null, delta: null, deltaPercent: null };
    const first = Math.min(...points.map(p => dayNumber(p.date)));
    current = mean(between(today - 27, today));
    previous = first + 27 < today - 27 ? mean(between(first, first + 27)) : null;
  } else {
    const len = { '7d': 7, '30d': 30, '90d': 90 }[period];
    current = mean(between(today - len + 1, today));
    previous = mean(between(today - 2 * len + 1, today - len));
  }
  const delta = current != null && previous != null ? current - previous : null;
  return { current, previous, delta, deltaPercent: delta != null && previous ? (delta / previous) * 100 : null };
}

export type Direction = 'toward' | 'away' | 'stable' | 'none';
/** Direction of a change relative to the goal. Without a goal (or for "manter") only "stable" vs. "none". */
export function trendDirection(
  metric: UiMetric | BodyMetric,
  delta: number | null,
  goal?: Pick<Goal, 'direction'> | null,
): Direction {
  if (delta == null) return 'none';
  if (Math.abs(delta) < STABLE_THRESHOLD[metric]) return 'stable';
  if (!goal || goal.direction === 'keep') return 'none';
  return (goal.direction === 'down') === delta < 0 ? 'toward' : 'away';
}

/** Change between the first and last point of a series (e.g. the 7-day average inside a period). */
export const seriesChange = (points: readonly DailyPoint[]) =>
  points.length >= 2 ? points.at(-1)!.value - points[0].value : null;

// ---- Steps / devices ------------------------------------------------------------

/** Drops today's (still partial) point — for means, comparisons and goals of steps. */
export function completeDays(points: readonly DailyPoint[], now: Date = new Date()): DailyPoint[] {
  const today = dayKey(now);
  return points.filter(p => p.date < today);
}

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

/** Which device feeds each metric. */
export const METRIC_DEVICE: Record<MetricType, DeviceKind> = { weight: 'scale', steps: 'watch' };

export type CardVisibility = 'active' | 'history' | 'hidden';
/** Connected → active; disconnected with saved data → history (marked "desconectado"); otherwise hidden. */
export const cardVisibility = (connected: boolean, hasData: boolean): CardVisibility =>
  connected ? 'active' : hasData ? 'history' : 'hidden';

// ---- Chart scales --------------------------------------------------------------

function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const f = raw / power;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power;
}

/** Y domain = data ± 10% (never forced to zero), with up to 3 round ticks inside it. */
export function lineScale(values: readonly number[]): { min: number; max: number; ticks: number[] } {
  let lo = Math.min(...values),
    hi = Math.max(...values);
  const pad = (hi - lo) * 0.1 || Math.max(Math.abs(hi) * 0.02, 1);
  lo -= pad;
  hi += pad;
  const step = niceStep((hi - lo) / 3);
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Number(t.toFixed(6)));
  while (ticks.length > 3) ticks.splice(1, 1); // keep first, (middle,) last
  return { min: lo, max: hi, ticks };
}

/** Zero-based scale for count bars (steps): round top ≥ max, ticks every round step (at most 4 including 0). */
export function countScale(max: number): { max: number; ticks: number[] } {
  const step = niceStep(Math.max(max, 1) / 3);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= top + 1e-9; t += step) ticks.push(Number(t.toFixed(6)));
  return { max: top, ticks };
}

// ---- Goals -----------------------------------------------------------------------

export type GoalMetric = MetricType;
export const GOAL_METRICS: readonly GoalMetric[] = ['weight', 'steps'];
export const DEFAULT_DIRECTION: Record<GoalMetric, Goal['direction']> = { weight: 'down', steps: 'up' };
/** Accepted target range (steps per day). */
export const GOAL_RANGE: Record<GoalMetric, [number, number]> = { weight: [30, 300], steps: [1000, 50000] };

/** "80,3" or "80.3" → 80.3; anything else → null. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  return Number(clean);
}

/** Whole count typed with or without thousands dots: "8000", "8.000" → 8000; anything else → null. */
export function parseCount(text: string): number | null {
  const clean = text.trim().replace(/[.\s]/g, '');
  return /^\d+$/.test(clean) ? Number(clean) : null;
}

/** Validation message for a goal target, or null when it is fine. `fmt` formats values of the metric. */
export function validateGoalTarget(
  metric: GoalMetric,
  direction: Goal['direction'],
  target: number | null,
  current: number | null,
  fmt: (v: number) => string,
): string | null {
  if (target == null || !Number.isFinite(target)) return 'Digite um número.';
  if (metric === 'steps' && !Number.isInteger(target)) return 'Digite um número inteiro de passos.';
  const [lo, hi] = GOAL_RANGE[metric];
  if (target < lo || target > hi)
    return `Use um valor entre ${fmt(lo).replace(/,00(?= )/, '')} e ${fmt(hi).replace(/,00(?= )/, '')}.`;
  if (current != null && direction === 'down' && target >= current)
    return `Para diminuir, o alvo precisa ser menor que o valor atual (${fmt(current)}).`;
  if (current != null && direction === 'up' && target <= current)
    return `Para aumentar, o alvo precisa ser maior que o valor atual (${fmt(current)}).`;
  return null;
}

/** startAt + N months, as ISO. */
export function deadlineAfter(startAt: string, months: number): string {
  const d = new Date(startAt);
  return new Date(d.getFullYear(), d.getMonth() + months, d.getDate(), 23, 59).toISOString();
}

/** Latest value minus the mean of the previous `days` days (for "vs. sua média"). */
export function deltaVsMean(points: readonly DailyPoint[], days = 30): number | null {
  if (points.length < 2) return null;
  const last = points.at(-1)!;
  const limit = addDays(last.date, -days);
  const base = points.filter(p => p.date < last.date && p.date >= limit).map(p => p.value);
  const m = mean(base);
  return m == null ? null : last.value - m;
}

/** Re-export so screens build daily series from one place. */
export { dailySeries };

/** First day (on or after the goal start) when an up/down goal's target was reached; null otherwise. */
export function goalReachedAt(goal: Goal, points: readonly DailyPoint[]): string | null {
  if (goal.direction === 'keep') return null;
  const start = dayKey(goal.startAt);
  return (
    points.find(p => p.date >= start && (goal.direction === 'down' ? p.value <= goal.target : p.value >= goal.target))
      ?.date ?? null
  );
}
