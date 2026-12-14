import { isDemo } from '../../app/runtime';
import { demoReminders } from './demoReminders';
import type { ReminderSource } from './source';

// Never evaluate expo-notifications inside Expo Go: local reminders need the installed app.
// The environment is constant for the lifetime of this application.
export const remindersSource: ReminderSource = isDemo
  ? demoReminders
  : // eslint-disable-next-line @typescript-eslint/no-require-imports -- conditional on purpose (see above)
    require('./expoReminders').expoReminders;
