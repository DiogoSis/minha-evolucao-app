// Pure SQL + conversion layer. No Expo imports: tested with `node --test` against node:sqlite.
import {
  EMPTY_PROFILE,
  type Connections,
  type Goal,
  type HealthSample,
  type MetricType,
  type Profile,
  type SampleSource,
} from './health/types.ts';
import type { Sample } from './protocol.ts';

export type Measurement = Sample & { id: string };
export type SqlParam = string | number | null;

/** The subset of expo-sqlite's SQLiteDatabase used here (also implemented by the test adapter). */
export interface SqlDb {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqlParam[]): Promise<{ changes: number }>;
  getAllAsync<T>(source: string, ...params: SqlParam[]): Promise<T[]>;
  getFirstAsync<T>(source: string, ...params: SqlParam[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export const SCHEMA_VERSION = 2;
/** Metric types dropped in v2 (watch now only provides steps). Their samples and goals are deleted by the migration. */
export const REMOVED_TYPES = ['heart_rate', 'resting_heart_rate', 'hrv', 'stress', 'sleep'] as const;

const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS measurements (id TEXT PRIMARY KEY NOT NULL, received_at TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS samples (
  id TEXT PRIMARY KEY NOT NULL, type TEXT NOT NULL, start_at TEXT NOT NULL, end_at TEXT NOT NULL,
  value REAL NOT NULL, unit TEXT NOT NULL, source TEXT NOT NULL, origin TEXT, data TEXT);
CREATE INDEX IF NOT EXISTS samples_type_start ON samples (type, start_at);
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY NOT NULL, type TEXT NOT NULL, target REAL NOT NULL, direction TEXT NOT NULL,
  start_at TEXT NOT NULL, deadline TEXT);
CREATE TABLE IF NOT EXISTS sync_state (source TEXT PRIMARY KEY NOT NULL, last_synced_at TEXT NOT NULL);
`;

const SCHEMA_V2 = 'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);';

const INSERT_SAMPLE =
  'INSERT OR IGNORE INTO samples (id, type, start_at, end_at, value, unit, source, origin, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
/** Upsert that only touches the row (and counts a change) when something actually differs — today's steps grow during the day. */
const UPSERT_SAMPLE = `INSERT INTO samples (id, type, start_at, end_at, value, unit, source, origin, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET type = excluded.type, start_at = excluded.start_at, end_at = excluded.end_at, value = excluded.value,
    unit = excluded.unit, source = excluded.source, origin = excluded.origin, data = excluded.data
  WHERE samples.value IS NOT excluded.value OR samples.end_at IS NOT excluded.end_at OR samples.start_at IS NOT excluded.start_at
    OR samples.origin IS NOT excluded.origin OR samples.data IS NOT excluded.data`;

export type SampleRow = {
  id: string;
  type: string;
  start_at: string;
  end_at: string;
  value: number;
  unit: string;
  source: string;
  origin: string | null;
  data: string | null;
};
export type GoalRow = {
  id: string;
  type: string;
  target: number;
  direction: string;
  start_at: string;
  deadline: string | null;
};

/** Canonical UTC ISO string so lexical order in SQLite equals chronological order. */
export function toIso(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Data inválida: ${String(value)}`);
  return date.toISOString();
}

/** Legacy scale record → weight sample. The whole original record is preserved in `data`. */
export function measurementToSample(record: Measurement): HealthSample {
  const at = toIso(record.receivedAt);
  return {
    id: record.id,
    type: 'weight',
    startAt: at,
    endAt: at,
    value: record.weightKg,
    unit: 'kg',
    source: record.source === 'demo' ? 'demo' : 'scale',
    data: record,
  };
}

function isMeasurement(data: unknown): data is Measurement {
  return (
    typeof data === 'object' &&
    data !== null &&
    typeof (data as Measurement).weightKg === 'number' &&
    typeof (data as Measurement).receivedAt === 'string'
  );
}

/** Weight sample → legacy shape used by App.tsx. Samples without scale data get neutral fields. */
export function sampleToMeasurement(sample: HealthSample): Measurement {
  if (isMeasurement(sample.data)) return { ...sample.data, id: sample.id, weightKg: sample.value };
  return {
    id: sample.id,
    sessionId: sample.id,
    weightKg: sample.value,
    receivedAt: sample.startAt,
    stable: true,
    unit: 'kg',
    rawHex: '',
    embeddedAddress: '',
    impedanceRaw: 0,
    parserVersion: '',
    deviceId: sample.origin ?? sample.source,
    source: sample.source === 'demo' ? 'demo' : undefined,
  };
}

/** Row of the legacy `measurements` table → sample, or null when the JSON is unusable (it stays in the backup table). */
export function legacyRowToSample(row: { id: string; received_at: string; data: string }): HealthSample | null {
  try {
    const parsed: unknown = JSON.parse(row.data);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = { receivedAt: row.received_at, ...(parsed as Partial<Measurement>), id: row.id } as Measurement;
    if (typeof record.weightKg !== 'number' || !Number.isFinite(record.weightKg)) return null;
    return measurementToSample(record);
  } catch {
    return null;
  }
}

export function sampleToParams(sample: HealthSample): SqlParam[] {
  return [
    sample.id,
    sample.type,
    toIso(sample.startAt),
    toIso(sample.endAt),
    sample.value,
    sample.unit,
    sample.source,
    sample.origin ?? null,
    sample.data === undefined ? null : JSON.stringify(sample.data),
  ];
}

export function rowToSample(row: SampleRow): HealthSample {
  const sample: HealthSample = {
    id: row.id,
    type: row.type as MetricType,
    startAt: row.start_at,
    endAt: row.end_at,
    value: row.value,
    unit: row.unit,
    source: row.source as SampleSource,
  };
  if (row.origin != null) sample.origin = row.origin;
  if (row.data != null) {
    try {
      sample.data = JSON.parse(row.data);
    } catch {
      sample.data = row.data;
    }
  }
  return sample;
}

export function rowToGoal(row: GoalRow): Goal {
  const goal: Goal = {
    id: row.id,
    type: row.type as MetricType,
    target: row.target,
    direction: row.direction as Goal['direction'],
    startAt: row.start_at,
  };
  if (row.deadline != null) goal.deadline = row.deadline;
  return goal;
}

/**
 * Idempotent migration guarded by PRAGMA user_version, one transaction per version.
 * v1: creates the tables and COPIES `measurements` into `samples` (the old table is kept as backup).
 * v2: adds `settings`, infers the connections of existing users (scale weighings → scale; any Health Connect
 * sample or cursor → watch), then deletes the dropped watch metrics and every sync cursor (steps backfill 90 days).
 */
export async function migrate(db: SqlDb): Promise<{ from: number; to: number; copied: number }> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = Number(row?.user_version ?? 0);
  let copied = 0;
  if (from < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(SCHEMA_V1);
      const legacy = await db.getAllAsync<{ id: string; received_at: string; data: string }>(
        'SELECT id, received_at, data FROM measurements',
      );
      for (const item of legacy) {
        const sample = legacyRowToSample(item);
        if (sample) copied += (await db.runAsync(INSERT_SAMPLE, ...sampleToParams(sample))).changes;
      }
      await db.execAsync('PRAGMA user_version = 1');
    });
  }
  if (from < 2) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(SCHEMA_V2);
      if (!(await readSetting(db, 'connections'))) {
        const scale = !!(await db.getFirstAsync(
          "SELECT 1 AS x FROM samples WHERE type = 'weight' AND source = 'scale' LIMIT 1",
        ));
        const watch =
          !!(await db.getFirstAsync("SELECT 1 AS x FROM samples WHERE source = 'health_connect' LIMIT 1")) ||
          !!(await db.getFirstAsync("SELECT 1 AS x FROM sync_state WHERE source = 'health_connect' LIMIT 1"));
        if (scale || watch) await writeConnections(db, { scale, watch });
      }
      const marks = REMOVED_TYPES.map(() => '?').join(', ');
      await db.runAsync(`DELETE FROM samples WHERE type IN (${marks})`, ...REMOVED_TYPES);
      await db.runAsync(`DELETE FROM goals WHERE type IN (${marks})`, ...REMOVED_TYPES);
      await db.execAsync('DELETE FROM sync_state');
      await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    });
  }
  return { from, to: Math.max(from, SCHEMA_VERSION), copied };
}

