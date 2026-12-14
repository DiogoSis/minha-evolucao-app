# API de dados (para as telas)

As telas leem tudo pelos hooks de `src/hooks/` (nunca `src/data/` direto; o lint barra). Os hooks recarregam sozinhos depois de qualquer gravação (`saveSamples`, `saveGoal`, `deleteSample`, `saveConnections`, `saveProfile`, sync…), por tópico (`'weight' | 'steps' | 'goals' | 'sync' | 'settings' | 'daily'`). Os textos de erro já vêm em pt-BR e podem ser mostrados direto.

Métricas armazenadas: só `weight` (balança) e `steps` (relógio, via Health Connect). Métricas corporais (`BodyMetric = 'bmi' | 'bmr' | 'body_fat' | 'lean_mass'`) são **calculadas na leitura** a partir do peso + perfil e nunca gravadas. O mesmo vale para o plano de nutrição (kcal, macros, prato, meta de água). Do lado da nutrição, o banco guarda só o que a pessoa registra: água e treinos do dia (`daily_log`) e as preferências (`settings.nutrition`).

## Tipos (`src/domain/types.ts`)

```ts
type MetricType = 'weight' | 'steps';
type StepsData = { origins: string[] };              // apps que contribuíram para o total do dia
type Connections = { scale: boolean; watch: boolean };
type DeviceKind = 'scale' | 'watch';
type Sex = 'male' | 'female';
type Profile = { heightCm: number | null; birthDate: string | null /* YYYY-MM-DD */; sex: Sex | null /* null = prefiro não informar */ };
EMPTY_PROFILE = { heightCm: null, birthDate: null, sex: null };
type BodyMetric = 'bmi' | 'bmr' | 'body_fat' | 'lean_mass';
type AnyMetric = MetricType | BodyMetric;
type DataTopic = MetricType | 'goals' | 'sync' | 'settings' | 'daily';
```

Nutrição (`src/domain/nutrition/`):

```ts
type NutritionPrefs = {
  routine: 'sitting' | 'standing' | 'physical';
  sports: Sport[];               // gym, functional, crossfit, boxing, muay_thai, jiu_jitsu, judo, karate, taekwondo,
                                 // capoeira, mma, running, walking, cycling, swimming, football, dance, yoga, other
  weeklySessions: number;        // 0–14
  defaultMinutes: number;        // 30 | 45 | 60 | 90
  goalMode: 'auto' | 'lose' | 'keep' | 'gain';
  restrictions: ('vegetarian' | 'vegan' | 'lactose_free' | 'gluten_free')[];
  allergies: ('peanut' | 'nuts' | 'seafood' | 'egg' | 'milk' | 'soy')[];
  conditions: ('diabetes' | 'hypertension' | 'kidney' | 'pregnant')[];
  wakeTime: string; sleepTime: string;   // 'HH:MM'; dormir depois da meia-noite é válido
  meals: number;                 // 3–6
  cupMl: number;                 // 200 | 250 | 300 | 500
  remindMeals: boolean; remindWater: boolean;
};
DEFAULT_NUTRITION_PREFS        // rotina sentado, sem esportes, automático, 07:00–23:00, 4 refeições, copo de 250 ml, lembretes desligados
type ActivityEntry = { sport: Sport; minutes: number };
type DailyLog = { day: string /* YYYY-MM-DD */; waterMl: number; activities: ActivityEntry[] };
type PlanResult = { status: 'missing'; missing: ProfileField[] } | { status: 'noWeight' } | { status: 'ok'; plan: NutritionPlan };
```

## Hooks (`src/hooks/`)

`useData.ts` (leituras que recarregam sozinhas, sobre `useLiveQuery`), `useSync.ts` (estado de `src/sync/syncController.ts` via `useSyncExternalStore`), `useDevices.ts` (`useVisibility`, `useWatchState`), `useMetricData.ts` e `useBusy.ts`.

