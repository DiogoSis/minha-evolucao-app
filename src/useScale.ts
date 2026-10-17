import { isDemo } from './runtime';
import { useDemoScale } from './useDemoScale';
import type { useBleScale } from './useBleScale';

// Never evaluate the BLE module inside Expo Go: its native module is absent.
// The environment is constant for the lifetime of this application.
export const useScale: typeof useBleScale = isDemo
  ? useDemoScale
  : require('./useBleScale').useBleScale;
