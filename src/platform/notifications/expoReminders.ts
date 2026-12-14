// Local notifications with expo-notifications. Loaded only outside Expo Go (see remindersSource.ts).
import * as Notifications from 'expo-notifications';
import type { Reminder } from '../../domain/nutrition/schedule';
import type { ReminderPermission, ReminderSource } from './source';

const CHANNEL_ID = 'lembretes';

// Show reminders also while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureChannel() {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Lembretes',
    description: 'Hora de comer e de beber água, nos horários definidos em Ajustes.',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** A tap (not an action button or a dismiss) on one of our meal/water reminders. */
const isReminderTap = (response: Notifications.NotificationResponse | null): boolean => {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return false;
  const kind = response.notification.request.content.data?.kind;
  return kind === 'meal' || kind === 'water';
};

async function permission(): Promise<ReminderPermission> {
  const status = await Notifications.getPermissionsAsync();
  if (status.granted) return 'granted';
  return status.canAskAgain ? 'undetermined' : 'denied';
}

export const expoReminders: ReminderSource = {
  available: true,
  permission,
  async request() {
    await ensureChannel();
    if ((await permission()) === 'granted') return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  },
  async replaceAll(reminders: readonly Reminder[]) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!reminders.length || (await permission()) !== 'granted') return 0;
    await ensureChannel();
    for (const r of reminders)
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, data: { kind: r.kind } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL_ID },
      });
    return reminders.length;
  },
  onOpen(listener) {
    const handle = (response: Notifications.NotificationResponse | null) => {
      if (!isReminderTap(response)) return;
      // The launch tap stays as the "last response" until cleared; clear it so it opens Nutrição only once.
      Notifications.clearLastNotificationResponse();
      listener();
    };
    handle(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    return () => subscription.remove();
  },
};
