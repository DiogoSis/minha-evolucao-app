// Device state for the cards: is the metric's device connected, does it have history, is the watch delivering.
import { isDemo } from '../app/runtime';
import { cardVisibility, METRIC_DEVICE, type CardVisibility } from '../domain/devices';
import type { MetricType } from '../domain/types';
import { useConnections, useSampleCounts } from './useData';
import { useSync } from './useSync';

export type Visibility = { visibility: CardVisibility; connected: boolean; hasData: boolean; loading: boolean };

/**
 * Whether a metric's card shows: 'active' (device connected), 'history' (disconnected, data kept) or 'hidden'.
 * While the first reads are in progress a disconnected metric stays hidden, so cards don't flash.
 */
export function useVisibility(metric: MetricType): Visibility {
  const connections = useConnections();
  const counts = useSampleCounts();
  const connected = !!connections.data?.[METRIC_DEVICE[metric]];
  const hasData = counts.data.some(c => c.type === metric && c.count > 0);
  return {
    visibility: cardVisibility(connected, hasData),
    connected,
    hasData,
    loading: connections.loading || counts.loading,
  };
}

export type WatchState = 'ok' | 'unavailable' | 'no_permission' | 'no_data';
/** Whether the watch data can be expected: Health Connect available, permitted and already delivering. */
export function useWatchState(): WatchState {
  const sync = useSync();
  const counts = useSampleCounts();
  if (isDemo) return 'ok';
  if (sync.availability && !sync.availability.available) return 'unavailable';
  if (sync.granted && sync.granted.length === 0) return 'no_permission';
  if (!counts.loading && !counts.data.some(c => c.source === 'health_connect')) return 'no_data';
  return 'ok';
}
