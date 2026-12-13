// Pure pt-BR formatting for the screens (tested in Node). Numbers always go through toLocaleString('pt-BR').
import { STABLE_THRESHOLD } from '../domain/comparison.ts';
import { daysBetween, pad2, toDate } from '../domain/dates.ts';
import { MINUS, num } from '../domain/numberFormat.ts';
import type { WatchState } from '../domain/devices.ts';
import type { AnyMetric, DeviceKind, MetricType, UiPeriod } from '../domain/types.ts';

export { MINUS, num } from '../domain/numberFormat.ts';

export const METRIC_LABELS: Record<AnyMetric, { short: string; long: string; unit: string }> = {
  weight: { short: 'Peso', long: 'Peso', unit: 'quilos' },
  steps: { short: 'Passos', long: 'Passos', unit: 'passos' },
  bmi: { short: 'IMC', long: 'Índice de massa corporal (IMC)', unit: 'pontos' },
  bmr: { short: 'TMB', long: 'Taxa metabólica basal (estimativa)', unit: 'quilocalorias por dia' },
  body_fat: { short: '% gordura', long: 'Gordura corporal (estimativa)', unit: 'pontos percentuais' },
  lean_mass: { short: 'Massa magra', long: 'Massa magra (estimativa)', unit: 'quilos' },
};

export const fmtWeight = (kg: number) => `${num(kg, 2)} kg`;
/** "8.432 passos" */
export const fmtSteps = (steps: number) => `${num(Math.round(steps))} passos`;
/** "5,2 km" */
export const fmtKm = (km: number) => `${num(km, 1)} km`;
/** "24,3" */
export const fmtBmi = (value: number) => num(value, 1);
/** "1.650 kcal/dia" */
export const fmtKcal = (kcal: number) => `${num(Math.round(kcal))} kcal/dia`;
/** "22,4 %" */
export const fmtPercent = (value: number) => `${num(value, 1)} %`;

const DIGITS: Record<AnyMetric, number> = { weight: 2, steps: 0, bmi: 1, bmr: 0, body_fat: 1, lean_mass: 1 };
const UNITS: Record<AnyMetric, string | undefined> = {
  weight: 'kg',
  steps: 'passos',
  bmi: undefined,
  bmr: 'kcal/dia',
  body_fat: '%',
  lean_mass: 'kg',
};
const DELTA_UNITS: Record<AnyMetric, string> = {
  weight: 'kg',
  steps: 'passos',
  bmi: '',
  bmr: 'kcal/dia',
  body_fat: 'p.p.',
  lean_mass: 'kg',
};

/** Value + unit split, for big numbers with a smaller unit beside them. */
export function valueParts(metric: AnyMetric, value: number): { value: string; unit?: string } {
  const digits = DIGITS[metric];
  const text = num(digits ? value : Math.round(value), digits);
  const unit = UNITS[metric];
  return unit ? { value: text, unit } : { value: text };
}

/** Full text value: "81,20 kg", "8.432 passos", "24,3", "1.650 kcal/dia", "22,4 %". */
export function fmtValue(metric: AnyMetric, value: number): string {
  const parts = valueParts(metric, value);
  return parts.unit ? `${parts.value} ${parts.unit}` : parts.value;
}

/** Same unit and decimals as the metric, signed: "−0,80 kg", "+1.200 passos", "−0,3", "+0,5 p.p.". */
export function fmtDelta(metric: AnyMetric, delta: number): string {
  const digits = DIGITS[metric];
  const rounded = Number(Math.abs(delta).toFixed(digits));
  const sign = rounded === 0 ? '' : delta < 0 ? MINUS : '+';
  const unit = DELTA_UNITS[metric];
  return sign + num(rounded, digits) + (unit ? ` ${unit}` : '');
}

/** "−0,40 kg/semana", "+300 passos/mês". */
export const fmtRate = (metric: AnyMetric, value: number, per: 'semana' | 'mês' = 'semana') =>
  `${fmtDelta(metric, value)}/${per}`;

/** Spoken delta, without glyphs: "queda de 0,80 quilos", "alta de 1.200 passos", "estável". */
export function spokenDelta(metric: AnyMetric, delta: number): string {
  if (Math.abs(delta) < STABLE_THRESHOLD[metric]) return 'estável';
  const abs = num(Number(Math.abs(delta).toFixed(DIGITS[metric])), DIGITS[metric]);
  return `${delta < 0 ? 'queda' : 'alta'} de ${abs} ${METRIC_LABELS[metric].unit}`;
}

// ---- Dates -----------------------------------------------------------------

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const WEEKDAYS_SHORT = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const MONTHS_SHORT = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