```ts
type Period = '7d' | '30d' | '90d' | '6m' | '1y' | 'all' | { from: Date | string; to?: Date | string };
type AsyncState<T> = { data: T; loading: boolean; error: string | null; reload(): Promise<void> };

useSamples(type: MetricType, period?: Period /* '30d' */): AsyncState<HealthSample[]>      // mais antigo primeiro
useGoals(type?): AsyncState<Goal[]> & { saveGoal(goal): Promise<void>; deleteGoal(id): Promise<void> }
useDailySummary(): AsyncState<DailySummary | null>   // peso do dia + passos de hoje
useInsights(): AsyncState<{ milestones: Milestone[]; observations: Observation[] }>
useSampleCounts(): AsyncState<SampleCount[]>             // por métrica e fonte (Exportar, Ajustes)
useSampleActions(): { deleteSample(id); openStorage(); saveWeighing(sample) }   // escritas que as telas podem fazer

useConnections(): AsyncState<Connections | null> & { save(c: Connections): Promise<void> }
  // null = nunca escolhido → mostrar o onboarding
useProfile(): AsyncState<Profile> & { save(p: Profile): Promise<void> }   // nunca null; vazio = EMPTY_PROFILE

// src/hooks/useNutrition.ts
useNutritionPrefs(): AsyncState<NutritionPrefs> & { save(p: NutritionPrefs): Promise<void> }
useDailyLog(day: string): AsyncState<DailyLog> & {
  addWater(ml: number): Promise<void>;                     // negativo desfaz; nunca abaixo de 0
  toggleSport(sport: Sport, minutes: number): Promise<void>; setMinutes(sport: Sport, minutes: number): Promise<void>;
}
useNutrition(now: Date): { result: PlanResult; prefs; log: DailyLog; actions; loading; error; reload() }
  // último peso + perfil + média de passos de 7 dias (só com o relógio conectado) + preferências + treinos de hoje + meta de peso

// src/hooks/useReminders.ts
useReminderSync(): void        // montado uma vez no TabsNavigator; reagenda 7 dias de notificações (REMINDER_DAYS)
useReminderPermission(): { available: boolean /* false no Expo Go */; ensure(): Promise<boolean> }
useReminderOpen(onOpen: () => void): void  // toque num lembrete (inclusive o que abriu o app) → TabsNavigator abre Nutrição

useSync({ auto?: boolean }): {
  status: 'idle' | 'syncing' | 'success' | 'error'; lastSyncedAt: string | null; imported: number | null; error: string | null;
  availability: Availability | null;   // { available: false, reason, message } → mostrar message
  granted: MetricType[] | null;        // [] = sem permissão de Passos → botão "Permitir acesso"
  isDemo: boolean; sourceName: string; metrics: MetricType[];
  sync(): Promise<SyncResult>; requestPermissions(): Promise<PermissionResult & { error?: string }>;
  openSettings(): void; clearDemoData(): Promise<number>;
  connectWatch(): Promise<void>;       // salva watch: true e pede a permissão de Passos
  connectScale(): Promise<void>;       // salva scale: true
  disconnect(kind: DeviceKind): Promise<void>;  // só salva false; amostras e cursor ficam
}
```

- `auto: true` sincroniza ao abrir e ao voltar ao app se a última sync tiver mais de 15 min, **só com o relógio conectado** e permissão concedida.
- No modo demo, amostras de dispositivo não conectado são descartadas.

Exemplos:

```tsx
const { data: connections } = useConnections();
if (connections === null) return <OnboardingScreen />;

const weight = useMetricData('weight', '30d');   // src/hooks/useMetricData.ts
// gráfico: weight.points (diário) + weight.average7d (média móvel 7 dias); variação no período = weight.change

const sync = useSync({ auto: true });
if (sync.granted?.length === 0) <Button title="Permitir acesso" onPress={sync.requestPermissions} />
if (sync.error) <Text>{sync.error}</Text>

const { data: today } = useDailySummary();
today?.steps?.today != null && <Text>{fmtSteps(today.steps.today)}</Text>

const { data: profile } = useProfile();
const bmi = today?.weight ? classifyBmi(today.weight.value, profile) : null;   // null sem altura
bmi && <Text>IMC {fmtBmi(bmi.value)} · {bmi.label}</Text>
```

## Funções puras (`src/domain/`)

