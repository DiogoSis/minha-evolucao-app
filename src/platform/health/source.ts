import type { HealthSample, MetricType, SampleSource } from '../../domain/types.ts';

export type Availability =
  | { available: true }
  | { available: false; reason: 'not_installed' | 'update_required' | 'unsupported' | 'error'; message: string };

export type PermissionResult = { granted: MetricType[]; denied: MetricType[] };

export type HealthSourceErrorKind = 'unavailable' | 'permission' | 'read';

/** Error with an actionable pt-BR message, safe to show to the user. */
export class HealthSourceError extends Error {
  kind: HealthSourceErrorKind;
  constructor(kind: HealthSourceErrorKind, message: string) {
    super(message);
    this.name = 'HealthSourceError';
    this.kind = kind;
  }
}

/** True for errors thrown by a HealthSource (their message is pt-BR and safe to show). */
export const isHealthSourceError = (error: unknown): error is HealthSourceError =>
  error instanceof Error && error.name === 'HealthSourceError';

export interface HealthSource {
  /** Stored in samples.source and used as the sync_state key. */
  readonly id: Extract<SampleSource, 'health_connect' | 'demo'>;
  /** pt-BR name for the UI, e.g. "Health Connect". */
  readonly name: string;
  /** Metrics this source can provide. */
  readonly metrics: readonly MetricType[];
  available(): Promise<Availability>;
  /** Opens the system permission dialog (no-op for the demo). */
  requestPermissions(): Promise<PermissionResult>;
  /** Permissions already granted, without prompting. */
  grantedPermissions(): Promise<MetricType[]>;
  /** Reads samples whose start lies in [from, to]. Throws HealthSourceError. */
  read(from: Date, to: Date): Promise<HealthSample[]>;
  /** Opens the provider's settings so the user can change permissions. */
  openSettings(): void;
}

export const PERMISSION_DENIED_MESSAGE =
  'Sem permissão para ler os dados do relógio. Toque em "Permitir acesso" ou abra o Health Connect › Permissões de apps › Minha evolução e ative Passos.';
