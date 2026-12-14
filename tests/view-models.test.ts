/// <reference types="node" />
// Pure decisions of the screens (src/screens/*/viewModel.ts) and the sync status line.
process.env.TZ = 'America/Sao_Paulo';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_PROFILE, type Goal, type HealthSample, type Profile } from '../src/domain/types.ts';
import { evolutionEmpty } from '../src/screens/Evolution/viewModel.ts';
import { historyOrigin, historyWhen, isDeletable, metricChips, metricEmpty } from '../src/screens/Metrics/viewModel.ts';
import {
  conditionNotice,
  goalText,
  healthConnectStatus,
  lastWeighing,
  mealScheduleText,
  receivedText,
  referenceRows,
  routineHint,
  scheduleDraftError,
  toggleIn,
  totalOf,
  waterScheduleText,
  withSports,
  type CountRow,
  type HealthConnectInput,
} from '../src/screens/Settings/viewModel.ts';
import { DEFAULT_NUTRITION_PREFS, nutritionPlan, RESTRICTIONS } from '../src/domain/nutrition/index.ts';
import {
  adjustmentText,
  bmiText,
  checklistSports,
  expenditureText,
  fmtAmount,
  macroRows,
  mealSubtitle,
  mealTitle,
  nutritionEmpty,
  planNotices,
  plateLine,
  remindersStatus,
  targetText,
  trainingSummary,
  upcomingRows,
  waterView,
} from '../src/screens/Nutrition/viewModel.ts';
import { capitalize, stepsCaption, weightEmptyText } from '../src/screens/Today/viewModel.ts';
import { syncStatusText } from '../src/ui/syncText.ts';

const FULL: Profile = { heightCm: 175, birthDate: '1990-05-10', sex: 'male' };
const NOW = new Date('2026-03-10T15:00:00-03:00');

test('Hoje: legenda dos passos com média, distância e meta', () => {
  const goal: Goal = { id: 'g', type: 'steps', target: 10000, direction: 'up', startAt: '2026-01-01T00:00:00Z' };
  const steps = { today: 5000, average7d: 8000, updatedAt: '2026-03-10T14:00:00-03:00' };
  assert.equal(
    stepsCaption(steps, FULL, goal),
    'Média de 7 dias: 8.000 passos\nDistância: 3,6 km\n50% da meta de 10.000 passos',
  );
  assert.equal(stepsCaption(null, EMPTY_PROFILE, undefined), 'A média aparece depois de alguns dias completos.');
  // Without height there is no distance line.
  assert.equal(stepsCaption(steps, EMPTY_PROFILE, undefined), 'Média de 7 dias: 8.000 passos');
});

test('Hoje: card de peso sem pesagem do dia', () => {
  assert.equal(weightEmptyText(null, NOW), 'Nenhuma pesagem ainda. Quando quiser, é só subir na balança.');
  const yesterday = { value: 80.5, at: '2026-03-09T07:30:00-03:00', deltaFrom7DaysAgo: null };
  assert.equal(weightEmptyText(yesterday, NOW), 'Sem pesagem hoje · última: 80,50 kg, ontem');
  assert.equal(capitalize('terça-feira, 10 de março'), 'Terça-feira, 10 de março');
});

test('Evolução: estado vazio conforme o que está conectado', () => {
  assert.equal(evolutionEmpty(false, false).action, 'connect');
  assert.equal(evolutionEmpty(true, false).text, 'Faça a primeira pesagem para ver sua evolução.');
  assert.match(evolutionEmpty(true, true).text, /passos chegam do relógio/);
  assert.equal(evolutionEmpty(false, true).action, 'sync');
});

test('Métricas: chips seguem a visibilidade e o perfil', () => {
  assert.deepEqual(metricChips(false, false, EMPTY_PROFILE), ['weight', 'steps']);
  assert.deepEqual(metricChips(false, true, FULL), ['steps']);
  assert.deepEqual(metricChips(true, false, EMPTY_PROFILE), ['weight']);
  assert.deepEqual(metricChips(true, true, FULL), ['weight', 'steps', 'bmi', 'body_fat', 'lean_mass', 'bmr']);
  // Height only: IMC, but not the metrics that also need age and sex.
  assert.deepEqual(metricChips(true, false, { ...EMPTY_PROFILE, heightCm: 170 }), ['weight', 'bmi']);
});

test('Métricas: qual estado vazio mostrar', () => {
  assert.equal(metricEmpty('weight', true, false, 'ok'), 'weigh_first');
  assert.equal(metricEmpty('weight', false, true, 'ok'), 'scale_off');
  assert.equal(metricEmpty('steps', true, false, 'ok'), 'watch_off');
  assert.equal(metricEmpty('steps', false, true, 'no_permission'), 'no_permission');
  assert.equal(metricEmpty('steps', false, true, 'no_data'), 'no_steps');
});

