import { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import { CUP_SIZES, maskTime, MEAL_COUNTS, validateSchedule } from '../../domain/nutrition/preferences';
import { useReminderPermission } from '../../hooks/useReminders';
import { Segmented } from '../../ui/components/Segmented';
import { SwitchRow } from '../../ui/components/SwitchRow';
import { colors, radius, space, touch, type } from '../../ui/theme';
import type { PrefsProps } from './types';
import { mealScheduleText, REMINDERS_UNAVAILABLE, scheduleDraftError, waterScheduleText } from './viewModel';

const field = [type.label, { marginTop: space.lg, marginBottom: space.sm }];

/** Wake/sleep times, meals per day, cup size and the reminder switches. */
export function RemindersSection({ prefs, update }: PrefsProps) {
  const permission = useReminderPermission();
  /** Turning a reminder on asks for the notification permission first; denied keeps it off. */
  const turn = (patch: Partial<typeof prefs>, on: boolean) => {
    if (!on) return update(patch);
    void permission.ensure().then(
      granted => {
        if (granted) update(patch);
        else
          Alert.alert(
            'Notificações bloqueadas',
            'Para receber os lembretes, permita as notificações do Minha evolução nas configurações do Android.',
            [
              { text: 'Agora não', style: 'cancel' },
              { text: 'Abrir configurações', onPress: () => void Linking.openSettings() },
            ],
          );
      },
      () => Alert.alert('Não foi possível ativar os lembretes', 'Tente novamente.'),
    );
  };
  return (
    <>
      <ScheduleInputs prefs={prefs} update={update} />
      <Text style={field}>Refeições por dia</Text>
      <Segmented
        label="Refeições por dia"
        value={prefs.meals}
        onChange={meals => update({ meals })}
        options={MEAL_COUNTS.map(n => ({ value: n, label: String(n) }))}
      />
      <Text style={[type.small, { marginTop: space.sm }]}>{mealScheduleText(prefs)}</Text>

      <Text style={field}>Tamanho do seu copo</Text>
      <Segmented
        label="Tamanho do seu copo"
        value={prefs.cupMl}
        onChange={cupMl => update({ cupMl })}
        options={CUP_SIZES.map(ml => ({ value: ml, label: `${ml} ml` }))}
      />

      <Text style={field}>Lembretes</Text>
      <SwitchRow
        label="Avisar a hora de comer"
        hint="Uma notificação em cada refeição, com as calorias sugeridas."
        value={prefs.remindMeals}
        onChange={remindMeals => turn({ remindMeals }, remindMeals)}
        disabled={!permission.available}
      />
      <SwitchRow
        label="Avisar para beber água"
        hint={`${waterScheduleText(prefs)}. Param no dia em que você bate a meta.`}
        value={prefs.remindWater}
        onChange={remindWater => turn({ remindWater }, remindWater)}
        disabled={!permission.available}
      />
      {permission.available ? null : <Text style={[type.small, { marginTop: space.sm }]}>{REMINDERS_UNAVAILABLE}</Text>}
    </>
  );
}

/** Wake and sleep times typed as HH:MM; saved once both are complete and valid. Follow the props until edited. */
function ScheduleInputs({ prefs, update }: PrefsProps) {
  const [wake, setWake] = useState(prefs.wakeTime);
  const [sleep, setSleep] = useState(prefs.sleepTime);
  const [seen, setSeen] = useState(`${prefs.wakeTime}|${prefs.sleepTime}`);
  const stored = `${prefs.wakeTime}|${prefs.sleepTime}`;
  if (seen !== stored) {
    setSeen(stored);
    setWake(prefs.wakeTime);
    setSleep(prefs.sleepTime);
  }
  const change = (nextWake: string, nextSleep: string) => {
    setWake(nextWake);
    setSleep(nextSleep);
    if (validateSchedule(nextWake, nextSleep) == null && `${nextWake}|${nextSleep}` !== stored)
      update({ wakeTime: nextWake, sleepTime: nextSleep });
  };
  const error = scheduleDraftError(wake, sleep);
  return (
    <>
      <View style={styles.inputs}>
        <TimeInput label="Acordo às" value={wake} onChange={t => change(t, sleep)} />
        <TimeInput label="Durmo às" value={sleep} onChange={t => change(wake, t)} />
      </View>
      <Text accessibilityLiveRegion="polite" style={[type.small, { marginTop: space.xs, minHeight: 20 }]}>
        {error}
      </Text>
    </>
  );
}

function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (t: string) => void }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={field}>{label}</Text>
      <TextInput
        accessibilityLabel={`${label}, horas e minutos`}
        style={styles.input}
        keyboardType="number-pad"
        maxLength={5}
        value={value}
        onChangeText={t => onChange(maskTime(t))}
        placeholder="07:00"
        placeholderTextColor={colors.inkMuted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  inputs: { flexDirection: 'row', gap: space.md },
  input: {
    minHeight: touch.min,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontSize: 17,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
});
