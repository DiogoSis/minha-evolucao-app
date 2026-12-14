// The app's database: opens expo-sqlite, runs the migrations, delegates to the repositories and announces
// every write with emitDataChanged (hooks reload by topic). All SQL lives in ./repositories.
import * as SQLite from 'expo-sqlite';
import type { ActivityEntry, DailyLog } from '../domain/nutrition/activities';
import type { NutritionPrefs } from '../domain/nutrition/preferences';
import type { Sample } from '../domain/scale/protocol';
import type { Connections, Goal, HealthSample, MetricType, Profile, SampleSource } from '../domain/types';
import { isDemo } from '../app/runtime';
import { emitDataChanged } from './events';
import { migrate } from './migrations';
import { addWaterMl, queryDailyLogs, readDailyLog, writeActivities } from './repositories/dailyLog';
import { deleteGoalById, queryGoals, upsertGoal } from './repositories/goals';
import {
  countSamples,
  deleteDemoData,
  deleteSampleById,
  insertSamples,
  queryAllSamples,
  querySamples,
  type SampleCount,
} from './repositories/samples';
import {
  readConnections,
  readNutritionPrefs,
  readProfile,
  writeConnections,
  writeNutritionPrefs,
  writeProfile,
} from './repositories/settings';
import {
  deleteSyncState,
  querySyncStates,
  readSyncState,
  writeSyncState,
  type SyncCursor,
} from './repositories/syncState';
import { weighingToSample } from './weighing';

export type { SampleCount } from './repositories/samples';
export type { SyncCursor } from './repositories/syncState';

const DB_NAME = isDemo ? 'pesagens-demo.db' : 'pesagens.db';

let database: Promise<SQLite.SQLiteDatabase> | undefined;
/** Opens and migrates once; a failed open is retried on the next call. */
function db(): Promise<SQLite.SQLiteDatabase> {
  database ??= (async () => {
    const connection = await SQLite.openDatabaseAsync(DB_NAME);
    await migrate(connection);
    return connection;
  })().catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

/** Opens (and migrates) the database. Rejects when it cannot be opened. */
export async function openStorage(): Promise<void> {
  await db();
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
export async function sampleCounts(): Promise<SampleCount[]> {
  return countSamples(await db());
}

/** Upsert by id: re-saving never duplicates; a changed value (today's steps) updates the row. Returns how many were new or changed. */
export async function saveSamples(samples: readonly HealthSample[]): Promise<number> {
  const changed = await insertSamples(await db(), samples);
  if (changed) emitDataChanged(new Set(samples.map(sample => sample.type)));
  return changed;
}

export async function deleteSample(id: string): Promise<void> {
  const type = await deleteSampleById(await db(), id);
  if (type) emitDataChanged([type]);
}

/** Saves a stable scale reading as a weight sample (id = capture session, so re-saving never duplicates). */
export async function saveWeighing(sample: Sample): Promise<void> {
  await saveSamples([weighingToSample(sample)]);
}

/** Removes everything with source 'demo' (and its sync cursor). Real scale and Health Connect data are untouched. */
export async function clearDemoData(): Promise<number> {
  const removed = await deleteDemoData(await db());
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
  await deleteGoalById(await db(), id);
  emitDataChanged(['goals']);
}

// ---- Sync state ----------------------------------------------------------

export async function getSyncState(source: SampleSource): Promise<string | null> {
  return readSyncState(await db(), source);
}

export async function setSyncState(source: SampleSource, lastSyncedAt: Date | string): Promise<void> {
  await writeSyncState(await db(), source, lastSyncedAt);
  emitDataChanged(['sync']);
}

export async function listSyncStates(): Promise<SyncCursor[]> {
  return querySyncStates(await db());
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

export async function getNutritionPrefs(): Promise<NutritionPrefs> {
  return readNutritionPrefs(await db());
}

export async function saveNutritionPrefs(prefs: NutritionPrefs): Promise<void> {
  await writeNutritionPrefs(await db(), prefs);
  emitDataChanged(['settings']);
}

// ---- Daily log (water and the "treinei hoje" checklist) -----------------

/** What was logged on a local day ('YYYY-MM-DD'); empty when nothing. */
export async function getDailyLog(day: string): Promise<DailyLog> {
  return readDailyLog(await db(), day);
}

export async function listDailyLogs(from: string, to: string): Promise<DailyLog[]> {
  return queryDailyLogs(await db(), from, to);
}

/** Adds water to the day (negative ml undoes, never below 0). Returns the day's new total. */
export async function addWater(day: string, ml: number): Promise<number> {
  const total = await addWaterMl(await db(), day, ml);
  emitDataChanged(['daily']);
  return total;
}

/** Replaces the activities checked on the day. */
export async function saveActivities(day: string, activities: readonly ActivityEntry[]): Promise<void> {
  await writeActivities(await db(), day, activities);
  emitDataChanged(['daily']);
}
