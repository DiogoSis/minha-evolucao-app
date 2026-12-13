// Status line of the Health Connect sync. Pure (tested in Node).
import { fmtDate, num } from './format.ts';

type SyncLine = {
  status: 'idle' | 'syncing' | 'success' | 'error';
  error: string | null;
  lastSyncedAt: string | null;
  imported: number | null;
};

const SYNC_ERROR = 'Não foi possível sincronizar. Tente novamente.';

/**
 * Text for the sync status. While syncing or after an error both screens say the same; otherwise
 * 'last' (Hoje) shows when it last synced and 'result' (Ajustes) what the last sync brought.
 */
export function syncStatusText(sync: SyncLine, idle: 'last' | 'result', now: Date = new Date()): string {
  if (sync.status === 'syncing') return 'Sincronizando com o Health Connect…';
  if (sync.status === 'error') return sync.error ?? SYNC_ERROR;
  if (idle === 'last')
    return sync.lastSyncedAt
      ? `Última sincronização: ${fmtDate(sync.lastSyncedAt, now)}`
      : 'Ainda não sincronizado com o Health Connect.';
  if (sync.status !== 'success' || sync.imported == null) return '';
  return sync.imported
    ? `Tudo em dia: ${num(sync.imported)} registros novos ou atualizados.`
    : 'Tudo em dia. Nada novo desde a última vez.';
}
