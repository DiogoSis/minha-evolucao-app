/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const realRequire = createRequire(import.meta.url);
/** Import specifiers (as written in src/platform/scale/useScale.ts) → source file. */
const files: Record<string, string> = {
  '../../app/runtime': '../src/app/runtime.ts',
  './useScale': '../src/platform/scale/useScale.ts',
};
function load(environment: string) {
  const modules = new Map<string, { exports: Record<string, unknown> }>();
  let bluetoothLoads = 0;
  const demoHook = () => 'demo';
  const bluetoothHook = () => 'bluetooth';
  const loadModule = (id: string): unknown => {
    if (id === 'expo-constants')
      return {
        __esModule: true,
        default: { executionEnvironment: environment },
        ExecutionEnvironment: { StoreClient: 'storeClient' },
      };
    if (id === './useDemoScale') return { useDemoScale: demoHook };
    if (id === './useBleScale') {
      bluetoothLoads++;
      if (environment === 'storeClient') throw new Error('BLE native module is unavailable in Expo Go');
      return { useBleScale: bluetoothHook };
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
  const result = loadModule('./useScale') as { useScale: () => string };
  return { result: result.useScale(), bluetoothLoads };
}
test('Expo Go starts the demo without evaluating unavailable native BLE code', () => {
  assert.deepEqual(load('storeClient'), { result: 'demo', bluetoothLoads: 0 });
});
test('native development builds retain the Bluetooth hook', () => {
  assert.deepEqual(load('bare'), { result: 'bluetooth', bluetoothLoads: 1 });
});
