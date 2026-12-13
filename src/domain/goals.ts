// Goals: progress, projections, validation of the form. Pure (tested in Node).
import { addDays, dayKey, dayNumber } from './dates.ts';
import { slope, type DailyPoint } from './series.ts';
import type { Goal, GoalDirection, MetricType } from './types.ts';

export const GOAL_METRICS: readonly MetricType[] = ['weight', 'steps'];
export const DEFAULT_DIRECTION: Record<MetricType, GoalDirection> = { weight: 'down', steps: 'up' };
/** Accepted target range (steps per day). */
export const GOAL_RANGE: Record<MetricType, [number, number]> = { weight: [30, 300], steps: [1000, 50000] };

/** Tolerance used to decide that a 'keep' goal is met: 1% of target, minimum 0.5 unit. */
export const keepTolerance = (target: number) => Math.max(0.5, Math.abs(target) * 0.01);
/** Tolerance band shown on the card of a 'keep' goal. */
export const KEEP_BAND: Record<MetricType, number> = { weight: 1, steps: 500 };

/** +1 when the goal wants the value to grow, −1 when it wants it to fall. */
const goalSign = (direction: GoalDirection) => (direction === 'down' ? -1 : 1);

/** Value at the goal start: first point on/after the start day, else the last one before it. */
export function goalStartPoint(goal: Goal, sorted: readonly DailyPoint[]): DailyPoint | undefined {
  const startKey = dayKey(goal.startAt);
  return sorted.find(p => p.date >= startKey) ?? sorted.filter(p => p.date < startKey).at(-1);
}

export type GoalProgress = {
  start: number;
  current: number;
  target: number;
  /** 0–100 */ percent: number;
  achieved: boolean;
  remaining: number;
  /** Units per week over the last 28 days (negative = falling). */ ratePerWeek: number | null;
  /** 'YYYY-MM-DD' when the current pace reaches the target; null if achieved, flat, moving away or > 3 years. */
  projectedDate: string | null;
  /** Units per week needed to hit the deadline (when there is one). */ requiredPerWeek: number | null;
  onTrack: boolean | null;
};

const MAX_PROJECTION_DAYS = 3 * 365;

export function goalProgress(goal: Goal, points: readonly DailyPoint[], now: Date = new Date()): GoalProgress | null {
  if (!points.length) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const today = dayKey(now);
  const start = goalStartPoint(goal, sorted)!.value;
  const current = sorted.at(-1)!.value;
  const ratePerWeek = slope(
    sorted.filter(p => dayNumber(p.date) >= dayNumber(today) - 27),
    7,
  );
  const remaining = goal.target - current;
  const keep = goal.direction === 'keep';

  let percent: number, achieved: boolean;
  if (keep) {
    achieved = Math.abs(remaining) <= keepTolerance(goal.target);
    percent = achieved ? 100 : 0;
  } else {
    const sign = goalSign(goal.direction);
    const total = (goal.target - start) * sign,
      done = (current - start) * sign;
    achieved = remaining * sign <= 0;
    percent = achieved ? 100 : total <= 0 ? 0 : Math.max(0, Math.min(100, (done / total) * 100));
  }

  let projectedDate: string | null = null;
  if (!achieved && !keep && ratePerWeek && Math.sign(ratePerWeek) === Math.sign(remaining)) {
    const days = Math.ceil((remaining / ratePerWeek) * 7);
    if (days <= MAX_PROJECTION_DAYS) projectedDate = addDays(today, days);
  }

  let requiredPerWeek: number | null = null,
    onTrack: boolean | null = null;
  if (goal.deadline && !keep) {
    const weeksLeft = (dayNumber(dayKey(goal.deadline)) - dayNumber(today)) / 7;
    requiredPerWeek = weeksLeft > 0 ? remaining / weeksLeft : null;
    onTrack = achieved || (projectedDate != null && projectedDate <= dayKey(goal.deadline));
  }
  return {
    start,
    current,
    target: goal.target,
    percent,
    achieved,
    remaining,
    ratePerWeek,
    projectedDate,
    requiredPerWeek,
    onTrack,
  };
}

/** Percent (0–100+) of an up/down goal covered by `value`, starting from `start`. */
export function goalPercentAt(goal: Goal, start: number, value: number): number {
  const sign = goalSign(goal.direction);
  return (((value - start) * sign) / ((goal.target - start) * sign)) * 100;
}

/** First day (on or after the goal start) when an up/down goal's target was reached; null otherwise. */
export function goalReachedAt(goal: Goal, points: readonly DailyPoint[]): string | null {
  if (goal.direction === 'keep') return null;
  const start = dayKey(goal.startAt);
  const reached = (v: number) => (goal.direction === 'down' ? v <= goal.target : v >= goal.target);
  return points.find(p => p.date >= start && reached(p.value))?.date ?? null;
}

// ---- Form ----------------------------------------------------------------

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
  metric: MetricType,
  direction: GoalDirection,
  target: number | null,
  current: number | null,
  fmt: (v: number) => string,
): string | null {
  if (target == null || !Number.isFinite(target)) return 'Digite um número.';
  if (metric === 'steps' && !Number.isInteger(target)) return 'Digite um número inteiro de passos.';
  const [lo, hi] = GOAL_RANGE[metric];
  const bound = (v: number) => fmt(v).replace(/,00(?= )/, '');
  if (target < lo || target > hi) return `Use um valor entre ${bound(lo)} e ${bound(hi)}.`;
  if (current != null && direction === 'down' && target >= current)
    return `Para diminuir, o alvo precisa ser menor que o valor atual (${fmt(current)}).`;
  if (current != null && direction === 'up' && target <= current)
    return `Para aumentar, o alvo precisa ser maior que o valor atual (${fmt(current)}).`;
  return null;
}

/** startAt + N months (end of that day), as ISO. */
export function deadlineAfter(startAt: string, months: number): string {
  const d = new Date(startAt);
  return new Date(d.getFullYear(), d.getMonth() + months, d.getDate(), 23, 59).toISOString();
}
