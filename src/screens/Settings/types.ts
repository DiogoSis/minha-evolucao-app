import type { NutritionPrefs } from '../../domain/nutrition/preferences';

/** Shared by the Ajustes sections: one action at a time (see useBusy). */
export type BusyKey = 'profile' | 'scale' | 'watch' | 'backup' | 'weight' | 'steps';
export type Busy = {
  busy: BusyKey | null;
  run: (key: BusyKey, task: () => Promise<void>, onError: (error: unknown) => void) => Promise<void>;
};

/** Props of the Nutrição e rotina subsections: current preferences and a patch that saves right away. */
export type PrefsProps = { prefs: NutritionPrefs; update: (patch: Partial<NutritionPrefs>) => void };
