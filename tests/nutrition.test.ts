/// <reference types="node" />
process.env.TZ = 'America/Sao_Paulo';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activityFactor,
  awakeMinutes,
  buildPlate,
  calorieTarget,
  cupsFor,
  DEFAULT_NUTRITION_PREFS,
  excludedTags,
  exerciseKcal,
  foodTips,
  ideasFor,
  macros,
  maskTime,
  mealKcal,
  mealTimes,
  minutesToTime,
  nutritionPlan,
  planMeals,
  reminderSchedule,
  resolveDirection,
  sanitizeNutritionPrefs,
  setActivityMinutes,
  SNACK_IDEAS,
  SPORT_GROUPS,
  SPORT_LABELS,
  SPORT_MET,
  SPORTS,
  stepsFactor,
  timeToMinutes,
  toggleActivity,
  validateSchedule,
  waterGoalMl,
  waterTimes,
  weeksToTarget,
  type NutritionPrefs,
} from '../src/domain/nutrition/index.ts';
import { EMPTY_PROFILE, type Goal, type Profile } from '../src/domain/types.ts';

const now = new Date('2026-12-13T10:00:00-03:00');
/** 30 years old on `now`. */
const man: Profile = { heightCm: 175, birthDate: '1996-06-01', sex: 'male' };
const woman: Profile = { heightCm: 160, birthDate: '1990-01-15', sex: 'female' };
const prefs = (over: Partial<NutritionPrefs> = {}): NutritionPrefs => ({ ...DEFAULT_NUTRITION_PREFS, ...over });
const okPlan = (input: Parameters<typeof nutritionPlan>[0]) => {
  const result = nutritionPlan({ now, ...input });
  assert.equal(result.status, 'ok');
  return (result as Extract<typeof result, { status: 'ok' }>).plan;
};

test('activity factor: steps bands win over the declared routine', () => {
  assert.equal(stepsFactor(4999), 1.2);
  assert.equal(stepsFactor(5000), 1.375);
  assert.equal(stepsFactor(7500), 1.45);
  assert.equal(stepsFactor(12000), 1.55);
  assert.deepEqual(activityFactor(6000, 'physical'), { factor: 1.375, source: 'steps' });
  assert.deepEqual(activityFactor(null, 'standing'), { factor: 1.375, source: 'routine' });
  assert.deepEqual(activityFactor(0, 'sitting'), { factor: 1.2, source: 'routine' });
});

test('exercise kcal uses net METs and the checklist toggles one entry per sport', () => {
  assert.equal(exerciseKcal([{ sport: 'gym', minutes: 60 }], 90), 360);
  assert.equal(Math.round(exerciseKcal([{ sport: 'running', minutes: 30 }], 70)), 308);
  assert.equal(exerciseKcal([{ sport: 'gym', minutes: 60 }], 0), 0);
  let list = toggleActivity([], 'gym', 60);
  list = toggleActivity(list, 'running', 30);
  assert.deepEqual(setActivityMinutes(list, 'gym', 90), [
    { sport: 'gym', minutes: 90 },
    { sport: 'running', minutes: 30 },
  ]);
  assert.deepEqual(toggleActivity(list, 'gym', 60), [{ sport: 'running', minutes: 30 }]);
});