`series.ts`: `dailySeries(samples, how?)` (agregação padrão `{ weight: 'last', steps: 'sum' }`), `movingAverage(points, days = 7)`, `slope(points, perDays = 7)`, `periodRange(period)`. `comparison.ts`: `comparePeriods(points, 'week' | 'month' | 'all', now?)`, `comparePrevious`, `trendDirection`.
`goals.ts`: `goalProgress(goal, points, now?)` → `{ percent, achieved, remaining, ratePerWeek, projectedDate, requiredPerWeek, onTrack, … }`,
`goalReachedAt`, `validateGoalTarget`, `deadlineAfter`. `insights.ts`: `dailySummary(input, now?)`, `stepsWeightObservations(weight, steps, threshold = 8000)` (associação, não causa), `milestones(weight, goals, now?)`, `weighInStreak(weight)`. Datas em `dates.ts` (`dayKey`, `addDays`, `toDate`…). Dias = dia local `'YYYY-MM-DD'`.

```ts
type DailySummary = {
  date: string;
  weight: { value: number; at: string; deltaFrom7DaysAgo: number | null } | null;
  steps: { today: number | null; average7d: number | null; updatedAt: string | null } | null;
};
```

`average7d` de passos usa só dias completos (hoje é parcial).

## Apoio às telas (`src/domain/goals.ts`, `series.ts`, `chartScale.ts`, `devices.ts`)

```ts
GOAL_METRICS = ['weight', 'steps']; GOAL_RANGE.steps = [1000, 50000]; DEFAULT_DIRECTION.steps = 'up';
completeDays(points, now?): DailyPoint[]              // tira hoje (parcial) de médias, comparações e metas
weeklyMeans(points, limit = 45): { points: DailyPoint[]; weekly: boolean }   // barras: média semanal acima de 45 dias
countScale(max): { max: number; ticks: number[] }      // eixo Y das barras, começa em 0
METRIC_DEVICE: Record<MetricType, DeviceKind> = { weight: 'scale', steps: 'watch' };
cardVisibility(connected, hasData): 'active' | 'history' | 'hidden'
  // conectado → active; desconectado com dados → history ("desconectado · histórico preservado"); senão hidden
```

## Métricas corporais (`src/domain/body/`, puro e testado)

Tudo é estimativa por fórmula, para adultos; não é diagnóstico. A idade é sempre a **idade na data** do ponto.

```ts
// Perfil e entrada
ageAt(birthDate, at: Date | string): number | null
parseBirthDate('DD/MM/AAAA'): string | null           // → 'YYYY-MM-DD'
formatBirthDate(iso): string                          // → 'DD/MM/AAAA'
maskBirthDate(text): string                           // insere as barras ao digitar
validateBirthDate(iso | null, now?): string | null    // erro pt-BR; 1900…hoje, idade 10–120
parseHeightCm(text): number | null                    // '175', '175,5', '1,75' → cm
validateHeight(cm | null): string | null              // 100–250 cm

// IMC
bmi(kg, cm): number | null                            // 1 casa
bmiCategory(v): BmiCategory; bmiLabel(c): string; BMI_CATEGORIES   // OMS: <18,5 · 18,5–24,9 · 25–29,9 · 30 · 35 · 40
classifyBmi(kg, profile, at?): { value; category; label } | null    // null sem altura
isAdult(profile, at?): boolean | null                 // null sem nascimento
healthyWeightRange(cm): { min; max }                  // 18,5·h² … 24,9·h²
BMI_SCALE = [15, 42]; bmiScalePosition(v): number     // 0..1 para a régua

// Estimativas
bmrMifflin(kg, cm, age, sex)        // 10·kg + 6,25·cm − 5·idade + 5 (H) / −161 (M), kcal/dia
bodyFatDeurenberg(bmi, age, sex)    // 1,2·IMC + 0,23·idade − 10,8·(H=1, M=0) − 5,4
leanMassBoer(kg, cm, sex)           // H: 0,407·kg + 0,267·cm − 19,2 · M: 0,252·kg + 0,473·cm − 48,3

// Referências
idealWeightDevine(cm, sex)          // 50 (H) / 45,5 (M) + 0,9055·(cm − 152,4)
bsaMosteller(kg, cm)                // √(cm·kg / 3600), m²
maxHrTanaka(age)                    // 208 − 0,7·idade
strideM(cm, sex | null): number | null   // 0,415 (H) / 0,413 (M) / 0,414 (sem sexo) × altura em m
stepsToKm(steps, strideM): number

// Séries e avisos
bodyValue(metric: BodyMetric, kg, profile, at): number | null
bodySeries(weightPoints, profile, metric): DailyPoint[]     // [] se faltar dado do perfil
missingFor(metric: BodyMetric | 'distance' | 'ideal_weight' | 'bsa' | 'max_hr', profile): ('height' | 'birthDate' | 'sex')[]
missingText(fields): string        // 'Informe altura e sexo em Ajustes › Perfil para ver.'
BMI_DISCLAIMER; ESTIMATE_DISCLAIMER  // 'Estimativa por fórmula, erro de vários pontos percentuais. Não é diagnóstico.'
```

