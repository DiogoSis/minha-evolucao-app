// Data hooks over the store. All reload by themselves after any write (see data/events).
import { useMemo } from 'react';
import {
  deleteGoal,
  deleteSample,
  getConnections,
  getProfile,
  listGoals,
  listSamples,
  openStorage,
  sampleCounts,
  saveConnections,
  saveGoal,
  saveProfile,
  saveWeighing,
  type SampleCount,
} from '../data/store';
import { DAY_MS } from '../domain/dates';
import {
  dailySummary,
  milestones,
  stepsWeightObservations,
  type DailySummary,
  type Milestone,
  type Observation,
} from '../domain/insights';
import { periodRange, type Period } from '../domain/series';
import {
  EMPTY_PROFILE,
  type Connections,
  type Goal,
  type HealthSample,
  type MetricType,
  type Profile,
} from '../domain/types';
import { useLiveQuery, type AsyncState } from './useLiveQuery';

export type { AsyncState } from './useLiveQuery';
export type { SampleCount } from '../data/store';

const periodKey = (period: Period) =>
  typeof period === 'object' ? `${String(period.from)}|${String(period.to ?? '')}` : period;

/** Samples of one metric within a period ('7d' | '30d' | '90d' | '6m' | '1y' | 'all' | {from, to}), oldest first. */
export function useSamples(type: MetricType, period: Period = '30d'): AsyncState<HealthSample[]> {
  return useLiveQuery(
    () => {
      const { from, to } = periodRange(period);
      // 'to' is "now" at load time; open-ended so later saves are included.
      return listSamples(type, from, typeof period === 'object' && period.to ? to : undefined);
    },
    [],
    [type],
    `${type}|${periodKey(period)}`,
  );
}

/** Goals (all, or of one metric) plus save/delete. */
export function useGoals(
  type?: MetricType,
): AsyncState<Goal[]> & { saveGoal: (goal: Goal) => Promise<void>; deleteGoal: (id: string) => Promise<void> } {
  const state = useLiveQuery(() => listGoals(type), [], ['goals'], type ?? 'all');
  return { ...state, saveGoal, deleteGoal };
}

/** Which devices the user uses (null = never chosen → onboarding). */
export function useConnections(): AsyncState<Connections | null> & { save: (c: Connections) => Promise<void> } {
  const state = useLiveQuery(getConnections, null, ['settings'], 'connections');
  return { ...state, save: saveConnections };
}

/** Optional profile (height, birth date, sex); EMPTY_PROFILE until filled. */
export function useProfile(): AsyncState<Profile> & { save: (p: Profile) => Promise<void> } {
  const state = useLiveQuery(getProfile, EMPTY_PROFILE, ['settings'], 'profile');
  return { ...state, save: saveProfile };
}

const SUMMARY_DAYS = 45;
/** "Hoje": last weight (with 7-day delta) and today's steps (partial) with the 7-day average. */
export function useDailySummary(): AsyncState<DailySummary | null> {
  return useLiveQuery(
    async () => {
      const from = new Date(Date.now() - SUMMARY_DAYS * DAY_MS);
      const [weight, steps] = await Promise.all([listSamples('weight', from), listSamples('steps', from)]);
      return dailySummary({ weight, steps }, new Date());
    },
    null,
    ['weight', 'steps'],
    'summary',
  );
}

const OBSERVATION_DAYS = 180;
/** Milestones (first weighing, streaks, goal steps) and steps × weight observations. */
export function useInsights(): AsyncState<{ milestones: Milestone[]; observations: Observation[] }> {
  return useLiveQuery(
    async () => {
      const [weight, steps, goals] = await Promise.all([
        listSamples('weight'),
        listSamples('steps', new Date(Date.now() - OBSERVATION_DAYS * DAY_MS)),
        listGoals('weight'),
      ]);
      return { milestones: milestones(weight, goals), observations: stepsWeightObservations(weight, steps) };
    },
    { milestones: [], observations: [] },
    ['weight', 'steps', 'goals'],
    'insights',
  );
}

/** Sample counts per (type, source), newest record date and origin. Reloads after any data change. */
export function useSampleCounts(): AsyncState<SampleCount[]> {
  return useLiveQuery(sampleCounts, [], ['weight', 'steps', 'sync'], 'counts');
}

/** Writes on single samples: delete from the history and the scale capture (open the DB, save a weighing). */
export function useSampleActions() {
  return useMemo(() => ({ deleteSample, openStorage, saveWeighing }), []);
}
