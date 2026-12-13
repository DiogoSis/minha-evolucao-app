/// <reference types="node" />
process.env.TZ = 'America/Sao_Paulo';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayKey, daysBetween, isRealDate, parseDayKey, toDate, weekKey } from '../src/domain/dates.ts';
import { mean, roundTo, sum } from '../src/domain/math.ts';
import { num, signedNum } from '../src/domain/numberFormat.ts';
import { goalPercentAt, goalStartPoint } from '../src/domain/goals.ts';
import { missingForAll, stepsDistanceKm } from '../src/domain/body/index.ts';
import { seriesTotal } from '../src/domain/series.ts';
import { EMPTY_PROFILE, isBodyMetric, type Goal } from '../src/domain/types.ts';

test('day keys are local calendar days', () => {
  assert.equal(dayKey('2026-10-16T02:00:00Z'), '2026-10-15'); // 23:00 in São Paulo
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(weekKey('2026-10-18'), '2026-10-12'); // Sunday → Monday of that week
  assert.deepEqual(parseDayKey('2026-10-16'), [2026, 10, 16]);
  assert.equal(parseDayKey('16/10/2026'), null);
});

test('calendar checks and local-noon parsing', () => {
  assert.equal(isRealDate(2024, 2, 29), true);
  assert.equal(isRealDate(2026, 2, 29), false);
  assert.equal(toDate('2026-10-16').getHours(), 12);
  assert.equal(daysBetween(new Date(2026, 9, 14, 23), new Date(2026, 9, 16, 1)), 2);
});

test('math and number helpers', () => {
  assert.equal(mean([]), null);
  assert.equal(mean([1, 2, 3]), 2);
  assert.equal(sum([1, 2, 3]), 6);
  assert.equal(roundTo(1.25, 1), 1.3);
  assert.equal(num(-1234.5, 1), '−1.234,5');
  assert.equal(signedNum(0.4, 1), '+0,4');
  assert.equal(signedNum(-0.4, 1), '−0,4');
});

test('goal start point and percent', () => {
  const goal: Goal = { id: 'g', type: 'weight', target: 70, direction: 'down', startAt: '2026-10-10T12:00:00Z' };
  const pts = [
    { date: '2026-10-08', value: 82 },
    { date: '2026-10-11', value: 80 },
  ];
  assert.equal(goalStartPoint(goal, pts)?.value, 80);
  assert.equal(goalStartPoint({ ...goal, startAt: '2026-10-20T12:00:00Z' }, pts)?.value, 80);
  assert.equal(goalPercentAt(goal, 80, 75), 50);
});

test('profile helpers', () => {
  assert.deepEqual(missingForAll(['bmi', 'lean_mass'], EMPTY_PROFILE), ['height', 'sex']);
  assert.equal(stepsDistanceKm(10000, EMPTY_PROFILE), null);
  assert.equal(roundTo(stepsDistanceKm(10000, { heightCm: 180, sex: 'male' })!, 3), 7.47);
  assert.equal(
    seriesTotal([
      { date: 'a', value: 2 },
      { date: 'b', value: 3 },
    ]),
    5,
  );
  assert.equal(isBodyMetric('bmi'), true);
  assert.equal(isBodyMetric('weight'), false);
});