test('Métricas: linhas do histórico', () => {
  const day: HealthSample = {
    id: 'hc:steps:2026-03-10',
    type: 'steps',
    value: 4000,
    unit: 'count',
    startAt: '2026-03-10T03:00:00.000Z',
    endAt: '2026-03-11T03:00:00.000Z',
    source: 'health_connect',
    origin: 'com.sec.android.app.shealth',
    data: { origins: ['com.sec.android.app.shealth', 'com.google.android.apps.fitness'] },
  };
  assert.equal(historyWhen('steps', day, '2026-03-10'), 'hoje (parcial)');
  assert.equal(historyOrigin('steps', day), 'Samsung Health, Google Fit');
  assert.equal(isDeletable(day), false);
  assert.equal(isDeletable({ ...day, source: 'scale' }), true);
});

const hc = (over: Partial<HealthConnectInput>): HealthConnectInput => ({
  isDemo: false,
  availability: { available: true },
  granted: ['steps'],
  metrics: ['steps'],
  hasWatchData: true,
  lastSyncedAt: null,
  ...over,
});

test('Ajustes: status do Health Connect (ux-spec §5.4)', () => {
  assert.deepEqual(healthConnectStatus(hc({ isDemo: true })), {
    text: 'Indisponível no Expo Go. Usando dados de demonstração.',
    action: null,
  });
  assert.equal(healthConnectStatus(hc({ availability: null })).text, 'Verificando…');
  const missing = { available: false as const, reason: 'not_installed' as const, message: 'x' };
  assert.deepEqual(healthConnectStatus(hc({ availability: missing })), {
    text: 'Health Connect não encontrado neste celular.',
    action: 'install',
  });
  const old = { available: false as const, reason: 'update_required' as const, message: 'Atualize o app.' };
  assert.deepEqual(healthConnectStatus(hc({ availability: old })), { text: 'Atualize o app.', action: 'update' });
  const broken = { available: false as const, reason: 'error' as const, message: 'Falhou.' };
  assert.deepEqual(healthConnectStatus(hc({ availability: broken })), { text: 'Falhou.', action: null });
  assert.equal(healthConnectStatus(hc({ granted: [] })).action, 'permit');
  assert.equal(healthConnectStatus(hc({ granted: ['weight'] })).text, 'Acesso parcial: falta Passos.');
  assert.match(healthConnectStatus(hc({ hasWatchData: false })).text, /nenhum dado chegou ainda/);
  assert.deepEqual(healthConnectStatus(hc({})), {
    text: 'Conectado · Última sincronização: ainda não',
    action: 'sync',
  });
});

test('Ajustes: contagens, recebidos e texto das metas', () => {
  const counts: CountRow[] = [
    { type: 'weight', source: 'scale', count: 3, lastAt: '2026-03-08T08:00:00.000Z', origin: null },
    { type: 'weight', source: 'demo', count: 2, lastAt: '2026-03-09T08:00:00.000Z', origin: 'demo' },
    { type: 'steps', source: 'health_connect', count: 10, lastAt: '2026-03-10T03:00:00.000Z', origin: null },
  ];
  assert.equal(
    totalOf(counts, c => c.type === 'weight'),
    5,
  );
  assert.equal(lastWeighing(counts), '2026-03-09T08:00:00.000Z');
  assert.equal(receivedText('steps', counts, 'demo', NOW), 'Passos · nada recebido');
  assert.match(receivedText('steps', counts, 'health_connect', NOW), /^Passos · último /);
  const goal: Goal = {
    id: 'g',
    type: 'weight',
    target: 75,
    direction: 'down',
    startAt: '2026-01-01T00:00:00Z',
    deadline: '2026-06-30T12:00:00Z',
  };
  assert.equal(goalText(goal), 'Peso · diminuir para 75,00 kg · até 30 de jun.');
});

test('Ajustes: referências aparecem só com os campos do perfil', () => {
  const shown = (p: Profile, kg: number | null) =>
    referenceRows(p, kg, NOW)
      .filter(r => r.value != null && !r.missing.length)
      .map(r => r.key);
  assert.deepEqual(shown(EMPTY_PROFILE, null), []);
  assert.deepEqual(shown(FULL, 80), ['ideal', 'bsa', 'maxhr', 'stride']);
  assert.deepEqual(shown(FULL, null), ['ideal', 'maxhr', 'stride']);
});

