// Profile input: age, birth date and height parsing/validation. Pure (tested in Node).
import { isDayKey, isRealDate, pad2, parseDayKey } from '../dates.ts';
import { roundTo } from '../math.ts';
import type { Profile } from '../types.ts';

/** Local calendar parts of a Date, an ISO instant or a day key 'YYYY-MM-DD'. */
function localParts(at: Date | string): [number, number, number] | null {
  const key = typeof at === 'string' ? parseDayKey(at) : null;
  if (key) return key;
  const d = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(d.getTime())) return null;
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()];
}

/** Whole years completed on `at` (local day). null for an invalid birth date or a date before birth. */
export function ageAt(birthDate: string, at: Date | string): number | null {
  const birth = parseDayKey(birthDate),
    now = localParts(at);
  if (!birth || !now) return null;
  const [by, bm, bd] = birth;
  const [y, m, d] = now;
  const age = y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
  return age >= 0 ? age : null;
}

/** null when the age is unknown. */
export function isAdult(profile: Profile, at: Date | string = new Date()): boolean | null {
  if (!profile.birthDate) return null;
  const age = ageAt(profile.birthDate, at);
  return age == null ? null : age >= 18;
}

/** 'DD/MM/AAAA' → 'YYYY-MM-DD' (real calendar date only), else null. */
export function parseBirthDate(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return isRealDate(y, mo, d) ? `${y}-${pad2(mo)}-${pad2(d)}` : null;
}

/** 'YYYY-MM-DD' → 'DD/MM/AAAA' ('' when invalid). */
export function formatBirthDate(iso: string): string {
  return isDayKey(iso) ? iso.split('-').reverse().join('/') : '';
}

/** Typing mask: keeps up to 8 digits and inserts the slashes as the next digit arrives ('1203' → '12/03'). */
export function maskBirthDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

const MIN_AGE = 10,
  MAX_AGE = 120,
  MIN_YEAR = 1900;

/**
 * Error message for a birth date, or null when fine. Accepts 'YYYY-MM-DD' or the typed 'DD/MM/AAAA';
 * null/'' means "not informed" (the field is optional) and is valid.
 */
export function validateBirthDate(value: string | null, now: Date = new Date()): string | null {
  if (value == null || !value.trim()) return null;
  const iso = isDayKey(value.trim()) ? value.trim() : parseBirthDate(value);
  const parts = iso ? parseDayKey(iso) : null;
  if (!iso || !parts || !isRealDate(...parts)) return 'Data inválida. Use DD/MM/AAAA.';
  if (parts[0] < MIN_YEAR) return 'Use um ano a partir de 1900.';
  const age = ageAt(iso, now);
  if (age == null) return 'A data não pode estar no futuro.';
  if (age < MIN_AGE || age > MAX_AGE) return 'Informe uma data de nascimento com idade entre 10 e 120 anos.';
  return null;
}

/** '175', '175,5' → cm; '1,75' / '1.75' (meters) → 175. Anything else → null. */
export function parseHeightCm(text: string): number | null {
  const clean = text
    .trim()
    .replace(/\s*cm$/i, '')
    .replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const value = Number(clean);
  if (!(value > 0)) return null;
  return roundTo(value < 3 ? value * 100 : value, 1);
}

/** Error message, or null when fine (null = not informed, valid). */
export function validateHeight(cm: number | null): string | null {
  if (cm == null) return null;
  if (!Number.isFinite(cm) || cm < 100 || cm > 250) return 'Use uma altura entre 100 e 250 cm.';
  return null;
}