export const fmtTime = (value: Date | string | number) => {
  const d = toDate(value);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
/** "13 out." */
export const fmtShortDate = (value: Date | string | number) => {
  const d = toDate(value);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
};
/** "out. 2025" */
export const fmtMonthYear = (value: Date | string | number) => {
  const d = toDate(value);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
};
/** "12 de dez." */
export const fmtDayMonth = (value: Date | string | number) => {
  const d = toDate(value);
  return `${d.getDate()} de ${MONTHS_SHORT[d.getMonth()]}`;
};
/** "quinta-feira, 16 de outubro" */
export const fmtLongDate = (value: Date | string | number) => {
  const d = toDate(value);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
};
/** "seg., 13 out." */
export const fmtWeekdayDate = (value: Date | string | number) => {
  const d = toDate(value);
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${fmtShortDate(d)}`;
};

/** Relative up to 6 days: "hoje, 08:12" · "ontem, 22:40" · "seg., 13 out." · then "13/10/2026". */
export function fmtDate(value: Date | string | number, now: Date = new Date()): string {
  const d = toDate(value),
    diff = daysBetween(d, now);
  if (diff === 0) return `hoje, ${fmtTime(d)}`;
  if (diff === 1) return `ontem, ${fmtTime(d)}`;
  if (diff > 1 && diff <= 6) return fmtWeekdayDate(d);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// ---- Periods ---------------------------------------------------------------

export const PERIOD_OPTIONS: readonly { value: UiPeriod; label: string; spoken: string }[] = [
  { value: '7d', label: '7 dias', spoken: 'Últimos 7 dias' },
  { value: '30d', label: '30 dias', spoken: 'Últimos 30 dias' },
  { value: '90d', label: '90 dias', spoken: 'Últimos 90 dias' },
  { value: 'all', label: 'Tudo', spoken: 'Todo o período' },
];
/** "últimos 30 dias" / "todo o período" (screen-reader text). */
export const spokenPeriod = (period: UiPeriod) => PERIOD_OPTIONS.find(p => p.value === period)!.spoken.toLowerCase();
/** "nos últimos 30 dias" / "desde o início" */
export const periodPhrase = (period: UiPeriod) =>
  period === 'all' ? 'desde o início' : `nos últimos ${period.slice(0, -1)} dias`;
/** "vs. 30 dias anteriores" / "vs. primeiras 4 semanas" */
export const compareLabel = (period: UiPeriod) =>
  period === 'all' ? 'vs. primeiras 4 semanas' : `vs. ${period.slice(0, -1)} dias anteriores`;

// ---- Origins ---------------------------------------------------------------

const KNOWN_ORIGINS: Record<string, string> = {
  'com.sec.android.app.shealth': 'Samsung Health',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.google.android.apps.healthdata': 'Health Connect',
  'com.fitbit.FitbitMobile': 'Fitbit',
  'com.garmin.android.apps.connectmobile': 'Garmin Connect',
  'com.xiaomi.wearable': 'Mi Fitness',
  'com.mi.health': 'Mi Fitness',
  'com.huawei.health': 'Huawei Saúde',
  'com.ouraring.oura': 'Oura',
  'com.whoop.android': 'WHOOP',
  'com.withings.wiscale2': 'Withings',
  'com.polar.polarflow': 'Polar Flow',
};
/** "Balança", "Manual", "Simulação" or the app that wrote the record. */
export function originLabel(source: string, origin?: string): string {
  if (source === 'scale') return 'Balança';
  if (source === 'manual') return 'Manual';
  if (source === 'demo') return 'Simulação';
  return (origin && KNOWN_ORIGINS[origin]) || origin || 'Health Connect';
}

// ---- Chart summaries (screen-reader text) ---------------------------------------

/** "Peso, últimos 30 dias: média de 7 dias foi de 82,10 kg para 81,30 kg, queda de 0,80 quilos. Meta 78,00 kg." */
export function lineSummary(
  metric: AnyMetric,
  period: UiPeriod,
  first: number,
  last: number,
  opts: { averaged?: boolean; goal?: number } = {},
): string {
  const spoken = spokenPeriod(period);
  const what = opts.averaged ? 'a média de 7 dias foi' : 'o valor foi';
  const change = spokenDelta(metric, last - first);
  return (
    `${METRIC_LABELS[metric].long}, ${spoken}: ${what} de ${fmtValue(metric, first)} para ${fmtValue(metric, last)}, ${change}.` +
    (opts.goal != null ? ` Meta ${fmtValue(metric, opts.goal)}.` : '')
  );
}

/** "Passos, últimos 30 dias: média 8.432 passos por dia, mínimo 3.100 passos, máximo 12.050 passos." */
export function barSummary(
  metric: MetricType,
  period: UiPeriod,
  mean: number,
  min: number,
  max: number,
  weekly = false,
): string {
  const spoken = spokenPeriod(period);
  const per = metric === 'steps' ? ' por dia' : '';
  return (
    `${METRIC_LABELS[metric].long}, ${spoken}${weekly ? ', em médias semanais' : ''}: ` +
    `média ${fmtValue(metric, mean)}${per}, mínimo ${fmtValue(metric, min)}, máximo ${fmtValue(metric, max)}.`
  );
}

/** Value formatter for charts and goals ("81,20 kg", "8.432 passos", "24,3"). */
export const formatterFor = (metric: AnyMetric) => (v: number) => fmtValue(metric, v);

// ---- Devices ---------------------------------------------------------------

export const DEVICE_LABELS: Record<DeviceKind, string> = { scale: 'Balança', watch: 'Relógio' };

/** Shown on cards of a device that was disconnected but still has saved data. */
export const historyText = (device: DeviceKind) =>
  `${DEVICE_LABELS[device]} desconectad${device === 'scale' ? 'a' : 'o'} · histórico preservado`;

/** Card text for an empty watch metric, by state. */
export function watchEmptyText(state: WatchState, fallback: string): string {
  if (state === 'no_permission' || state === 'unavailable') return 'Permita o acesso ao Health Connect em Ajustes.';
  if (state === 'no_data')
    return 'Nenhum dado do relógio ainda. Confira se o app do relógio grava passos no Health Connect.';
  return fallback;
}