test('direction: BMI category in auto, weight goal first, manual override and safety locks', () => {
  const base = { mode: 'auto' as const, adult: true, conditions: [], goalDirection: null };
  assert.deepEqual(resolveDirection({ ...base, category: 'underweight' }), { direction: 'gain', lock: null });
  assert.deepEqual(resolveDirection({ ...base, category: 'normal' }), { direction: 'keep', lock: null });
  assert.deepEqual(resolveDirection({ ...base, category: 'obesity2' }), { direction: 'lose', lock: null });
  assert.equal(resolveDirection({ ...base, category: 'normal', goalDirection: 'up' }).direction, 'gain');
  assert.equal(resolveDirection({ ...base, mode: 'gain', category: 'overweight' }).direction, 'gain');
  assert.deepEqual(resolveDirection({ ...base, category: 'obesity1', adult: false }), {
    direction: 'keep',
    lock: 'minor',
  });
  assert.deepEqual(resolveDirection({ ...base, category: 'obesity1', conditions: ['pregnant'] }), {
    direction: 'keep',
    lock: 'condition',
  });
  assert.equal(resolveDirection({ ...base, category: 'overweight', conditions: ['diabetes'] }).lock, null);
  assert.deepEqual(resolveDirection({ ...base, mode: 'lose', category: 'underweight' }), {
    direction: 'keep',
    lock: 'underweight',
  });
});

test('calorie target: moderate deficit capped at 500, surplus, and floors at BMR / sex minimum', () => {
  const lose = calorieTarget({
    bmr: 1849,
    factor: 1.375,
    exercise: 0,
    direction: 'lose',
    category: 'overweight',
    sex: 'male',
  });
  assert.deepEqual(lose, { tdee: 2542, target: 2040, adjustment: -500, floored: false });
  const small = calorieTarget({
    bmr: 1200,
    factor: 1.2,
    exercise: 0,
    direction: 'lose',
    category: 'overweight',
    sex: 'female',
  });
  assert.equal(small.target, 1200);
  assert.equal(small.floored, true);
  assert.equal(
    calorieTarget({ bmr: 1300, factor: 1.2, exercise: 0, direction: 'gain', category: 'underweight', sex: 'female' })
      .adjustment,
    400,
  );
  assert.equal(
    calorieTarget({ bmr: 1300, factor: 1.2, exercise: 0, direction: 'gain', category: 'normal', sex: 'female' })
      .adjustment,
    300,
  );
  assert.equal(
    calorieTarget({ bmr: 1300, factor: 1.2, exercise: 0, direction: 'keep', category: 'normal', sex: 'female' })
      .adjustment,
    0,
  );
});

test('weeks to target only when the adjustment moves toward it', () => {
  assert.equal(weeksToTarget(90, 76.3, -500), 31);
  assert.equal(weeksToTarget(50, 52, 400), 6);
  assert.equal(weeksToTarget(90, 95, -500), null);
  assert.equal(weeksToTarget(90, null, -500), null);
  assert.equal(weeksToTarget(90, 80, 0), null);
});

test('macros: protein by training, fat floor, carbs fill the rest; kidney disease lowers protein', () => {
  assert.deepEqual(macros(2000, 80, true, []), { protein: 128, carbs: 246, fat: 56 });
  assert.equal(macros(2000, 80, false, []).protein, 96);
  assert.equal(macros(2000, 80, true, ['kidney']).protein, 64);
  assert.equal(macros(1200, 100, false, []).fat, 60);
  assert.equal(macros(500, 100, true, []).carbs, 0);
});

test('water: 35 ml/kg + 500 ml per training hour, in cups', () => {
  assert.equal(waterGoalMl(90, []), 3150);
  assert.equal(waterGoalMl(90, [{ sport: 'gym', minutes: 60 }]), 3650);
  assert.equal(waterGoalMl(61.3, [{ sport: 'running', minutes: 45 }]), 2500);
  assert.equal(cupsFor(3150, 250), 13);
});

