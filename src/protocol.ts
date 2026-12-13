export const PARSER_VERSION = 'okok-c0/1';
export const SCALE_ADDRESS = '50:E4:52:70:E3:BA';
export type Reading = {
  weightKg: number;
  stable: boolean;
  unit: string;
  rawHex: string;
  embeddedAddress: string;
  impedanceRaw: number;
  parserVersion: string;
};
/** Manufacturer bytes, INCLUDING the two-byte company identifier. */
export function parseC0(bytes: Uint8Array): Reading | null {
  if (bytes.length !== 15 || bytes[0] !== 0xc0) return null;
  const attributes = bytes[8];
  const resolution = (attributes >> 1) & 3;
  if (resolution === 3) return null;
  const divisor = [10, 1, 100][resolution];
  const unit = (attributes >> 3) & 3;
  const raw = bytes[2] * 256 + bytes[3];
  const value = raw / divisor;
  const weightKg = [value, value / 2, value * 0.45359237, bytes[2] * 6.35029318 + (bytes[3] / divisor) * 0.45359237][
    unit
  ];
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 300) return null;
  const hex = (b: number) => b.toString(16).padStart(2, '0').toUpperCase();
  return {
    weightKg,
    stable: (attributes & 1) !== 0,
    unit: ['kg', 'jin', 'lb', 'st:lb'][unit],
    rawHex: Array.from(bytes, hex).join(' '),
    embeddedAddress: Array.from(bytes.slice(9), hex).join(':'),
    impedanceRaw: bytes[4] * 256 + bytes[5],
    parserVersion: PARSER_VERSION,
  };
}
export type Sample = Reading & {
  source?: 'bluetooth' | 'demo';
  receivedAt: string;
  deviceId: string;
  sessionId: string;
};
/** A stable reading stays savable for the whole capture session (stop/timeout clears it). */
export function canSave(sample: Sample | null, sessionId: string | null): sample is Sample {
  return !!sample && !!sessionId && sample.sessionId === sessionId && sample.stable;
}
/** Unstable packets the scale keeps sending after stabilizing must not replace the stable reading,
 *  or the save button flickers. A newer stable packet (or another session) does replace it. */
export function mergeSample(prev: Sample | null, next: Sample): Sample {
  return prev && prev.stable && !next.stable && prev.sessionId === next.sessionId ? prev : next;
}
