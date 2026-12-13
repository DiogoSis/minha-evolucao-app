// App-wide Health Connect sync state: one sync at a time, permissions, device connections and auto-sync.
// Module state on purpose (shared by every screen); React reads it through hooks/useSync.
import { isDemo } from '../app/runtime';
import {
  clearDemoData,
  getConnections,
  getSyncState,
  resetSyncState,
  saveConnections,
  saveSamples,
  setSyncState,
} from '../data/store';
import { METRIC_DEVICE } from '../domain/devices';
import { NO_CONNECTIONS, type Connections, type DeviceKind, type HealthSample, type MetricType } from '../domain/types';
import { healthSource } from '../platform/health/healthSource';
import {
  isHealthSourceError,
  PERMISSION_DENIED_MESSAGE,
  type Availability,
  type PermissionResult,
} from '../platform/health/source';
import { syncHealth, type SyncResult } from './syncHealth';

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';
export type SyncSnapshot = {
  status: SyncStatus;
  lastSyncedAt: string | null;
  imported: number | null;
  error: string | null;
  availability: Availability | null;
  granted: MetricType[] | null;
};

/** Re-sync when the app comes back to the foreground and the last sync is older than this. */
export const RESYNC_AFTER_MS = 15 * 60_000;
const NOT_CONNECTED_MESSAGE = 'Conecte o relógio em Ajustes › Conexões para sincronizar os passos.';
const PERMISSION_ERROR_MESSAGE = 'Não foi possível abrir as permissões do Health Connect. Tente de novo.';

// ---- Observable snapshot ---------------------------------------------------

let snapshot: SyncSnapshot = {
  status: 'idle',
  lastSyncedAt: null,
  imported: null,
  error: null,
  availability: null,
  granted: null,
};
const listeners = new Set<() => void>();

function update(patch: Partial<SyncSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach(listener => listener());
}

export const getSyncSnapshot = () => snapshot;
export function subscribeSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ---- Internal state ----------------------------------------------------------

let running: Promise<SyncResult> | null = null;
/** Availability, permissions and the cursor were read once (retried after a failure). */
let primed = false;
/** The once-per-launch automatic sync already ran. */
let autoSynced = false;

/** Reads availability, granted permissions and the last sync time once. */
export async function prime(): Promise<void> {
  if (primed) return;
  primed = true;
  try {
    const [lastSyncedAt, availability] = await Promise.all([getSyncState(healthSource.id), healthSource.available()]);
    const granted = availability.available ? await healthSource.grantedPermissions() : [];
    update({ lastSyncedAt, availability, granted });
  } catch {
    primed = false;
  }
}

const isConnected = (connections: Connections | null, metric: MetricType) => !!connections?.[METRIC_DEVICE[metric]];

/** Watch connected (demo: any device, since the demo source also provides weight). */
const wantsSync = (c: Connections | null) => !!c && (isDemo ? c.scale || c.watch : c.watch);

const isStale = () => !snapshot.lastSyncedAt || Date.now() - Date.parse(snapshot.lastSyncedAt) > RESYNC_AFTER_MS;

/** One sync, keeping only samples of devices the user connected (matters for demo weight). */
async function syncConnected(): Promise<SyncResult> {
  const connections = await getConnections().catch(() => null);
  if (!healthSource.metrics.some(m => isConnected(connections, m)))
    return { imported: 0, error: NOT_CONNECTED_MESSAGE };
  const keep = (s: HealthSample) => isConnected(connections, s.type);
  return syncHealth(healthSource, {
    getSyncState,
    setSyncState,
    saveSamples: samples => saveSamples(samples.filter(keep)),
  });
}

// ---- Actions -------------------------------------------------------------

/** Runs one incremental sync (shared; concurrent calls get the same promise). Never throws. */
export function runSync(): Promise<SyncResult> {
  if (running) return running;
  update({ status: 'syncing', error: null });
  running = syncConnected()
    .then(result => {
      update(
        result.error
          ? { status: 'error', error: result.error, imported: 0 }
          : { status: 'success', imported: result.imported, lastSyncedAt: result.syncedAt ?? snapshot.lastSyncedAt },
      );
      return result;
    })
    .finally(() => {
      running = null;
    });
  return running;
}

/** Asks for Health Connect read permissions; on success, syncs right away. */
export async function requestHealthPermissions(): Promise<PermissionResult & { error?: string }> {
  try {
    const result = await healthSource.requestPermissions();
    const granted = result.granted.length > 0;
    update({ granted: result.granted, error: granted ? null : PERMISSION_DENIED_MESSAGE });
    if (granted) void runSync();
    return granted ? result : { ...result, error: PERMISSION_DENIED_MESSAGE };
  } catch (error) {
    const message = isHealthSourceError(error) ? error.message : PERMISSION_ERROR_MESSAGE;
    update({ error: message });
    return { granted: [], denied: [...healthSource.metrics], error: message };
  }
}

async function setConnection(kind: DeviceKind, on: boolean): Promise<void> {
  const current = (await getConnections()) ?? NO_CONNECTIONS;
  await saveConnections({ ...current, [kind]: on });
}

/** Demo: re-read the whole window so data of a newly connected device is backfilled. */
async function resyncDemo(): Promise<void> {
  if (running) await running;
  await resetSyncState('demo');
  update({ lastSyncedAt: null });
  await runSync();
}

/** Marks the watch as connected, then asks for Health Connect permissions (syncs once granted). */
export async function connectWatch(): Promise<void> {
  await setConnection('watch', true);
  if (isDemo) return resyncDemo();
  await prime();
  const granted = snapshot.availability?.available ? await healthSource.grantedPermissions().catch(() => []) : [];
  if (!granted.length) {
    await requestHealthPermissions();
    return;
  }
  update({ granted });
  void runSync();
}

/** Marks the scale as connected (BLE pairing happens on the weigh screen). */
export async function connectScale(): Promise<void> {
  await setConnection('scale', true);
  if (isDemo) await resyncDemo();
}

/** Stops capture/sync for a device. Its data and the sync cursor stay. */
export function disconnect(kind: DeviceKind): Promise<void> {
  return setConnection(kind, false);
}

/** Auto-sync: once per launch, and again on return to the app when stale. Only with the watch connected. */
export async function autoSync(onResume: boolean): Promise<void> {
  await prime();
  if (onResume && snapshot.availability?.available) {
    try {
      update({ granted: await healthSource.grantedPermissions() });
    } catch {
      /* keep previous */
    }
  }
  if (onResume ? !isStale() : autoSynced) return;
  if (!snapshot.availability?.available || !snapshot.granted?.length) return;
  if (!wantsSync(await getConnections().catch(() => null))) return;
  autoSynced = true;
  void runSync();
}

export { clearDemoData };
export const openHealthSettings = () => healthSource.openSettings();
