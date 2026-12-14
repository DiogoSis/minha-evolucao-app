// Decisions and texts of the Ajustes screen. Pure (tested in Node).
import { ageAt, bsaMosteller, idealWeightDevine, maxHrTanaka, missingFor, strideM } from '../../domain/body/index.ts';
import type { ProfileField } from '../../domain/body/index.ts';
import {
  CONDITION_NOTICE,
  LOCK_NOTICES,
  MEAL_LABELS,
  mealTimes,
  minutesToTime,
  ROUTINE_LABELS,
  validateSchedule,
  waterTimes,
  type Condition,
  type GoalMode,
  type NutritionPrefs,
  type Routine,
  type Sport,
} from '../../domain/nutrition/index.ts';
import type { Goal, MetricType, Profile, SampleSource } from '../../domain/types.ts';
import { fmtDate, fmtDayMonth, fmtWeight, formatterFor, METRIC_LABELS, num, originLabel } from '../../ui/format.ts';

/** What `useSampleCounts` returns, one row per (type, source). */
export type CountRow = { type: MetricType; source: SampleSource; count: number; lastAt: string; origin: string | null };

export const totalOf = (counts: readonly CountRow[], filter: (c: CountRow) => boolean) =>
  counts.filter(filter).reduce((sum, c) => sum + c.count, 0);

/** Newest weighing from the scale (or the demo), as an ISO date. */
export const lastWeighing = (counts: readonly CountRow[]) =>
  counts
    .filter(c => c.type === 'weight' && (c.source === 'scale' || c.source === 'demo'))
    .map(c => c.lastAt)
    .sort()
    .at(-1);

/** "Passos · Samsung Health · último hoje, 08:12" or "Passos · nada recebido". */
export function receivedText(metric: MetricType, counts: readonly CountRow[], source: SampleSource, now: Date): string {
  const label = METRIC_LABELS[metric].short;
  const row = counts
    .filter(c => c.type === metric && c.source === source)
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt))[0];
  if (!row) return `${label} · nada recebido`;
  const origin = row.origin && row.origin !== 'demo' ? `${originLabel(row.source, row.origin)} · ` : '';
  return `${label} · ${origin}último ${fmtDate(row.lastAt, now)}`;
}

// ---- Health Connect status (docs/ux-spec.md §5.4) ----------------------------

type Availability =
  | { available: true }
  | { available: false; reason: 'not_installed' | 'update_required' | 'unsupported' | 'error'; message: string };

export type HealthConnectInput = {
  isDemo: boolean;
  availability: Availability | null;
  granted: readonly MetricType[] | null;
  metrics: readonly MetricType[];
  /** Whether anything (other than weight) already came from the watch source. */
  hasWatchData: boolean;
  lastSyncedAt: string | null;
};

export type HealthConnectAction = 'install' | 'update' | 'permit' | 'review' | 'sync';
export type HealthConnectStatus = { text: string; action: HealthConnectAction | null };

export function healthConnectStatus(input: HealthConnectInput, now: Date = new Date()): HealthConnectStatus {
  const { availability, granted } = input;
  if (input.isDemo) return { text: 'Indisponível no Expo Go. Usando dados de demonstração.', action: null };
  if (!availability) return { text: 'Verificando…', action: null };
  if (!availability.available) {
    if (availability.reason === 'not_installed')
      return { text: 'Health Connect não encontrado neste celular.', action: 'install' };
    return { text: availability.message, action: availability.reason === 'update_required' ? 'update' : null };
  }
  if (!granted?.length) return { text: 'Sem permissão de leitura ainda.', action: 'permit' };
  const missing = input.metrics.filter(m => !granted.includes(m));
  if (missing.length)
    return {
      text: `Acesso parcial: falta ${missing.map(m => METRIC_LABELS[m].short).join(', ')}.`,
      action: 'review',
    };
  if (!input.hasWatchData)
    return {
      text: 'Conectado, mas nenhum dado chegou ainda. Confira se o app do relógio grava passos no Health Connect.',
      action: 'sync',
    };
  const last = input.lastSyncedAt ? fmtDate(input.lastSyncedAt, now) : 'ainda não';
  return { text: `Conectado · Última sincronização: ${last}`, action: 'sync' };
}

// ---- Goals and references ----------------------------------------------------

const DIRECTION: Record<Goal['direction'], string> = { down: 'diminuir para', up: 'aumentar para', keep: 'manter' };

/** "Peso · diminuir para 75,00 kg · até 30/06". */
export function goalText(goal: Goal): string {
  const deadline = goal.deadline ? ` · até ${fmtDayMonth(goal.deadline)}` : '';
  return `${METRIC_LABELS[goal.type].short} · ${DIRECTION[goal.direction]} ${formatterFor(goal.type)(goal.target)}${deadline}`;
}

