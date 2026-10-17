/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseC0, canSave, type Sample } from '../src/protocol.ts';
const bytes = () => Uint8Array.from(Buffer.from('C0351CD9138800002550E45270E3BA', 'hex'));
test('reference packet matches 73.85 kg and device', () => {
  const result = parseC0(bytes())!;
  assert.equal(result.weightKg, 73.85); assert.equal(result.stable, true);
  assert.equal(result.embeddedAddress, '50:E4:52:70:E3:BA'); assert.equal(result.impedanceRaw, 5000);
});
test('manufacturer high byte may vary', () => {
  for (const id of [0x2c, 0x2f, 0x35]) { const b = bytes(); b[1] = id; assert.equal(parseC0(b)?.weightKg, 73.85); }
});
test('rejects truncated, incompatible, zero and unsupported resolution', () => {
  assert.equal(parseC0(bytes().slice(2)), null);
  for (const [index, value] of [[0, 0xca], [8, 0x27]]) { const b = bytes(); b[index] = value; assert.equal(parseC0(b), null); }
  const b = bytes(); b[2] = b[3] = 0; assert.equal(parseC0(b), null);
});
test('decodes stability, resolution and all units', () => {
  const b = bytes(); b[8] = 0x24; assert.equal(parseC0(b)?.stable, false);
  b[2] = 0; b[3] = 100;
  for (const [attr, expected] of [[1, 10], [3, 100], [5, 1], [13, 0.5], [21, 0.45359237], [29, 0.45359237]]) {
    b[8] = attr; assert.ok(Math.abs(parseC0(b)!.weightKg - expected) < 0.000001);
  }
});
test('save requires fresh stable current session; same weight in new session allowed', () => {
  const sample: Sample = {...parseC0(bytes())!, deviceId:'test', sessionId:'one', receivedAt:new Date(10000).toISOString()};
  assert.equal(canSave(sample, 'one', 11000), true);
  assert.equal(canSave(sample, 'one', 19000), false);
  assert.equal(canSave(sample, null, 11000), false);
  assert.equal(canSave(sample, 'two', 11000), false);
  assert.equal(canSave({...sample, stable:false}, 'one', 11000), false);
  assert.equal(canSave({...sample, sessionId:'two'}, 'two', 11000), true);
});
