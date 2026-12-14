// Nutrition hooks: preferences, the day's log (water, checklist) and the day's plan. Reload by themselves after
// any write (data/events). The plan is computed on read, never stored.
import { addWater, getDailyLog, getNutritionPrefs, saveActivities, saveNutritionPrefs } from '../data/store';
import { dayKey } from '../domain/dates';
import {
  emptyDailyLog,
  setActivityMinutes,
  toggleActivity,
  type ActivityEntry,
  type DailyLog,
} from '../domain/nutrition/activities';
import { nutritionPlan, type PlanResult } from '../domain/nutrition/plan';
import { DEFAULT_NUTRITION_PREFS, type NutritionPrefs, type Sport } from '../domain/nutrition/preferences';
import { EMPTY_PROFILE } from '../domain/types';
import { useDailySummary, useGoals, useProfile } from './useData';
import { useVisibility } from './useDevices';
import { useLiveQuery, type AsyncState } from './useLiveQuery';

/** Routine, sports, goal mode, restrictions, schedule and reminder switches; defaults until saved. */
export function useNutritionPrefs(): AsyncState<NutritionPrefs> & { save: (p: NutritionPrefs) => Promise<void> } {
  const state = useLiveQuery(getNutritionPrefs, DEFAULT_NUTRITION_PREFS, ['settings'], 'nutrition');
  return { ...state, save: saveNutritionPrefs };
}

export type DailyLogActions = {
  /** Adds ml of water (negative undoes, never below 0). */
  addWater: (ml: number) => Promise<void>;
  /** Checks the sport with `minutes`, or unchecks it. */
  toggleSport: (sport: Sport, minutes: number) => Promise<void>;
  setMinutes: (sport: Sport, minutes: number) => Promise<void>;
};

/** What was logged on `day` ('YYYY-MM-DD'): water and the "treinei hoje" checklist, plus the actions. */
export function useDailyLog(day: string): AsyncState<DailyLog> & DailyLogActions {
  const state = useLiveQuery(() => getDailyLog(day), emptyDailyLog(day), ['daily'], `daily|${day}`);
  const current = (): ActivityEntry[] => (state.data.day === day ? state.data.activities : []);
  return {
    ...state,
    addWater: async ml => {
      await addWater(day, ml);
    },
    toggleSport: (sport, minutes) => saveActivities(day, toggleActivity(current(), sport, minutes)),
    setMinutes: (sport, minutes) => saveActivities(day, setActivityMinutes(current(), sport, minutes)),
  };
}

export type NutritionData = {
  result: PlanResult;
  prefs: NutritionPrefs;
  log: DailyLog;
  actions: DailyLogActions;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

/**
 * Today's plan from the last weight, the profile, the watch's 7-day step average (only while the watch is
 * connected), the preferences, today's checklist and the weight goal.
 */
export function useNutrition(now: Date): NutritionData {
  const today = dayKey(now);
  const profile = useProfile();
  const summary = useDailySummary();
  const steps = useVisibility('steps');
  const prefs = useNutritionPrefs();
  const log = useDailyLog(today);
  const goal = useGoals('weight').data[0] ?? null;
  const activities = log.data.day === today ? log.data.activities : [];
  const result = nutritionPlan({
    profile: profile.data,
    kg: summary.data?.weight?.value ?? null,
    stepsAvg: steps.connected ? (summary.data?.steps?.average7d ?? null) : null,
    prefs: prefs.data,
    activities,
    weightGoal: goal,
    now,
  });
  return {
    result,
    prefs: prefs.data,
    log: log.data.day === today ? log.data : emptyDailyLog(today),
    actions: { addWater: log.addWater, toggleSport: log.toggleSport, setMinutes: log.setMinutes },
    // First load only (the initial value is still the default object), so later reloads never flash a skeleton.
    loading:
      (summary.loading && !summary.data) ||
      (profile.loading && profile.data === EMPTY_PROFILE) ||
      (prefs.loading && prefs.data === DEFAULT_NUTRITION_PREFS),
    error: summary.error ?? profile.error ?? prefs.error ?? log.error,
    reload: async () => {
      await Promise.all([summary.reload(), profile.reload(), prefs.reload(), log.reload()]);
    },
  };
}
