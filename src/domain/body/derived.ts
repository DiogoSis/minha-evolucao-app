// Metrics derived from weight + profile. Never stored: computed on read, so editing the profile recalculates
// the whole history. Age is taken at the date of each point. Pure (tested in Node).
import type { DailyPoint } from '../series.ts';
import type { BodyMetric, Profile } from '../types.ts';
import { bmi } from './bmi.ts';
import { bmiRaw, bmrMifflin, bodyFatDeurenberg, leanMassBoer } from './formulas.ts';
import { ageAt } from './profile.ts';

export type ProfileField = 'height' | 'birthDate' | 'sex';
export type DerivedMetric = BodyMetric | 'distance' | 'ideal_weight' | 'bsa' | 'max_hr';

const NEEDS: Record<DerivedMetric, readonly ProfileField[]> = {
  bmi: ['height'],
  bmr: ['height', 'birthDate', 'sex'],
  body_fat: ['height', 'birthDate', 'sex'],
  lean_mass: ['height', 'sex'],
  distance: ['height'],
  ideal_weight: ['height', 'sex'],
  bsa: ['height'],
  max_hr: ['birthDate'],
};

/** Profile fields still missing to show a metric ([] = can be shown). */
export function missingFor(metric: DerivedMetric, profile: Profile): ProfileField[] {
  const has: Record<ProfileField, boolean> = {
    height: profile.heightCm != null,
    birthDate: profile.birthDate != null,
    sex: profile.sex != null,
  };
  return NEEDS[metric].filter(field => !has[field]);
}

/** Union of the fields missing for several metrics, without repetitions. */
export const missingForAll = (metrics: readonly DerivedMetric[], profile: Profile): ProfileField[] => [
  ...new Set(metrics.flatMap(m => missingFor(m, profile))),
];

const FIELD_NAMES: Record<ProfileField, string> = { height: 'altura', birthDate: 'data de nascimento', sex: 'sexo' };

/** 'Informe altura e sexo em Ajustes › Perfil para ver.' ('' when nothing is missing). */
export function missingText(fields: readonly ProfileField[]): string {
  if (!fields.length) return '';
  const names = fields.map(f => FIELD_NAMES[f]);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
  return `Informe ${list} em Ajustes › Perfil para ver.`;
}

/**
 * One derived value for a weighing on `at` (age taken on that date). null when the profile lacks a field,
 * and for % gordura under 18 (the Deurenberg adult equation does not apply).
 */
export function bodyValue(metric: BodyMetric, kg: number, profile: Profile, at: Date | string): number | null {
  if (missingFor(metric, profile).length || !(kg > 0)) return null;
  const cm = profile.heightCm!;
  const age = profile.birthDate ? ageAt(profile.birthDate, at) : null;
  switch (metric) {
    case 'bmi':
      return bmi(kg, cm);
    case 'lean_mass':
      return leanMassBoer(kg, cm, profile.sex!);
    case 'bmr':
      return age == null ? null : bmrMifflin(kg, cm, age, profile.sex!);
    case 'body_fat':
      return age == null || age < 18 ? null : bodyFatDeurenberg(bmiRaw(kg, cm), age, profile.sex!);
  }
}

/** Applies the formula to every daily weight point (age per point date). [] when the profile lacks a field. */
export function bodySeries(weightPoints: readonly DailyPoint[], profile: Profile, metric: BodyMetric): DailyPoint[] {
  if (missingFor(metric, profile).length) return [];
  const out: DailyPoint[] = [];
  for (const p of weightPoints) {
    const value = bodyValue(metric, p.value, profile, p.date);
    if (value != null) out.push({ date: p.date, value });
  }
  return out;
}

export const ESTIMATE_DISCLAIMER = 'Estimativa por fórmula, erro de vários pontos percentuais. Não é diagnóstico.';
export const MINOR_NOTICE = 'As faixas de IMC e % de gordura para adultos não se aplicam a menores de 18 anos.';