test('restrictions and allergies filter foods, plate proteins and tips', () => {
  const vegan = excludedTags(['vegan'], []);
  assert.ok(vegan.has('egg') && vegan.has('dairy') && vegan.has('meat'));
  const veganPlate = buildPlate(700, 40, vegan, true);
  assert.equal(veganPlate.plate[2].food, 'tofu');
  assert.equal(veganPlate.plate[1].amount, 2);
  const noSoyVegan = buildPlate(700, 40, excludedTags(['vegan'], ['soy']), true);
  assert.equal(noSoyVegan.plate[2].food, 'grão-de-bico ou lentilha');
  assert.equal(buildPlate(700, 40, excludedTags(['vegetarian'], []), false).plate[2].food, 'ovos');
  const ideas = ideasFor(SNACK_IDEAS, 200, excludedTags([], ['nuts', 'peanut']));
  assert.ok(ideas.every(i => !/castanha|amendoim/i.test(i.text)));
  const tips = foodTips({
    direction: 'gain',
    conditions: [],
    trainedToday: false,
    excluded: excludedTags([], ['peanut']),
  });
  assert.ok(!tips.prefer.includes('Pasta de amendoim'));
  assert.ok(tips.prefer.includes('Abacate'));
  const veg = foodTips({
    direction: 'lose',
    conditions: ['hypertension'],
    trainedToday: true,
    excluded: excludedTags(['vegetarian'], []),
  });
  assert.ok(!veg.avoid.some(t => t.startsWith('Embutidos')));
  assert.ok(veg.avoid.includes('Frituras'));
  assert.ok(veg.avoid.includes('Sal em excesso e temperos prontos'));
  assert.ok(veg.prefer.includes('Carboidrato e proteína na refeição depois do treino'));
});

test('plate: rice fills the remaining kcal in half ladles, within ½–4', () => {
  const { plate } = buildPlate(700, 45, new Set(), false);
  // 700 − 50 salad − 160 × 1 frango − 75 feijão − 40 azeite = 375 → 2,9 → 3 conchas
  assert.deepEqual(
    plate.map(p => [p.food, p.amount]),
    [
      ['arroz', 3],
      ['feijão', 1],
      ['frango grelhado', 1],
      ['salada e legumes', 0.5],
      ['azeite', 1],
    ],
  );
  assert.equal(buildPlate(200, 30, new Set(), false).plate[0].amount, 0.5);
  assert.equal(buildPlate(2000, 120, new Set(), false).plate[2].amount, 3);
});

test('meals split the kcal by the number of meals', () => {
  assert.deepEqual(mealKcal(2000, 4), { breakfast: 500, lunch: 700, afternoon_snack: 300, dinner: 500 });
  assert.equal(Object.keys(mealKcal(2000, 6)).length, 6);
  const meals = planMeals({ kcal: 2000, macros: { protein: 140, carbs: 200, fat: 60 }, count: 3, excluded: new Set() });
  assert.deepEqual(
    meals.map(m => [m.kind, m.type]),
    [
      ['breakfast', 'ideas'],
      ['lunch', 'plate'],
      ['dinner', 'plate'],
    ],
  );
  assert.equal(meals[1].protein, 56);
});

test('preferences are sanitized field by field', () => {
  assert.deepEqual(sanitizeNutritionPrefs(null), DEFAULT_NUTRITION_PREFS);
  const p = sanitizeNutritionPrefs({
    routine: 'flying',
    sports: ['gym', 'chess', 'running'],
    weeklySessions: 3,
    defaultMinutes: 47,
    goalMode: 'lose',
    allergies: ['egg'],
    wakeTime: '06:30',
    sleepTime: '01:00',
    meals: 9,
    cupMl: 300,
    remindWater: true,
  });
  assert.equal(p.routine, 'sitting');
  assert.deepEqual(p.sports, ['gym', 'running']);
  assert.equal(p.defaultMinutes, 60);
  assert.equal(p.goalMode, 'lose');
  assert.deepEqual([p.wakeTime, p.sleepTime], ['06:30', '01:00']);
  assert.equal(p.meals, 4);
  assert.equal(p.cupMl, 300);
  assert.deepEqual([p.remindMeals, p.remindWater], [false, true]);
  // An invalid pair (awake 4 h) resets both times.
  const bad = sanitizeNutritionPrefs({ wakeTime: '07:00', sleepTime: '11:00' });
  assert.deepEqual([bad.wakeTime, bad.sleepTime], ['07:00', '23:00']);
});