/** Upsert in one transaction. Returns how many rows were new or actually changed (identical re-saves count 0). */
export async function insertSamples(db: SqlDb, samples: readonly HealthSample[]): Promise<number> {
  if (!samples.length) return 0;
  let changed = 0;
  await db.withTransactionAsync(async () => {
    for (const sample of samples) changed += (await db.runAsync(UPSERT_SAMPLE, ...sampleToParams(sample))).changes;
  });
  return changed;
}

/** Samples of one type ordered by start (ascending). `from`/`to` are inclusive bounds on start_at. */
export async function querySamples(
  db: SqlDb,
  type: MetricType,
  from?: Date | string,
  to?: Date | string,
): Promise<HealthSample[]> {
  const rows = await db.getAllAsync<SampleRow>(
    'SELECT * FROM samples WHERE type = ? AND start_at >= ? AND start_at <= ? ORDER BY start_at ASC, id ASC',
    type,
    from === undefined ? '' : toIso(from),
    to === undefined ? '9999' : toIso(to),
  );
  return rows.map(rowToSample);
}

export async function queryAllSamples(db: SqlDb): Promise<HealthSample[]> {
  return (await db.getAllAsync<SampleRow>('SELECT * FROM samples ORDER BY type ASC, start_at ASC, id ASC')).map(
    rowToSample,
  );
}

