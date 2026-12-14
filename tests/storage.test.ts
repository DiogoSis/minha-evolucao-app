/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../src/data/migrations.ts';
import { upsertGoal, queryGoals } from '../src/data/repositories/goals.ts';
import { insertSamples, querySamples } from '../src/data/repositories/samples.ts';
import {
  readConnections,
  readProfile,
  readSetting,
  writeConnections,
  writeProfile,
  writeSetting,
} from '../src/data/repositories/settings.ts';
import { deleteSyncState } from '../src/data/repositories/syncState.ts';
import { legacyRowToSample, measurementToSample, type Measurement } from '../src/data/weighing.ts';
import { memoryDb } from './helpers/sqlite.ts';
import { EMPTY_PROFILE, type HealthSample } from '../src/domain/types.ts';

const measurement = (id: string, receivedAt: string, weightKg: number, source?: 'bluetooth' | 'demo'): Measurement => ({
  id,
  sessionId: id,
  receivedAt,
  weightKg,
  stable: true,
  unit: 'kg',
  rawHex: 'C0 35 1C D9',
  embeddedAddress: '50:E4:52:70:E3:BA',
  impedanceRaw: 5000,
  parserVersion: 'okok-c0/1',
  deviceId: 'dev',
  ...(source ? { source } : {}),
});

async function legacyDb(records: Measurement[], extraRaw: [string, string, string][] = []) {
  const db = memoryDb();
  db.raw.exec(
    'CREATE TABLE measurements (id TEXT PRIMARY KEY NOT NULL, received_at TEXT NOT NULL, data TEXT NOT NULL)',
  );
  for (const r of records)
    db.raw.prepare('INSERT INTO measurements VALUES (?, ?, ?)').run(r.id, r.receivedAt, JSON.stringify(r));
  for (const row of extraRaw) db.raw.prepare('INSERT INTO measurements VALUES (?, ?, ?)').run(...row);
  return db;
}

test('measurementToSample keeps raw scale data and maps demo source', () => {
  const m = measurement('a', '2026-10-01T10:00:00.000Z', 73.85);
  const s = measurementToSample(m);
  assert.deepEqual(
    { id: s.id, type: s.type, value: s.value, unit: s.unit, source: s.source, startAt: s.startAt, endAt: s.endAt },
    { id: 'a', type: 'weight', value: 73.85, unit: 'kg', source: 'scale', startAt: m.receivedAt, endAt: m.receivedAt },
  );
  assert.deepEqual(s.data, m);
  assert.equal(measurementToSample(measurement('b', m.receivedAt, 70, 'demo')).source, 'demo');
});

test('legacy rows with broken JSON are skipped (they stay in the backup table)', () => {
  assert.equal(legacyRowToSample({ id: 'x', received_at: '2026-01-01T00:00:00Z', data: '{oops' }), null);
  assert.equal(legacyRowToSample({ id: 'x', received_at: '2026-01-01T00:00:00Z', data: '{"weightKg":"n"}' }), null);
});

