// "Hoje" summary, milestones and steps × weight observations. Pure (tested in Node).
import { addDays, DAY_MS, dayKey, dayNumber, weekKey } from './dates.ts';
import { goalPercentAt, goalStartPoint } from './goals.ts';
import { mean } from './math.ts';
import { num, signedNum } from './numberFormat.ts';
import { dailySeries, DEFAULT_AGGREGATION, type DailyPoint } from './series.ts';
import type { Goal, HealthSample, MetricType } from './types.ts';

const byStart = (a: HealthSample, b: HealthSample) => a.startAt.localeCompare(b.startAt);
const latest = (list: readonly HealthSample[] | undefined) =>
  list?.length ? [...list].sort(byStart).at(-1)! : undefined;

// ---- Daily summary --------------------------------------------------------

export type DailySummary = {
  date: string;
  weight: { value: number; at: string; deltaFrom7DaysAgo: number | null } | null;
  /** today = partial count so far; average7d = mean of the 7 previous complete days that have data. null when there are no steps at all. */
  steps: { today: number | null; average7d: number | null; updatedAt: string | null } | null;
};

/** Last weight and its change vs. the last weighing at least 7 days earlier (2 decimals). */
function weightSummary(weight: readonly HealthSample[] | undefined): DailySummary['weight'] {
  const w = latest(weight);
  if (!w) return null;
  const limit = Date.parse(w.startAt) - 7 * DAY_MS;
  const before = latest((weight ?? []).filter(s => Date.parse(s.startAt) <= limit));
  const delta = before ? Math.round((w.value - before.value) * 100) / 100 : null;
  return { value: w.value, at: w.startAt, deltaFrom7DaysAgo: delta };
}

/** Today's (partial) steps vs. the mean of the previous 7 complete days. */
function stepsSummary(steps: readonly HealthSample[] | undefined, now: Date): DailySummary['steps'] {
  if (!steps?.length) return null;
  const today = dayKey(now),
    first = addDays(today, -7);
  const points = dailySeries(steps, 'sum');
  const todaySamples = steps.filter(s => dayKey(s.startAt) === today);
  const last = [...(todaySamples.length ? todaySamples : steps)].sort((a, b) => a.endAt.localeCompare(b.endAt)).at(-1)!;
  const average = mean(points.filter(p => p.date >= first && p.date < today).map(p => p.value));
  return {
    today: points.find(p => p.date === today)?.value ?? null,
    average7d: average == null ? null : Math.round(average),
    updatedAt: last.endAt,
  };
}

/** "Today" card: last weight (+ change vs ~7 days earlier) and today's steps vs the previous 7 complete days. */
export function dailySummary(
  input: Partial<Record<MetricType, readonly HealthSample[]>>,
  now: Date = new Date(),
): DailySummary {
  return { date: dayKey(now), weight: weightSummary(input.weight), steps: stepsSummary(input.steps, now) };
}

// ---- Observations (association, never causation) ---------------------------

export type Observation = { id: string; text: string };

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
  const week = (k: string) => weeks.get(k) ?? (weeks.set(k, { w: [], s: [] }), weeks.get(k)!);
  const today = dayKey(now);
  for (const p of dailySeries(weight, 'last')) week(weekKey(p.date)).w.push(p);
  for (const p of dailySeries(steps, 'sum')) if (p.date < today) week(weekKey(p.date)).s.push(p.value);
  const rows = [...weeks.values()]
    .filter(x => x.w.length >= 2 && x.s.length >= 3)
    .map(x => ({ change: x.w.at(-1)!.value - x.w[0].value, steps: mean(x.s)! }));

  const kg = (list: typeof rows) => signedNum(mean(list.map(r => r.change))!, 1);
  const count = (list: typeof rows) => num(Math.round(mean(list.map(r => r.steps))!));
  const out: Observation[] = [];
  const more = rows.filter(r => r.steps >= threshold),
    less = rows.filter(r => r.steps < threshold);
  if (more.length >= 2 && less.length >= 2) {
    out.push({
      id: 'steps-threshold',
      text:
        `Nas semanas com média de ${num(Math.round(threshold))} passos por dia ou mais, seu peso variou em média ${kg(more)} kg; ` +
        `nas outras, ${kg(less)} kg. É uma associação nos seus dados, não uma relação de causa.`,
    });
  }
  const down = rows.filter(r => r.change < 0),
    up = rows.filter(r => r.change > 0);
  if (down.length >= 2 && up.length >= 2) {
    out.push({
      id: 'weight-direction',
      text:
        `Nas semanas em que o peso caiu, você deu em média ${count(down)} passos por dia; ` +
        `nas semanas em que subiu, ${count(up)}.`,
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
const MIN_STREAK = 3;

/** 25/50/75/100% of one down/up goal, by the first day each step was reached. */
function goalMilestones(goal: Goal, sorted: readonly HealthSample[]): Milestone[] {
  if (goal.direction === 'keep') return [];
  const series = dailySeries(
    sorted.filter(s => s.type === goal.type),
    DEFAULT_AGGREGATION[goal.type],
  );
  const startPoint = goalStartPoint(goal, series);
  if (!startPoint) return [];
  const sign = goal.direction === 'down' ? -1 : 1;
  if ((goal.target - startPoint.value) * sign <= 0) return [];
  const out: Milestone[] = [];
  for (const step of GOAL_STEPS) {
    const hit = series.find(p => p.date >= startPoint.date && goalPercentAt(goal, startPoint.value, p.value) >= step);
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
  return out;
}

/** First weighing, streaks (≥ 3 days) and 25/50/75/100% of each down/up goal. Newest first. */
export function milestones(
  weight: readonly HealthSample[],
  goals: readonly Goal[] = [],
  now: Date = new Date(),
): Milestone[] {
  const out: Milestone[] = [];
  const sorted = [...weight].sort(byStart);
  if (sorted.length)
    out.push({
      id: 'first_weigh_in',
      kind: 'first_weigh_in',
      title: 'Primeira pesagem',
      date: dayKey(sorted[0].startAt),
      value: sorted[0].value,
    });
  const streak = weighInStreak(sorted, now);
  if (streak.current >= MIN_STREAK)
    out.push({
      id: 'streak_current',
      kind: 'streak',
      title: `${streak.current} dias seguidos registrando o peso`,
      date: dayKey(now),
      value: streak.current,
    });
  if (streak.best >= MIN_STREAK && streak.best > streak.current && streak.bestEnd)
    out.push({
      id: 'streak_best',
      kind: 'best_streak',
      title: `Recorde: ${streak.best} dias seguidos`,
      date: streak.bestEnd,
      value: streak.best,
    });
  for (const goal of goals) out.push(...goalMilestones(goal, sorted));
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
