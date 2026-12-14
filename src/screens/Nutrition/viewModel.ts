// Decisions and texts of the Nutrição tab. Pure (tested in Node).
import { missingText } from '../../domain/body/index.ts';
import {
  CONDITION_NOTICE,
  FLOOR_NOTICE,
  LOCK_NOTICES,
  MEAL_LABELS,
  mealKcal,
  minutesToTime,
  reminderSchedule,
  SPORT_LABELS,
  SPORTS,
  type ActivityEntry,
  type NutritionPlan,
  type NutritionPrefs,
  type PlanResult,
  type PlateItem,
  type Sport,
} from '../../domain/nutrition/index.ts';
import { num, signedNum } from '../../domain/numberFormat.ts';

// ---- Empty states --------------------------------------------------------------

export type NutritionEmpty = { title: string; text: string; action: 'profile' | 'weigh' };

/** What to show instead of the plan (null when there is a plan). */
export function nutritionEmpty(result: PlanResult): NutritionEmpty | null {
  if (result.status === 'missing')
    return {
      title: 'Complete seu perfil',
      text: `As calorias do dia partem da sua taxa basal, que usa altura, idade e sexo. ${missingText(result.missing)}`,
      action: 'profile',
    };
  if (result.status === 'noWeight')
    return {
      title: 'Pese-se para começar',
      text: 'As calorias, o prato e a meta de água partem do seu peso atual. Suba na balança para ver seu plano.',
      action: 'weigh',
    };
  return null;
}

// ---- Calories ------------------------------------------------------------------

const DIRECTION_TEXT = { lose: 'para perder peso', keep: 'para manter o peso', gain: 'para ganhar peso' } as const;

/** "Déficit de 500 kcal para perder peso" / "Superávit de 300 kcal…" / "Manutenção: …". */
export function adjustmentText(plan: NutritionPlan): string {
  if (plan.adjustment < 0) return `Déficit de ${num(-plan.adjustment)} kcal ${DIRECTION_TEXT.lose}`;
  if (plan.adjustment > 0) return `Superávit de ${num(plan.adjustment)} kcal ${DIRECTION_TEXT.gain}`;
  return `Calorias ${DIRECTION_TEXT.keep}`;
}

/** "Gasto estimado: 2.540 kcal = TMB 1.849 × 1,375 (passos) + treino 360". */
export function expenditureText(plan: NutritionPlan): string {
  const source = plan.factorSource === 'steps' ? 'passos' : 'rotina';
  const training = plan.exercise > 0 ? ` + treino ${num(plan.exercise)}` : '';
  return `Gasto estimado: ${num(plan.tdee)} kcal = TMB ${num(plan.bmr)} × ${num(plan.factor, 3).replace(/0+$/, '')} (${source})${training}`;
}

/** "IMC 29,4 · Sobrepeso" (adult categories only from 18). */
export const bmiText = (plan: NutritionPlan) =>
  plan.bmi.adult ? `IMC ${num(plan.bmi.value, 1)} · ${plan.bmi.label}` : `IMC ${num(plan.bmi.value, 1)}`;

/** "Rumo a 76,3 kg: cerca de 31 semanas neste ritmo (estimativa)." ('' when not moving). */
export function targetText(plan: NutritionPlan): string {
  if (plan.targetKg == null) return '';
  const kg = `${num(plan.targetKg, 1)} kg`;
  if (plan.weeks == null) return `Rumo a ${kg}.`;
  const weeks = plan.weeks === 1 ? '1 semana' : `${num(plan.weeks)} semanas`;
  return `Rumo a ${kg}: cerca de ${weeks} neste ritmo (estimativa).`;
}

/** Notices to show under the calories, most important first. */
export function planNotices(plan: NutritionPlan, prefs: Pick<NutritionPrefs, 'conditions'>): string[] {
  const out: string[] = [];
  if (plan.lock) out.push(LOCK_NOTICES[plan.lock]);
  if (plan.floored) out.push(FLOOR_NOTICE);
  if (!plan.lock && prefs.conditions.some(c => c === 'diabetes' || c === 'hypertension')) out.push(CONDITION_NOTICE);
  return out;
}

// ---- Training checklist ----------------------------------------------------------

/** Sports shown in the checklist: the ones in Ajustes, anything already checked today, and "Outro". */
export function checklistSports(chosen: readonly Sport[], today: readonly ActivityEntry[]): Sport[] {
  const set = new Set<Sport>([...chosen, ...today.map(a => a.sport), 'other']);
  return SPORTS.filter(s => set.has(s));
}

/** "Musculação 60 min · +360 kcal hoje" style summary of the day ('' when nothing checked). */
export function trainingSummary(today: readonly ActivityEntry[], exercise: number): string {
  if (!today.length) return 'Marque o que você treinou hoje para somar as calorias do treino.';
  const list = today.map(a => `${SPORT_LABELS[a.sport]} ${a.minutes} min`).join(', ');
  return `${list} · ${signedNum(exercise)} kcal no dia`;
}

