// Axis domains and ticks for the custom SVG charts. Pure (tested in Node).

/** 1, 2, 2.5 or 5 × a power of ten, the smallest ≥ raw. */
function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const f = raw / power;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power;
}

/** Ticks from `start` up to `end` (inclusive, with float tolerance) every `step`. */
function ticksBetween(start: number, end: number, step: number): number[] {
  const ticks: number[] = [];
  for (let t = start; t <= end + 1e-9; t += step) ticks.push(Number(t.toFixed(6)));
  return ticks;
}

/** Y domain = data ± 10% (never forced to zero), with up to 3 round ticks inside it. */
export function lineScale(values: readonly number[]): { min: number; max: number; ticks: number[] } {
  let lo = Math.min(...values),
    hi = Math.max(...values);
  const pad = (hi - lo) * 0.1 || Math.max(Math.abs(hi) * 0.02, 1);
  lo -= pad;
  hi += pad;
  const step = niceStep((hi - lo) / 3);
  const ticks = ticksBetween(Math.ceil(lo / step) * step, hi, step);
  while (ticks.length > 3) ticks.splice(1, 1); // keep first, (middle,) last
  return { min: lo, max: hi, ticks };
}

/** Zero-based scale for count bars (steps): round top ≥ max, ticks every round step (at most 4 including 0). */
export function countScale(max: number): { max: number; ticks: number[] } {
  const step = niceStep(Math.max(max, 1) / 3);
  const top = Math.max(step, Math.ceil(max / step) * step);
  return { max: top, ticks: ticksBetween(0, top, step) };
}
