// Decisions and texts of the Ajustes screen. Pure (tested in Node).
import { ageAt, bsaMosteller, idealWeightDevine, maxHrTanaka, missingFor, strideM } from '../../domain/body/index.ts';
import type { ProfileField } from '../../domain/body/index.ts';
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
