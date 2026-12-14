// Food catalog filtered by restrictions and allergies; "evitar" and "prefira" lists by direction.
// Based on the Guia Alimentar para a População Brasileira (2014). Pure (tested in Node).
import type { EnergyDirection } from './energy.ts';
import type { Allergy, Condition, Restriction } from './preferences.ts';

export type FoodTag = 'meat' | 'fish' | 'seafood' | 'egg' | 'dairy' | 'gluten' | 'peanut' | 'nuts' | 'soy';

const RESTRICTION_TAGS: Record<Restriction, readonly FoodTag[]> = {
  vegetarian: ['meat', 'fish', 'seafood'],
  vegan: ['meat', 'fish', 'seafood', 'egg', 'dairy'],
  lactose_free: ['dairy'],
  gluten_free: ['gluten'],
};
const ALLERGY_TAGS: Record<Allergy, readonly FoodTag[]> = {
  peanut: ['peanut'],
  nuts: ['nuts'],
  seafood: ['seafood', 'fish'],
  egg: ['egg'],
  milk: ['dairy'],
  soy: ['soy'],
};

/** Tags the person does not eat. */
export function excludedTags(restrictions: readonly Restriction[], allergies: readonly Allergy[]): Set<FoodTag> {
  return new Set([...restrictions.flatMap(r => RESTRICTION_TAGS[r]), ...allergies.flatMap(a => ALLERGY_TAGS[a])]);
}

export const allowed = <T extends { tags: readonly FoodTag[] }>(items: readonly T[], excluded: Set<FoodTag>): T[] =>
  items.filter(item => item.tags.every(tag => !excluded.has(tag)));

// ---- Plate building blocks (household measures) ------------------------------

/** One household measure: `one`/`many` unit names, kcal and protein per measure. */
export type Portion = { name: string; one: string; many: string; kcal: number; protein: number; tags: FoodTag[] };

/** Main protein of lunch/dinner, in order of preference. */
export const PROTEIN_PORTIONS: readonly Portion[] = [
  { name: 'frango grelhado', one: 'palma da mão', many: 'palmas da mão', kcal: 160, protein: 30, tags: ['meat'] },
  { name: 'peixe assado', one: 'palma da mão', many: 'palmas da mão', kcal: 130, protein: 26, tags: ['fish'] },
  { name: 'carne magra', one: 'palma da mão', many: 'palmas da mão', kcal: 190, protein: 30, tags: ['meat'] },
  { name: 'ovos', one: 'par de ovos', many: 'pares de ovos', kcal: 145, protein: 12, tags: ['egg'] },
  { name: 'tofu', one: 'fatia grande (100 g)', many: 'fatias grandes', kcal: 145, protein: 15, tags: ['soy'] },
  { name: 'grão-de-bico ou lentilha', one: 'concha', many: 'conchas', kcal: 130, protein: 8, tags: [] },
];
export const RICE: Portion = {
  name: 'arroz',
  one: 'concha cheia',
  many: 'conchas cheias',
  kcal: 130,
  protein: 2.5,
  tags: [],
};
export const BEANS: Portion = { name: 'feijão', one: 'concha', many: 'conchas', kcal: 75, protein: 5, tags: [] };
export const OIL: Portion = {
  name: 'azeite',
  one: 'colher de chá',
  many: 'colheres de chá',
  kcal: 40,
  protein: 0,
  tags: [],
};
/** Half the plate of salad and cooked vegetables, counted as ~50 kcal. */
export const SALAD_KCAL = 50;

// ---- Breakfast and snack ideas ------------------------------------------------

export type Idea = { text: string; kcal: number; tags: FoodTag[] };

