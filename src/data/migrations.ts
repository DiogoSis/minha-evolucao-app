// Schema and migrations, versioned by PRAGMA user_version. Pure (tested in Node against node:sqlite).
import { INSERT_SAMPLE, sampleToParams } from './repositories/samples.ts';
import { readSetting, writeConnections } from './repositories/settings.ts';
import type { SqlDb } from './sql.ts';
import { legacyRowToSample } from './weighing.ts';

export const SCHEMA_VERSION = 3;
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

/** One row per local day the person logged something: water (ml) and activities (JSON `[{ sport, minutes }]`). */
const SCHEMA_V3 = `
CREATE TABLE IF NOT EXISTS daily_log (
  day TEXT PRIMARY KEY NOT NULL, water_ml INTEGER NOT NULL DEFAULT 0, activities TEXT NOT NULL DEFAULT '[]');
`;

const exists = async (db: SqlDb, sql: string) => !!(await db.getFirstAsync(sql));

/** v1: creates the tables and COPIES `measurements` into `samples` (the old table is kept as backup). Returns rows copied. */
async function migrateToV1(db: SqlDb): Promise<number> {
  let copied = 0;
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
  return copied;
}

/**
 * v2: adds `settings`, infers the connections of existing users (scale weighings → scale; any Health Connect
 * sample or cursor → watch), then deletes the dropped watch metrics and every sync cursor (steps backfill 90 days).
 */
async function migrateToV2(db: SqlDb): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(SCHEMA_V2);
    if (!(await readSetting(db, 'connections'))) {
      const scale = await exists(db, "SELECT 1 AS x FROM samples WHERE type = 'weight' AND source = 'scale' LIMIT 1");
      const watch =
        (await exists(db, "SELECT 1 AS x FROM samples WHERE source = 'health_connect' LIMIT 1")) ||
        (await exists(db, "SELECT 1 AS x FROM sync_state WHERE source = 'health_connect' LIMIT 1"));
      if (scale || watch) await writeConnections(db, { scale, watch });
    }
    const marks = REMOVED_TYPES.map(() => '?').join(', ');
    await db.runAsync(`DELETE FROM samples WHERE type IN (${marks})`, ...REMOVED_TYPES);
    await db.runAsync(`DELETE FROM goals WHERE type IN (${marks})`, ...REMOVED_TYPES);
    await db.execAsync('DELETE FROM sync_state');
    await db.execAsync('PRAGMA user_version = 2');
  });
}

/** v3: adds `daily_log` (water and the "treinei hoje" checklist). Nothing else changes. */
async function migrateToV3(db: SqlDb): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(SCHEMA_V3);
    await db.execAsync('PRAGMA user_version = 3');
  });
}

/** Idempotent migration guarded by PRAGMA user_version, one transaction per version. */
export async function migrate(db: SqlDb): Promise<{ from: number; to: number; copied: number }> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = Number(row?.user_version ?? 0);
  const copied = from < 1 ? await migrateToV1(db) : 0;
  if (from < 2) await migrateToV2(db);
  if (from < 3) await migrateToV3(db);
  return { from, to: Math.max(from, SCHEMA_VERSION), copied };
}
