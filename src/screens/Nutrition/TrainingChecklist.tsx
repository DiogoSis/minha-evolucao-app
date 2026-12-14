import { Text } from 'react-native';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { SESSION_MINUTES, SPORT_LABELS, type ActivityEntry, type NutritionPrefs } from '../../domain/nutrition';
import type { DailyLogActions } from '../../hooks/useNutrition';
import { LinkButton } from '../../ui/components/Button';
import { ChipGroup } from '../../ui/components/ChipGroup';
import { Card } from '../../ui/components/Layout';
import { Segmented } from '../../ui/components/Segmented';
import { space, type } from '../../ui/theme';
import { nutritionStyles as s } from './styles';
import { checklistSports, trainingSummary } from './viewModel';

type Props = {
  prefs: NutritionPrefs;
  today: ActivityEntry[];
  exercise: number;
  actions: DailyLogActions;
  onError: () => void;
};

/** "Treinei hoje": check the sports done today and their duration; calories and water follow right away. */
export function TrainingChecklist({ prefs, today, exercise, actions, onError }: Props) {
  const nav = useAppNavigation();
  const sports = checklistSports(prefs.sports, today);
  const run = (task: Promise<void>) => void task.catch(onError);
  return (
    <Card style={s.card}>
      <Text style={s.title}>TREINEI HOJE</Text>
      <ChipGroup
        label="Treinos de hoje"
        value={today.map(a => a.sport)}
        onToggle={sport => run(actions.toggleSport(sport, prefs.defaultMinutes))}
        options={sports.map(sport => ({ value: sport, label: SPORT_LABELS[sport] }))}
      />
      {today.map(a => (
        <DurationPicker key={a.sport} entry={a} onChange={minutes => run(actions.setMinutes(a.sport, minutes))} />
      ))}
      <Text style={s.note}>{trainingSummary(today, exercise)}</Text>
      {prefs.sports.length ? null : (
        <LinkButton title="Escolher seus esportes em Ajustes" onPress={() => openSettings(nav, 'nutrition')} />
      )}
    </Card>
  );
}

function DurationPicker({ entry, onChange }: { entry: ActivityEntry; onChange: (minutes: number) => void }) {
  const label = `Duração de ${SPORT_LABELS[entry.sport]}`;
  return (
    <>
      <Text style={[type.small, { marginTop: space.md, marginBottom: space.xs }]}>{label}</Text>
      <Segmented
        label={label}
        value={entry.minutes}
        onChange={onChange}
        options={SESSION_MINUTES.map(m => ({ value: m, label: `${m} min` }))}
      />
    </>
  );
}
