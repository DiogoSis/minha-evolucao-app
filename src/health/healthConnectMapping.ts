// Pure conversion of Health Connect aggregates → HealthSample. No native imports (tested in Node).
import { METRIC_UNITS } from './types.ts';
import type { HealthSample, StepsData } from './types.ts';

/** One bucket of aggregateGroupByPeriod('Steps', DAYS × 1). Times are zone-less LocalDateTime strings. */
export type HcStepsDay = {
  result: { COUNT_TOTAL?: number; dataOrigins?: string[] };
  startTime: string;
  endTime: string;
};

const pad = (n: number) => String(n).padStart(2, '0');
const localKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Java LocalDateTime.toString() ("2026-10-16T00:00", "…T00:00:05", "…T00:00:05.123") in the device's zone.
 * Strings that carry a zone (Z / ±hh:mm) are parsed as instants. Invalid → null.
 */
export function parseLocalDateTime(text: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?$/.exec(text?.trim() ?? '');
  if (!m) {
    if (!/(Z|[+-]\d{2}:?\d{2})$/.test(text ?? '')) return null;
    const t = Date.parse(text);
    return Number.isFinite(t) ? new Date(t) : null;
  }
  const [y, mo, d, h, mi, s = '0', frac = '0'] = m.slice(1);
  const date = new Date(+y, +mo - 1, +d, +h, +mi, +s, Math.floor(Number(`0.${frac}`) * 1000));
  return date.getFullYear() === +y && date.getMonth() === +mo - 1 && date.getDate() === +d ? date : null;
}

/**
 * One local day of steps. Health Connect already deduplicated phone + watch by app priority.
 * Days without contributing apps (or without a count) are skipped, never stored as 0.
 */
export function stepsDayToSample(bucket: HcStepsDay): HealthSample | null {
  const origins = (bucket.result?.dataOrigins ?? []).filter(Boolean);
  const count = bucket.result?.COUNT_TOTAL;
  if (!origins.length || typeof count !== 'number' || !Number.isFinite(count) || count < 0) return null;
  const start = parseLocalDateTime(bucket.startTime);
  if (!start) return null;
  const midnight = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const end = parseLocalDateTime(bucket.endTime);
  const data: StepsData = { origins };
  return {
    id: `hc:steps:${localKey(midnight)}`,
    type: 'steps',
    startAt: midnight.toISOString(),
    endAt: (end && end > midnight ? end : midnight).toISOString(),
    value: Math.round(count),
    unit: METRIC_UNITS.steps,
    source: 'health_connect',
    origin: origins[0],
    data,
  };
}