Dependências de perfil: IMC e faixa saudável → altura; TMB → altura, idade, sexo; % gordura → altura, idade, sexo; massa magra → altura, sexo; distância → altura; Devine → altura, sexo; Mosteller → altura; Tanaka → idade.

## Nutrição (`src/domain/nutrition/`, puro e testado)

- `nutritionPlan({ profile, kg, stepsAvg, prefs, activities, weightGoal, now? })` → `PlanResult`. O `NutritionPlan` traz:
  - `bmi`, `bmr`, `factor`, `factorSource: 'steps' | 'routine'`, `exercise`, `tdee`, `target`, `adjustment`, `floored`;
  - `direction: 'lose' | 'keep' | 'gain'`, `lock: 'minor' | 'condition' | 'underweight' | null`, `targetKg`, `weeks`;
  - `macros: { protein, carbs, fat }` (g), `meals: Meal[]`, `water: { goalMl, cups }`, `tips: { avoid, prefer }`.
- `energy.ts`: `stepsFactor`, `activityFactor`, `resolveDirection`, `calorieTarget` (déficit de até 500, pisos `KCAL_FLOOR`), `weeksToTarget`, `macros`, `waterGoalMl` (35 ml/kg + 500 ml/h de treino), `cupsFor`.
- `activities.ts`: `SPORT_MET`, `exerciseKcal` ((MET − 1) × kg × h), `toggleActivity`, `setActivityMinutes`, `sanitizeActivities`.
- `meals.ts`: `MEAL_SPLITS`, `mealKcal`, `buildPlate` (medidas caseiras), `planMeals`.
- `foods.ts`: `excludedTags`, `ideasFor`, `foodTips` (Guia Alimentar).
- `schedule.ts`: `mealTimes`, `waterTimes`, `reminderSchedule({ prefs, from, days, mealKcal?, waterDoneToday? })` → `Reminder[]` (`id` estável `meal:YYYY-MM-DD:lunch` / `water:YYYY-MM-DD:HHMM`).
- `preferences.ts`: tipos, rótulos pt-BR, `SPORT_GROUPS`, `sanitizeNutritionPrefs` (campo a campo), `validateSchedule`, `maskTime`.
- Textos fixos: `NUTRITION_DISCLAIMER`, `LOCK_NOTICES`, `CONDITION_NOTICE`, `FLOOR_NOTICE`.

## Formatação (`src/ui/format.ts`)

`METRIC_LABELS` cobre `AnyMetric` (`MetricType | BodyMetric`). `fmtValue`, `valueParts` e `fmtDelta` aceitam os dois. `fmtSteps` (`8.432 passos`), `fmtKm` (`5,2 km`), `fmtBmi` (`24,3`), `fmtKcal` (`1.650 kcal/dia`), `fmtPercent` (`22,4 %`), `fmtWeight` (`81,20 kg`), `barSummary(...)` (texto acessível do gráfico de barras), `formatterFor(metric)`, `DEVICE_LABELS`, `historyText(device)`, `watchEmptyText(state, fallback)`. O texto de status da sincronização fica em `src/ui/syncText.ts` (`syncStatusText`).

## Armazenamento (`src/data/store.ts`, uso interno dos hooks)

```ts
listSamples(type, from?, to?): Promise<HealthSample[]>   // limites inclusivos em startAt
saveSamples(samples): Promise<number>                    // upsert: atualiza só se value/endAt mudou; retorna quantas mudaram
deleteSample(id) · listGoals(type?) · saveGoal(goal) · deleteGoal(id)
getSyncState(source) · setSyncState(source, iso) · resetSyncState(source) · clearDemoData()
getConnections(): Promise<Connections | null> · saveConnections(c)      // emite 'settings'
getProfile(): Promise<Profile> · saveProfile(p)                         // emite 'settings'; campos faltando → null
openStorage() · saveWeighing(sample)                                    // balança: abre o banco; salva leitura estável (id = sessão)
getNutritionPrefs() · saveNutritionPrefs(p)                             // emite 'settings'
getDailyLog(day) · listDailyLogs(from, to)                              // dia local 'YYYY-MM-DD'; dia vazio = { waterMl: 0, activities: [] }
addWater(day, ml): Promise<number> · saveActivities(day, list)          // emitem 'daily'
```