test('Status da sincronização: Hoje mostra a última, Ajustes o resultado', () => {
  const base = { status: 'idle' as const, error: null, lastSyncedAt: null, imported: null };
  assert.equal(syncStatusText({ ...base, status: 'syncing' }, 'last'), 'Sincronizando com o Health Connect…');
  assert.equal(
    syncStatusText({ ...base, status: 'error' }, 'result'),
    'Não foi possível sincronizar. Tente novamente.',
  );
  assert.equal(syncStatusText(base, 'last'), 'Ainda não sincronizado com o Health Connect.');
  assert.equal(syncStatusText(base, 'result'), '');
  assert.equal(
    syncStatusText({ ...base, status: 'success', imported: 1234 }, 'result'),
    'Tudo em dia: 1.234 registros novos ou atualizados.',
  );
  assert.equal(
    syncStatusText({ ...base, status: 'success', imported: 0 }, 'result'),
    'Tudo em dia. Nada novo desde a última vez.',
  );
});

test('Ajustes › Nutrição e rotina: hints, toggles, sports and schedule texts', () => {
  const prefs = DEFAULT_NUTRITION_PREFS;
  assert.match(routineHint('sitting', true), /^Sentado a maior parte do dia\. Com o relógio conectado/);
  assert.match(routineHint('physical', false), /Conecte o relógio/);
  assert.deepEqual(toggleIn(['gluten_free'], 'vegan', RESTRICTIONS), ['vegan', 'gluten_free']);
  assert.deepEqual(toggleIn(['vegan', 'gluten_free'], 'vegan', RESTRICTIONS), ['gluten_free']);
  assert.deepEqual(withSports(prefs, ['boxing']), { sports: ['boxing'], weeklySessions: 3 });
  assert.deepEqual(withSports({ ...prefs, weeklySessions: 5 }, ['boxing', 'gym']), {
    sports: ['boxing', 'gym'],
    weeklySessions: 5,
  });
  assert.deepEqual(withSports({ ...prefs, weeklySessions: 5 }, []), { sports: [], weeklySessions: 0 });
  assert.equal(conditionNotice([]), '');
  assert.match(conditionNotice(['diabetes']), /confirme estas sugestões/);
  assert.match(conditionNotice(['diabetes', 'pregnant']), /só a manutenção/);
  assert.equal(mealScheduleText(prefs), 'Café da manhã 07:30 · Almoço 12:30 · Lanche da tarde 16:15 · Jantar 20:00');
  assert.equal(waterScheduleText(prefs), 'Água: a cada 2 h, das 08:00 às 22:00 (8 lembretes)');
  assert.equal(scheduleDraftError('07:0', '23:00'), '', 'no error while typing');
  assert.equal(scheduleDraftError('07:00', '23:00'), '');
  assert.match(scheduleDraftError('07:00', '10:00'), /entre 8 e 20 horas/);
});

// ---- Nutrição ---------------------------------------------------------------

const nutritionNow = new Date('2026-12-13T10:00:00-03:00');
const nutritionPlanFor = (over: Partial<Parameters<typeof nutritionPlan>[0]> = {}) => {
  const result = nutritionPlan({
    profile: { heightCm: 175, birthDate: '1996-06-01', sex: 'male' },
    kg: 90,
    stepsAvg: 6000,
    prefs: DEFAULT_NUTRITION_PREFS,
    activities: [],
    weightGoal: null,
    now: nutritionNow,
    ...over,
  });
  if (result.status !== 'ok') throw new Error(result.status);
  return result.plan;
};

test('Nutrição: empty states for missing profile and missing weight', () => {
  const missing = nutritionEmpty({ status: 'missing', missing: ['height', 'sex'] })!;
  assert.equal(missing.action, 'profile');
  assert.match(missing.text, /Informe altura e sexo em Ajustes › Perfil para ver\.$/);
  assert.equal(nutritionEmpty({ status: 'noWeight' })!.action, 'weigh');
  assert.equal(nutritionEmpty({ status: 'ok', plan: nutritionPlanFor() }), null);
});

test('Nutrição: calorie texts (reference case, training, maintenance)', () => {
  const plan = nutritionPlanFor();
  assert.equal(adjustmentText(plan), 'Déficit de 500 kcal para perder peso');
  assert.equal(expenditureText(plan), 'Gasto estimado: 2.542 kcal = TMB 1.849 × 1,375 (passos)');
  assert.equal(bmiText(plan), 'IMC 29,4 · Sobrepeso');
  assert.equal(targetText(plan), 'Rumo a 76,3 kg: cerca de 31 semanas neste ritmo (estimativa).');
  assert.deepEqual(planNotices(plan, { conditions: [] }), []);
  const trained = nutritionPlanFor({ stepsAvg: null, activities: [{ sport: 'muay_thai', minutes: 60 }] });
  assert.equal(expenditureText(trained), 'Gasto estimado: 2.849 kcal = TMB 1.849 × 1,2 (rotina) + treino 630');
  const keep = nutritionPlanFor({ prefs: { ...DEFAULT_NUTRITION_PREFS, goalMode: 'keep' } });
  assert.equal(adjustmentText(keep), 'Calorias para manter o peso');
  assert.equal(targetText(keep), '');
  const gain = nutritionPlanFor({ kg: 55 });
  assert.equal(adjustmentText(gain), 'Superávit de 400 kcal para ganhar peso');
  const teen = nutritionPlanFor({ profile: { heightCm: 175, birthDate: '2011-01-01', sex: 'male' } });
  assert.equal(bmiText(teen), 'IMC 29,4');
  assert.match(planNotices(teen, { conditions: ['diabetes'] })[0], /menores de 18/);
  assert.equal(planNotices(teen, { conditions: ['diabetes'] }).length, 1, 'condition notice hidden when locked');
  assert.match(planNotices(plan, { conditions: ['hypertension'] })[0], /confirme estas sugestões/);
});

