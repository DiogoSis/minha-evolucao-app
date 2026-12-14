// Nutrition and routine preferences (Ajustes › Nutrição e rotina): types, defaults, validation. Pure (tested in Node).

/** Daily routine without exercise, used for the activity factor when there are no watch steps. */
export type Routine = 'sitting' | 'standing' | 'physical';
export type Sport =
  | 'gym'
  | 'running'
  | 'walking'
  | 'cycling'
  | 'swimming'
  | 'football'
  | 'functional'
  | 'crossfit'
  | 'boxing'
  | 'muay_thai'
  | 'jiu_jitsu'
  | 'judo'
  | 'karate'
  | 'taekwondo'
  | 'capoeira'
  | 'mma'
  | 'dance'
  | 'yoga'
  | 'other';
/** 'auto' follows the BMI category (and the weight goal, when there is one). */
export type GoalMode = 'auto' | 'lose' | 'keep' | 'gain';
export type Restriction = 'vegetarian' | 'vegan' | 'lactose_free' | 'gluten_free';
export type Allergy = 'peanut' | 'nuts' | 'seafood' | 'egg' | 'milk' | 'soy';
/** 'kidney' and 'pregnant' (pregnant or breastfeeding) lock the plan to maintenance. */
export type Condition = 'diabetes' | 'hypertension' | 'kidney' | 'pregnant';

export type NutritionPrefs = {
  routine: Routine;
  sports: Sport[];
  /** Training sessions per week (0–14). */
  weeklySessions: number;
  /** Typical session length in minutes, pre-selected in the daily checklist. */
  defaultMinutes: number;
  goalMode: GoalMode;
  restrictions: Restriction[];
  allergies: Allergy[];
  conditions: Condition[];
  /** Local times 'HH:MM'. Sleep may be after midnight (earlier than wake). */
  wakeTime: string;
  sleepTime: string;
  /** Meals per day, 3–6. */
  meals: number;
  cupMl: number;
  remindMeals: boolean;
  remindWater: boolean;
};

export const ROUTINES: readonly Routine[] = ['sitting', 'standing', 'physical'];
/** Sports offered in Ajustes and in the daily checklist, grouped for display. */
export const SPORT_GROUPS: readonly { title: string; sports: readonly Sport[] }[] = [
  { title: 'Academia e treino', sports: ['gym', 'functional', 'crossfit'] },
  { title: 'Lutas', sports: ['boxing', 'muay_thai', 'jiu_jitsu', 'judo', 'karate', 'taekwondo', 'capoeira', 'mma'] },
  { title: 'Esportes e aeróbicos', sports: ['running', 'walking', 'cycling', 'swimming', 'football', 'dance', 'yoga'] },
  { title: 'Outros', sports: ['other'] },
];
export const SPORTS: readonly Sport[] = SPORT_GROUPS.flatMap(g => g.sports);
export const GOAL_MODES: readonly GoalMode[] = ['auto', 'lose', 'keep', 'gain'];
export const RESTRICTIONS: readonly Restriction[] = ['vegetarian', 'vegan', 'lactose_free', 'gluten_free'];
export const ALLERGIES: readonly Allergy[] = ['peanut', 'nuts', 'seafood', 'egg', 'milk', 'soy'];
export const CONDITIONS: readonly Condition[] = ['diabetes', 'hypertension', 'kidney', 'pregnant'];
export const MEAL_COUNTS: readonly number[] = [3, 4, 5, 6];
export const CUP_SIZES: readonly number[] = [200, 250, 300, 500];
export const SESSION_MINUTES: readonly number[] = [30, 45, 60, 90];

export const ROUTINE_LABELS: Record<Routine, string> = {
  sitting: 'Sentado a maior parte do dia',
  standing: 'Em pé ou andando boa parte do dia',
  physical: 'Trabalho físico pesado',
};
export const SPORT_LABELS: Record<Sport, string> = {
  gym: 'Musculação',
  running: 'Corrida',
  walking: 'Caminhada',
  cycling: 'Ciclismo',
  swimming: 'Natação',
  football: 'Futebol',
  functional: 'Funcional',
  crossfit: 'Crossfit',
  boxing: 'Boxe',
  muay_thai: 'Muay thai',
  jiu_jitsu: 'Jiu-jitsu',
  judo: 'Judô',
  karate: 'Caratê',
  taekwondo: 'Taekwondo',
  capoeira: 'Capoeira',
  mma: 'MMA',
  dance: 'Dança',
  yoga: 'Yoga/pilates',
  other: 'Outro',
};
export const GOAL_MODE_LABELS: Record<GoalMode, string> = {
  auto: 'Automático',
  lose: 'Perder',
  keep: 'Manter',
  gain: 'Ganhar',
};
export const RESTRICTION_LABELS: Record<Restriction, string> = {
  vegetarian: 'Vegetariano',
  vegan: 'Vegano',
  lactose_free: 'Sem lactose',
  gluten_free: 'Sem glúten',
};
export const ALLERGY_LABELS: Record<Allergy, string> = {
  peanut: 'Amendoim',
  nuts: 'Castanhas',
  seafood: 'Frutos do mar',
  egg: 'Ovo',
  milk: 'Leite',
  soy: 'Soja',
};
export const CONDITION_LABELS: Record<Condition, string> = {
  diabetes: 'Diabetes',
  hypertension: 'Hipertensão',
  kidney: 'Doença renal',
  pregnant: 'Gestante ou amamentando',
};

