import * as SQLite from 'expo-sqlite';
import { isDemo } from './runtime';
import type { Sample } from './protocol';
import type { Connections, DataTopic, Goal, HealthSample, MetricType, Profile, SampleSource } from './health/types';
import { emitDataChanged } from './health/events';
import {
  countSamples,
  deleteSyncState,
  insertSamples,
  measurementToSample,
  migrate,
  queryAllSamples,
  queryGoals,
  querySamples,
  readConnections,
  readProfile,
  sampleToMeasurement,
  toIso,
  upsertGoal,
  writeConnections,
  writeProfile,
  type Measurement,
} from './storageCore';

export type { Measurement, SampleCount } from './storageCore';

let database: Promise<SQLite.SQLiteDatabase> | undefined;
async function db() {
  if (!database)
    database = (async () => {
      const connection = await SQLite.openDatabaseAsync(isDemo ? 'pesagens-demo.db' : 'pesagens.db');
      await migrate(connection);
      return connection;
    })().catch(error => {
      database = undefined;
      throw error;
    });
  return database;
}

// ---- Samples -------------------------------------------------------------

/** Samples of one metric, oldest first. Bounds are inclusive on startAt. */
export async function listSamples(type: MetricType, from?: Date | string, to?: Date | string): Promise<HealthSample[]> {
  return querySamples(await db(), type, from, to);
}

/** Every sample (all metrics). Used by the JSON backup. */
export async function listAllSamples(): Promise<HealthSample[]> {
  return queryAllSamples(await db());
}

/** Sample counts per (type, source) with the newest record of each — for Ajustes and Exportar. */
export async function sampleCounts() {
  return countSamples(await db());
}

/** Upsert by id: re-saving never duplicates; a changed value (today's steps) updates the row. Returns how many were new or changed. */
export async function saveSamples(samples: readonly HealthSample[]): Promise<number> {
  const changed = await insertSamples(await db(), samples);
  if (changed) emitDataChanged([...new Set(samples.map(sample => sample.type))]);
  return changed;
}

export async function deleteSample(id: string): Promise<void> {
  const connection = await db();
  const row = await connection.getFirstAsync<{ type: MetricType }>('SELECT type FROM samples WHERE id = ?', id);
  await connection.runAsync('DELETE FROM samples WHERE id = ?', id);
  if (row) emitDataChanged([row.type]);
}

/** Removes everything with source 'demo' (and its sync cursor). Real scale and Health Connect data are untouched. */
export async function clearDemoData(): Promise<number> {
  const connection = await db();
  let removed = 0;
  await connection.withTransactionAsync(async () => {
    removed = (await connection.runAsync("DELETE FROM samples WHERE source = 'demo'")).changes;
    await connection.runAsync("DELETE FROM sync_state WHERE source = 'demo'");
  });
  emitDataChanged(['weight', 'steps', 'sync']);
  return removed;
}

// ---- Goals ---------------------------------------------------------------

export async function listGoals(type?: MetricType): Promise<Goal[]> {
  return queryGoals(await db(), type);
}

/** Insert or replace by id. */
export async function saveGoal(goal: Goal): Promise<void> {
  await upsertGoal(await db(), goal);
  emitDataChanged(['goals']);
}

export async function deleteGoal(id: string): Promise<void> {
  await (await db()).runAsync('DELETE FROM goals WHERE id = ?', id);
  emitDataChanged(['goals']);
}

// ---- Sync state ----------------------------------------------------------

export async function getSyncState(source: SampleSource): Promise<string | null> {
  const row = await (
    await db()
  ).getFirstAsync<{ last_synced_at: string }>('SELECT last_synced_at FROM sync_state WHERE source = ?', source);
  return row?.last_synced_at ?? null;
}

export async function setSyncState(source: SampleSource, lastSyncedAt: Date | string): Promise<void> {
  await (
    await db()
  ).runAsync('INSERT OR REPLACE INTO sync_state (source, last_synced_at) VALUES (?, ?)', source, toIso(lastSyncedAt));
  emitDataChanged(['sync'] satisfies DataTopic[]);
}

export async function listSyncStates(): Promise<{ source: SampleSource; lastSyncedAt: string }[]> {
  const rows = await (
    await db()
  ).getAllAsync<{ source: SampleSource; last_synced_at: string }>('SELECT source, last_synced_at FROM sync_state');
  return rows.map(row => ({ source: row.source, lastSyncedAt: row.last_synced_at }));
}

/** Forgets the cursor of a source, so the next sync backfills again. */
export async function resetSyncState(source: SampleSource): Promise<void> {
  await deleteSyncState(await db(), source);
  emitDataChanged(['sync']);
}

// ---- Settings ------------------------------------------------------------

/** Devices the user chose; null = never chosen (onboarding). */
export async function getConnections(): Promise<Connections | null> {
  return readConnections(await db());
}

export async function saveConnections(connections: Connections): Promise<void> {
  await writeConnections(await db(), connections);
  emitDataChanged(['settings']);
}

export async function getProfile(): Promise<Profile> {
  return readProfile(await db());
}

export async function saveProfile(profile: Profile): Promise<void> {
  await writeProfile(await db(), profile);
  emitDataChanged(['settings']);
}

// ---- Legacy adapters (App.tsx) -------------------------------------------

/** Scale weighings (source 'scale' or 'demo'), newest first, in the legacy shape. */
export async function listMeasurements(): Promise<Measurement[]> {
  const samples = await listSamples('weight');
  return samples
    .filter(sample => sample.source === 'scale' || sample.source === 'demo')
    .reverse()
    .map(sampleToMeasurement);
}

export async function saveMeasurement(sample: Sample): Promise<void> {
  await saveSamples([measurementToSample({ ...sample, id: sample.sessionId })]);
}

export async function deleteMeasurement(id: string): Promise<void> {
  await deleteSample(id);
}
