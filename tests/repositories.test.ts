/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../src/data/migrations.ts';
import { addWaterMl, queryDailyLogs, readDailyLog, writeActivities } from '../src/data/repositories/dailyLog.ts';
import { deleteGoalById, queryGoals, upsertGoal } from '../src/data/repositories/goals.ts';
import { readNutritionPrefs, writeNutritionPrefs, writeSetting } from '../src/data/repositories/settings.ts';
import { DEFAULT_NUTRITION_PREFS } from '../src/domain/nutrition/preferences.ts';
import { deleteDemoData, deleteSampleById, insertSamples, queryAllSamples } from '../src/data/repositories/samples.ts';
import { deleteSyncState, querySyncStates, readSyncState, writeSyncState } from '../src/data/repositories/syncState.ts';
import { weighingToSample } from '../src/data/weighing.ts';
import type { Sample } from '../src/domain/scale/protocol.ts';
import type { HealthSample } from '../src/domain/types.ts';
import { memoryDb } from './helpers/sqlite.ts';

const sample = (id: string, source: HealthSample['source'], type: HealthSample['type'] = 'weight'): HealthSample => ({
  id,
  type,
  startAt: '2026-10-16T10:00:00.000Z',
  endAt: '2026-10-16T10:00:00.000Z',
  value: 80,
  unit: type === 'weight' ? 'kg' : 'passos',
  source,
});

async function freshDb() {
  const db = memoryDb();
  await migrate(db);
  return db;
}

test('deleteSampleById returns the metric of the removed row (null when missing)', async () => {
  const db = await freshDb();
  await insertSamples(db, [sample('a', 'scale'), sample('b', 'health_connect', 'steps')]);
  assert.equal(await deleteSampleById(db, 'b'), 'steps');
  assert.equal(await deleteSampleById(db, 'b'), null);
  assert.deepEqual(
    (await queryAllSamples(db)).map(s => s.id),
    ['a'],
  );
});

test('deleteDemoData removes only demo samples and the demo cursor', async () => {
  const db = await freshDb();
  await insertSamples(db, [sample('d1', 'demo'), sample('d2', 'demo', 'steps'), sample('s', 'scale')]);
  await writeSyncState(db, 'demo', '2026-10-16T10:00:00Z');
  await writeSyncState(db, 'health_connect', '2026-10-16T10:00:00Z');
  assert.equal(await deleteDemoData(db), 2);
  assert.deepEqual(
    (await queryAllSamples(db)).map(s => s.id),
    ['s'],
  );
  assert.deepEqual(
    (await querySyncStates(db)).map(c => c.source),
    ['health_connect'],
  );
});

test('sync cursors: write (canonical ISO), read, list and delete', async () => {
  const db = await freshDb();
  assert.equal(await readSyncState(db, 'health_connect'), null);
  await writeSyncState(db, 'health_connect', new Date('2026-10-16T10:00:00-03:00'));
  assert.equal(await readSyncState(db, 'health_connect'), '2026-10-16T13:00:00.000Z');
  await writeSyncState(db, 'health_connect', '2026-10-17T00:00:00Z');
  assert.deepEqual(await querySyncStates(db), [{ source: 'health_connect', lastSyncedAt: '2026-10-17T00:00:00.000Z' }]);
  await deleteSyncState(db, 'health_connect');
  assert.equal(await readSyncState(db, 'health_connect'), null);
});

test('deleteGoalById', async () => {
  const db = await freshDb();
  await upsertGoal(db, { id: 'g', type: 'weight', target: 75, direction: 'down', startAt: '2026-10-01T00:00:00Z' });
  await deleteGoalById(db, 'g');
  assert.deepEqual(await queryGoals(db), []);
});

test('weighingToSample uses the capture session as id', () => {
  const reading: Sample = {
    weightKg: 73.85,
    stable: true,
    unit: 'kg',
    rawHex: 'C0',
    embeddedAddress: '50:E4:52:70:E3:BA',
    impedanceRaw: 0,
    parserVersion: 'okok-c0/1',
    source: 'bluetooth',
    receivedAt: '2026-10-16T10:00:00.000Z',
    deviceId: 'dev',
    sessionId: 'session-1',
  };
  const s = weighingToSample(reading);
  assert.equal(s.id, 'session-1');
  assert.equal(s.source, 'scale');
  assert.equal(s.value, 73.85);
});

test('daily log: water adds up, undo never goes below 0, and an empty day reads as empty', async () => {
  const db = await freshDb();
  assert.deepEqual(await readDailyLog(db, '2026-12-13'), { day: '2026-12-13', waterMl: 0, activities: [] });
  assert.equal(await addWaterMl(db, '2026-12-13', 250), 250);
  assert.equal(await addWaterMl(db, '2026-12-13', 250), 500);
  assert.equal(await addWaterMl(db, '2026-12-13', -300), 200);
  assert.equal(await addWaterMl(db, '2026-12-13', -1000), 0);
  assert.equal(await addWaterMl(db, '2026-12-14', -250), 0, 'undo on a new day stores 0');
  await assert.rejects(addWaterMl(db, '13/12/2026', 250), RangeError);
});

test('daily log: activities are sanitized, replaced, and kept apart from water', async () => {
  const db = await freshDb();
  await addWaterMl(db, '2026-12-13', 500);
  const stored = await writeActivities(db, '2026-12-13', [
    { sport: 'gym', minutes: 60 },
    { sport: 'gym', minutes: 30 },
    { sport: 'chess' as 'gym', minutes: 60 },
    { sport: 'running', minutes: 0 },
  ]);
  assert.deepEqual(stored, [{ sport: 'gym', minutes: 60 }]);
  assert.deepEqual(await readDailyLog(db, '2026-12-13'), {
    day: '2026-12-13',
    waterMl: 500,
    activities: [{ sport: 'gym', minutes: 60 }],
  });
  await writeActivities(db, '2026-12-13', []);
  assert.deepEqual((await readDailyLog(db, '2026-12-13')).activities, []);
  await writeActivities(db, '2026-12-11', [{ sport: 'yoga', minutes: 45 }]);
  db.raw.prepare("INSERT INTO daily_log (day, activities) VALUES ('2026-12-12', 'not json')").run();
  assert.deepEqual(
    (await queryDailyLogs(db, '2026-12-11', '2026-12-12')).map(l => [l.day, l.activities.length]),
    [
      ['2026-12-11', 1],
      ['2026-12-12', 0],
    ],
  );
});

test('nutrition preferences: defaults, round-trip and invalid fields', async () => {
  const db = await freshDb();
  assert.deepEqual(await readNutritionPrefs(db), DEFAULT_NUTRITION_PREFS);
  const prefs = {
    ...DEFAULT_NUTRITION_PREFS,
    sports: ['gym' as const],
    weeklySessions: 4,
    restrictions: ['vegan' as const],
    remindWater: true,
  };
  await writeNutritionPrefs(db, prefs);
  assert.deepEqual(await readNutritionPrefs(db), prefs);
  await writeSetting(db, 'nutrition', { meals: 12, cupMl: 300 });
  const read = await readNutritionPrefs(db);
  assert.equal(read.meals, 4);
  assert.equal(read.cupMl, 300);
  assert.deepEqual(read.sports, []);
});
