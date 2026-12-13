// Calendar helpers. Days are LOCAL calendar days written as keys 'YYYY-MM-DD'. Pure (tested in Node).

export const DAY_MS = 86_400_000;

/** Two-digit zero padding: 7 → '07'. */
export const pad2 = (n: number) => String(n).padStart(2, '0');

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a string shaped like 'YYYY-MM-DD' (the calendar is not checked). */
export const isDayKey = (text: string) => DAY_KEY.test(text);

/** 'YYYY-MM-DD' → [year, month 1-12, day], or null when the shape is wrong (the calendar is not checked). */
export function parseDayKey(text: string): [number, number, number] | null {
  const m = DAY_KEY.exec(text);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Day key of a local date. */
export const localDayKey = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** Local calendar day of an instant. */
export function dayKey(value: Date | string | number): string {
  return localDayKey(value instanceof Date ? value : new Date(value));
}

/** Day number (days since epoch) of a day key — for arithmetic only. */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function addDays(key: string, days: number): string {
  const d = new Date((dayNumber(key) + days) * DAY_MS);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** Monday of the local week, as a day key. */
export const weekKey = (date: string) => addDays(date, -((new Date(dayNumber(date) * DAY_MS).getUTCDay() + 6) % 7));

/** Whether y-m-d (month 1-12) exists in the calendar (rejects 31/02, 29/02 outside leap years…). */
export function isRealDate(y: number, m: number, d: number): boolean {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Local midnight of the day of `d`. */
export const startOfLocalDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Accepts an ISO instant, a Date, or a day key (read as local noon, so it never slips to another day). */
export function toDate(value: Date | string | number): Date {
  if (value instanceof Date) return value;
  const parts = typeof value === 'string' ? parseDayKey(value) : null;
  if (parts) return new Date(parts[0], parts[1] - 1, parts[2], 12);
  return new Date(value);
}

/** Whole local calendar days from `a` to `b` (positive when b is later). */
export const daysBetween = (a: Date, b: Date) =>
  Math.round((startOfLocalDay(b).getTime() - startOfLocalDay(a).getTime()) / DAY_MS);
