// Body mass index: value, WHO adult categories and the ruler. Pure (tested in Node).
import { roundTo } from '../math.ts';
import type { Profile } from '../types.ts';
import { bmiRaw } from './formulas.ts';
import { isAdult } from './profile.ts';

/** kg/m², 1 decimal. null without a valid weight/height. */
export function bmi(kg: number, cm: number | null): number | null {
  if (cm == null || !(cm > 0) || !(kg > 0)) return null;
  return roundTo(bmiRaw(kg, cm), 1);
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
  const v = roundTo(value, 1);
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
  return { min: roundTo(18.5 * h2, 1), max: roundTo(24.9 * h2, 1) };
}

/** Domain of the BMI ruler. */
export const BMI_SCALE: readonly [number, number] = [15, 42];
/** 0..1 position of a BMI on the ruler (clamped). */
export function bmiScalePosition(value: number): number {
  const [lo, hi] = BMI_SCALE;
  return Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
}

export const BMI_DISCLAIMER =
  'O IMC não diferencia músculo de gordura e é um indicador populacional. Converse com um profissional de saúde para uma avaliação individual.';
