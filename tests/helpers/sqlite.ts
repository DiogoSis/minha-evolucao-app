/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SqlDb, SqlParam } from '../../src/storageCore.ts';

/** expo-sqlite-like async facade over node:sqlite, for testing the pure storage layer. */
export function memoryDb(): SqlDb & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  const args = (params: SqlParam[]) => params as SQLInputValue[];
  return {
    raw,
    async execAsync(source) {
      raw.exec(source);
    },
    async runAsync(source, ...params) {
      return { changes: Number(raw.prepare(source).run(...args(params)).changes) };
    },
    async getAllAsync<T>(source: string, ...params: SqlParam[]) {
      return raw.prepare(source).all(...args(params)) as T[];
    },
    async getFirstAsync<T>(source: string, ...params: SqlParam[]) {
      return (raw.prepare(source).get(...args(params)) ?? null) as T | null;
    },
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
