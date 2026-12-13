// SQL for the `sync_state` table (one cursor per source). Pure (tested in Node against node:sqlite).
import type { SampleSource } from '../../domain/types.ts';
import { toIso, type SqlDb } from '../sql.ts';

export type SyncCursor = { source: SampleSource; lastSyncedAt: string };

export async function readSyncState(db: SqlDb, source: SampleSource): Promise<string | null> {
  const row = await db.getFirstAsync<{ last_synced_at: string }>(
    'SELECT last_synced_at FROM sync_state WHERE source = ?',
    source,
  );
  return row?.last_synced_at ?? null;
}

export async function writeSyncState(db: SqlDb, source: SampleSource, lastSyncedAt: Date | string): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO sync_state (source, last_synced_at) VALUES (?, ?)',
    source,
    toIso(lastSyncedAt),
  );
}

export async function querySyncStates(db: SqlDb): Promise<SyncCursor[]> {
  const rows = await db.getAllAsync<{ source: SampleSource; last_synced_at: string }>(
    'SELECT source, last_synced_at FROM sync_state',
  );
  return rows.map(row => ({ source: row.source, lastSyncedAt: row.last_synced_at }));
}

export async function deleteSyncState(db: SqlDb, source: SampleSource): Promise<void> {
  await db.runAsync('DELETE FROM sync_state WHERE source = ?', source);
}
