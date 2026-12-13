/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLocalDateTime, stepsDayToSample } from '../src/platform/health/healthConnectMapping.ts';
import { demoHealthSource, demoSamplesForDay, generateDemoSamples } from '../src/platform/health/demoHealthSource.ts';
import { syncHealth, syncWindowStart, type SyncStore } from '../src/sync/syncHealth.ts';
import { HealthSourceError, type HealthSource } from '../src/platform/health/source.ts';
import { dailySeries, slope } from '../src/domain/series.ts';
import type { HealthSample, SampleSource } from '../src/domain/types.ts';

const SH = 'com.sec.android.app.shealth';
const local = (y: number, m: number, d: number, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi);

test('parseLocalDateTime reads zone-less Health Connect LocalDateTime in the device zone', () => {
  assert.equal(parseLocalDateTime('2026-10-16T00:00')?.getTime(), local(2026, 10, 16).getTime());
  assert.equal(parseLocalDateTime('2026-10-16T13:45:30')?.getTime(), new Date(2026, 9, 16, 13, 45, 30).getTime());
  assert.equal(
    parseLocalDateTime('2026-10-16T13:45:30.250')?.getTime(),
    new Date(2026, 9, 16, 13, 45, 30, 250).getTime(),
  );
  assert.equal(
    parseLocalDateTime('2026-10-16T03:00:00Z')?.toISOString(),
    '2026-10-16T03:00:00.000Z',
    'zoned strings are instants',
  );
  assert.equal(parseLocalDateTime('2026-02-30T00:00'), null);
  assert.equal(parseLocalDateTime('garbage'), null);
});

test('stepsDayToSample: one sample per local day with deterministic id and origins', () => {
  const bucket = {
    startTime: '2026-10-15T00:00',
    endTime: '2026-10-16T00:00',
    result: { COUNT_TOTAL: 8432.4, dataOrigins: [SH, 'com.google.android.apps.fitness'] },
  };
  const s = stepsDayToSample(bucket)!;
  assert.deepEqual(
    [s.id, s.type, s.value, s.unit, s.source, s.origin],
    ['hc:steps:2026-10-15', 'steps', 8432, 'passos', 'health_connect', SH],
  );
  assert.equal(s.startAt, local(2026, 10, 15).toISOString());
  assert.equal(s.endAt, local(2026, 10, 16).toISOString());
  assert.deepEqual(s.data, { origins: [SH, 'com.google.android.apps.fitness'] });
  assert.deepEqual(stepsDayToSample(bucket), s, 'same bucket → same sample');
  const today = stepsDayToSample({
    startTime: '2026-10-16T00:00',
    endTime: '2026-10-16T14:30:12.5',
    result: { COUNT_TOTAL: 4100, dataOrigins: [SH] },
  })!;
  assert.equal(today.id, 'hc:steps:2026-10-16');
  assert.equal(today.endAt, new Date(2026, 9, 16, 14, 30, 12, 500).toISOString(), 'partial day ends at the read time');
});

test('stepsDayToSample skips days without data instead of storing 0', () => {
  assert.equal(
    stepsDayToSample({
      startTime: '2026-10-15T00:00',
      endTime: '2026-10-16T00:00',
      result: { COUNT_TOTAL: 0, dataOrigins: [] },
    }),
    null,
  );
  assert.equal(
    stepsDayToSample({ startTime: '2026-10-15T00:00', endTime: '2026-10-16T00:00', result: { dataOrigins: [SH] } }),
    null,
  );
  assert.equal(
    stepsDayToSample({ startTime: 'bad', endTime: 'bad', result: { COUNT_TOTAL: 10, dataOrigins: [SH] } }),
    null,
  );
});

test('demo source: 90 deterministic, plausible days without duplicate ids', () => {
  const now = new Date('2026-10-16T12:00:00Z'),
    from = new Date(now.getTime() - 90 * 86_400_000);
  const a = generateDemoSamples(from, now),
    b = generateDemoSamples(from, now);
  assert.deepEqual(a, b);
  assert.equal(new Set(a.map(s => s.id)).size, a.length);
  assert.deepEqual([...new Set(a.map(s => s.type))].sort(), ['steps', 'weight']);
  const count = (t: string) => a.filter(s => s.type === t).length;
  assert.ok(count('weight') > 60 && count('weight') <= 91);
  assert.ok(count('steps') > 65 && count('steps') < 88, `about 15% empty days: ${count('steps')}`);
  const midnight = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  assert.ok(
    a.every(s => s.source === 'demo' && Date.parse(s.endAt) <= now.getTime() && Date.parse(s.startAt) >= midnight),
  );
  const trend = slope(dailySeries(a.filter(s => s.type === 'weight')), 7)!;
  assert.ok(trend < -0.05 && trend > -0.5, `weight trend ${trend} kg/week`);
});

