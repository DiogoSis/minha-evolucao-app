// Local reminders (meal and water notifications). Pure contract: no Expo imports.
import type { Reminder } from '../../domain/nutrition/schedule.ts';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export interface ReminderSource {
  /** False in Expo Go: notifications only work in the installed app. */
  readonly available: boolean;
  permission(): Promise<ReminderPermission>;
  /** Asks the system (Android 13+ shows the dialog once). Resolves true when allowed. */
  request(): Promise<boolean>;
  /**
   * Cancels everything this app scheduled and schedules `reminders` instead (local, one-shot, by date).
   * Without permission it only cancels. Returns how many were scheduled.
   */
  replaceAll(reminders: readonly Reminder[]): Promise<number>;
  /**
   * Calls `listener` when the person taps one of these reminders, including the tap that launched the app
   * (handled once). Returns the unsubscribe function.
   */
  onOpen(listener: () => void): () => void;
}
