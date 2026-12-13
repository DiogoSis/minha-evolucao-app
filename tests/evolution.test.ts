/// <reference types="node" />
process.env.TZ = 'America/Sao_Paulo';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparePeriods } from '../src/domain/comparison.ts';
import { type DailyPoint, dailySeries, movingAverage, periodRange, slope } from '../src/domain/series.ts';
import { dailySummary, milestones, stepsWeightObservations, weighInStreak } from '../src/domain/insights.ts';
import { goalProgress } from '../src/domain/goals.ts';
import { buildBackup, csvEscape, samplesToCsv } from '../src/domain/export.ts';
import type { HealthSample, MetricType } from '../src/domain/types.ts';

const at = (date: string, time = '12:00') => new Date(`${date}T${time}:00-03:00`).toISOString();
const day = (base: string, offset: number) => {
  const d = new Date(`${base}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const sample = (type: MetricType, date: string, value: number, extra: Partial<HealthSample> = {}): HealthSample => ({
  id: `${type}:${date}:${value}`,
  type,
  startAt: at(date),
  endAt: at(date),
  value,
  unit: 'x',
  source: 'demo',
  ...extra,
});
const now = new Date(at('2026-10-16', '13:00'));

test('daily series groups by local day; weight keeps the last, steps add up', () => {
  const s = [
    sample('weight', '2026-10-01', 80),
    { ...sample('weight', '2026-10-01', 79), startAt: at('2026-10-01', '20:00') },
    { ...sample('weight', '2026-10-02', 78), startAt: '2026-10-03T01:00:00.000Z' /* 22:00 local on 10-02 */ },
  ];
  assert.deepEqual(dailySeries(s), [
    { date: '2026-10-01', value: 79 },
    { date: '2026-10-02', value: 78 },
  ]);
  const steps = [
    sample('steps', '2026-10-01', 3000),
    { ...sample('steps', '2026-10-01', 2000), id: 'b' },
    sample('steps', '2026-10-02', 9000),
  ];
  assert.deepEqual(dailySeries(steps), [
    { date: '2026-10-01', value: 5000 },
    { date: '2026-10-02', value: 9000 },
  ]);
});

test('7-day moving average uses calendar days, slope is per week', () => {
  const pts: DailyPoint[] = Array.from({ length: 10 }, (_, i) => ({ date: day('2026-10-01', i), value: 80 - i * 0.1 }));
  const ma = movingAverage(pts, 7);
  assert.equal(ma[0].value, 80);
  assert.ok(Math.abs(ma[9].value - (80 - 0.6)) < 1e-9);
  const gap = movingAverage([
    { date: '2026-10-01', value: 10 },
    { date: '2026-10-08', value: 20 },
  ]);
  assert.equal(gap[1].value, 20, 'a point 7 days back is outside the window');
  assert.ok(Math.abs(slope(pts, 7)! - -0.7) < 1e-9);
  assert.ok(Math.abs(slope(pts, 30)! - -3) < 1e-9);
  assert.equal(slope(pts.slice(0, 1)), null);
});

test('period comparison: week vs previous week, month and since start', () => {
  const pts: DailyPoint[] = Array.from({ length: 70 }, (_, i) => ({
    date: day('2026-10-16', -i),
    value: i < 7 ? 70 : i < 14 ? 72 : 75,
  }));
  const week = comparePeriods(pts, 'week', now);
  assert.deepEqual([week.current, week.previous, week.delta], [70, 72, -2]);
  assert.ok(Math.abs(week.deltaPercent! - (-2 / 72) * 100) < 1e-9);
  assert.equal(comparePeriods(pts, 'all', now).previous, 75);
  assert.deepEqual(comparePeriods([], 'month', now), {
    current: null,
    previous: null,
    delta: null,
    deltaPercent: null,
  });
  assert.equal(periodRange('7d', now).from!.getDate(), 10);
});

test('goal progress, pace and projection', () => {
  const pts: DailyPoint[] = Array.from({ length: 29 }, (_, i) => ({
    date: day('2026-09-18', i),
    value: 84 - i * (2 / 28),
  }));
  const p = goalProgress(
    { id: 'g', type: 'weight', target: 78, direction: 'down', startAt: at('2026-09-18'), deadline: at('2026-12-31') },
    pts,
    now,
  )!;
  assert.equal(p.start, 84);
  assert.ok(Math.abs(p.current - 82) < 1e-9);
  assert.ok(Math.abs(p.percent - 100 / 3) < 1e-6);
  assert.ok(Math.abs(p.ratePerWeek! - -0.5) < 1e-9);
  assert.equal(p.projectedDate, '2026-12-11'); // 4 kg at 0.5 kg/week = 56 days
  assert.equal(p.onTrack, true);
  assert.ok(p.requiredPerWeek! < 0 && p.requiredPerWeek! > -0.5);
  const late = goalProgress(
    { id: 'g', type: 'weight', target: 78, direction: 'down', startAt: at('2026-09-18'), deadline: at('2026-11-30') },
    pts,
    now,
  )!;
  assert.equal(late.onTrack, false);
  const done = goalProgress(
    { id: 'g', type: 'weight', target: 83, direction: 'down', startAt: at('2026-09-18') },
    pts,
    now,
  )!;
  assert.deepEqual([done.achieved, done.percent, done.projectedDate], [true, 100, null]);
  const keep = goalProgress(
    { id: 'k', type: 'weight', target: 82.3, direction: 'keep', startAt: at('2026-09-18') },
    pts,
    now,
  )!;
  assert.equal(keep.achieved, true);
  assert.equal(
    goalProgress({ id: 'x', type: 'weight', target: 1, direction: 'down', startAt: at('2026-09-18') }, [], now),
    null,
  );
});

test('daily summary: latest weight and steps today vs the 7 previous complete days', () => {
  const weight = [sample('weight', '2026-10-08', 80), sample('weight', '2026-10-16', 79.2)];
  const steps = [
    ...Array.from({ length: 7 }, (_, i) => sample('steps', day('2026-10-15', -i), i < 3 ? 9000 : 6000)),
    sample('steps', '2026-10-08', 50_000) /* 8 days ago: outside the window */,
    { ...sample('steps', '2026-10-16', 4321), endAt: at('2026-10-16', '12:50') },
  ];
  const s = dailySummary({ weight, steps }, now);
  assert.equal(s.date, '2026-10-16');
  assert.deepEqual(s.weight, { value: 79.2, at: weight[1].startAt, deltaFrom7DaysAgo: -0.8 });
  assert.deepEqual(s.steps, {
    today: 4321,
    average7d: Math.round((3 * 9000 + 4 * 6000) / 7),
    updatedAt: at('2026-10-16', '12:50'),
  });
  const noToday = dailySummary({ steps: steps.slice(0, 2) }, now);
  assert.equal(noToday.steps!.today, null);
  assert.equal(noToday.steps!.average7d, 9000, 'only days with data count');
  assert.deepEqual(dailySummary({}, now), { date: '2026-10-16', weight: null, steps: null });
});

test('steps × weight observations are phrased as associations and ignore today', () => {
  const weight: HealthSample[] = [],
    steps: HealthSample[] = [];
  for (let w = 0; w < 4; w++) {
    const monday = day('2026-09-07', w * 7),
      active = w % 2 === 0;
    weight.push(sample('weight', monday, 80), sample('weight', day(monday, 5), active ? 79.5 : 80.3));
    for (let d = 0; d < 7; d++) steps.push(sample('steps', day(monday, d), active ? 10_000 : 5000));
  }
  const obs = stepsWeightObservations(weight, steps, 8000, now);
  assert.deepEqual(
    obs.map(o => o.id),
    ['steps-threshold', 'weight-direction'],
  );
  assert.match(obs[0].text, /8\.000 passos por dia ou mais.*−0,5 kg.*\+0,3 kg.*não uma relação de causa/);
  assert.match(obs[1].text, /caiu.*10\.000 passos por dia.*subiu, 5\.000/);
  assert.deepEqual(stepsWeightObservations(weight.slice(0, 2), steps, 8000, now), []);
  const partial = steps.map(s => ({ ...s, startAt: at('2026-10-16'), id: `${s.id}:t` }));
  assert.deepEqual(
    stepsWeightObservations(
      [sample('weight', '2026-10-12', 80), sample('weight', '2026-10-16', 79)],
      partial,
      8000,
      now,
    ),
    [],
  );
});

test('milestones: first weighing, streaks and partial goals', () => {
  const dates = ['2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04', '2026-10-13', '2026-10-14', '2026-10-15'];
  const values = [84, 83.5, 83, 82.8, 82, 81.6, 81];
  const weight = dates.map((d, i) => sample('weight', d, values[i]));
  assert.deepEqual(weighInStreak(weight, now), { current: 3, best: 4, bestEnd: '2026-09-04' });
  const list = milestones(
    weight,
    [{ id: 'g', type: 'weight', target: 80, direction: 'down', startAt: at('2026-09-01') }],
    now,
  );
  const ids = list.map(m => m.id);
  assert.deepEqual(ids, ['streak_current', 'goal:g:75', 'goal:g:50', 'streak_best', 'goal:g:25', 'first_weigh_in']);
  assert.equal(list.find(m => m.id === 'goal:g:50')!.date, '2026-10-13');
  assert.equal(list.find(m => m.id === 'first_weigh_in')!.value, 84);
});

test('CSV escapes commas, quotes and newlines; backup wraps everything', () => {
  assert.equal(csvEscape('a;b'), '"a;b"');
  assert.equal(csvEscape('a,b'), 'a,b');
  assert.equal(csvEscape(79.5), '79,5');
  assert.equal(csvEscape('diz "oi"'), '"diz ""oi"""');
  assert.equal(csvEscape('linha\nnova'), '"linha\nnova"');
  assert.equal(csvEscape(undefined), '');
  assert.equal(csvEscape(Number.NaN), '');
  const csv = samplesToCsv([
    { ...sample('weight', '2026-10-02', 79.5), origin: 'app, "x"' },
    { ...sample('steps', '2026-10-01', 8432), unit: 'passos' },
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'metrica;inicio;fim;valor;unidade;fonte;origem');
  assert.equal(lines[1], `passos;${at('2026-10-01')};${at('2026-10-01')};8432;passos;demo;`);
  assert.equal(lines[2], `peso;${at('2026-10-02')};${at('2026-10-02')};79,5;x;demo;"app, ""x"""`);
  assert.equal(lines[3], '');
  const profile = { heightCm: 175, birthDate: '1996-01-01', sex: 'male' as const };
  const withBody = samplesToCsv(
    [sample('weight', '2026-10-02', 70), sample('steps', '2026-10-01', 100)],
    profile,
  ).split('\r\n');
  assert.equal(
    withBody[0],
    'metrica;inicio;fim;valor;unidade;fonte;origem;imc;tmb_kcal_dia;gordura_pct;massa_magra_kg',
  );
  assert.ok(withBody[1].endsWith('demo;;;;;'), 'steps rows leave the body columns empty');
  // 70 kg, 175 cm, 30 years, man: IMC 22,9 · TMB 1648,75 → 1649 · Deurenberg 1,2·22,857+6,9−10,8−5,4 = 18,1 · Boer 56,0
  assert.ok(withBody[2].endsWith(';22,9;1649;18,1;56'), withBody[2]);
  assert.equal(
    samplesToCsv([sample('weight', '2026-10-02', 70)], { heightCm: null, birthDate: null, sex: null })
      .split('\r\n')[0]
      .split(';').length,
    7,
  );
  const backup = buildBackup(
    { samples: [], goals: [], syncState: [], connections: { scale: true, watch: false }, profile },
    now,
  );
  assert.equal(backup.format, 'minha-evolucao-backup');
  assert.equal(backup.version, 2);
  assert.equal(backup.exportedAt, now.toISOString());
  assert.deepEqual([backup.connections, backup.profile], [{ scale: true, watch: false }, profile]);
});