test('demo steps: daily totals at local midnight, weekdays 6–10 mil, today partial', () => {
  const now = new Date(2026, 9, 16, 12, 0);
  const steps = generateDemoSamples(new Date(2026, 6, 1), now).filter(s => s.type === 'steps');
  for (const s of steps) {
    const start = new Date(s.startAt);
    assert.equal(start.getHours() + start.getMinutes(), 0, 'starts at local midnight');
    assert.deepEqual(s.data, { origins: ['demo'] });
    const dow = start.getDay();
    if (s.endAt !== now.toISOString() && dow > 0 && dow < 6)
      assert.ok(s.value >= 6000 && s.value <= 10000, `weekday ${s.value}`);
    if (s.endAt !== now.toISOString()) assert.ok(s.value >= 3000 && s.value <= 13000, `${s.value}`);
  }
  const fullDay = demoSamplesForDay(new Date(2026, 9, 16), new Date(2026, 9, 17, 1)).find(s => s.type === 'steps');
  const partial = demoSamplesForDay(new Date(2026, 9, 16), now).find(s => s.type === 'steps');
  assert.equal(Boolean(fullDay), Boolean(partial), 'empty days are empty all day');
  if (fullDay && partial) {
    assert.equal(partial.endAt, now.toISOString());
    assert.equal(fullDay.endAt, new Date(2026, 9, 17).toISOString());
    assert.ok(
      Math.abs(partial.value - fullDay.value / 2) <= 1,
      `half a day → half the steps (${partial.value}/${fullDay.value})`,
    );
  }
  assert.equal(
    demoSamplesForDay(new Date(2026, 9, 17), now).some(s => s.type === 'steps'),
    false,
    'no steps in the future',
  );
});

function fakeStore(initial: string | null = null) {
  const rows = new Map<string, HealthSample>();
  const cursor: Partial<Record<SampleSource, string>> = initial ? { demo: initial } : {};
  const store: SyncStore = {
    getSyncState: async source => cursor[source] ?? null,
    setSyncState: async (source, at) => {
      cursor[source] = at;
    },
    // Upsert like storage.saveSamples: counts inserted or changed rows only.
    saveSamples: async samples => {
      let n = 0;
      for (const s of samples) {
        const old = rows.get(s.id);
        if (!old || old.value !== s.value || old.endAt !== s.endAt) {
          rows.set(s.id, s);
          n++;
        }
      }
      return n;
    },
  };
  return { store, rows, cursor };
}

test('sync window: 90 days first, then cursor minus overlap', () => {
  const now = new Date('2026-10-16T12:00:00Z');
  assert.equal(syncWindowStart(null, now).toISOString(), '2026-07-18T12:00:00.000Z');
  assert.equal(syncWindowStart('2026-10-15T12:00:00.000Z', now).toISOString(), '2026-10-13T12:00:00.000Z');
  assert.equal(syncWindowStart('garbage', now).toISOString(), '2026-07-18T12:00:00.000Z');
});

test('sync is incremental and idempotent; failures keep the cursor', async () => {
  const { store, rows, cursor } = fakeStore();
  const noon = new Date(2026, 9, 16, 12),
    evening = new Date(2026, 9, 16, 18),
    nextNoon = new Date(2026, 9, 17, 12);
  const first = await syncHealth(demoHealthSource, store, noon);
  assert.equal(first.error, undefined);
  assert.equal(first.imported, rows.size);
  assert.equal(cursor.demo, noon.toISOString());
  const again = await syncHealth(demoHealthSource, store, noon);
  assert.equal(again.imported, 0, 'resync never duplicates');
  const later = await syncHealth(demoHealthSource, store, evening);
  const today = rows.get('demo:steps:2026-10-16');
  assert.equal(later.imported, today ? 1 : 0, 'only the growing step total of today changes');
  if (today) assert.equal(today.endAt, evening.toISOString());
  const next = await syncHealth(demoHealthSource, store, nextNoon);
  assert.ok(next.imported >= 1 && next.imported <= 3, `one more day: ${next.imported}`);
  const ids = [...rows.keys()];
  assert.equal(new Set(ids).size, ids.length);

  const failing: HealthSource = {
    ...demoHealthSource,
    read: async () => {
      throw new HealthSourceError('permission', 'Sem permissão');
    },
  };
  const failed = await syncHealth(failing, store, new Date(2026, 9, 18, 12));
  assert.deepEqual(failed, { imported: 0, error: 'Sem permissão' });
  assert.equal(cursor.demo, nextNoon.toISOString());
  const unavailable: HealthSource = {
    ...demoHealthSource,
    available: async () => ({ available: false, reason: 'not_installed', message: 'Instale' }),
  };
  assert.deepEqual(await syncHealth(unavailable, store), { imported: 0, error: 'Instale' });
});
