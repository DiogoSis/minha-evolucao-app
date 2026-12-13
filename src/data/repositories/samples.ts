// SQL for the `samples` table. Pure (tested in Node against node:sqlite).
import type { HealthSample, MetricType, SampleSource } from '../../domain/types.ts';
import { toIso, type SqlDb, type SqlParam } from '../sql.ts';

const COLUMNS = 'id, type, start_at, end_at, value, unit, source, origin, data';
/** Plain insert that keeps an existing row (used by the v1 migration copy). */
export const INSERT_SAMPLE = `INSERT OR IGNORE INTO samples (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
/** Upsert that only touches the row (and counts a change) when something actually differs — today's steps grow during the day. */
const UPSERT_SAMPLE = `INSERT INTO samples (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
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
  const rows = await db.getAllAsync<SampleRow>('SELECT * FROM samples ORDER BY type ASC, start_at ASC, id ASC');
  return rows.map(rowToSample);
}

/** Deletes one sample. Returns its metric (to announce the change), or null when it did not exist. */
export async function deleteSampleById(db: SqlDb, id: string): Promise<MetricType | null> {
  const row = await db.getFirstAsync<{ type: MetricType }>('SELECT type FROM samples WHERE id = ?', id);
  await db.runAsync('DELETE FROM samples WHERE id = ?', id);
  return row?.type ?? null;
}

/** Removes every demo sample and the demo sync cursor in one transaction. Returns how many samples went away. */
export async function deleteDemoData(db: SqlDb): Promise<number> {
  let removed = 0;
  await db.withTransactionAsync(async () => {
    removed = (await db.runAsync("DELETE FROM samples WHERE source = 'demo'")).changes;
    await db.runAsync("DELETE FROM sync_state WHERE source = 'demo'");
  });
  return removed;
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
