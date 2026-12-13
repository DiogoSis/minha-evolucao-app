// Body metrics derived from weight + profile (pure, tested in Node). Never stored: computed on read, so editing
// the profile recalculates the whole history. Age is taken at the date of each point.
import type { BodyMetric, Profile, Sex } from './types.ts';
import type { DailyPoint } from './evolution.ts';

const pad = (n: number) => String(n).padStart(2, '0');
const round1 = (n: number) => Math.round(n * 10) / 10;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local calendar parts of a Date, an ISO instant or a day key 'YYYY-MM-DD'. */
function localParts(at: Date | string): [number, number, number] | null {
  if (typeof at === 'string') {
    const m = ISO_DAY.exec(at);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  }
  const d = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(d.getTime())) return null;
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()];
}

function isRealDate(y: number, m: number, d: number): boolean {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

// ---- Profile input -----------------------------------------------------------

/** Whole years completed on `at` (local day). null for an invalid birth date or a date before birth. */
export function ageAt(birthDate: string, at: Date | string): number | null {
  const b = ISO_DAY.exec(birthDate),
    now = localParts(at);
  if (!b || !now) return null;
  const [by, bm, bd] = [Number(b[1]), Number(b[2]), Number(b[3])];
  const [y, m, d] = now;
  const age = y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
  return age >= 0 ? age : null;
}

/** 'DD/MM/AAAA' → 'YYYY-MM-DD' (real calendar date only), else null. */
export function parseBirthDate(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return isRealDate(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
}

/** 'YYYY-MM-DD' → 'DD/MM/AAAA' ('' when invalid). */
export function formatBirthDate(iso: string): string {
  const m = ISO_DAY.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** Typing mask: keeps up to 8 digits and inserts the slashes as the next digit arrives ('1203' → '12/03'). */
export function maskBirthDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/**
 * Error message for a birth date, or null when fine. Accepts 'YYYY-MM-DD' or the typed 'DD/MM/AAAA';
 * null/'' means "not informed" (the field is optional) and is valid.
 */
export function validateBirthDate(value: string | null, now: Date = new Date()): string | null {
  if (value == null || !value.trim()) return null;
  const iso = ISO_DAY.test(value.trim()) ? value.trim() : parseBirthDate(value);
  const m = iso ? ISO_DAY.exec(iso) : null;
  if (!iso || !m || !isRealDate(Number(m[1]), Number(m[2]), Number(m[3]))) return 'Data inválida. Use DD/MM/AAAA.';
  if (Number(m[1]) < 1900) return 'Use um ano a partir de 1900.';
  const age = ageAt(iso, now);
  if (age == null) return 'A data não pode estar no futuro.';
  if (age < 10 || age > 120) return 'Informe uma data de nascimento com idade entre 10 e 120 anos.';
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
  return round1(value < 3 ? value * 100 : value);
}

/** Error message, or null when fine (null = not informed, valid). */
export function validateHeight(cm: number | null): string | null {
  if (cm == null) return null;
  if (!Number.isFinite(cm) || cm < 100 || cm > 250) return 'Use uma altura entre 100 e 250 cm.';
  return null;
}

/** null when the age is unknown. */
export function isAdult(profile: Profile, at: Date | string = new Date()): boolean | null {
  if (!profile.birthDate) return null;
  const age = ageAt(profile.birthDate, at);
  return age == null ? null : age >= 18;
}

// ---- BMI -----------------------------------------------------------------------

const rawBmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;

/** kg/m², 1 decimal. null without a valid weight/height. */
export function bmi(kg: number, cm: number | null): number | null {
  if (cm == null || !(cm > 0) || !(kg > 0)) return null;
  return round1(rawBmi(kg, cm));
}

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obesity1' | 'obesity2' | 'obesity3';
/** WHO adult categories, half-open [min, max) on the 1-decimal BMI. */
export const BMI_CATEGORIES: readonly { category: BmiCategory; label: string; min: number; max: number | null }[] = [
  { category: 'underweight', label: 'Abaixo do peso', min: 0, max: 18.5 },
  { category: 'normal', label: 'Peso normal', min: 18.5, max: 25 },
  { category: 'overweight', label: 'Sobrepeso', min: 25, max: 30 },
  { category: 'obesity1', label: 'Obesidade grau I', min: 30, max: 35 },
  { category: 'obesity2', label: 'Obesidade grau II', min: 35, max: 40 },
  { category: 'obesity3', label: 'Obesidade grau III', min: 40, max: null },
];

export function bmiCategory(value: number): BmiCategory {
  const v = round1(value);
  return (BMI_CATEGORIES.find(c => v >= c.min && (c.max == null || v < c.max)) ?? BMI_CATEGORIES[0]).category;
}
export const bmiLabel = (category: BmiCategory) => BMI_CATEGORIES.find(c => c.category === category)!.label;

/** `adult` false = under 18: the adult categories do not apply (show MINOR_NOTICE instead of the label). Unknown age counts as adult. */
export type BmiResult = { value: number; category: BmiCategory; label: string; adult: boolean };

export function classifyBmi(kg: number, profile: Profile, at: Date | string = new Date()): BmiResult | null {
  const value = bmi(kg, profile.heightCm);
  if (value == null) return null;
  const category = bmiCategory(value);
  return { value, category, label: bmiLabel(category), adult: isAdult(profile, at) !== false };
}

/** Weight range for BMI 18,5–24,9 at this height (kg, 1 decimal). */
export function healthyWeightRange(cm: number): { min: number; max: number } {
  const h2 = (cm / 100) ** 2;
  return { min: round1(18.5 * h2), max: round1(24.9 * h2) };
}

/** Domain of the BMI ruler. */
export const BMI_SCALE: readonly [number, number] = [15, 42];
/** 0..1 position of a BMI on the ruler (clamped). */
export function bmiScalePosition(value: number): number {
  const [lo, hi] = BMI_SCALE;
  return Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
}

// ---- Formulas ----------------------------------------------------------------------

/** Mifflin-St Jeor resting energy (kcal/day): 10·kg + 6,25·cm − 5·age + 5 (men) / − 161 (women). */
export const bmrMifflin = (kg: number, cm: number, age: number, sex: Sex) =>
  10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161);

/** Deurenberg (1991) adult body fat %: 1,2·BMI + 0,23·age − 10,8·sex − 5,4 (sex = 1 men, 0 women). */
export const bodyFatDeurenberg = (bmiValue: number, age: number, sex: Sex) =>
  1.2 * bmiValue + 0.23 * age - 10.8 * (sex === 'male' ? 1 : 0) - 5.4;

/** Boer lean body mass (kg). */
export const leanMassBoer = (kg: number, cm: number, sex: Sex) =>
  sex === 'male' ? 0.407 * kg + 0.267 * cm - 19.2 : 0.252 * kg + 0.473 * cm - 48.3;

/** Devine ideal weight (kg): 50 (men) / 45,5 (women) + 0,9055·(cm − 152,4). A historical reference, not a goal. */
export const idealWeightDevine = (cm: number, sex: Sex) => (sex === 'male' ? 50 : 45.5) + 0.9055 * (cm - 152.4);

/** Mosteller body surface area (m²): √(cm·kg/3600). */
export const bsaMosteller = (kg: number, cm: number) => Math.sqrt((cm * kg) / 3600);

/** Tanaka maximum heart rate (bpm): 208 − 0,7·age. */
export const maxHrTanaka = (age: number) => 208 - 0.7 * age;

/** Stride length (m): 0,415·height (men) / 0,413 (women) / 0,414 when sex is not informed. null without height. */
export function strideM(cm: number | null, sex: Sex | null): number | null {
  if (cm == null || !(cm > 0)) return null;
  return ((sex === 'male' ? 0.415 : sex === 'female' ? 0.413 : 0.414) * cm) / 100;
}

export const stepsToKm = (steps: number, stride: number) => (steps * stride) / 1000;

// ---- Profile requirements ------------------------------------------------------------

export type ProfileField = 'height' | 'birthDate' | 'sex';
export type DerivedMetric = BodyMetric | 'distance' | 'ideal_weight' | 'bsa' | 'max_hr';

const NEEDS: Record<DerivedMetric, readonly ProfileField[]> = {
  bmi: ['height'],
  bmr: ['height', 'birthDate', 'sex'],
  body_fat: ['height', 'birthDate', 'sex'],
  lean_mass: ['height', 'sex'],
  distance: ['height'],
  ideal_weight: ['height', 'sex'],
  bsa: ['height'],
  max_hr: ['birthDate'],
};

/** Profile fields still missing to show a metric ([] = can be shown). */
export function missingFor(metric: DerivedMetric, profile: Profile): ProfileField[] {
  const has: Record<ProfileField, boolean> = {
    height: profile.heightCm != null,
    birthDate: profile.birthDate != null,
    sex: profile.sex != null,
  };
  return NEEDS[metric].filter(field => !has[field]);
}

const FIELD_NAMES: Record<ProfileField, string> = { height: 'altura', birthDate: 'data de nascimento', sex: 'sexo' };

/** 'Informe altura e sexo em Ajustes › Perfil para ver.' ('' when nothing is missing). */
export function missingText(fields: readonly ProfileField[]): string {
  if (!fields.length) return '';
  const names = fields.map(f => FIELD_NAMES[f]);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
  return `Informe ${list} em Ajustes › Perfil para ver.`;
}

/**
 * One derived value for a weighing on `at` (age taken on that date). null when the profile lacks a field,
 * and for % gordura under 18 (the Deurenberg adult equation does not apply).
 */
export function bodyValue(metric: BodyMetric, kg: number, profile: Profile, at: Date | string): number | null {
  if (missingFor(metric, profile).length || !(kg > 0)) return null;
  const cm = profile.heightCm!;
  const age = profile.birthDate ? ageAt(profile.birthDate, at) : null;
  switch (metric) {
    case 'bmi':
      return bmi(kg, cm);
    case 'lean_mass':
      return leanMassBoer(kg, cm, profile.sex!);
    case 'bmr':
      return age == null ? null : bmrMifflin(kg, cm, age, profile.sex!);
    case 'body_fat':
      return age == null || age < 18 ? null : bodyFatDeurenberg(rawBmi(kg, cm), age, profile.sex!);
  }
}

/** Applies the formula to every daily weight point (age per point date). [] when the profile lacks a field. */
export function bodySeries(weightPoints: readonly DailyPoint[], profile: Profile, metric: BodyMetric): DailyPoint[] {
  if (missingFor(metric, profile).length) return [];
  const out: DailyPoint[] = [];
  for (const p of weightPoints) {
    const value = bodyValue(metric, p.value, profile, p.date);
    if (value != null) out.push({ date: p.date, value });
  }
  return out;
}

// ---- Texts -----------------------------------------------------------------------------

export const BMI_DISCLAIMER =
  'O IMC não diferencia músculo de gordura e é um indicador populacional. Converse com um profissional de saúde para uma avaliação individual.';
export const ESTIMATE_DISCLAIMER = 'Estimativa por fórmula, erro de vários pontos percentuais. Não é diagnóstico.';
export const MINOR_NOTICE = 'As faixas de IMC e % de gordura para adultos não se aplicam a menores de 18 anos.';
