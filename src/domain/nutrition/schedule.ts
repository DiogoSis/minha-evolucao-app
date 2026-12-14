// Meal and water reminder times from the wake/sleep times. Pure (tested in Node).
import { localDayKey, startOfLocalDay } from '../dates.ts';
import { num } from '../numberFormat.ts';
import { mealsOf, type MealKind } from './meals.ts';
import { minutesToTime, timeToMinutes, type NutritionPrefs } from './preferences.ts';

const LUNCH_AT = 12 * 60 + 30;
export const WATER_EVERY_MIN = 120;

/** Minutes since the wake day's midnight; above 1440 means after midnight. */
function wakeSleep(prefs: Pick<NutritionPrefs, 'wakeTime' | 'sleepTime'>): [number, number] {
  const wake = timeToMinutes(prefs.wakeTime) ?? 420;
  let sleep = timeToMinutes(prefs.sleepTime) ?? 1380;
  if (sleep <= wake) sleep += 1440;
  return [wake, sleep];
}

/**
 * Time of each meal in minutes from the wake day's midnight: breakfast 30 min after waking, lunch at 12:30
 * (or 4 h after waking), dinner 3 h before sleeping (at least 4 h after lunch), snacks halfway, supper 1 h
 * before sleeping.
 */
export function mealTimes(prefs: Pick<NutritionPrefs, 'wakeTime' | 'sleepTime' | 'meals'>): [MealKind, number][] {
  const [wake, sleep] = wakeSleep(prefs);
  const breakfast = wake + 30;
  const lunch = Math.max(LUNCH_AT, wake + 240);
  const dinner = Math.max(sleep - 180, lunch + 240);
  const at: Record<MealKind, number> = {
    breakfast,
    morning_snack: Math.round((breakfast + lunch) / 2 / 15) * 15,
    lunch,
    afternoon_snack: Math.round((lunch + dinner) / 2 / 15) * 15,
    dinner,
    supper: Math.max(sleep - 60, dinner + 60),
  };
  return mealsOf(prefs.meals).map(([kind]) => [kind, at[kind]]);
}

/** Water reminder times: every 2 h from 1 h after waking up to 1 h before sleeping. */
export function waterTimes(prefs: Pick<NutritionPrefs, 'wakeTime' | 'sleepTime'>): number[] {
  const [wake, sleep] = wakeSleep(prefs);
  const out: number[] = [];
  for (let t = wake + 60; t <= sleep - 60; t += WATER_EVERY_MIN) out.push(t);
  return out;
}

export type Reminder = {
  id: string;
  at: Date;
  kind: 'meal' | 'water';
  /** Which meal (meal reminders only). */
  meal?: MealKind;
  title: string;
  body: string;
};

const MEAL_TITLES: Record<MealKind, string> = {
  breakfast: 'Hora do café da manhã',
  morning_snack: 'Hora do lanche da manhã',
  lunch: 'Hora do almoço',
  afternoon_snack: 'Hora do lanche da tarde',
  dinner: 'Hora do jantar',
  supper: 'Hora da ceia',
};

/**
 * Reminders from `from` (exclusive) for `days` wake days, following the switches in the preferences.
 * `mealKcal` adds the estimated kcal to each meal; `waterDoneToday` skips the rest of today's water reminders.
 * Starts one day back so that after-midnight times of yesterday's schedule (sleeping after 00:00) are kept.
 */
export function reminderSchedule(input: {
  prefs: NutritionPrefs;
  from: Date;
  days: number;
  mealKcal?: Partial<Record<MealKind, number>> | null;
  waterDoneToday?: boolean;
}): Reminder[] {
  const { prefs, from, days, mealKcal, waterDoneToday } = input;
  const meals = prefs.remindMeals ? mealTimes(prefs) : [];
  const water = prefs.remindWater ? waterTimes(prefs) : [];
  const out: Reminder[] = [];
  const base = startOfLocalDay(from);
  for (let d = -1; d < days; d++) {
    const at = (minutes: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + d, 0, minutes);
    const key = localDayKey(at(0));
    for (const [kind, minutes] of meals) {
      const kcal = mealKcal?.[kind];
      const lead = kcal ? `Cerca de ${num(kcal)} kcal. ` : '';
      out.push({
        id: `meal:${key}:${kind}`,
        at: at(minutes),
        kind: 'meal',
        meal: kind,
        title: MEAL_TITLES[kind],
        body: `${lead}Veja o prato sugerido na aba Nutrição.`,
      });
    }
    if (!(waterDoneToday && d <= 0))
      for (const minutes of water)
        out.push({
          id: `water:${key}:${minutesToTime(minutes).replace(':', '')}`,
          at: at(minutes),
          kind: 'water',
          title: 'Hora de beber água',
          body: `Um copo de ${num(prefs.cupMl)} ml ajuda a chegar na meta do dia.`,
        });
  }
  return out.filter(r => r.at.getTime() > from.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime());
}
