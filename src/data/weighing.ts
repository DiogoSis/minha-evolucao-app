// Scale reading ⇄ weight sample. Pure (tested in Node).
import type { Sample } from '../domain/scale/protocol.ts';
import type { HealthSample } from '../domain/types.ts';
import { toIso } from './sql.ts';

/** A scale reading as saved (the v0 `measurements` row shape). Kept whole in the sample's `data`. */
export type Measurement = Sample & { id: string };

/** Scale record → weight sample. The whole original record is preserved in `data`. */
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

/** A stable scale reading of a capture session → weight sample (id = session, so re-saving never duplicates). */
export const weighingToSample = (sample: Sample): HealthSample =>
  measurementToSample({ ...sample, id: sample.sessionId });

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
