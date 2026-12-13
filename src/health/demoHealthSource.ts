// Deterministic demo data (Expo Go): same calendar date → same values, so re-syncing never duplicates.
import { METRIC_UNITS } from './types.ts';
import type { HealthSample, MetricType, StepsData } from './types.ts';
import type { HealthSource } from './source.ts';

const DAY = 86_400_000;
const DEMO_METRICS: MetricType[] = ['weight', 'steps'];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
/** mulberry32 PRNG seeded per (day, salt). */
function rng(day: string, salt: string): () => number {
  let a = hash(`${day}|${salt}`);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pad = (n: number) => String(n).padStart(2, '0');
const localKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const round = (n: number, step: number) => Math.round(n / step) * step;
const at = (day: Date, hours: number, minutes = 0) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
/** Days since 2026-07-01 (UTC calendar), used for the slow weight trend. */
const trendDay = (d: Date) =>
  Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 6, 1)) / DAY);

/** Full-day step total, or null for a day without data (~15%, e.g. watch left on the charger). */
function stepsFor(day: Date): number | null {
  const r = rng(localKey(day), 'steps');
  if (r() < 0.15) return null;
  const dow = day.getDay();
  if (dow === 6) return Math.round(4000 + r() * 9000);
  if (dow === 0) return Math.round(3000 + r() * 6000);
  return Math.round(6000 + r() * 4000);
}

/**
 * All demo samples belonging to one local calendar day. Steps are one daily total (startAt = local
 * midnight); when `now` falls inside the day, the total is partial, proportional to the elapsed time.
 */
export function demoSamplesForDay(day: Date, now: Date = new Date()): HealthSample[] {
  const key = localKey(day);
  const out: HealthSample[] = [];
  const sample = (type: MetricType, start: Date, end: Date, value: number, data?: unknown): HealthSample => ({
    id: `demo:${type}:${key}`,
    type,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    value,
    unit: METRIC_UNITS[type],
    source: 'demo',
    origin: 'demo',
    ...(data === undefined ? {} : { data }),
  });

  const weighs = rng(key, 'weight');
  if (weighs() < 0.82) {
    const weekendBump = day.getDay() === 1 ? 0.35 : 0;
    const kg = Math.min(95, Math.max(60, 80 - 0.03 * trendDay(day) + (weighs() - 0.5) * 0.7 + weekendBump));
    const time = at(day, 7, 10 + Math.floor(weighs() * 20));
    out.push(sample('weight', time, time, Number(round(kg, 0.05).toFixed(2)), { demo: true }));
  }

  const total = stepsFor(day);
  const midnight = at(day, 0),
    next = at(new Date(midnight.getTime() + DAY * 1.5), 0);
  if (total !== null && now > midnight) {
    const end = now < next ? now : next;
    const fraction = (end.getTime() - midnight.getTime()) / (next.getTime() - midnight.getTime());
    const data: StepsData = { origins: ['demo'] };
    out.push(sample('steps', midnight, end, Math.round(total * fraction), data));
  }
  return out;
}

/**
 * Demo samples with startAt in [local midnight of `from`, to] that already finished by `to`
 * (like Health Connect: the window starts at midnight so a day's step total is never cut).
 */
export function generateDemoSamples(from: Date, to: Date): HealthSample[] {
  const out: HealthSample[] = [];
  const toMs = to.getTime(),
    fromMs = at(from, 0).getTime();
  for (let day = at(from, 0); day.getTime() <= toMs; day = at(new Date(day.getTime() + DAY * 1.5), 0)) {
    for (const s of demoSamplesForDay(day, to)) {
      const start = Date.parse(s.startAt);
      if (start >= fromMs && start <= toMs && Date.parse(s.endAt) <= toMs) out.push(s);
    }
  }
  return out;
}

export const demoHealthSource: HealthSource = {
  id: 'demo',
  name: 'Dados de demonstração',
  metrics: DEMO_METRICS,
  available: async () => ({ available: true }),
  requestPermissions: async () => ({ granted: [...DEMO_METRICS], denied: [] }),
  grantedPermissions: async () => [...DEMO_METRICS],
  read: async (from, to) => generateDemoSamples(from, to),
  openSettings: () => {},
};