test('Nutrição: checklist sports and training summary', () => {
  assert.deepEqual(checklistSports([], []), ['other']);
  assert.deepEqual(checklistSports(['boxing', 'gym'], [{ sport: 'running', minutes: 30 }]), [
    'gym',
    'boxing',
    'running',
    'other',
  ]);
  assert.match(trainingSummary([], 0), /^Marque o que você treinou/);
  assert.equal(
    trainingSummary(
      [
        { sport: 'gym', minutes: 60 },
        { sport: 'jiu_jitsu', minutes: 90 },
      ],
      1300,
    ),
    'Musculação 60 min, Jiu-jitsu 90 min · +1.300 kcal no dia',
  );
});

test('Nutrição: macros rows share the kcal', () => {
  const rows = macroRows(nutritionPlanFor());
  assert.deepEqual(
    rows.map(r => r.label),
    ['Proteína', 'Carboidrato', 'Gordura'],
  );
  assert.ok(Math.abs(rows.reduce((t, r) => t + r.share, 0) - 1) < 1e-9);
  assert.equal(rows[0].grams, '108 g');
});

test('Nutrição: plate lines in household measures', () => {
  assert.equal(fmtAmount(0.5), '½');
  assert.equal(fmtAmount(1.5), '1½');
  assert.equal(fmtAmount(3), '3');
  const line = (food: string, amount: number, one: string, many: string) => plateLine({ food, amount, one, many });
  assert.equal(line('arroz', 3, 'concha cheia', 'conchas cheias'), '3 conchas cheias de arroz');
  assert.equal(line('arroz', 1, 'concha cheia', 'conchas cheias'), '1 concha cheia de arroz');
  assert.equal(line('arroz', 0.5, 'concha cheia', 'conchas cheias'), '½ concha cheia de arroz');
  assert.equal(line('ovos', 1.5, 'par de ovos', 'pares de ovos'), '1½ pares de ovos');
  assert.equal(
    line('salada e legumes', 0.5, 'metade do prato', 'metade do prato'),
    'Metade do prato de salada e legumes',
  );
  const plan = nutritionPlanFor();
  const lunch = plan.meals.find(m => m.kind === 'lunch')!;
  assert.equal(mealTitle(lunch), 'Almoço');
  assert.equal(mealSubtitle(lunch), 'Cerca de 710 kcal · 38 g de proteína');
});

test('Nutrição: water progress and cups', () => {
  assert.deepEqual(waterView(1250, 3150, 250), {
    text: '1.250 de 3.150 ml',
    cups: '5 de 13 copos de 250 ml',
    progress: 1250 / 3150,
    done: false,
  });
  const done = waterView(3300, 3150, 300);
  assert.equal(done.text, '3.300 ml · meta de 3.150 ml batida');
  assert.equal(done.progress, 1);
  assert.equal(done.done, true);
});

test('Nutrição: upcoming times (always shown) and reminder status', () => {
  const plan = nutritionPlanFor();
  const rows = upcomingRows({ prefs: DEFAULT_NUTRITION_PREFS, plan, waterDone: false, now: nutritionNow });
  assert.deepEqual(
    rows.map(r => `${r.time} ${r.text}`),
    [
      '12:00 Água · 1 copo de 250 ml',
      '12:30 Almoço · cerca de 710 kcal',
      '14:00 Água · 1 copo de 250 ml',
      '16:00 Água · 1 copo de 250 ml',
    ],
  );
  const noWater = upcomingRows({ prefs: DEFAULT_NUTRITION_PREFS, plan, waterDone: true, now: nutritionNow });
  assert.deepEqual(
    noWater.map(r => r.time),
    ['12:30', '16:15', '20:00'],
  );
  assert.equal(
    upcomingRows({ prefs: DEFAULT_NUTRITION_PREFS, plan, waterDone: true, now: new Date('2026-12-13T22:30:00-03:00') })
      .length,
    0,
  );
  assert.match(remindersStatus(DEFAULT_NUTRITION_PREFS), /^Lembretes desligados/);
  assert.equal(remindersStatus({ remindMeals: true, remindWater: true }), 'Lembretes de refeição e de água ligados.');
});
