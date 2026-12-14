/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const realRequire = createRequire(import.meta.url);
/** Import specifiers (as written in src/platform/notifications/remindersSource.ts) → source file. */
const files: Record<string, string> = {
  '../../app/runtime': '../src/app/runtime.ts',
  './remindersSource': '../src/platform/notifications/remindersSource.ts',
  './demoReminders': '../src/platform/notifications/demoReminders.ts',
};

function load(environment: string) {
  const modules = new Map<string, { exports: Record<string, unknown> }>();
  let nativeLoads = 0;
  const real = { available: true };
  const loadModule = (id: string): unknown => {
    if (id === 'expo-constants')
      return {
        __esModule: true,
        default: { executionEnvironment: environment },
        ExecutionEnvironment: { StoreClient: 'storeClient' },
      };
    if (id === './expoReminders' || id === 'expo-notifications') {
      nativeLoads++;
      if (environment === 'storeClient') throw new Error('expo-notifications must not load in Expo Go');
      return { expoReminders: real };
    }
    if (!(id in files)) return realRequire(id);
    if (modules.has(id)) return modules.get(id)!.exports;
    const source = readFileSync(new URL(files[id], import.meta.url), 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    });
    const module = { exports: {} };
    modules.set(id, module);
    runInNewContext(outputText, { require: loadModule, module, exports: module.exports });
    return module.exports;
  };
  const { remindersSource } = loadModule('./remindersSource') as {
    remindersSource: { available: boolean; replaceAll: (r: unknown[]) => Promise<number> };
  };
  return { source: remindersSource, nativeLoads };
}

test('Expo Go uses the no-op reminders without evaluating expo-notifications', async () => {
  const { source, nativeLoads } = load('storeClient');
  assert.equal(nativeLoads, 0);
  assert.equal(source.available, false);
  assert.equal(await source.replaceAll([{}]), 0);
  const unsubscribe = (source as unknown as { onOpen: (l: () => void) => () => void }).onOpen(() => {
    throw new Error('never called in Expo Go');
  });
  unsubscribe();
});
test('development builds load the expo-notifications reminders', () => {
  const { source, nativeLoads } = load('bare');
  assert.deepEqual([source.available, nativeLoads], [true, 1]);
});
