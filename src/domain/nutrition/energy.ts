// Daily energy: activity factor, direction (lose/keep/gain), calorie target with safety floors, macros, water.
// Mifflin-St Jeor × activity factor and a moderate 300–500 kcal deficit; protein 1,2–1,6 g/kg. Pure (tested in Node).
import type { BmiCategory } from '../body/bmi.ts';
import type { GoalDirection, Sex } from '../types.ts';
import type { ActivityEntry } from './activities.ts';
import { trainingMinutes } from './activities.ts';
import type { Condition, GoalMode, Routine } from './preferences.ts';

// ---- Activity factor (daily movement without the exercise, which is added separately) ----

export const ROUTINE_FACTOR: Record<Routine, number> = { sitting: 1.2, standing: 1.375, physical: 1.55 };

/** Factor from the mean of the previous complete days' steps. */
export function stepsFactor(stepsAvg: number): number {
  if (stepsAvg < 5000) return 1.2;
  if (stepsAvg < 7500) return 1.375;
  if (stepsAvg < 10000) return 1.45;
  return 1.55;
}

export type FactorSource = 'steps' | 'routine';
/** Watch steps win over the declared routine when there is an average. */
export function activityFactor(stepsAvg: number | null, routine: Routine): { factor: number; source: FactorSource } {
  return stepsAvg != null && stepsAvg > 0
    ? { factor: stepsFactor(stepsAvg), source: 'steps' }
    : { factor: ROUTINE_FACTOR[routine], source: 'routine' };
}

// ---- Direction -------------------------------------------------------------

export type EnergyDirection = 'lose' | 'keep' | 'gain';
/** Why the plan is locked to maintenance. */
export type LockReason = 'minor' | 'condition' | 'underweight';

const FROM_GOAL: Record<GoalDirection, EnergyDirection> = { down: 'lose', keep: 'keep', up: 'gain' };
const LOCKING_CONDITIONS: readonly Condition[] = ['kidney', 'pregnant'];

/**
 * Direction of the plan. 'auto' follows the weight goal when there is one, else the BMI category. Minors and
 * locking conditions get maintenance only; losing weight while underweight is never suggested.
 */
export function resolveDirection(input: {
  mode: GoalMode;
  category: BmiCategory;
  adult: boolean;
  conditions: readonly Condition[];
  goalDirection: GoalDirection | null;
}): { direction: EnergyDirection; lock: LockReason | null } {
  const { mode, category, adult, conditions, goalDirection } = input;
  if (!adult) return { direction: 'keep', lock: 'minor' };
  if (conditions.some(c => LOCKING_CONDITIONS.includes(c))) return { direction: 'keep', lock: 'condition' };
  let direction: EnergyDirection;
  if (mode !== 'auto') direction = mode;
  else if (goalDirection) direction = FROM_GOAL[goalDirection];
  else if (category === 'underweight') direction = 'gain';
  else if (category === 'normal') direction = 'keep';
  else direction = 'lose';
  if (direction === 'lose' && category === 'underweight') return { direction: 'keep', lock: 'underweight' };
  return { direction, lock: null };
}

// ---- Calorie target ----------------------------------------------------------

/** Lowest suggested intake when losing weight, by sex (common clinical floor). */
export const KCAL_FLOOR: Record<Sex, number> = { female: 1200, male: 1500 };
export const MAX_DEFICIT = 500;
/** Energy in 1 kg of body weight change (common approximation). */
export const KCAL_PER_KG = 7700;

export type CalorieTarget = {
  /** Total daily expenditure (BMR × factor + exercise). */
  tdee: number;
  /** Rounded to 10 kcal. */
  target: number;
  /** target − tdee: negative = deficit, positive = surplus. */
  adjustment: number;
  /** The deficit was reduced to respect the BMR or the minimum floor. */
  floored: boolean;
};

const round10 = (v: number) => Math.round(v / 10) * 10;

export function calorieTarget(input: {
  bmr: number;
  factor: number;
  exercise: number;
  direction: EnergyDirection;
  category: BmiCategory;
  sex: Sex;
}): CalorieTarget {
  const { bmr, factor, exercise, direction, category, sex } = input;
  const tdee = bmr * factor + exercise;
  let target = tdee;
  let floored = false;
  if (direction === 'lose') {
    target = tdee - Math.min(MAX_DEFICIT, 0.2 * tdee);
    const floor = Math.max(bmr, KCAL_FLOOR[sex]);
    if (target < floor) {
      target = Math.min(floor, tdee);
      floored = true;
    }
  } else if (direction === 'gain') {
    target = tdee + (category === 'underweight' ? 400 : 300);
  }
  const rounded = round10(target);
  return { tdee: Math.round(tdee), target: rounded, adjustment: rounded - round10(tdee), floored };
}

/** Whole weeks to move from `kg` to `targetKg` at this daily adjustment; null when it does not move toward it. */
export function weeksToTarget(kg: number, targetKg: number | null, adjustment: number): number | null {
  if (targetKg == null || adjustment === 0) return null;
  const diff = targetKg - kg;
  if (diff === 0 || Math.sign(diff) !== Math.sign(adjustment)) return null;
  return Math.ceil((Math.abs(diff) * KCAL_PER_KG) / Math.abs(adjustment) / 7);
}

// ---- Macros ------------------------------------------------------------------

export type Macros = { protein: number; carbs: number; fat: number };

/**
 * Grams per day. Protein 1,6 g/kg for people who train, 1,2 g/kg otherwise, 0,8 g/kg with kidney disease.
 * `refKg` is the weight used for g/kg (with obesity, the top of the healthy range). Fat 25 % of the kcal with a
 * 0,6 g/kg floor; carbohydrates fill the rest.
 */
export function macros(kcal: number, refKg: number, trains: boolean, conditions: readonly Condition[]): Macros {
  const perKg = conditions.includes('kidney') ? 0.8 : trains ? 1.6 : 1.2;
  const protein = Math.round(refKg * perKg);
  const fat = Math.round(Math.max((0.25 * kcal) / 9, 0.6 * refKg));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { protein, carbs, fat };
}

// ---- Water -------------------------------------------------------------------

export const WATER_ML_PER_KG = 35;
export const WATER_ML_PER_TRAINING_HOUR = 500;

/** Daily water goal in ml: 35 ml/kg + 500 ml per hour of training checked today, rounded to 50 ml. */
export function waterGoalMl(kg: number, activities: readonly ActivityEntry[]): number {
  const ml = WATER_ML_PER_KG * kg + (WATER_ML_PER_TRAINING_HOUR * trainingMinutes(activities)) / 60;
  return Math.round(ml / 50) * 50;
}

export const cupsFor = (ml: number, cupMl: number) => Math.ceil(ml / cupMl);
