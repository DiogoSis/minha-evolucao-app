# API de dados (para as telas)

As telas leem tudo pelos hooks de `src/hooks/` (nunca `src/data/` direto; o lint barra). Os hooks recarregam sozinhos depois de qualquer gravação (`saveSamples`, `saveGoal`, `deleteSample`, `saveConnections`, `saveProfile`, sync…), por tópico (`'weight' | 'steps' | 'goals' | 'sync' | 'settings'`). Os textos de erro já vêm em pt-BR e podem ser mostrados direto.

Métricas armazenadas: só `weight` (balança) e `steps` (relógio, via Health Connect). Métricas corporais (`BodyMetric = 'bmi' | 'bmr' | 'body_fat' | 'lean_mass'`) são **calculadas na leitura** a partir do peso + perfil e nunca gravadas.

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
```

Por baixo, SQL puro testado em Node: `src/data/migrations.ts` (`SCHEMA_VERSION = 2`, `REMOVED_TYPES`, `migrate`) e `src/data/repositories/{samples,goals,settings,syncState}.ts`: `readSetting<T>(db, key)`, `writeSetting(db, key, value)`, `readConnections`, `writeConnections`, `readProfile`, `writeProfile`, `deleteSyncState(db, source)`.

Tabela `settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`, valor em JSON. Chaves: `connections` e `profile`.

Migração v1 → v2 (uma transação, idempotente):
1. Cria `settings`.
2. Infere `connections`: pesagem `source='scale'` → `scale: true`; amostra ou cursor `health_connect` → `watch: true`. Nenhum → não grava (onboarding).
3. Apaga de `samples` e `goals` os tipos `heart_rate`, `resting_heart_rate`, `hrv`, `stress`, `sleep`.
4. Apaga `sync_state` (backfill de 90 dias de passos). `PRAGMA user_version = 2`.

Peso da balança: `sample.data` guarda o registro original (`rawHex`, `parserVersion`, `impedanceRaw`).
Passos: uma amostra por dia local, id `hc:steps:YYYY-MM-DD`, `startAt` = meia-noite local, `data: StepsData`.

## Passos do Health Connect (`src/platform/health/healthConnectSource.ts`, `healthConnectMapping.ts`)

Lê só `Steps` (permissão `READ_STEPS`) com `aggregateGroupByPeriod` em períodos de 1 dia, a partir da meia-noite local. O agregado já vem deduplicado pelo Health Connect conforme a prioridade de apps, então celular + relógio não contam em dobro (somar os registros brutos contaria). `stepsDayToSample` converte cada bucket; `parseLocalDateTime` trata o `LocalDateTime` sem fuso que o HC devolve. Dias sem `dataOrigins` nem contagem não viram amostra (não são 0).

## Exportar (`src/platform/share/shareExport.ts`)

`shareCsv(type?)` (sem `type` = todas as métricas) e `shareBackup()` abrem a folha de compartilhamento do Android. Formatos puros em `src/domain/export.ts` (`samplesToCsv`, `buildBackup`). CSV `peso` ganha as colunas IMC, TMB, % gordura e massa magra (vazias se faltar perfil); CSV `passos`. Backup schema 2 inclui `connections` e `profile`.

## Fontes

`healthSource` (`src/platform/health/healthSource.ts`): no Expo Go é a fonte demo (90 dias determinísticos de pesagens e de passos, 6–10 mil por dia, ~15% de dias vazios, hoje parcial, `source: 'demo'`); no development build é o Health Connect. Não importe `healthConnectSource` diretamente.
