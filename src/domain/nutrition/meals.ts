// Meals of the day: kcal split, plate in household measures for lunch/dinner, ideas for the others. Pure (tested in Node).
import type { Macros } from './energy.ts';
import {
  BEANS,
  BREAKFAST_IDEAS,
  OIL,
  PROTEIN_PORTIONS,
  RICE,
  SALAD_KCAL,
  SNACK_IDEAS,
  allowed,
  ideasFor,
  type FoodTag,
  type Portion,
} from './foods.ts';

export type MealKind = 'breakfast' | 'morning_snack' | 'lunch' | 'afternoon_snack' | 'dinner' | 'supper';

export const MEAL_LABELS: Record<MealKind, string> = {
  breakfast: 'Café da manhã',
  morning_snack: 'Lanche da manhã',
  lunch: 'Almoço',
  afternoon_snack: 'Lanche da tarde',
  dinner: 'Jantar',
  supper: 'Ceia',
};

/** Share of the day's kcal per meal, by meals per day (each row sums to 1). */
export const MEAL_SPLITS: Record<number, readonly [MealKind, number][]> = {
  3: [
    ['breakfast', 0.25],
    ['lunch', 0.4],
    ['dinner', 0.35],
  ],
  4: [
    ['breakfast', 0.25],
    ['lunch', 0.35],
    ['afternoon_snack', 0.15],
    ['dinner', 0.25],
  ],
  5: [
    ['breakfast', 0.2],
    ['morning_snack', 0.1],
    ['lunch', 0.35],
    ['afternoon_snack', 0.1],
    ['dinner', 0.25],
  ],
  6: [
    ['breakfast', 0.2],
    ['morning_snack', 0.1],
    ['lunch', 0.3],
    ['afternoon_snack', 0.1],
    ['dinner', 0.25],
    ['supper', 0.05],
  ],
};

export const mealsOf = (count: number) => MEAL_SPLITS[count] ?? MEAL_SPLITS[4];

/** kcal per meal (rounded to 10). */
export function mealKcal(totalKcal: number, count: number): Partial<Record<MealKind, number>> {
  return Object.fromEntries(mealsOf(count).map(([kind, share]) => [kind, Math.round((totalKcal * share) / 10) * 10]));
}

export type PlateItem = { food: string; amount: number; one: string; many: string };
export type Meal =
  | { kind: MealKind; kcal: number; protein: number; type: 'plate'; plate: PlateItem[]; alternatives: string[] }
  | { kind: MealKind; kcal: number; protein: number; type: 'ideas'; ideas: string[] };

const half = (v: number) => Math.round(v * 2) / 2;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const item = (p: Portion, amount: number): PlateItem => ({ food: p.name, amount, one: p.one, many: p.many });

/**
 * Lunch/dinner plate: half the plate of salad, 1 ladle of beans (2 for vegans), the protein measure that covers
 * ~70 % of the meal's protein (1–3), 1 tsp olive oil, and rice filling the remaining kcal (½–4 ladles).
 */
export function buildPlate(kcal: number, protein: number, excluded: Set<FoodTag>, vegan: boolean) {
  const proteins = allowed(PROTEIN_PORTIONS, excluded);
  const main = proteins[0] ?? PROTEIN_PORTIONS.at(-1)!;
  const proteinAmount = clamp(half((protein * 0.7) / main.protein), 1, 3);
  const beans = vegan ? 2 : 1;
  const rest = kcal - SALAD_KCAL - main.kcal * proteinAmount - BEANS.kcal * beans - OIL.kcal;
  const rice = clamp(half(rest / RICE.kcal), 0.5, 4);
  const plate: PlateItem[] = [
    item(RICE, rice),
    item(BEANS, beans),
    item(main, proteinAmount),
    { food: 'salada e legumes', amount: 0.5, one: 'metade do prato', many: 'metade do prato' },
    item(OIL, 1),
  ];
  return { plate, alternatives: proteins.slice(1, 3).map(p => p.name) };
}

/** Every meal of the day with its kcal and protein share and what to eat. */
export function planMeals(input: { kcal: number; macros: Macros; count: number; excluded: Set<FoodTag> }): Meal[] {
  const { kcal, macros, count, excluded } = input;
  const vegan = excluded.has('egg') && excluded.has('dairy') && excluded.has('meat');
  return mealsOf(count).map(([kind, share]): Meal => {
    const mealKcalValue = Math.round((kcal * share) / 10) * 10;
    const protein = Math.round(macros.protein * share);
    if (kind === 'lunch' || kind === 'dinner')
      return {
        kind,
        kcal: mealKcalValue,
        protein,
        type: 'plate',
        ...buildPlate(mealKcalValue, protein, excluded, vegan),
      };
    const source = kind === 'breakfast' ? BREAKFAST_IDEAS : SNACK_IDEAS;
    return {
      kind,
      kcal: mealKcalValue,
      protein,
      type: 'ideas',
      ideas: ideasFor(source, mealKcalValue, excluded).map(i => i.text),
    };
  });
}
