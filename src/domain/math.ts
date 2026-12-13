// Small numeric helpers. Pure (tested in Node).

/** Arithmetic mean, or null for an empty list. */
export const mean = (values: readonly number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

export const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** Rounds to `digits` decimals: roundTo(1.25, 1) → 1.3. */
export const roundTo = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;
