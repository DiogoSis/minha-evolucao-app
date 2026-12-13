/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const realRequire = createRequire(import.meta.url);
/** Import specifiers (as written in src/platform/health/healthSource.ts) → source file. */
const files: Record<string, string> = {
  '../../app/runtime': '../src/app/runtime.ts',
  './healthSource': '../src/platform/health/healthSource.ts',
};

function load(environment: string) {
  const modules = new Map<string, { exports: Record<string, unknown> }>();
  let nativeLoads = 0;
  const demo = { id: 'demo' },
    real = { id: 'health_connect' };
  const loadModule = (id: string): unknown => {
    if (id === 'expo-constants')
      return {
        __esModule: true,
        default: { executionEnvironment: environment },
        ExecutionEnvironment: { StoreClient: 'storeClient' },
      };
    if (id === './demoHealthSource') return { demoHealthSource: demo };
    if (id === './healthConnectSource' || id === 'react-native-health-connect') {
      nativeLoads++;
      if (environment === 'storeClient') throw new Error('Health Connect native module is unavailable in Expo Go');
      return { healthConnectSource: real };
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
  const { healthSource } = loadModule('./healthSource') as { healthSource: { id: string } };
  return { source: healthSource.id, nativeLoads };
}

test('Expo Go uses the demo health source without evaluating Health Connect', () => {
  assert.deepEqual(load('storeClient'), { source: 'demo', nativeLoads: 0 });
});
test('development builds load the Health Connect source', () => {
  assert.deepEqual(load('bare'), { source: 'health_connect', nativeLoads: 1 });
});