export const DEFAULT_NUTRITION_PREFS: NutritionPrefs = {
  routine: 'sitting',
  sports: [],
  weeklySessions: 0,
  defaultMinutes: 60,
  goalMode: 'auto',
  restrictions: [],
  allergies: [],
  conditions: [],
  wakeTime: '07:00',
  sleepTime: '23:00',
  meals: 4,
  cupMl: 250,
  remindMeals: false,
  remindWater: false,
};

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const isTime = (text: string) => TIME.test(text);
/** 'HH:MM' → minutes since midnight, or null. */
export function timeToMinutes(text: string): number | null {
  const m = TIME.exec(text.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
/** Minutes (any integer, wraps around midnight) → 'HH:MM'. */
export function minutesToTime(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Typing mask for times: '730' → '07:30' only when complete; keeps up to 4 digits and inserts ':' after 2. */
export function maskTime(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits.length <= 2 ? digits : `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

/** Awake minutes between wake and sleep (sleep before wake means after midnight). */
export function awakeMinutes(wake: string, sleep: string): number | null {
  const w = timeToMinutes(wake),
    s = timeToMinutes(sleep);
  if (w == null || s == null) return null;
  return s > w ? s - w : s + 1440 - w;
}

/** Error message for the wake/sleep pair, or null when fine. */
export function validateSchedule(wake: string, sleep: string): string | null {
  if (!isTime(wake) || !isTime(sleep)) return 'Use o formato HH:MM, por exemplo 07:00.';
  const awake = awakeMinutes(wake, sleep)!;
  if (awake < 8 * 60 || awake > 20 * 60) return 'O tempo acordado deve ficar entre 8 e 20 horas.';
  return null;
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
const pickList = <T extends string>(value: unknown, allowed: readonly T[]): T[] =>
  Array.isArray(value) ? allowed.filter(item => value.includes(item)) : [];
const pickInt = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
const pickFrom = (value: unknown, allowed: readonly number[], fallback: number) =>
  typeof value === 'number' && allowed.includes(value) ? value : fallback;

/** Stored JSON → complete preferences. Unknown or invalid fields fall back to the default, field by field. */
export function sanitizeNutritionPrefs(value: unknown): NutritionPrefs {
  const d = DEFAULT_NUTRITION_PREFS;
  if (!value || typeof value !== 'object') return { ...d, sports: [], restrictions: [], allergies: [], conditions: [] };
  const v = value as Record<string, unknown>;
  const wake = typeof v.wakeTime === 'string' && isTime(v.wakeTime) ? v.wakeTime : d.wakeTime;
  const sleep = typeof v.sleepTime === 'string' && isTime(v.sleepTime) ? v.sleepTime : d.sleepTime;
  const scheduleOk = validateSchedule(wake, sleep) == null;
  return {
    routine: pick(v.routine, ROUTINES, d.routine),
    sports: pickList(v.sports, SPORTS),
    weeklySessions: pickInt(v.weeklySessions, 0, 14, d.weeklySessions),
    defaultMinutes: pickFrom(v.defaultMinutes, SESSION_MINUTES, d.defaultMinutes),
    goalMode: pick(v.goalMode, GOAL_MODES, d.goalMode),
    restrictions: pickList(v.restrictions, RESTRICTIONS),
    allergies: pickList(v.allergies, ALLERGIES),
    conditions: pickList(v.conditions, CONDITIONS),
    wakeTime: scheduleOk ? wake : d.wakeTime,
    sleepTime: scheduleOk ? sleep : d.sleepTime,
    meals: pickFrom(v.meals, MEAL_COUNTS, d.meals),
    cupMl: pickFrom(v.cupMl, CUP_SIZES, d.cupMl),
    remindMeals: v.remindMeals === true,
    remindWater: v.remindWater === true,
  };
}

/** Whether the person trains in a typical week (drives the protein target). */
export const trainsRegularly = (prefs: NutritionPrefs) => prefs.sports.length > 0 && prefs.weeklySessions > 0;