test('times: parsing, mask and wake/sleep validation (sleeping after midnight)', () => {
  assert.equal(timeToMinutes('07:30'), 450);
  assert.equal(timeToMinutes('24:00'), null);
  assert.equal(minutesToTime(1500), '01:00');
  assert.equal(maskTime('0730'), '07:30');
  assert.equal(maskTime('7'), '7');
  assert.equal(awakeMinutes('07:00', '01:00'), 18 * 60);
  assert.equal(validateSchedule('07:00', '23:00'), null);
  assert.match(validateSchedule('07:00', '12:00')!, /entre 8 e 20/);
  assert.match(validateSchedule('7h', '23:00')!, /HH:MM/);
});

test('meal and water times follow wake and sleep', () => {
  const day = mealTimes(prefs({ meals: 4 }));
  assert.deepEqual(
    day.map(([k, m]) => [k, minutesToTime(m)]),
    [
      ['breakfast', '07:30'],
      ['lunch', '12:30'],
      ['afternoon_snack', '16:15'],
      ['dinner', '20:00'],
    ],
  );
  const late = mealTimes(prefs({ wakeTime: '10:00', sleepTime: '02:00', meals: 6 }));
  assert.deepEqual(
    late.map(([k, m]) => [k, minutesToTime(m)]),
    [
      ['breakfast', '10:30'],
      ['morning_snack', '12:15'],
      ['lunch', '14:00'],
      ['afternoon_snack', '18:30'],
      ['dinner', '23:00'],
      ['supper', '01:00'],
    ],
  );
  assert.deepEqual(waterTimes(prefs()).map(minutesToTime), [
    '08:00',
    '10:00',
    '12:00',
    '14:00',
    '16:00',
    '18:00',
    '20:00',
    '22:00',
  ]);
});

test('reminder schedule: only enabled kinds, future times, kcal in the body, water skipped once done', () => {
  assert.deepEqual(reminderSchedule({ prefs: prefs(), from: now, days: 7 }), []);
  const p = prefs({ remindMeals: true, remindWater: true });
  const list = reminderSchedule({ prefs: p, from: now, days: 2, mealKcal: { lunch: 700 } });
  assert.ok(list.every(r => r.at > now));
  assert.equal(list[0].id, 'water:2026-12-13:1200');
  const lunch = list.find(r => r.id === 'meal:2026-12-13:lunch')!;
  assert.equal(lunch.title, 'Hora do almoço');
  assert.match(lunch.body, /^Cerca de 700 kcal\./);
  assert.equal(lunch.at.getHours(), 12);
  assert.equal(list.filter(r => r.kind === 'meal').length, 3 + 4);
  const done = reminderSchedule({ prefs: p, from: now, days: 2, waterDoneToday: true });
  assert.ok(!done.some(r => r.id.startsWith('water:2026-12-13')));
  assert.ok(done.some(r => r.id.startsWith('water:2026-12-14')));
  // After midnight, yesterday's late supper is still ahead.
  const night = reminderSchedule({
    prefs: prefs({ wakeTime: '10:00', sleepTime: '02:00', meals: 6, remindMeals: true }),
    from: new Date('2026-12-14T00:30:00-03:00'),
    days: 1,
  });
  assert.equal(night[0].id, 'meal:2026-12-13:supper');
  assert.equal(night[0].title, 'Hora da ceia');
});

