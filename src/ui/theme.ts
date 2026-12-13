// Design tokens (docs/ux-spec.md §1). Light theme only; contrasts were measured against these surfaces.
import type { TextStyle } from 'react-native';
import type { AnyMetric } from '../domain/types';

export const colors = {
  bg: '#f3f6f2',
  surface: '#ffffff',
  surfaceMuted: '#edf3ec',
  border: '#e0e8df',
  divider: '#dde6dc',
  ink: '#183e38',
  inkSecondary: '#526d61',
  inkMuted: '#5f716a',
  label: '#60796e',
  eyebrow: '#55776d',
  primary: '#205e4b',
  onPrimary: '#ffffff',
  towardBg: '#e3efe8',
  towardInk: '#205e4b',
  neutralBg: '#edf3ec',
  neutralInk: '#5f716a',
  demoBg: '#fff0cd',
  demoInk: '#73551c',
  demoTag: '#8b6b2d',
  danger: '#8a5148',
} as const;

export const series = {
  weight: '#2a78d6',
  steps: '#eb6834',
  bmi: '#1baf7a',
  bodyFat: '#6250d6',
  leanMass: '#e87ba4',
  bmr: '#b7791f',
  /** Today's partial bar and the "disconnected" history tint. */
  partial: '#c3c2b7',
} as const;

/** Series color that follows each metric everywhere (card, chart, chip). */
export const metricColor: Record<AnyMetric, string> = {
  weight: series.weight,
  steps: series.steps,
  bmi: series.bmi,
  body_fat: series.bodyFat,
  lean_mass: series.leanMass,
  bmr: series.bmr,
};

export const chart = {
  grid: '#e3eae2',
  baseline: '#c9d4cb',
  axisText: colors.inkMuted,
  axisSize: 11,
  goal: colors.inkMuted,
  goalWidth: 1.5,
  goalDash: '6,4',
  lineWidth: 2,
  pointRadius: 4,
  rawOpacity: 0.35,
  barRadius: 4,
  barGap: 2,
  scrub: colors.ink,
} as const;

export const type = {
  display: { fontSize: 38, fontWeight: '700', color: colors.ink },
  hero: { fontSize: 56, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
  value: { fontSize: 28, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
  h2: { fontSize: 22, fontWeight: '600', color: colors.ink },
  h3: { fontSize: 17, fontWeight: '600', color: colors.ink },
  body: { fontSize: 15, lineHeight: 23, color: colors.inkSecondary },
  small: { fontSize: 13, lineHeight: 20, color: colors.inkMuted },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', color: colors.label },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: colors.eyebrow },
  button: { fontSize: 15, fontWeight: '700' },
  mono: { fontSize: 11, fontFamily: 'monospace', color: colors.inkMuted, lineHeight: 18 },
} as const satisfies Record<string, TextStyle>;

/** maxFontSizeMultiplier for the big numbers only. */
export const maxScale = { hero: 1.3, value: 1.5 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 24, pill: 999 } as const;
export const touch = { min: 48 } as const;
