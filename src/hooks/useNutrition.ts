// Nutrition hooks: preferences (Ajustes › Nutrição e rotina). Reload by themselves after any write (data/events).
import { getNutritionPrefs, saveNutritionPrefs } from '../data/store';
import { DEFAULT_NUTRITION_PREFS, type NutritionPrefs } from '../domain/nutrition/preferences';
import { useLiveQuery, type AsyncState } from './useLiveQuery';

/** Routine, sports, goal mode, restrictions, schedule and reminder switches; defaults until saved. */
export function useNutritionPrefs(): AsyncState<NutritionPrefs> & { save: (p: NutritionPrefs) => Promise<void> } {
  const state = useLiveQuery(getNutritionPrefs, DEFAULT_NUTRITION_PREFS, ['settings'], 'nutrition');
  return { ...state, save: saveNutritionPrefs };
}
