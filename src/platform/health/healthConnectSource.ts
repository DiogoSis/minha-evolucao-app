// Real Health Connect source. Only loaded by `require` from ./healthSource when NOT in Expo Go.
import {
  aggregateGroupByPeriod,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  requestPermission,
  SdkAvailabilityStatus,
  type Permission,
} from 'react-native-health-connect';
import { HealthSourceError, PERMISSION_DENIED_MESSAGE, type Availability, type HealthSource } from './source';
import { stepsDayToSample } from './healthConnectMapping';
import type { HealthSample, MetricType } from '../../domain/types';

type HcType = 'Steps';
const RECORDS: { recordType: HcType; metric: MetricType }[] = [{ recordType: 'Steps', metric: 'steps' }];
const PERMISSIONS: Permission[] = RECORDS.map(({ recordType }) => ({ accessType: 'read', recordType }));

let initialized: Promise<boolean> | undefined;
function ensureInitialized() {
  if (!initialized)
    initialized = initialize().catch(error => {
      initialized = undefined;
      throw error;
    });
  return initialized;
}

async function checkAvailability(): Promise<Availability> {
  try {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE)
      return {
        available: false,
        reason: 'not_installed',
        message:
          'O Health Connect não está disponível neste celular. Instale o app Health Connect pela Play Store e tente de novo.',
      };
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED)
      return {
        available: false,
        reason: 'update_required',
        message: 'Atualize o Health Connect pela Play Store para sincronizar os dados do relógio.',
      };
    if (!(await ensureInitialized()))
      return {
        available: false,
        reason: 'error',
        message: 'Não foi possível iniciar o Health Connect. Feche e abra o app e tente de novo.',
      };
    return { available: true };
  } catch {
    return {
      available: false,
      reason: 'error',
      message: 'Não foi possível acessar o Health Connect. Tente novamente em instantes.',
    };
  }
}

function metricsFrom(granted: readonly { accessType: string; recordType: string }[]): MetricType[] {
  return RECORDS.filter(r => granted.some(g => g.accessType === 'read' && g.recordType === r.recordType)).map(
    r => r.metric,
  );
}

/**
 * Daily step totals (one bucket per local day), deduplicated by Health Connect across phone + watch.
 * The window starts at local midnight of `from`, so the first day is never a partial total.
 */
async function readSteps(from: Date, to: Date): Promise<HealthSample[]> {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (to <= start) return [];
  const buckets = await aggregateGroupByPeriod({
    recordType: 'Steps',
    timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: to.toISOString() },
    timeRangeSlicer: { period: 'DAYS', length: 1 },
  });
  return buckets.map(stepsDayToSample).filter((s): s is HealthSample => s !== null);
}

async function readMetric(metric: MetricType, from: Date, to: Date): Promise<HealthSample[]> {
  return metric === 'steps' ? readSteps(from, to) : [];
}

export const healthConnectSource: HealthSource = {
  id: 'health_connect',
  name: 'Health Connect',
  metrics: RECORDS.map(r => r.metric),
  available: checkAvailability,
  async requestPermissions() {
    const availability = await checkAvailability();
    if (!availability.available) throw new HealthSourceError('unavailable', availability.message);
    const granted = metricsFrom(await requestPermission(PERMISSIONS));
    return { granted, denied: RECORDS.map(r => r.metric).filter(m => !granted.includes(m)) };
  },
  async grantedPermissions() {
    const availability = await checkAvailability();
    if (!availability.available) return [];
    return metricsFrom(await getGrantedPermissions());
  },
  async read(from, to) {
    const availability = await checkAvailability();
    if (!availability.available) throw new HealthSourceError('unavailable', availability.message);
    const granted = metricsFrom(await getGrantedPermissions());
    if (!granted.length) throw new HealthSourceError('permission', PERMISSION_DENIED_MESSAGE);
    const out: HealthSample[] = [];
    for (const metric of granted) {
      try {
        out.push(...(await readMetric(metric, from, to)));
      } catch {
        throw new HealthSourceError(
          'read',
          'Não foi possível ler os dados do Health Connect. Verifique as permissões e tente sincronizar de novo.',
        );
      }
    }
    return out;
  },
  openSettings: () => openHealthConnectSettings(),
};
