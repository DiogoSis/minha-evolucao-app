// Which device feeds each metric and how its card shows. Pure (tested in Node).
import type { DeviceKind, MetricType } from './types.ts';

/** Which device feeds each metric. */
export const METRIC_DEVICE: Record<MetricType, DeviceKind> = { weight: 'scale', steps: 'watch' };

export type CardVisibility = 'active' | 'history' | 'hidden';
/** Connected → active; disconnected with saved data → history (marked "desconectado"); otherwise hidden. */
export const cardVisibility = (connected: boolean, hasData: boolean): CardVisibility =>
  connected ? 'active' : hasData ? 'history' : 'hidden';

/** Whether the watch data can be expected: Health Connect available, permitted and already delivering. */
export type WatchState = 'ok' | 'unavailable' | 'no_permission' | 'no_data';
