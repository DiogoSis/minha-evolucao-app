/// <reference types="node" />
process.env.TZ = 'America/Sao_Paulo';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareLabel,
  fmtBmi,
  fmtDate,
  fmtDelta,
  fmtKcal,
  fmtKm,
  fmtLongDate,
  fmtPercent,
  fmtRate,
  fmtSteps,
  fmtValue,
  fmtWeight,
  originLabel,
  periodPhrase,
  spokenDelta,
  valueParts,
} from '../src/format.ts';
import {
  cardVisibility,
  comparePrevious,
  completeDays,
  countScale,
  deltaVsMean,
  inPeriod,
  lineScale,
  METRIC_DEVICE,
  parseCount,
  parseDecimal,
  seriesChange,
  stats,
  trendDirection,
  validateGoalTarget,
  weeklyMeans,
} from '../src/health/view.ts';
import { countSamples, insertSamples, migrate } from '../src/storageCore.ts';
import { memoryDb } from './helpers/sqlite.ts';
import type { HealthSample, MetricType } from '../src/health/types.ts';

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

test('numbers use pt-BR, real minus sign and the metric unit', () => {
  assert.equal(fmtWeight(81.2), '81,20 kg');
  assert.equal(fmtSteps(8432.4), '8.432 passos');
  assert.equal(fmtKm(5.24), '5,2 km');
  assert.equal(fmtBmi(24.27), '24,3');
  assert.equal(fmtKcal(1648.75), '1.649 kcal/dia');
  assert.equal(fmtPercent(22.44), '22,4 %');
  assert.equal(fmtValue('steps', 8432), '8.432 passos');
  assert.equal(fmtValue('bmi', 24.3), '24,3');
  assert.equal(fmtValue('bmr', 1650), '1.650 kcal/dia');
  assert.equal(fmtValue('body_fat', 22.4), '22,4 %');
  assert.equal(fmtValue('lean_mass', 58.08), '58,1 kg');
  assert.deepEqual(valueParts('bmi', 24.3), { value: '24,3' });
  assert.equal(fmtDelta('weight', -0.8), '−0,80 kg');
  assert.equal(fmtDelta('steps', 1200.4), '+1.200 passos');
  assert.equal(fmtDelta('bmi', -0.34), '−0,3');
  assert.equal(fmtDelta('body_fat', 0.5), '+0,5 p.p.');
  assert.equal(fmtDelta('steps', 0.2), '0 passos');
  assert.equal(fmtRate('weight', -0.4), '−0,40 kg/semana');
  assert.equal(spokenDelta('weight', -0.8), 'queda de 0,80 quilos');
  assert.equal(spokenDelta('weight', 0.1), 'estável');
  assert.equal(spokenDelta('steps', 1200), 'alta de 1.200 passos');
  assert.equal(spokenDelta('steps', 100), 'estável');
});

test('dates are relative for the last week, then numeric', () => {
  assert.equal(fmtDate(at('2026-10-16', '08:12'), now), 'hoje, 08:12');
  assert.equal(fmtDate(at('2026-10-15', '22:40'), now), 'ontem, 22:40');
  assert.equal(fmtDate(at('2026-10-13', '07:00'), now), 'ter., 13 out.');
  assert.equal(fmtDate(at('2026-10-01', '07:00'), now), '01/10/2026');
  assert.equal(fmtLongDate('2026-10-16'), 'sexta-feira, 16 de outubro');
  assert.equal(periodPhrase('30d'), 'nos últimos 30 dias');
  assert.equal(compareLabel('all'), 'vs. primeiras 4 semanas');
  assert.equal(originLabel('health_connect', 'com.sec.android.app.shealth'), 'Samsung Health');
  assert.equal(originLabel('health_connect', 'com.unknown.app'), 'com.unknown.app');
  assert.equal(originLabel('scale'), 'Balança');
});

test('period filter, stats and comparison with the previous window', () => {
  const pts = Array.from({ length: 60 }, (_, i) => ({ date: day('2026-08-18', i), value: i < 30 ? 80 : 79 }));
  assert.equal(pts.at(-1)!.date, '2026-10-16');
  assert.equal(inPeriod(pts, '7d', now).length, 7);
  const c = comparePrevious(pts, '30d', now);
  assert.deepEqual([c.current, c.previous, c.delta], [79, 80, -1]);
  assert.equal(comparePrevious(pts.slice(-40), 'all', now).delta, null, 'first and last 4 weeks overlap');
  assert.equal(comparePrevious(pts, 'all', now).delta, -1);
  assert.deepEqual(
    stats([
      { date: 'a', value: 2 },
      { date: 'b', value: 4 },
    ]),
    { mean: 3, min: 2, max: 4, first: 2, last: 4, count: 2 },
  );
  assert.equal(seriesChange([{ date: 'a', value: 2 }]), null);
});

test('trend direction depends on the goal and the stable threshold', () => {
  assert.equal(trendDirection('weight', -0.8, { direction: 'down' }), 'toward');
  assert.equal(trendDirection('weight', 0.8, { direction: 'down' }), 'away');
  assert.equal(trendDirection('steps', 900, { direction: 'up' }), 'toward');
  assert.equal(trendDirection('steps', 200, { direction: 'up' }), 'stable');
  assert.equal(trendDirection('bmi', -0.4), 'none');
  assert.equal(trendDirection('weight', 0.1, { direction: 'down' }), 'stable');
  assert.equal(trendDirection('weight', -0.8), 'none');
  assert.equal(trendDirection('weight', null), 'none');
});

