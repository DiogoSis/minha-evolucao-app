// Exercise energy from the daily "treinei hoje" checklist. Pure (tested in Node).
// METs from the Compendium of Physical Activities (Ainsworth et al., 2011), typical intensity of each sport.
import { isDayKey } from '../dates.ts';
import { SPORTS, type Sport } from './preferences.ts';

/** One checked activity of the day (stored in daily_log.activities). */
export type ActivityEntry = { sport: Sport; minutes: number };

/** What the person logged on one local day: water drunk and activities checked. Stored in `daily_log`. */
export type DailyLog = { day: string; waterMl: number; activities: ActivityEntry[] };
export const emptyDailyLog = (day: string): DailyLog => ({ day, waterMl: 0, activities: [] });

export const MAX_ACTIVITY_MINUTES = 600;

/** Stored JSON → valid entries: known sport, whole minutes 1–600, one entry per sport (first wins). */
export function sanitizeActivities(value: unknown): ActivityEntry[] {
  if (!Array.isArray(value)) return [];
  const out: ActivityEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const { sport, minutes } = item as Record<string, unknown>;
    if (typeof sport !== 'string' || !(SPORTS as readonly string[]).includes(sport)) continue;
    if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > MAX_ACTIVITY_MINUTES)
      continue;
    if (out.some(a => a.sport === sport)) continue;
    out.push({ sport: sport as Sport, minutes });
  }
  return out;
}

/** Throws on anything that is not a local day key, so a bad key never reaches the table. */
export function assertDayKey(day: string): string {
  if (!isDayKey(day)) throw new RangeError(`Dia inválido: ${day}`);
  return day;
}

/**
 * Martial arts use a whole-class average (warm-up, drills and pauses included), between the Compendium's
 * "slower pace" (5,3) and "moderate pace" (10,3) entries, so a class is not overestimated.
 */
export const SPORT_MET: Record<Sport, number> = {
  gym: 5.0,
  running: 9.8,
  walking: 4.3,
  cycling: 7.5,
  swimming: 7.0,
  football: 7.0,
  functional: 6.0,
  crossfit: 8.0,
  boxing: 7.8,
  muay_thai: 8.0,
  jiu_jitsu: 7.5,
  judo: 7.5,
  karate: 7.0,
  taekwondo: 7.0,
  capoeira: 6.5,
  mma: 8.0,
  dance: 5.0,
  yoga: 3.0,
  other: 5.0,
};

/**
 * Net extra kcal of the activities: (MET − 1) × kg × hours. The resting MET is subtracted because resting
 * energy is already in the BMR × factor part of the total.
 */
export function exerciseKcal(activities: readonly ActivityEntry[], kg: number): number {
  if (!(kg > 0)) return 0;
  return activities.reduce((total, a) => total + (SPORT_MET[a.sport] - 1) * kg * (Math.max(0, a.minutes) / 60), 0);
}

export const trainingMinutes = (activities: readonly ActivityEntry[]) =>
  activities.reduce((total, a) => total + Math.max(0, a.minutes), 0);

/** Adds the sport, or removes it when already checked (one entry per sport and day). */
export function toggleActivity(list: readonly ActivityEntry[], sport: Sport, minutes: number): ActivityEntry[] {
  return list.some(a => a.sport === sport) ? list.filter(a => a.sport !== sport) : [...list, { sport, minutes }];
}

/** Changes the duration of a checked sport (no-op when it is not checked). */
export const setActivityMinutes = (list: readonly ActivityEntry[], sport: Sport, minutes: number): ActivityEntry[] =>
  list.map(a => (a.sport === sport ? { sport, minutes } : a));