test('migration copies measurements into samples, keeps the old table and is idempotent', async () => {
  const db = await legacyDb(
    [measurement('m1', '2026-10-01T10:00:00.000Z', 74.1), measurement('m2', '2026-10-02T10:00:00.000Z', 73.9, 'demo')],
    [['bad', '2026-10-03T10:00:00.000Z', 'not json']],
  );
  const first = await migrate(db);
  assert.deepEqual(first, { from: 0, to: 3, copied: 2 });
  const samples = await querySamples(db, 'weight');
  assert.deepEqual(
    samples.map(s => [s.id, s.value, s.source]),
    [
      ['m1', 74.1, 'scale'],
      ['m2', 73.9, 'demo'],
    ],
  );
  assert.equal((samples[0].data as Measurement).rawHex, 'C0 35 1C D9');
  assert.equal((samples[0].data as Measurement).impedanceRaw, 5000);
  assert.equal((db.raw.prepare('SELECT COUNT(*) AS n FROM measurements').get() as { n: number }).n, 3);
  assert.equal((db.raw.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 3);
  assert.deepEqual(await readConnections(db), { scale: true, watch: false }, 'scale weighings → scale connected');
  assert.deepEqual(await migrate(db), { from: 3, to: 3, copied: 0 });
  assert.equal((await querySamples(db, 'weight')).length, 2);
  assert.ok(db.raw.prepare("SELECT name FROM sqlite_master WHERE name = 'samples_type_start'").get());
});

test('migration on a fresh database creates every table', async () => {
  const db = memoryDb();
  assert.deepEqual(await migrate(db), { from: 0, to: 3, copied: 0 });
  const tables = (
    db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as { name: string }[]
  ).map(r => r.name);
  assert.deepEqual(tables, ['daily_log', 'goals', 'measurements', 'samples', 'settings', 'sync_state']);
  assert.equal(await readConnections(db), null, 'fresh install → onboarding');
  assert.deepEqual(await readProfile(db), EMPTY_PROFILE);
});

test('insertSamples upserts: identical re-save counts 0, a changed value counts 1', async () => {
  const db = memoryDb();
  await migrate(db);
  const steps = (value: number, endAt = '2026-10-16T15:00:00Z'): HealthSample => ({
    id: 'hc:steps:2026-10-16',
    type: 'steps',
    startAt: '2026-10-16T03:00:00Z',
    endAt,
    value,
    unit: 'passos',
    source: 'health_connect',
    origin: 'com.watch',
    data: { origins: ['com.watch'] },
  });
  const weight: HealthSample = {
    id: 'w1',
    type: 'weight',
    startAt: '2026-10-01T07:00:00Z',
    endAt: '2026-10-01T07:00:00Z',
    value: 80,
    unit: 'kg',
    source: 'scale',
  };
  assert.equal(await insertSamples(db, [steps(4000), weight]), 2);
  assert.equal(await insertSamples(db, [steps(4000), weight]), 0);
  assert.equal(await insertSamples(db, [steps(6500, '2026-10-16T18:00:00Z'), weight]), 1);
  const stored = await querySamples(db, 'steps');
  assert.equal(stored.length, 1);
  assert.equal(stored[0].value, 6500);
  assert.equal(stored[0].endAt, '2026-10-16T18:00:00.000Z');
  assert.equal(
    stored[0].startAt,
    '2026-10-16T03:00:00.000Z',
    'timestamps are normalised so lexical order is chronological',
  );
  assert.deepEqual(stored[0].data, { origins: ['com.watch'] });
  assert.equal((await querySamples(db, 'weight'))[0].origin, undefined);
  assert.deepEqual(
    (await querySamples(db, 'weight', '2026-10-02T00:00:00Z')).map(s => s.id),
    [],
  );
  assert.deepEqual(
    (await querySamples(db, 'weight', undefined, new Date('2026-10-01T23:00:00Z'))).map(s => s.id),
    ['w1'],
  );
});

/** A database as left by app version 1 (schema v1, watch metrics and cursors present). */
async function v1Db(opts: { scale?: boolean; hcSample?: boolean; hcCursor?: boolean } = {}) {
  const db = memoryDb();
  db.raw.exec(`
    CREATE TABLE measurements (id TEXT PRIMARY KEY NOT NULL, received_at TEXT NOT NULL, data TEXT NOT NULL);
    CREATE TABLE samples (id TEXT PRIMARY KEY NOT NULL, type TEXT NOT NULL, start_at TEXT NOT NULL, end_at TEXT NOT NULL,
      value REAL NOT NULL, unit TEXT NOT NULL, source TEXT NOT NULL, origin TEXT, data TEXT);
    CREATE INDEX samples_type_start ON samples (type, start_at);
    CREATE TABLE goals (id TEXT PRIMARY KEY NOT NULL, type TEXT NOT NULL, target REAL NOT NULL, direction TEXT NOT NULL, start_at TEXT NOT NULL, deadline TEXT);
    CREATE TABLE sync_state (source TEXT PRIMARY KEY NOT NULL, last_synced_at TEXT NOT NULL);
    PRAGMA user_version = 1;`);
  const add = (id: string, type: string, source: string) =>
    db.raw
      .prepare('INSERT INTO samples VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL)')
      .run(id, type, '2026-10-01T10:00:00.000Z', '2026-10-01T10:00:00.000Z', 1, 'x', source);
  add('demo-w', 'weight', 'demo');
  if (opts.scale) add('scale-w', 'weight', 'scale');
  if (opts.hcSample)
    for (const type of ['heart_rate', 'resting_heart_rate', 'hrv', 'stress', 'sleep'])
      add(`hc-${type}`, type, 'health_connect');
  if (opts.hcCursor)
    db.raw.prepare('INSERT INTO sync_state VALUES (?, ?)').run('health_connect', '2026-10-01T10:00:00.000Z');
  db.raw.prepare('INSERT INTO sync_state VALUES (?, ?)').run('demo', '2026-10-01T10:00:00.000Z');
  db.raw
    .prepare('INSERT INTO goals VALUES (?, ?, ?, ?, ?, NULL)')
    .run('gw', 'weight', 70, 'down', '2026-09-01T00:00:00.000Z');
  db.raw
    .prepare('INSERT INTO goals VALUES (?, ?, ?, ?, ?, NULL)')
    .run('gs', 'sleep', 480, 'up', '2026-09-01T00:00:00.000Z');
  return db;
}

test('migration v1 → v2 infers connections from existing data', async () => {
  const cases: [Parameters<typeof v1Db>[0], { scale: boolean; watch: boolean } | null][] = [
    [{}, null],
    [{ scale: true }, { scale: true, watch: false }],
    [{ hcSample: true }, { scale: false, watch: true }],
    [{ hcCursor: true }, { scale: false, watch: true }],
    [
      { scale: true, hcSample: true, hcCursor: true },
      { scale: true, watch: true },
    ],
  ];
  for (const [opts, expected] of cases) {
    const db = await v1Db(opts);
    assert.deepEqual(await migrate(db), { from: 1, to: 3, copied: 0 });
    assert.deepEqual(await readConnections(db), expected, JSON.stringify(opts));
  }
});

test('migration v2 deletes dropped watch metrics, their goals and every cursor; re-running is a no-op', async () => {
  const db = await v1Db({ scale: true, hcSample: true, hcCursor: true });
  await migrate(db);
  const ids = (db.raw.prepare('SELECT id FROM samples ORDER BY id').all() as { id: string }[]).map(r => r.id);
  assert.deepEqual(ids, ['demo-w', 'scale-w']);
  assert.deepEqual(
    (await queryGoals(db)).map(g => g.id),
    ['gw'],
  );
  assert.equal((db.raw.prepare('SELECT COUNT(*) AS n FROM sync_state').get() as { n: number }).n, 0);
  await writeConnections(db, { scale: false, watch: true });
  db.raw.prepare('INSERT INTO sync_state VALUES (?, ?)').run('health_connect', '2026-10-02T10:00:00.000Z');
  assert.deepEqual(await migrate(db), { from: 3, to: 3, copied: 0 });
  assert.deepEqual(await readConnections(db), { scale: false, watch: true }, 'a saved choice is never overwritten');
  assert.equal((db.raw.prepare('SELECT COUNT(*) AS n FROM sync_state').get() as { n: number }).n, 1);
});

test('migration v2 → v3 adds daily_log and keeps samples, goals, settings and cursors', async () => {
  const db = await v1Db({ scale: true, hcCursor: true });
  await migrate(db);
  // Leave the database exactly as app version 2 did.
  db.raw.exec('DROP TABLE daily_log; PRAGMA user_version = 2;');
  await writeProfile(db, { heightCm: 175, birthDate: '1990-03-12', sex: 'male' });
  db.raw.prepare('INSERT INTO sync_state VALUES (?, ?)').run('health_connect', '2026-12-01T10:00:00.000Z');
  const before = db.raw.prepare('SELECT * FROM samples ORDER BY id').all();
  assert.deepEqual(await migrate(db), { from: 2, to: 3, copied: 0 });
  assert.deepEqual(db.raw.prepare('SELECT * FROM samples ORDER BY id').all(), before);
  assert.deepEqual(
    (await queryGoals(db)).map(g => g.id),
    ['gw'],
  );
  assert.equal((await readProfile(db)).heightCm, 175);
  assert.equal((db.raw.prepare('SELECT COUNT(*) AS n FROM sync_state').get() as { n: number }).n, 1);
  assert.ok(db.raw.prepare("SELECT name FROM sqlite_master WHERE name = 'daily_log'").get());
  assert.deepEqual(await migrate(db), { from: 3, to: 3, copied: 0 });
});

test('settings, connections and profile round-trip', async () => {
  const db = memoryDb();
  await migrate(db);
  assert.equal(await readSetting(db, 'nope'), null);
  await writeSetting(db, 'k', { a: 1 });
  await writeSetting(db, 'k', { a: 2 });
  assert.deepEqual(await readSetting(db, 'k'), { a: 2 });
  await writeConnections(db, { scale: true, watch: false });
  assert.deepEqual(await readConnections(db), { scale: true, watch: false });
  await writeProfile(db, { heightCm: 175, birthDate: '1990-03-12', sex: 'male' });
  assert.deepEqual(await readProfile(db), { heightCm: 175, birthDate: '1990-03-12', sex: 'male' });
  await writeSetting(db, 'profile', { heightCm: 170, sex: 'x' });
  assert.deepEqual(
    await readProfile(db),
    { heightCm: 170, birthDate: null, sex: null },
    'missing/invalid fields become null',
  );
  db.raw
    .prepare(
      "INSERT INTO sync_state VALUES ('health_connect', '2026-10-01T00:00:00.000Z'), ('demo', '2026-10-01T00:00:00.000Z')",
    )
    .run();
  await deleteSyncState(db, 'health_connect');
  assert.deepEqual(
    db.raw
      .prepare('SELECT source FROM sync_state')
      .all()
      .map(r => (r as { source: string }).source),
    ['demo'],
  );
});

test('goals round-trip and replace by id', async () => {
  const db = memoryDb();
  await migrate(db);
  await upsertGoal(db, { id: 'g', type: 'weight', target: 70, direction: 'down', startAt: '2026-09-01T00:00:00Z' });
  await upsertGoal(db, {
    id: 'g',
    type: 'weight',
    target: 72,
    direction: 'down',
    startAt: '2026-09-01T00:00:00Z',
    deadline: '2026-12-31T00:00:00Z',
  });
  const goals = await queryGoals(db, 'weight');
  assert.equal(goals.length, 1);
  assert.equal(goals[0].target, 72);
  assert.equal(goals[0].deadline, '2026-12-31T00:00:00.000Z');
});
