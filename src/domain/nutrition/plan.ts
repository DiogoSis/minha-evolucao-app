// The day's nutrition plan, computed on read from weight + profile + steps + preferences + today's log.
// Never stored. Pure (tested in Node).
import { classifyBmi, healthyWeightRange, type BmiResult } from '../body/bmi.ts';
import { missingFor, type ProfileField } from '../body/derived.ts';
import { bmrMifflin } from '../body/formulas.ts';
import { ageAt } from '../body/profile.ts';
import { roundTo } from '../math.ts';
import type { Goal, Profile } from '../types.ts';
import { exerciseKcal, type ActivityEntry } from './activities.ts';
import {
  activityFactor,
  calorieTarget,
  cupsFor,
  macros as macrosFor,
  resolveDirection,
  waterGoalMl,
  weeksToTarget,
  type EnergyDirection,
  type FactorSource,
  type LockReason,
  type Macros,
} from './energy.ts';
import { excludedTags, foodTips } from './foods.ts';
import { planMeals, type Meal } from './meals.ts';
import { trainsRegularly, type NutritionPrefs } from './preferences.ts';

export type NutritionPlan = {
  bmi: BmiResult;
  bmr: number;
  factor: number;
  factorSource: FactorSource;
  exercise: number;
  tdee: number;
  target: number;
  adjustment: number;
  floored: boolean;
  direction: EnergyDirection;
  lock: LockReason | null;
  /** Weight the plan moves toward (weight goal or nearest healthy BMI bound); null when keeping. */
  targetKg: number | null;
  weeks: number | null;
  macros: Macros;
  meals: Meal[];
  water: { goalMl: number; cups: number };
  tips: { avoid: string[]; prefer: string[] };
};

export type PlanResult =
  { status: 'missing'; missing: ProfileField[] } | { status: 'noWeight' } | { status: 'ok'; plan: NutritionPlan };

/** Nearest healthy-range bound for the direction (null when already inside it, or keeping). */
function healthyTarget(kg: number, cm: number, direction: EnergyDirection): number | null {
  const range = healthyWeightRange(cm);
  if (direction === 'lose' && kg > range.max) return range.max;
  if (direction === 'gain' && kg < range.min) return range.min;
  return null;
}

export function nutritionPlan(input: {
  profile: Profile;
  kg: number | null;
  stepsAvg: number | null;
  prefs: NutritionPrefs;
  activities: readonly ActivityEntry[];
  weightGoal: Goal | null;
  now?: Date;
}): PlanResult {
  const { profile, kg, stepsAvg, prefs, activities, weightGoal, now = new Date() } = input;
  const missing = missingFor('bmr', profile);
  if (missing.length) return { status: 'missing', missing };
  if (kg == null || !(kg > 0)) return { status: 'noWeight' };
  const cm = profile.heightCm!,
    sex = profile.sex!;
  const age = ageAt(profile.birthDate!, now) ?? 0;
  const bmi = classifyBmi(kg, profile, now)!;

  const bmr = Math.round(bmrMifflin(kg, cm, age, sex));
  const { factor, source } = activityFactor(stepsAvg, prefs.routine);
  const exercise = Math.round(exerciseKcal(activities, kg));
  const useGoal = prefs.goalMode === 'auto' && weightGoal != null;
  const { direction, lock } = resolveDirection({
    mode: prefs.goalMode,
    category: bmi.category,
    adult: bmi.adult,
    conditions: prefs.conditions,
    goalDirection: useGoal ? weightGoal.direction : null,
  });
  const energy = calorieTarget({ bmr, factor, exercise, direction, category: bmi.category, sex });

  let targetKg: number | null = null;
  if (direction !== 'keep') targetKg = useGoal ? weightGoal.target : healthyTarget(kg, cm, direction);
  const refKg = bmi.value >= 30 ? healthyWeightRange(cm).max : kg;
  const trains = trainsRegularly(prefs) || activities.length > 0;
  const macros = macrosFor(energy.target, refKg, trains, prefs.conditions);
  const excluded = excludedTags(prefs.restrictions, prefs.allergies);
  const goalMl = waterGoalMl(kg, activities);

  return {
    status: 'ok',
    plan: {
      bmi,
      bmr,
      factor,
      factorSource: source,
      exercise,
      ...energy,
      direction,
      lock,
      targetKg: targetKg == null ? null : roundTo(targetKg, 1),
      weeks: weeksToTarget(kg, targetKg, energy.adjustment),
      macros,
      meals: planMeals({ kcal: energy.target, macros, count: prefs.meals, excluded }),
      water: { goalMl, cups: cupsFor(goalMl, prefs.cupMl) },
      tips: foodTips({ direction, conditions: prefs.conditions, trainedToday: activities.length > 0, excluded }),
    },
  };
}

export const NUTRITION_DISCLAIMER =
  'Estimativa por fórmula a partir do seu peso, perfil e atividade. Não substitui a orientação de um nutricionista ou médico.';

export const LOCK_NOTICES: Record<LockReason, string> = {
  minor:
    'Para menores de 18 anos, o app mostra só a manutenção. Metas de perda ou ganho de peso devem ser definidas com pediatra ou nutricionista.',
  condition:
    'Com doença renal, gestação ou amamentação, o app mostra só a manutenção. Siga a orientação do seu médico ou nutricionista.',
  underweight: 'Abaixo da faixa de peso saudável, o app não sugere déficit. Converse com um profissional de saúde.',
};

export const CONDITION_NOTICE =
  'Com diabetes ou hipertensão, confirme estas sugestões com seu médico ou nutricionista.';
export const FLOOR_NOTICE = 'O déficit foi reduzido para não ficar abaixo do mínimo seguro de calorias.';