export const BREAKFAST_IDEAS: readonly Idea[] = [
  { text: 'Pão francês com ovo mexido e café com leite', kcal: 350, tags: ['gluten', 'egg', 'dairy'] },
  { text: 'Tapioca com queijo branco e uma fruta', kcal: 330, tags: ['dairy'] },
  { text: 'Iogurte natural com aveia e banana', kcal: 300, tags: ['dairy', 'gluten'] },
  { text: 'Cuscuz com ovo e café', kcal: 300, tags: ['egg'] },
  { text: 'Pão integral com pasta de amendoim e uma fruta', kcal: 380, tags: ['gluten', 'peanut'] },
  { text: 'Tapioca com tofu mexido e tomate', kcal: 320, tags: ['soy'] },
  { text: 'Cuscuz com homus e uma fruta', kcal: 340, tags: [] },
  { text: 'Vitamina de banana com aveia e pasta de amendoim', kcal: 480, tags: ['dairy', 'gluten', 'peanut'] },
  { text: 'Ovos mexidos com batata-doce e café', kcal: 380, tags: ['egg'] },
  { text: 'Mamão com aveia e chia', kcal: 230, tags: ['gluten'] },
];
export const SNACK_IDEAS: readonly Idea[] = [
  { text: 'Uma fruta', kcal: 80, tags: [] },
  { text: 'Iogurte natural com fruta', kcal: 150, tags: ['dairy'] },
  { text: 'Ovo cozido e uma fruta', kcal: 150, tags: ['egg'] },
  { text: 'Fruta com um punhado de castanhas', kcal: 200, tags: ['nuts'] },
  { text: 'Pão integral com queijo branco', kcal: 200, tags: ['gluten', 'dairy'] },
  { text: 'Banana com pasta de amendoim', kcal: 250, tags: ['peanut'] },
  { text: 'Homus com palitos de cenoura', kcal: 180, tags: [] },
  { text: 'Bebida de soja com uma fruta', kcal: 170, tags: ['soy'] },
  { text: 'Abacate amassado com cacau e aveia', kcal: 300, tags: ['gluten'] },
  { text: 'Vitamina de fruta com leite', kcal: 250, tags: ['dairy'] },
];

/** Up to `count` allowed ideas closest to `kcal`. */
export function ideasFor(ideas: readonly Idea[], kcal: number, excluded: Set<FoodTag>, count = 3): Idea[] {
  return allowed(ideas, excluded)
    .sort((a, b) => Math.abs(a.kcal - kcal) - Math.abs(b.kcal - kcal))
    .slice(0, count);
}

// ---- Avoid / prefer ----------------------------------------------------------

type Tip = { text: string; tags: FoodTag[]; when?: EnergyDirection; condition?: Condition; training?: true };

const AVOID: readonly Tip[] = [
  { text: 'Refrigerantes e sucos de caixinha', tags: [] },
  { text: 'Ultraprocessados: salgadinho, biscoito recheado, macarrão instantâneo', tags: [] },
  { text: 'Embutidos: salsicha, presunto, salame', tags: ['meat'] },
  { text: 'Frituras', tags: [], when: 'lose' },
  { text: 'Doces e sobremesas no dia a dia', tags: [], when: 'lose' },
  { text: 'Bebidas alcoólicas', tags: [], when: 'lose' },
  { text: 'Molhos prontos e óleo em excesso', tags: [], when: 'lose' },
  { text: 'Pular refeições', tags: [], when: 'gain' },
  { text: 'Ganhar peso com doces e refrigerante', tags: [], when: 'gain' },
  { text: 'Açúcar e doces; troque o pão e o arroz brancos por integrais', tags: [], condition: 'diabetes' },
  { text: 'Sal em excesso e temperos prontos', tags: [], condition: 'hypertension' },
];
const PREFER: readonly Tip[] = [
  { text: 'Arroz com feijão', tags: [] },
  { text: 'Verduras e legumes em metade do prato', tags: [] },
  { text: 'Frutas inteiras, em vez de suco', tags: [] },
  { text: 'Água no lugar de bebidas açucaradas', tags: [] },
  { text: 'Proteína em todas as refeições', tags: [], when: 'lose' },
  { text: 'Preparos cozidos, assados ou grelhados', tags: [], when: 'lose' },
  { text: 'Pasta de amendoim', tags: ['peanut'], when: 'gain' },
  { text: 'Castanhas e amêndoas', tags: ['nuts'], when: 'gain' },
  { text: 'Abacate', tags: [], when: 'gain' },
  { text: 'Vitaminas de fruta com leite', tags: ['dairy'], when: 'gain' },
  { text: 'Um fio de azeite no prato', tags: [], when: 'gain' },
  { text: 'Carboidrato e proteína na refeição depois do treino', tags: [], training: true },
];

function pickTips(
  tips: readonly Tip[],
  direction: EnergyDirection,
  conditions: readonly Condition[],
  trainedToday: boolean,
  excluded: Set<FoodTag>,
): string[] {
  return allowed(tips, excluded)
    .filter(t => (t.when == null || t.when === direction) && (t.condition == null || conditions.includes(t.condition)))
    .filter(t => !t.training || trainedToday)
    .map(t => t.text);
}

export function foodTips(input: {
  direction: EnergyDirection;
  conditions: readonly Condition[];
  trainedToday: boolean;
  excluded: Set<FoodTag>;
}): { avoid: string[]; prefer: string[] } {
  const { direction, conditions, trainedToday, excluded } = input;
  return {
    avoid: pickTips(AVOID, direction, conditions, trainedToday, excluded),
    prefer: pickTips(PREFER, direction, conditions, trainedToday, excluded),
  };
}
