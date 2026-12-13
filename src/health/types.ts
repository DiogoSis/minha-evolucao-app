export type MetricType = 'weight' | 'steps';
export type SampleSource = 'scale' | 'health_connect' | 'demo' | 'manual';

/** One reading of any metric. Instantaneous readings have startAt === endAt (ISO 8601). */
export type HealthSample = {
  id: string;
  type: MetricType;
  startAt: string;
  endAt: string;
  /** weight: kg · steps: count for one local day (startAt = local midnight) */
  value: number;
  unit: string;
  source: SampleSource;
  /** Package of the app that wrote the record to Health Connect, e.g. com.sec.android.app.shealth */
  origin?: string;
  /** weight: original scale Measurement (rawHex, parserVersion, impedanceRaw…) · steps: StepsData */
  data?: unknown;
};

/** Health Connect data origins that contributed to one day's step aggregate. */
export type StepsData = { origins: string[] };

export type Goal = {
  id: string;
  type: MetricType;
  target: number;
  direction: 'down' | 'up' | 'keep';
  startAt: string;
  deadline?: string;
};

export const METRIC_UNITS: Record<MetricType, string> = { weight: 'kg', steps: 'passos' };

/** Which devices the user chose to use. Removing one keeps its data; it only stops capture/sync. */
export type Connections = { scale: boolean; watch: boolean };
export type DeviceKind = keyof Connections;

export type Sex = 'male' | 'female';
/** Optional profile. birthDate is a local date YYYY-MM-DD; sex null = "prefiro não informar". */
export type Profile = { heightCm: number | null; birthDate: string | null; sex: Sex | null };
export const EMPTY_PROFILE: Profile = { heightCm: null, birthDate: null, sex: null };

/** Series derived from weight + profile, computed on read (never stored). */
export type BodyMetric = 'bmi' | 'bmr' | 'body_fat' | 'lean_mass';

/** Topics announced after any write, so hooks know what to reload. */
export type DataTopic = MetricType | 'goals' | 'sync' | 'settings';