export async function upsertGoal(db: SqlDb, goal: Goal): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO goals (id, type, target, direction, start_at, deadline) VALUES (?, ?, ?, ?, ?, ?)',
    goal.id,
    goal.type,
    goal.target,
    goal.direction,
    toIso(goal.startAt),
    goal.deadline ? toIso(goal.deadline) : null,
  );
}

export async function queryGoals(db: SqlDb, type?: MetricType): Promise<Goal[]> {
  const rows = type
    ? await db.getAllAsync<GoalRow>('SELECT * FROM goals WHERE type = ? ORDER BY start_at DESC', type)
    : await db.getAllAsync<GoalRow>('SELECT * FROM goals ORDER BY start_at DESC');
  return rows.map(rowToGoal);
}

export type SampleCount = {
  type: MetricType;
  source: SampleSource;
  count: number;
  lastAt: string;
  origin: string | null;
};

/** How many samples exist per (type, source), with the newest start and the origin of that newest record. */
export async function countSamples(db: SqlDb): Promise<SampleCount[]> {
  const rows = await db.getAllAsync<{
    type: string;
    source: string;
    count: number;
    last_at: string;
    origin: string | null;
  }>(
    `SELECT type, source, COUNT(*) AS count, MAX(start_at) AS last_at,
       (SELECT origin FROM samples s2 WHERE s2.type = s.type AND s2.source = s.source ORDER BY s2.start_at DESC LIMIT 1) AS origin
     FROM samples s GROUP BY type, source ORDER BY type, source`,
  );
  return rows.map(r => ({
    type: r.type as MetricType,
    source: r.source as SampleSource,
    count: Number(r.count),
    lastAt: r.last_at,
    origin: r.origin,
  }));
}

// ---- Settings (JSON values) ------------------------------------------------

export async function readSetting<T>(db: SqlDb, key: string): Promise<T | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export async function writeSetting(db: SqlDb, key: string, value: unknown): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}

/** null = never chosen (show onboarding). */
export async function readConnections(db: SqlDb): Promise<Connections | null> {
  const value = await readSetting<Partial<Connections>>(db, 'connections');
  if (!value || typeof value !== 'object') return null;
  return { scale: value.scale === true, watch: value.watch === true };
}

export async function writeConnections(db: SqlDb, connections: Connections): Promise<void> {
  await writeSetting(db, 'connections', { scale: !!connections.scale, watch: !!connections.watch });
}

/** Stored profile with every field present (EMPTY_PROFILE when never saved; invalid fields become null). */
export async function readProfile(db: SqlDb): Promise<Profile> {
  const value = await readSetting<Partial<Profile>>(db, 'profile');
  if (!value || typeof value !== 'object') return { ...EMPTY_PROFILE };
  return {
    heightCm: typeof value.heightCm === 'number' && Number.isFinite(value.heightCm) ? value.heightCm : null,
    birthDate:
      typeof value.birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.birthDate) ? value.birthDate : null,
    sex: value.sex === 'male' || value.sex === 'female' ? value.sex : null,
  };
}

export async function writeProfile(db: SqlDb, profile: Profile): Promise<void> {
  await writeSetting(db, 'profile', {
    heightCm: profile.heightCm ?? null,
    birthDate: profile.birthDate ?? null,
    sex: profile.sex ?? null,
  });
}

export async function deleteSyncState(db: SqlDb, source: SampleSource): Promise<void> {
  await db.runAsync('DELETE FROM sync_state WHERE source = ?', source);
}
