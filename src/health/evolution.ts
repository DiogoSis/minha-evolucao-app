// Evolution engine: pure functions over HealthSample[]. Days are LOCAL calendar days ('YYYY-MM-DD').
import type { Goal, HealthSample, MetricType } from './types.ts';

export type DailyPoint = { date: string; value: number };
export type Aggregation = 'mean' | 'last' | 'min' | 'max' | 'sum';
export type Period = '7d' | '30d' | '90d' | '6m' | '1y' | 'all' | { from: Date | string; to?: Date | string };

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day of an instant. */
export function dayKey(value: Date | string | number): string {
  const d = value instanceof Date ? value : new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** Day number (days since epoch) of a 'YYYY-MM-DD' key — for arithmetic only. */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
export function addDays(key: string, days: number): string {
  const d = new Date((dayNumber(key) + days) * DAY);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** Range for a UI period. `from` is local midnight N-1 days ago so "7d" covers 7 calendar days including today. */
export function periodRange(period: Period, now: Date = new Date()): { from?: Date; to: Date } {
  if (typeof period === 'object') return { from: new Date(period.from), to: period.to ? new Date(period.to) : now };
  if (period === 'all') return { to: now };
  const days = { '7d': 7, '30d': 30, '90d': 90, '6m': 182, '1y': 365 }[period];
  return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)), to: now };
}

export const DEFAULT_AGGREGATION: Record<MetricType, Aggregation> = { weight: 'last', steps: 'sum' };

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
    .map(([date, list]) => {
      const mode = how ?? DEFAULT_AGGREGATION[list[0].type];
      const values = list.map(s => s.value);
      let value: number;
      switch (mode) {
        case 'last':
          value = [...list].sort((a, b) => a.startAt.localeCompare(b.startAt)).at(-1)!.value;
          break;
        case 'min':
          value = Math.min(...values);
          break;
        case 'max':
          value = Math.max(...values);
          break;
        case 'sum':
          value = values.reduce((a, b) => a + b, 0);
          break;
        default:
          value = mean(values)!;
      }
      return { date, value };
    });
}

/** Trailing moving average over `days` CALENDAR days (gaps are not filled). */
export function movingAverage(points: readonly DailyPoint[], days = 7): DailyPoint[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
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

export type PeriodComparison = {
  current: number | null;
  previous: number | null;
  delta: number | null;
  deltaPercent: number | null;
};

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
  const between = (a: number, b: number) =>
    points
      .filter(p => {
        const n = dayNumber(p.date);
        return n >= a && n <= b;
      })
      .map(p => p.value);
  let current: number | null, previous: number | null;
  if (period === 'all') {
    current = mean(between(today - 6, today));
    if (!points.length) previous = null;
    else {
      const first = Math.min(...points.map(p => dayNumber(p.date)));
      previous = mean(between(first, first + 6));
    }
  } else {
    const len = period === 'week' ? 7 : 30;
    current = mean(between(today - len + 1, today));
    previous = mean(between(today - 2 * len + 1, today - len));
  }
  const delta = current != null && previous != null ? current - previous : null;
  return { current, previous, delta, deltaPercent: delta != null && previous ? (delta / previous) * 100 : null };
}

// ---- Goals ---------------------------------------------------------------

export type GoalProgress = {
  start: number;
  current: number;
  target: number;
  /** 0–100 */ percent: number;
  achieved: boolean;
  remaining: number;
  /** Units per week over the last 28 days (negative = falling). */ ratePerWeek: number | null;
  /** 'YYYY-MM-DD' when the current pace reaches the target; null if achieved, flat, moving away or > 3 years. */ projectedDate:
    string | null;
  /** Units per week needed to hit the deadline (when there is one). */ requiredPerWeek: number | null;
  onTrack: boolean | null;
};

/** Tolerance used for 'keep' goals: 1% of target, minimum 0.5 unit. */
export const keepTolerance = (target: number) => Math.max(0.5, Math.abs(target) * 0.01);

