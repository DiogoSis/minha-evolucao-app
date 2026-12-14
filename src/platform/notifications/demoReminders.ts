// Expo Go: no notifications (the native module is absent). Everything is a no-op.
import type { ReminderSource } from './source.ts';

export const demoReminders: ReminderSource = {
  available: false,
  permission: async () => 'undetermined',
  request: async () => false,
  replaceAll: async () => 0,
  onOpen: () => () => undefined,
};
