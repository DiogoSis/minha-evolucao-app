// SQL for `daily_log` (water and activities per local day). Pure (tested in Node against node:sqlite).
import {
  assertDayKey,
  emptyDailyLog,
  sanitizeActivities,
  type ActivityEntry,
  type DailyLog,
} from '../../domain/nutrition/activities.ts';
import type { SqlDb } from '../sql.ts';

type Row = { day: string; water_ml: number; activities: string };

function rowToLog(row: Row): DailyLog {
  let activities: unknown = [];
  try {
    activities = JSON.parse(row.activities);
  } catch {
    /* broken JSON → no activities */
  }
  return { day: row.day, waterMl: Math.max(0, Number(row.water_ml) || 0), activities: sanitizeActivities(activities) };
}

/** The day's log; an empty one when nothing was logged. */
export async function readDailyLog(db: SqlDb, day: string): Promise<DailyLog> {
  const row = await db.getFirstAsync<Row>(
    'SELECT day, water_ml, activities FROM daily_log WHERE day = ?',
    assertDayKey(day),
  );
  return row ? rowToLog(row) : emptyDailyLog(day);
}

/** Logs of the days in [from, to] (inclusive day keys), oldest first. Days without a row are omitted. */
export async function queryDailyLogs(db: SqlDb, from: string, to: string): Promise<DailyLog[]> {
  const rows = await db.getAllAsync<Row>(
    'SELECT day, water_ml, activities FROM daily_log WHERE day >= ? AND day <= ? ORDER BY day',
    assertDayKey(from),
    assertDayKey(to),
  );
  return rows.map(rowToLog);
}

/** Adds `ml` (negative to undo) to the day's water, never below 0. Returns the new total. */
export async function addWaterMl(db: SqlDb, day: string, ml: number): Promise<number> {
  const delta = Math.round(ml);
  await db.runAsync(
    `INSERT INTO daily_log (day, water_ml) VALUES (?, MAX(0, ?))
     ON CONFLICT(day) DO UPDATE SET water_ml = MAX(0, water_ml + ?)`,
    assertDayKey(day),
    delta,
    delta,
  );
  return (await readDailyLog(db, day)).waterMl;
}

/** Replaces the day's checked activities (invalid entries are dropped). Returns what was stored. */
export async function writeActivities(
  db: SqlDb,
  day: string,
  activities: readonly ActivityEntry[],
): Promise<ActivityEntry[]> {
  const clean = sanitizeActivities(activities);
  await db.runAsync(
    `INSERT INTO daily_log (day, activities) VALUES (?, ?)
     ON CONFLICT(day) DO UPDATE SET activities = excluded.activities`,
    assertDayKey(day),
    JSON.stringify(clean),
  );
  return clean;
}
