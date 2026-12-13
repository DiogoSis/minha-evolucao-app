import { isDemo } from '../../app/runtime';
import { demoHealthSource } from './demoHealthSource';
import type { HealthSource } from './source';

// Never evaluate react-native-health-connect inside Expo Go: its native module is absent.
// The environment is constant for the lifetime of this application.
export const healthSource: HealthSource = isDemo
  ? demoHealthSource
  : // eslint-disable-next-line @typescript-eslint/no-require-imports -- conditional on purpose (see above)
    require('./healthConnectSource').healthConnectSource;
