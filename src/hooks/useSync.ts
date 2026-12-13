// Sync status (Health Connect, or demo data in Expo Go) and its actions, for any screen.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { isDemo } from '../app/runtime';
import { healthSource } from '../platform/health/healthSource';
import {
  autoSync,
  clearDemoData,
  connectScale,
  connectWatch,
  disconnect,
  getSyncSnapshot,
  openHealthSettings,
  prime,
  requestHealthPermissions,
  runSync,
  subscribeSync,
} from '../sync/syncController';

export type { SyncSnapshot, SyncStatus } from '../sync/syncController';

const ACTIONS = {
  isDemo,
  sourceName: healthSource.name,
  metrics: healthSource.metrics,
  sync: runSync,
  requestPermissions: requestHealthPermissions,
  openSettings: openHealthSettings,
  clearDemoData,
  connectWatch,
  connectScale,
  disconnect,
};

/**
 * Sync status and actions. `auto: true` syncs once per app launch and when the app returns to the
 * foreground after 15 min, only if the watch is connected (in Expo Go: any device, demo data).
 */
export function useSync(options: { auto?: boolean } = {}) {
  const state = useSyncExternalStore(subscribeSync, getSyncSnapshot, getSyncSnapshot);
  const auto = !!options.auto;
  useEffect(() => {
    void prime();
    if (!auto) return;
    void autoSync(false);
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active') void autoSync(true);
    });
    return () => subscription.remove();
  }, [auto]);
  return { ...state, ...ACTIONS };
}
