// Incremental sync, pure apart from the injected store (tested in Node with fakes).
import { DAY_MS } from '../domain/dates.ts';
import type { HealthSource } from './source.ts';
import type { HealthSample, SampleSource } from '../domain/types.ts';

/** imported = rows inserted or changed (store.saveSamples upserts; today's step total grows during the day). */
export type SyncResult = { imported: number; error?: string; syncedAt?: string; from?: string };

export type SyncStore = {
  getSyncState(source: SampleSource): Promise<string | null>;
  setSyncState(source: SampleSource, lastSyncedAt: string): Promise<void>;
  /** Upsert by id; returns how many rows were inserted or actually changed. */
  saveSamples(samples: readonly HealthSample[]): Promise<number>;
};

export const INITIAL_SYNC_DAYS = 90;
/**
 * Re-read a little before the cursor: late-arriving data (a watch that syncs hours later) and the
 * still-growing totals of yesterday/today. Sources start at local midnight; the upsert keeps it idempotent.
 */
export const SYNC_OVERLAP_HOURS = 48;

/** Start of the window to read: 90 days back the first time, otherwise the cursor minus the overlap. */
export function syncWindowStart(lastSyncedAt: string | null, now: Date): Date {
  const initial = new Date(now.getTime() - INITIAL_SYNC_DAYS * DAY_MS);
  if (!lastSyncedAt) return initial;
  const cursor = Date.parse(lastSyncedAt);
  if (!Number.isFinite(cursor) || cursor > now.getTime()) return initial;
  return new Date(Math.max(initial.getTime(), cursor - SYNC_OVERLAP_HOURS * 3_600_000));
}

/** Never throws: failures come back as `error` (pt-BR, actionable) and leave the cursor untouched. */
export async function syncHealth(source: HealthSource, store: SyncStore, now: Date = new Date()): Promise<SyncResult> {
  try {
    const availability = await source.available();
    if (!availability.available) return { imported: 0, error: availability.message };
    const from = syncWindowStart(await store.getSyncState(source.id), now);
    const samples = await source.read(from, now);
    const imported = await store.saveSamples(samples);
    const syncedAt = now.toISOString();
    await store.setSyncState(source.id, syncedAt);
    return { imported, syncedAt, from: from.toISOString() };
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'HealthSourceError'
        ? error.message
        : 'Não foi possível sincronizar agora. Verifique se o Health Connect está instalado e tente de novo.';
    return { imported: 0, error: message };
  }
}
