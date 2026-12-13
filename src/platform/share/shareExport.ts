import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getConnections, getProfile, listAllSamples, listGoals, listSamples, listSyncStates } from '../../data/store';
import type { MetricType } from '../../domain/types';
import { backupFileName, backupToJson, buildBackup, csvFileName, samplesToCsv } from '../../domain/export';

async function share(name: string, content: string, mimeType: string, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error('O compartilhamento de arquivos não está disponível neste aparelho.');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}

/** Writes a CSV (UTF-8 with BOM, so spreadsheets read the accents) and opens the share sheet. Omit `type` for all metrics. */
export async function shareCsv(type?: MetricType): Promise<void> {
  const [samples, profile] = await Promise.all([type ? listSamples(type) : listAllSamples(), getProfile()]);
  await share(csvFileName(type ?? 'todas'), '﻿' + samplesToCsv(samples, profile), 'text/csv', 'Exportar dados (CSV)');
}

/** Full JSON backup: samples (with raw scale data), goals, sync cursors, connections and profile. */
export async function shareBackup(): Promise<void> {
  const [samples, goals, syncState, connections, profile] = await Promise.all([
    listAllSamples(),
    listGoals(),
    listSyncStates(),
    getConnections(),
    getProfile(),
  ]);
  await share(
    backupFileName(),
    backupToJson(buildBackup({ samples, goals, syncState, connections, profile })),
    'application/json',
    'Salvar backup',
  );
}