Por baixo, SQL puro testado em Node: `src/data/migrations.ts` (`SCHEMA_VERSION = 3`, `REMOVED_TYPES`, `migrate`) e `src/data/repositories/{samples,goals,settings,syncState,dailyLog}.ts`: `readSetting<T>(db, key)`, `writeSetting(db, key, value)`, `readConnections`, `writeConnections`, `readProfile`, `writeProfile`, `readNutritionPrefs`, `writeNutritionPrefs`, `deleteSyncState(db, source)`, `readDailyLog`, `queryDailyLogs`, `addWaterMl`, `writeActivities`.

Tabela `settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`, valor em JSON. Chaves: `connections`, `profile` e `nutrition`.

Tabela `daily_log (day TEXT PRIMARY KEY, water_ml INTEGER NOT NULL DEFAULT 0, activities TEXT NOT NULL DEFAULT '[]')`: uma linha por dia local com algo registrado. `activities` é JSON `[{ sport, minutes }]`, limpo na leitura (esporte conhecido, 1–600 min, um por esporte).

Migração v1 → v2 (uma transação, idempotente):
1. Cria `settings`.
2. Infere `connections`: pesagem `source='scale'` → `scale: true`; amostra ou cursor `health_connect` → `watch: true`. Nenhum → não grava (onboarding).
3. Apaga de `samples` e `goals` os tipos `heart_rate`, `resting_heart_rate`, `hrv`, `stress`, `sleep`.
4. Apaga `sync_state` (backfill de 90 dias de passos). `PRAGMA user_version = 2`.

Migração v2 → v3 (uma transação, idempotente): cria `daily_log`. Nada mais muda. `PRAGMA user_version = 3`.

Peso da balança: `sample.data` guarda o registro original (`rawHex`, `parserVersion`, `impedanceRaw`).
Passos: uma amostra por dia local, id `hc:steps:YYYY-MM-DD`, `startAt` = meia-noite local, `data: StepsData`.

## Passos do Health Connect (`src/platform/health/healthConnectSource.ts`, `healthConnectMapping.ts`)

Lê só `Steps` (permissão `READ_STEPS`) com `aggregateGroupByPeriod` em períodos de 1 dia, a partir da meia-noite local. O agregado já vem deduplicado pelo Health Connect conforme a prioridade de apps, então celular + relógio não contam em dobro (somar os registros brutos contaria). `stepsDayToSample` converte cada bucket; `parseLocalDateTime` trata o `LocalDateTime` sem fuso que o HC devolve. Dias sem `dataOrigins` nem contagem não viram amostra (não são 0).

## Exportar (`src/platform/share/shareExport.ts`)

`shareCsv(type?)` (sem `type` = todas as métricas) e `shareBackup()` abrem a folha de compartilhamento do Android. Formatos puros em `src/domain/export.ts` (`samplesToCsv`, `buildBackup`). CSV `peso` ganha as colunas IMC, TMB, % gordura e massa magra (vazias se faltar perfil); CSV `passos`. Backup schema 2 inclui `connections` e `profile`; as preferências de nutrição e o `daily_log` ainda **não** entram no backup.

## Fontes

`healthSource` (`src/platform/health/healthSource.ts`): no Expo Go é a fonte demo (90 dias determinísticos de pesagens e de passos, 6–10 mil por dia, ~15% de dias vazios, hoje parcial, `source: 'demo'`); no development build é o Health Connect. Não importe `healthConnectSource` diretamente.

`remindersSource` (`src/platform/notifications/remindersSource.ts`): no Expo Go é `demoReminders` (no-op, `available: false`); no development build é `expoReminders` (expo-notifications, canal `lembretes`, gatilhos `DATE` únicos). Telas e `ui/` não importam `platform/notifications` (lint): usam `useReminderPermission` e `useReminderSync`.