export function goalProgress(goal: Goal, points: readonly DailyPoint[], now: Date = new Date()): GoalProgress | null {
  if (!points.length) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const startKey = dayKey(goal.startAt);
  const start = (sorted.find(p => p.date >= startKey) ?? sorted.filter(p => p.date < startKey).at(-1))!.value;
  const current = sorted.at(-1)!.value;
  const recent = sorted.filter(p => dayNumber(p.date) >= dayNumber(dayKey(now)) - 27);
  const ratePerWeek = slope(recent, 7);
  const remaining = goal.target - current;
  let percent: number, achieved: boolean;
  if (goal.direction === 'keep') {
    achieved = Math.abs(remaining) <= keepTolerance(goal.target);
    percent = achieved ? 100 : 0;
  } else {
    const sign = goal.direction === 'down' ? -1 : 1;
    const total = (goal.target - start) * sign,
      done = (current - start) * sign;
    achieved = remaining * sign <= 0;
    percent = achieved ? 100 : total <= 0 ? 0 : Math.max(0, Math.min(100, (done / total) * 100));
  }
  let projectedDate: string | null = null;
  if (!achieved && goal.direction !== 'keep' && ratePerWeek && Math.sign(ratePerWeek) === Math.sign(remaining)) {
    const days = Math.ceil((remaining / ratePerWeek) * 7);
    if (days <= 3 * 365) projectedDate = addDays(dayKey(now), days);
  }
  let requiredPerWeek: number | null = null,
    onTrack: boolean | null = null;
  if (goal.deadline && goal.direction !== 'keep') {
    const weeksLeft = (dayNumber(dayKey(goal.deadline)) - dayNumber(dayKey(now))) / 7;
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

// ---- Daily summary --------------------------------------------------------

export type DailySummary = {
  date: string;
  weight: { value: number; at: string; deltaFrom7DaysAgo: number | null } | null;
  /** today = partial count so far; average7d = mean of the 7 previous complete days that have data. null when there are no steps at all. */
  steps: { today: number | null; average7d: number | null; updatedAt: string | null } | null;
};

const latest = (list: readonly HealthSample[] | undefined) =>
  list?.length ? [...list].sort((a, b) => a.startAt.localeCompare(b.startAt)).at(-1)! : undefined;

/** "Today" card: last weight (+ change vs ~7 days earlier) and today's steps vs the previous 7 complete days. */
export function dailySummary(
  input: Partial<Record<MetricType, readonly HealthSample[]>>,
  now: Date = new Date(),
): DailySummary {
  const w = latest(input.weight);
  let delta: number | null = null;
  if (w) {
    const limit = Date.parse(w.startAt) - 7 * DAY;
    const before = (input.weight ?? [])
      .filter(s => Date.parse(s.startAt) <= limit)
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
      .at(-1);
    if (before) delta = Math.round((w.value - before.value) * 100) / 100;
  }
  let steps: DailySummary['steps'] = null;
  if (input.steps?.length) {
    const today = dayKey(now),
      first = addDays(today, -7);
    const points = dailySeries(input.steps, 'sum');
    const todaySamples = input.steps.filter(s => dayKey(s.startAt) === today);
    const last = [...(todaySamples.length ? todaySamples : input.steps)]
      .sort((a, b) => a.endAt.localeCompare(b.endAt))
      .at(-1)!;
    const average = mean(points.filter(p => p.date >= first && p.date < today).map(p => p.value));
    steps = {
      today: points.find(p => p.date === today)?.value ?? null,
      average7d: average == null ? null : Math.round(average),
      updatedAt: last.endAt,
    };
  }
  return { date: dayKey(now), weight: w ? { value: w.value, at: w.startAt, deltaFrom7DaysAgo: delta } : null, steps };
}

// ---- Observations (association, never causation) ---------------------------

export type Observation = { id: string; text: string };

const fmt = (n: number, digits = 1) => n.toFixed(digits).replace('.', ',').replace('-', '−');
const fmtSigned = (n: number, digits = 1) => (n > 0 ? '+' : '') + fmt(n, digits);
const fmtCount = (n: number) => Math.round(n).toLocaleString('pt-BR');
/** Monday of the local week, as a day key. */
export const weekKey = (date: string) => addDays(date, -((new Date(dayNumber(date) * DAY).getUTCDay() + 6) % 7));

/**
 * Weekly association between daily steps and weight trend. Needs ≥ 2 weeks in each group.
 * Weekly weight change = last − first daily weight of the week (≥ 2 weighings); weekly steps = mean of ≥ 3
 * complete days (today, still partial, is ignored).
 */
export function stepsWeightObservations(
  weight: readonly HealthSample[],
  steps: readonly HealthSample[],
  threshold = 8000,
  now: Date = new Date(),
): Observation[] {
  const weeks = new Map<string, { w: DailyPoint[]; s: number[] }>();
  const get = (k: string) => weeks.get(k) ?? (weeks.set(k, { w: [], s: [] }), weeks.get(k)!);
  const today = dayKey(now);
  for (const p of dailySeries(weight, 'last')) get(weekKey(p.date)).w.push(p);
  for (const p of dailySeries(steps, 'sum')) if (p.date < today) get(weekKey(p.date)).s.push(p.value);
  const rows = [...weeks.values()]
    .filter(x => x.w.length >= 2 && x.s.length >= 3)
    .map(x => ({ change: x.w.at(-1)!.value - x.w[0].value, steps: mean(x.s)! }));
  const out: Observation[] = [];
  const more = rows.filter(r => r.steps >= threshold),
    less = rows.filter(r => r.steps < threshold);
  if (more.length >= 2 && less.length >= 2) {
    out.push({
      id: 'steps-threshold',
      text:
        `Nas semanas com média de ${fmtCount(threshold)} passos por dia ou mais, seu peso variou em média ${fmtSigned(mean(more.map(r => r.change))!)} kg; ` +
        `nas outras, ${fmtSigned(mean(less.map(r => r.change))!)} kg. É uma associação nos seus dados, não uma relação de causa.`,
    });
  }
  const down = rows.filter(r => r.change < 0),
    up = rows.filter(r => r.change > 0);
  if (down.length >= 2 && up.length >= 2) {
    out.push({
      id: 'weight-direction',
      text:
        `Nas semanas em que o peso caiu, você deu em média ${fmtCount(mean(down.map(r => r.steps))!)} passos por dia; ` +
        `nas semanas em que subiu, ${fmtCount(mean(up.map(r => r.steps))!)}.`,
    });
  }
  return out;
}

// ---- Milestones -----------------------------------------------------------

export type Milestone = {
  id: string;
  kind: 'first_weigh_in' | 'streak' | 'best_streak' | 'goal_partial' | 'goal_reached';
  title: string;
  date: string;
  value?: number;
};

/** Consecutive days with ≥ 1 weighing. `current` counts back from today (or yesterday, if not weighed yet today). */
export function weighInStreak(
  weight: readonly HealthSample[],
  now: Date = new Date(),
): { current: number; best: number; bestEnd: string | null } {
  const days = [...new Set(weight.map(s => dayNumber(dayKey(s.startAt))))].sort((a, b) => a - b);
  let best = 0,
    run = 0,
    bestEndNum: number | null = null;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    if (run >= best) {
      best = run;
      bestEndNum = days[i];
    }
  }
  const set = new Set(days),
    today = dayNumber(dayKey(now));
  let cursor = set.has(today) ? today : today - 1,
    current = 0;
  while (set.has(cursor)) {
    current++;
    cursor--;
  }
  return { current, best, bestEnd: bestEndNum == null ? null : addDays('1970-01-01', bestEndNum) };
}

const GOAL_STEPS = [25, 50, 75, 100];

/** First weighing, streaks (≥ 3 days) and 25/50/75/100% of each down/up goal. Newest first. */
export function milestones(
  weight: readonly HealthSample[],
  goals: readonly Goal[] = [],
  now: Date = new Date(),
): Milestone[] {
  const out: Milestone[] = [];
  const sorted = [...weight].sort((a, b) => a.startAt.localeCompare(b.startAt));
  if (sorted.length)
    out.push({
      id: 'first_weigh_in',
      kind: 'first_weigh_in',
      title: 'Primeira pesagem',
      date: dayKey(sorted[0].startAt),
      value: sorted[0].value,
    });
  const streak = weighInStreak(sorted, now);
  if (streak.current >= 3)
    out.push({
      id: 'streak_current',
      kind: 'streak',
      title: `${streak.current} dias seguidos registrando o peso`,
      date: dayKey(now),
      value: streak.current,
    });
  if (streak.best >= 3 && streak.best > streak.current && streak.bestEnd)
    out.push({
      id: 'streak_best',
      kind: 'best_streak',
      title: `Recorde: ${streak.best} dias seguidos`,
      date: streak.bestEnd,
      value: streak.best,
    });
  for (const goal of goals) {
    if (goal.direction === 'keep') continue;
    const series = dailySeries(
      sorted.filter(s => s.type === goal.type),
      DEFAULT_AGGREGATION[goal.type],
    );
    const startKey = dayKey(goal.startAt);
    const startPoint = series.find(p => p.date >= startKey) ?? series.filter(p => p.date < startKey).at(-1);
    if (!startPoint) continue;
    const sign = goal.direction === 'down' ? -1 : 1,
      total = (goal.target - startPoint.value) * sign;
    if (total <= 0) continue;
    for (const step of GOAL_STEPS) {
      const hit = series.find(
        p => p.date >= startPoint.date && (((p.value - startPoint.value) * sign) / total) * 100 >= step,
      );
      if (!hit) break;
      out.push(
        step === 100
          ? { id: `goal:${goal.id}:100`, kind: 'goal_reached', title: 'Meta atingida', date: hit.date, value: 100 }
          : {
              id: `goal:${goal.id}:${step}`,
              kind: 'goal_partial',
              title: `${step}% da meta`,
              date: hit.date,
              value: step,
            },
      );
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
