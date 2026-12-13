import { isDemo } from '../../app/runtime';
import { useDemoScale } from './useDemoScale';
import type { useBleScale } from './useBleScale';

// Never evaluate the BLE module inside Expo Go: its native module is absent.
// The environment is constant for the lifetime of this application.
export const useScale: typeof useBleScale = isDemo
  ? useDemoScale
  : // eslint-disable-next-line @typescript-eslint/no-require-imports -- conditional on purpose (see above)
    require('./useBleScale').useBleScale;
