// Minimal SQL interface shared by expo-sqlite (app) and node:sqlite (tests). Pure: no Expo imports.

export type SqlParam = string | number | null;

/** The subset of expo-sqlite's SQLiteDatabase used here (also implemented by tests/helpers/sqlite.ts). */
export interface SqlDb {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqlParam[]): Promise<{ changes: number }>;
  getAllAsync<T>(source: string, ...params: SqlParam[]): Promise<T[]>;
  getFirstAsync<T>(source: string, ...params: SqlParam[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

/** Canonical UTC ISO string so lexical order in SQLite equals chronological order. */
export function toIso(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Data inválida: ${String(value)}`);
  return date.toISOString();
}
