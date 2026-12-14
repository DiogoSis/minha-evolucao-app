// Keeps the scheduled meal/water notifications in step with the preferences and today's plan.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey } from '../domain/dates';
import { mealKcal, type MealKind } from '../domain/nutrition/meals';
import type { NutritionPrefs } from '../domain/nutrition/preferences';
import { reminderSchedule } from '../domain/nutrition/schedule';
import { remindersSource } from '../platform/notifications/remindersSource';
import { useNutrition } from './useNutrition';

/** Days of one-shot notifications scheduled ahead; the window rolls every time the app opens. */
export const REMINDER_DAYS = 7;

// One rescheduling at a time, so an older one can never finish after a newer one.
let queue: Promise<unknown> = Promise.resolve();
const serial = (task: () => Promise<unknown>) => {
  queue = queue.then(task, task).catch(() => undefined);
};

type Input = { prefs: NutritionPrefs; kcal: Partial<Record<MealKind, number>> | null; waterDone: boolean };

/**
 * Reschedules the next 7 days of reminders whenever something they show changes (switches, times, meals, cup,
 * the day's kcal, today's water goal reached), when the day changes, and every time the app comes back to the
 * foreground. Mount once, inside the main navigator.
 */
export function useReminderSync(): void {
  const [foreground, setForeground] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setForeground(n => n + 1);
    });
    return () => subscription.remove();
  }, []);

  const now = new Date();
  const data = useNutrition(now);
  const plan = data.result.status === 'ok' ? data.result.plan : null;
  const input: Input = {
    prefs: data.prefs,
    kcal: plan ? mealKcal(plan.target, data.prefs.meals) : null,
    waterDone: plan != null && data.log.waterMl >= plan.water.goalMl,
  };
  const inputRef = useRef(input);
  useLayoutEffect(() => {
    inputRef.current = input;
  });

  const { wakeTime, sleepTime, meals, cupMl, remindMeals, remindWater } = data.prefs;
  const key = data.loading
    ? ''
    : JSON.stringify([
        dayKey(now),
        wakeTime,
        sleepTime,
        meals,
        cupMl,
        remindMeals,
        remindWater,
        input.kcal,
        input.waterDone,
        foreground,
      ]);

  useEffect(() => {
    if (!key || !remindersSource.available) return;
    serial(() => {
      const { prefs, kcal, waterDone } = inputRef.current;
      return remindersSource.replaceAll(
        reminderSchedule({ prefs, from: new Date(), days: REMINDER_DAYS, mealKcal: kcal, waterDoneToday: waterDone }),
      );
    });
  }, [key]);
}

/** Runs `onOpen` when a meal/water reminder is tapped (also the tap that launched the app). Mount once. */
export function useReminderOpen(onOpen: () => void): void {
  const onOpenRef = useRef(onOpen);
  useLayoutEffect(() => {
    onOpenRef.current = onOpen;
  });
  useEffect(() => remindersSource.onOpen(() => onOpenRef.current()), []);
}

/** Whether reminders can work here (not in Expo Go) and a way to ask for the notification permission. */
export function useReminderPermission(): { available: boolean; ensure: () => Promise<boolean> } {
  return { available: remindersSource.available, ensure: () => remindersSource.request() };
}