test('steps helpers: today is partial, weekly means past 45 days, device and card visibility', () => {
  const pts = Array.from({ length: 50 }, (_, i) => ({ date: day('2026-08-28', i), value: 8000 }));
  assert.equal(pts.at(-1)!.date, '2026-10-16');
  assert.equal(completeDays(pts, now).length, 49);
  assert.equal(completeDays(pts, now).at(-1)!.date, '2026-10-15');
  const folded = weeklyMeans(pts);
  assert.equal(folded.weekly, true);
  assert.ok(folded.points.length < 10 && folded.points.every(p => p.value === 8000));
  assert.deepEqual(weeklyMeans(pts.slice(0, 10)), { points: pts.slice(0, 10), weekly: false });
  assert.deepEqual(METRIC_DEVICE, { weight: 'scale', steps: 'watch' });
  assert.equal(cardVisibility(true, false), 'active');
  assert.equal(cardVisibility(false, true), 'history');
  assert.equal(cardVisibility(false, false), 'hidden');
});

test('chart scales: padded line domain with round ticks; count axis starts at zero', () => {
  const s = lineScale([80, 82]);
  assert.ok(s.min < 80 && s.max > 82 && s.ticks.length >= 2 && s.ticks.length <= 3);
  assert.ok(s.ticks.every(t => t >= s.min && t <= s.max));
  assert.deepEqual(lineScale([60, 60]).ticks.length > 0, true);
  assert.deepEqual(countScale(9500), { max: 10_000, ticks: [0, 5000, 10_000] });
  const c = countScale(12_345);
  assert.equal(c.ticks[0], 0);
  assert.ok(c.max >= 12_345 && c.ticks.length <= 4);
  assert.ok(countScale(0).max > 0);
});

test('goal input validation', () => {
  const fmt = (v: number) => fmtWeight(v);
  assert.equal(parseDecimal('78,5'), 78.5);
  assert.equal(parseDecimal('abc'), null);
  assert.equal(validateGoalTarget('weight', 'down', null, 80, fmt), 'Digite um número.');
  assert.equal(validateGoalTarget('weight', 'down', 20, 80, fmt), 'Use um valor entre 30 kg e 300 kg.');
  assert.equal(
    validateGoalTarget('weight', 'down', 81, 80.3, fmt),
    'Para diminuir, o alvo precisa ser menor que o valor atual (80,30 kg).',
  );
  assert.equal(validateGoalTarget('weight', 'down', 78, 80.3, fmt), null);
  assert.equal(parseCount('8.000'), 8000);
  assert.equal(parseCount('8000'), 8000);
  assert.equal(parseCount('8,5'), null);
  assert.equal(
    validateGoalTarget('steps', 'up', 500, null, fmtSteps),
    'Use um valor entre 1.000 passos e 50.000 passos.',
  );
  assert.equal(validateGoalTarget('steps', 'up', 8000.5, null, fmtSteps), 'Digite um número inteiro de passos.');
  assert.equal(validateGoalTarget('steps', 'up', 10_000, 7500, fmtSteps), null);
});

test('delta vs. personal mean', () => {
  const pts = [
    ...Array.from({ length: 10 }, (_, i) => ({ date: day('2026-10-01', i), value: 58 })),
    { date: '2026-10-16', value: 60 },
  ];
  assert.equal(deltaVsMean(pts), 2);
  assert.equal(deltaVsMean([{ date: '2026-10-16', value: 60 }]), null);
});

test('countSamples groups by type and source with the newest origin', async () => {
  const db = memoryDb();
  await migrate(db);
  await insertSamples(db, [
    sample('weight', '2026-10-01', 80),
    sample('weight', '2026-10-02', 79),
    sample('steps', '2026-10-01', 4000, { source: 'health_connect', origin: 'old.app' }),
    sample('steps', '2026-10-03', 4200, { source: 'health_connect', origin: 'com.sec.android.app.shealth' }),
  ]);
  const counts = await countSamples(db);
  assert.deepEqual(
    counts.map(c => [c.type, c.source, c.count, c.origin]),
    [
      ['steps', 'health_connect', 2, 'com.sec.android.app.shealth'],
      ['weight', 'demo', 2, null],
    ],
  );
  assert.equal(counts[0].lastAt, at('2026-10-03'));
});

test('chart summaries read as sentences', async () => {
  const { lineSummary, barSummary } = await import('../src/format.ts');
  assert.equal(
    lineSummary('weight', '30d', 82.1, 81.3, { averaged: true, goal: 78 }),
    'Peso, últimos 30 dias: a média de 7 dias foi de 82,10 kg para 81,30 kg, queda de 0,80 quilos. Meta 78,00 kg.',
  );
  assert.equal(
    barSummary('steps', '30d', 8432, 3100, 12050, true),
    'Passos, últimos 30 dias, em médias semanais: média 8.432 passos por dia, mínimo 3.100 passos, máximo 12.050 passos.',
  );
  assert.equal(
    lineSummary('bmi', '90d', 24.6, 24.1),
    'Índice de massa corporal (IMC), últimos 90 dias: o valor foi de 24,6 para 24,1, queda de 0,5 pontos.',
  );
});

test('goal reached date', async () => {
  const { goalReachedAt } = await import('../src/health/view.ts');
  const goal = { id: 'g', type: 'weight' as const, target: 78, direction: 'down' as const, startAt: at('2026-10-01') };
  assert.equal(
    goalReachedAt(goal, [
      { date: '2026-09-30', value: 77 },
      { date: '2026-10-05', value: 79 },
      { date: '2026-10-09', value: 78 },
    ]),
    '2026-10-09',
  );
  assert.equal(goalReachedAt({ ...goal, direction: 'keep' }, [{ date: '2026-10-09', value: 78 }]), null);
});
