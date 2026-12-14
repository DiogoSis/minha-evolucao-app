import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useVisibility } from '../../hooks/useDevices';
import { useNutritionPrefs } from '../../hooks/useNutrition';
import type { NutritionPrefs } from '../../domain/nutrition/preferences';
import { space, type } from '../../ui/theme';
import { FoodSection } from './FoodSection';
import { RemindersSection } from './RemindersSection';
import { RoutineSection } from './RoutineSection';
import { settingsStyles } from './StatusBlock';

/**
 * Routine, training, goal, food restrictions and reminders. Every change saves right away; the local copy
 * follows the stored preferences only while no save is in flight, so quick taps never jump back.
 */
export function NutritionSection() {
  const stored = useNutritionPrefs();
  const steps = useVisibility('steps');
  const [prefs, setPrefs] = useState<NutritionPrefs>(stored.data);
  const [seen, setSeen] = useState(stored.data);
  const [pending, setPending] = useState(0);
  if (seen !== stored.data) {
    setSeen(stored.data);
    if (!pending) setPrefs(stored.data);
  }

  const update = (patch: Partial<NutritionPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    setPending(n => n + 1);
    stored
      .save(next)
      .catch(() => Alert.alert('Não foi possível salvar', 'Tente novamente.'))
      .finally(() => setPending(n => n - 1));
  };

  return (
    <>
      <Text style={type.body}>
        Com estas respostas a aba Nutrição ajusta as calorias, o prato e os lembretes. Tudo é salvo na hora e fica neste
        celular.
      </Text>
      <RoutineSection prefs={prefs} update={update} watchConnected={steps.connected} />
      <View style={settingsStyles.divider} />
      <FoodSection prefs={prefs} update={update} />
      <View style={settingsStyles.divider} />
      <RemindersSection prefs={prefs} update={update} />
      <Text accessibilityLiveRegion="polite" style={[type.small, { marginTop: space.sm, minHeight: 20 }]}>
        {pending ? 'Salvando…' : ''}
      </Text>
    </>
  );
}
