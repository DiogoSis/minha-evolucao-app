// Published formulas (kg, cm, years). Pure (tested in Node). Results are estimates, never diagnoses.
import type { Sex } from '../types.ts';

/** BMI without rounding (kg/m²). */
export const bmiRaw = (kg: number, cm: number) => kg / (cm / 100) ** 2;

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

/** Estimated distance (km) of a step count for this profile; null without height. */
export function stepsDistanceKm(steps: number, profile: { heightCm: number | null; sex: Sex | null }): number | null {
  const stride = strideM(profile.heightCm, profile.sex);
  return stride == null ? null : stepsToKm(steps, stride);
}
