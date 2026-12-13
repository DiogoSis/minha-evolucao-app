// Pure export formats (tested in Node). Writing the file and the share sheet live in the platform layer.
import type { Connections, Goal, HealthSample, MetricType, Profile, SampleSource } from './types.ts';
import { bodyValue } from './body/index.ts';
import { roundTo } from './math.ts';

// Excel pt-BR: `;` separator and decimal comma (the BOM is added when the file is written).
export const CSV_COLUMNS = ['metrica', 'inicio', 'fim', 'valor', 'unidade', 'fonte', 'origem'] as const;
/** Extra columns for weight rows when a profile with height is given (estimates computed at each weighing's date). */
export const BODY_CSV_COLUMNS = ['imc', 'tmb_kcal_dia', 'gordura_pct', 'massa_magra_kg'] as const;
export const METRIC_SLUGS: Record<MetricType, string> = { weight: 'peso', steps: 'passos' };

/** RFC 4180 with `;`: quote when the field has a semicolon, quote, CR or LF; double inner quotes. */
export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text =
    typeof value === 'number' ? (Number.isFinite(value) ? String(value).replace('.', ',') : '') : String(value);
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const round = (value: number | null, digits: number) => (value == null ? null : roundTo(value, digits));

function bodyColumns(sample: HealthSample, profile: Profile): (number | null)[] {
  if (sample.type !== 'weight') return [null, null, null, null];
  const v = (metric: 'bmi' | 'bmr' | 'body_fat' | 'lean_mass') =>
    bodyValue(metric, sample.value, profile, sample.startAt);
  return [round(v('bmi'), 1), round(v('bmr'), 0), round(v('body_fat'), 1), round(v('lean_mass'), 1)];
}

/**
 * CSV (CRLF, header first) ordered by type then start. With a profile that has a height and at least one weight
 * sample, adds IMC, TMB, % gordura and massa magra columns (empty when a field is missing or for steps rows).
 */
export function samplesToCsv(samples: readonly HealthSample[], profile?: Profile | null): string {
  const rows = [...samples].sort((a, b) => a.type.localeCompare(b.type) || a.startAt.localeCompare(b.startAt));
  const body = profile?.heightCm != null && rows.some(s => s.type === 'weight') ? profile : null;
  const lines = [[...CSV_COLUMNS, ...(body ? BODY_CSV_COLUMNS : [])].join(';')];
  for (const s of rows) {
    const cells: unknown[] = [
      METRIC_SLUGS[s.type] ?? s.type,
      s.startAt,
      s.endAt,
      s.value,
      s.unit,
      s.source,
      s.origin ?? '',
    ];
    if (body) cells.push(...bodyColumns(s, body));
    lines.push(cells.map(csvEscape).join(';'));
  }
  return lines.join('\r\n') + '\r\n';
}

const stamp = (now: Date) => now.toISOString().slice(0, 10);
export const csvFileName = (type: MetricType | 'todas', now: Date = new Date()) =>
  `minha-evolucao-${type === 'todas' ? type : METRIC_SLUGS[type]}-${stamp(now)}.csv`;
export const backupFileName = (now: Date = new Date()) => `minha-evolucao-backup-${stamp(now)}.json`;

export type BackupFile = {
  format: 'minha-evolucao-backup';
  version: 2;
  exportedAt: string;
  samples: HealthSample[];
  goals: Goal[];
  syncState: { source: SampleSource; lastSyncedAt: string }[];
  connections: Connections | null;
  profile: Profile;
};

export function buildBackup(
  input: Omit<BackupFile, 'format' | 'version' | 'exportedAt'>,
  now: Date = new Date(),
): BackupFile {
  return { format: 'minha-evolucao-backup', version: 2, exportedAt: now.toISOString(), ...input };
}

export const backupToJson = (backup: BackupFile) => JSON.stringify(backup, null, 2);