export type ReferenceRow = { key: string; label: string; value: string | null; missing: ProfileField[]; note: string };

/** Reference values from the profile (and the last weighing). A row shows only when its fields exist. */
export function referenceRows(profile: Profile, lastKg: number | null, now: Date = new Date()): ReferenceRow[] {
  const cm = profile.heightCm;
  const age = profile.birthDate ? ageAt(profile.birthDate, now) : null;
  const stride = cm != null ? strideM(cm, profile.sex) : null;
  return [
    {
      key: 'ideal',
      label: 'Peso ideal (Devine)',
      missing: missingFor('ideal_weight', profile),
      note: 'Fórmula antiga, usada em doses de remédios.',
      value: cm != null && profile.sex ? fmtWeight(idealWeightDevine(cm, profile.sex)) : null,
    },
    {
      key: 'bsa',
      label: 'Superfície corporal (Mosteller)',
      missing: missingFor('bsa', profile),
      note: 'Com a última pesagem.',
      value: cm != null && lastKg != null ? `${num(bsaMosteller(lastKg, cm), 2)} m²` : null,
    },
    {
      key: 'maxhr',
      label: 'FC máxima (Tanaka)',
      missing: missingFor('max_hr', profile),
      note: '208 − 0,7 × idade.',
      value: age != null ? `${num(Math.round(maxHrTanaka(age)))} bpm` : null,
    },
    {
      key: 'stride',
      label: 'Passada estimada',
      missing: missingFor('distance', profile),
      note: 'Usada para a distância dos passos.',
      value: stride != null ? `${num(stride, 2)} m` : null,
    },
  ];
}

// ---- Nutrição e rotina -------------------------------------------------------

export const ROUTINE_SHORT: Record<Routine, string> = { sitting: 'Sentado', standing: 'Em pé', physical: 'Pesado' };

/** Explains where the activity factor comes from. */
export function routineHint(routine: Routine, watchConnected: boolean): string {
  const base = ROUTINE_LABELS[routine] + '.';
  return watchConnected
    ? `${base} Com o relógio conectado, o app usa a média dos seus passos no lugar da rotina.`
    : `${base} Conecte o relógio para o app usar seus passos reais.`;
}

export const GOAL_MODE_HINTS: Record<GoalMode, string> = {
  auto: 'Segue sua meta de peso, se houver; senão, a faixa saudável do IMC.',
  lose: 'Déficit moderado, de até 500 kcal por dia.',
  keep: 'Calorias para manter o peso atual.',
  gain: 'Superávit de 300 a 400 kcal por dia.',
};

/** Adds the item, or removes it when present (keeps the catalog order). */
export function toggleIn<T>(list: readonly T[], item: T, order: readonly T[]): T[] {
  const next = list.includes(item) ? list.filter(x => x !== item) : [...list, item];
  return order.filter(x => next.includes(x));
}

/** New sport list; picking the first sport starts at 3 sessions a week, removing the last one goes to 0. */
export function withSports(prefs: NutritionPrefs, sports: Sport[]): Partial<NutritionPrefs> {
  if (!sports.length) return { sports, weeklySessions: 0 };
  return { sports, weeklySessions: prefs.weeklySessions || 3 };
}

/** Notice shown under the health conditions ('' when none applies). */
export function conditionNotice(conditions: readonly Condition[]): string {
  if (conditions.includes('kidney') || conditions.includes('pregnant')) return LOCK_NOTICES.condition;
  if (conditions.length) return CONDITION_NOTICE;
  return '';
}

/** "Café da manhã 07:30 · Almoço 12:30 · Lanche da tarde 16:15 · Jantar 20:00". */
export const mealScheduleText = (prefs: NutritionPrefs) =>
  mealTimes(prefs)
    .map(([kind, minutes]) => `${MEAL_LABELS[kind]} ${minutesToTime(minutes)}`)
    .join(' · ');

/** "Água: a cada 2 h, das 08:00 às 22:00 (8 lembretes)". */
export function waterScheduleText(prefs: NutritionPrefs): string {
  const times = waterTimes(prefs);
  if (!times.length) return '';
  return `Água: a cada 2 h, das ${minutesToTime(times[0])} às ${minutesToTime(times.at(-1)!)} (${times.length} lembretes)`;
}

/**
 * Error for the typed wake/sleep times, shown only once both look complete ('' while typing or when valid).
 */
export function scheduleDraftError(wake: string, sleep: string): string {
  if (wake.length < 5 || sleep.length < 5) return '';
  return validateSchedule(wake, sleep) ?? '';
}

export const REMINDERS_UNAVAILABLE =
  'Os lembretes usam notificações do celular e só funcionam no app instalado, não no Expo Go.';
