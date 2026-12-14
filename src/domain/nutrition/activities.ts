// Exercise energy from the daily "treinei hoje" checklist. Pure (tested in Node).
// METs from the Compendium of Physical Activities (Ainsworth et al., 2011), typical intensity of each sport.
import type { Sport } from './preferences.ts';

/** One checked activity of the day (stored in daily_log.activities). */
export type ActivityEntry = { sport: Sport; minutes: number };

export const SPORT_MET: Record<Sport, number> = {
  gym: 5.0,
  running: 9.8,
  walking: 4.3,
  cycling: 7.5,
  swimming: 7.0,
  football: 7.0,
  functional: 8.0,
  fight: 10.0,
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
