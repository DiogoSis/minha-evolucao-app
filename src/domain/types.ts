// Core data types. Pure (tested in Node).

/** Stored metrics. */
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
  /** weight: original scale reading (rawHex, parserVersion, impedanceRaw…) · steps: StepsData */
  data?: unknown;
};

/** Health Connect data origins that contributed to one day's step aggregate. */
export type StepsData = { origins: string[] };

export type GoalDirection = 'down' | 'up' | 'keep';
export type Goal = {
  id: string;
  type: MetricType;
  target: number;
  direction: GoalDirection;
  startAt: string;
  deadline?: string;
};

export const METRIC_UNITS: Record<MetricType, string> = { weight: 'kg', steps: 'passos' };

/** Series derived from weight + profile, computed on read (never stored). */
export type BodyMetric = 'bmi' | 'bmr' | 'body_fat' | 'lean_mass';
/** Fixed order of the derived metrics (cards, chips, CSV). */
export const BODY_METRICS: readonly BodyMetric[] = ['bmi', 'body_fat', 'lean_mass', 'bmr'];
export const isBodyMetric = (metric: string): metric is BodyMetric =>
  (BODY_METRICS as readonly string[]).includes(metric);

/** Any metric shown with a value: measured (weight, steps) or derived from weight + profile. */
export type AnyMetric = MetricType | BodyMetric;

/** Periods offered by the UI selector. */
export type UiPeriod = '7d' | '30d' | '90d' | 'all';

/** Which devices the user chose to use. Removing one keeps its data; it only stops capture/sync. */
export type Connections = { scale: boolean; watch: boolean };
export type DeviceKind = keyof Connections;
export const NO_CONNECTIONS: Connections = { scale: false, watch: false };

export type Sex = 'male' | 'female';
/** Optional profile. birthDate is a local date YYYY-MM-DD; sex null = "prefiro não informar". */
export type Profile = { heightCm: number | null; birthDate: string | null; sex: Sex | null };
export const EMPTY_PROFILE: Profile = { heightCm: null, birthDate: null, sex: null };

/** Topics announced after any write, so hooks know what to reload. 'daily' = water and activities of a day. */
export type DataTopic = MetricType | 'goals' | 'sync' | 'settings' | 'daily';
