/** Shared by the Ajustes sections: one action at a time (see useBusy). */
export type BusyKey = 'profile' | 'scale' | 'watch' | 'backup' | 'weight' | 'steps';
export type Busy = {
  busy: BusyKey | null;
  run: (key: BusyKey, task: () => Promise<void>, onError: (error: unknown) => void) => Promise<void>;
};