test('plan: reference case (man, 90 kg, 6.000 steps) and checklist training', () => {
  const plan = okPlan({ profile: man, kg: 90, stepsAvg: 6000, prefs: prefs(), activities: [], weightGoal: null });
  assert.equal(plan.bmr, 1849);
  assert.equal(plan.factorSource, 'steps');
  assert.equal(plan.direction, 'lose');
  assert.equal(plan.target, 2040);
  assert.equal(plan.targetKg, 76.3);
  assert.equal(plan.weeks, 31);
  assert.deepEqual(plan.water, { goalMl: 3150, cups: 13 });
  assert.equal(plan.macros.protein, 108); // 90 kg, overweight (not obese) → real weight × 1,2
  const trained = okPlan({
    profile: man,
    kg: 90,
    stepsAvg: 6000,
    prefs: prefs(),
    activities: [{ sport: 'gym', minutes: 60 }],
    weightGoal: null,
  });
  assert.equal(trained.exercise, 360);
  assert.equal(trained.target, 2400);
  assert.equal(trained.macros.protein, 144);
  assert.equal(trained.water.goalMl, 3650);
});

test('plan: obesity uses the reference weight for protein; weight goal drives auto mode', () => {
  const obese = okPlan({
    profile: man,
    kg: 110,
    stepsAvg: null,
    prefs: prefs({ sports: ['gym'], weeklySessions: 3 }),
    activities: [],
    weightGoal: null,
  });
  assert.equal(obese.macros.protein, Math.round(76.3 * 1.6));
  const goal: Goal = { id: 'g', type: 'weight', target: 85, direction: 'down', startAt: '2026-11-01T00:00:00Z' };
  const withGoal = okPlan({ profile: man, kg: 90, stepsAvg: null, prefs: prefs(), activities: [], weightGoal: goal });
  assert.equal(withGoal.targetKg, 85);
  const manual = okPlan({
    profile: man,
    kg: 90,
    stepsAvg: null,
    prefs: prefs({ goalMode: 'keep' }),
    activities: [],
    weightGoal: goal,
  });
  assert.equal(manual.direction, 'keep');
  assert.equal(manual.targetKg, null);
  assert.equal(manual.adjustment, 0);
});

test('plan: underweight gains toward 18,5; missing profile and weight are reported', () => {
  const thin = okPlan({ profile: woman, kg: 44, stepsAvg: null, prefs: prefs(), activities: [], weightGoal: null });
  assert.equal(thin.direction, 'gain');
  assert.equal(thin.adjustment, 400);
  assert.equal(thin.targetKg, 47.4);
  assert.deepEqual(
    nutritionPlan({ profile: EMPTY_PROFILE, kg: 80, stepsAvg: null, prefs: prefs(), activities: [], weightGoal: null }),
    {
      status: 'missing',
      missing: ['height', 'birthDate', 'sex'],
    },
  );
  assert.deepEqual(
    nutritionPlan({ profile: man, kg: null, stepsAvg: null, prefs: prefs(), activities: [], weightGoal: null }),
    {
      status: 'noWeight',
    },
  );
  const teen = okPlan({
    profile: { ...man, birthDate: '2010-01-01' },
    kg: 90,
    stepsAvg: null,
    prefs: prefs(),
    activities: [],
    weightGoal: null,
  });
  assert.deepEqual([teen.direction, teen.lock, teen.adjustment], ['keep', 'minor', 0]);
});

test('sports: each one in exactly one group, with a label and a MET (martial arts and crossfit included)', () => {
  const grouped = SPORT_GROUPS.flatMap(g => g.sports);
  assert.equal(new Set(grouped).size, grouped.length);
  assert.deepEqual([...SPORTS].sort(), Object.keys(SPORT_MET).sort());
  assert.deepEqual([...SPORTS].sort(), Object.keys(SPORT_LABELS).sort());
  const fights = SPORT_GROUPS.find(g => g.title === 'Lutas')!.sports;
  assert.deepEqual(fights, ['boxing', 'muay_thai', 'jiu_jitsu', 'judo', 'karate', 'taekwondo', 'capoeira', 'mma']);
  for (const s of fights) assert.ok(SPORT_MET[s] >= 6 && SPORT_MET[s] <= 10.3, s);
  assert.equal(exerciseKcal([{ sport: 'jiu_jitsu', minutes: 60 }], 80), 520);
  assert.ok(SPORT_MET.crossfit > SPORT_MET.functional);
});