// ---- Macros ----------------------------------------------------------------------

export type MacroRow = { key: 'protein' | 'carbs' | 'fat'; label: string; grams: string; share: number };

/** Grams and share of the day's kcal (protein and carbs 4 kcal/g, fat 9 kcal/g). */
export function macroRows(plan: NutritionPlan): MacroRow[] {
  const { protein, carbs, fat } = plan.macros;
  const kcal = protein * 4 + carbs * 4 + fat * 9 || 1;
  return [
    { key: 'protein', label: 'Proteína', grams: `${num(protein)} g`, share: (protein * 4) / kcal },
    { key: 'carbs', label: 'Carboidrato', grams: `${num(carbs)} g`, share: (carbs * 4) / kcal },
    { key: 'fat', label: 'Gordura', grams: `${num(fat)} g`, share: (fat * 9) / kcal },
  ];
}

// ---- Meals -----------------------------------------------------------------------

/** 0,5 → '½', 1,5 → '1½', 3 → '3'. */
export function fmtAmount(amount: number): string {
  const whole = Math.floor(amount);
  const half = amount - whole >= 0.5;
  if (!half) return String(whole);
  return whole ? `${whole}½` : '½';
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "3 conchas cheias de arroz", "1 par de ovos", "Metade do prato de salada e legumes". */
export function plateLine(item: PlateItem): string {
  if (item.one === item.many) return `${capitalize(item.one)} de ${item.food}`;
  const unit = item.amount > 1 ? item.many : item.one;
  const food = unit.includes(item.food) ? '' : ` de ${item.food}`;
  return `${fmtAmount(item.amount)} ${unit}${food}`;
}

/** "Almoço · cerca de 700 kcal · 40 g de proteína". */
export const mealTitle = (kind: NutritionPlan['meals'][number]) => MEAL_LABELS[kind.kind];
export const mealSubtitle = (meal: NutritionPlan['meals'][number]) =>
  `Cerca de ${num(meal.kcal)} kcal · ${num(meal.protein)} g de proteína`;

// ---- Water -----------------------------------------------------------------------

export type WaterView = { text: string; cups: string; progress: number; done: boolean };

/** "1.250 de 3.150 ml" + "5 de 13 copos", progress 0..1. */
export function waterView(drankMl: number, goalMl: number, cupMl: number): WaterView {
  const done = drankMl >= goalMl;
  return {
    text: done ? `${num(drankMl)} ml · meta de ${num(goalMl)} ml batida` : `${num(drankMl)} de ${num(goalMl)} ml`,
    cups: `${num(Math.floor(drankMl / cupMl))} de ${num(Math.ceil(goalMl / cupMl))} copos de ${num(cupMl)} ml`,
    progress: goalMl > 0 ? Math.min(1, drankMl / goalMl) : 0,
    done,
  };
}

// ---- Next times ------------------------------------------------------------------

export type UpcomingRow = { id: string; time: string; text: string; kind: 'meal' | 'water' };

/**
 * The next meal and water times until the end of today's schedule (whether or not reminders are on), at most
 * `limit`. Water stops once today's goal is reached.
 */
export function upcomingRows(input: {
  prefs: NutritionPrefs;
  plan: NutritionPlan;
  waterDone: boolean;
  now: Date;
  limit?: number;
}): UpcomingRow[] {
  const { prefs, plan, waterDone, now, limit = 4 } = input;
  const kcal = mealKcal(plan.target, prefs.meals);
  return reminderSchedule({
    prefs: { ...prefs, remindMeals: true, remindWater: true },
    from: now,
    days: 1,
    mealKcal: kcal,
    waterDoneToday: waterDone,
  })
    .slice(0, limit)
    .map(r => ({
      id: r.id,
      kind: r.kind,
      time: minutesToTime(r.at.getHours() * 60 + r.at.getMinutes()),
      text:
        r.kind === 'water' || !r.meal
          ? `Água · 1 copo de ${num(prefs.cupMl)} ml`
          : `${MEAL_LABELS[r.meal]} · cerca de ${num(kcal[r.meal] ?? 0)} kcal`,
    }));
}

/** Footer of the times card. */
export function remindersStatus(prefs: Pick<NutritionPrefs, 'remindMeals' | 'remindWater'>): string {
  if (prefs.remindMeals && prefs.remindWater) return 'Lembretes de refeição e de água ligados.';
  if (prefs.remindMeals) return 'Lembretes de refeição ligados. Os de água estão desligados.';
  if (prefs.remindWater) return 'Lembretes de água ligados. Os de refeição estão desligados.';
  return 'Lembretes desligados. Ligue em Ajustes para receber avisos no celular.';
}
