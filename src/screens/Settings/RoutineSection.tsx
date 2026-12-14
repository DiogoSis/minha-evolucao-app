import type { ReactNode } from 'react';
import { Text } from 'react-native';
import {
  GOAL_MODE_LABELS,
  GOAL_MODES,
  ROUTINES,
  SESSION_MINUTES,
  SPORT_GROUPS,
  SPORT_LABELS,
  SPORTS,
} from '../../domain/nutrition/preferences';
import { ChipGroup } from '../../ui/components/ChipGroup';
import { Segmented } from '../../ui/components/Segmented';
import { space, type } from '../../ui/theme';
import type { PrefsProps } from './types';
import { GOAL_MODE_HINTS, ROUTINE_SHORT, routineHint, toggleIn, withSports } from './viewModel';

const SESSIONS = [1, 2, 3, 4, 5, 6, 7].map(n => ({ value: n, label: `${n}×` }));
const field = [type.label, { marginTop: space.lg, marginBottom: space.sm }];

/** Daily routine, sports practiced (grouped), sessions per week, session length and goal mode. */
export function RoutineSection({ prefs, update, watchConnected }: PrefsProps & { watchConnected: boolean }) {
  const toggleSport = (sport: (typeof SPORTS)[number]) =>
    update(withSports(prefs, toggleIn(prefs.sports, sport, SPORTS)));
  return (
    <>
      <Text style={field}>Rotina do dia a dia</Text>
      <Segmented
        label="Rotina do dia a dia"
        value={prefs.routine}
        onChange={routine => update({ routine })}
        options={ROUTINES.map(r => ({ value: r, label: ROUTINE_SHORT[r] }))}
      />
      <Text style={[type.small, { marginTop: space.sm }]}>{routineHint(prefs.routine, watchConnected)}</Text>

      <Text style={field}>Esportes e treinos que você pratica</Text>
      {SPORT_GROUPS.map(group => (
        <ChipGroupBlock key={group.title} title={group.title}>
          <ChipGroup
            label={group.title}
            value={prefs.sports}
            onToggle={toggleSport}
            options={group.sports.map(s => ({ value: s, label: SPORT_LABELS[s] }))}
          />
        </ChipGroupBlock>
      ))}
      <TrainingFrequency prefs={prefs} update={update} />

      <Text style={field}>Objetivo</Text>
      <Segmented
        label="Objetivo"
        value={prefs.goalMode}
        onChange={goalMode => update({ goalMode })}
        options={GOAL_MODES.map(m => ({ value: m, label: GOAL_MODE_LABELS[m] }))}
      />
      <Text style={[type.small, { marginTop: space.sm }]}>{GOAL_MODE_HINTS[prefs.goalMode]}</Text>
    </>
  );
}

function ChipGroupBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Text style={[type.small, { marginTop: space.sm, marginBottom: space.xs }]}>{title}</Text>
      {children}
    </>
  );
}

/** Sessions per week and typical length; only once at least one sport is chosen. */
function TrainingFrequency({ prefs, update }: PrefsProps) {
  if (!prefs.sports.length)
    return <Text style={[type.small, { marginTop: space.sm }]}>Não treina? Tudo bem, deixe em branco.</Text>;
  return (
    <>
      <Text style={field}>Treinos por semana</Text>
      <Segmented
        label="Treinos por semana"
        value={prefs.weeklySessions}
        onChange={weeklySessions => update({ weeklySessions })}
        options={SESSIONS}
      />
      <Text style={field}>Duração típica do treino</Text>
      <Segmented
        label="Duração típica do treino"
        value={prefs.defaultMinutes}
        onChange={defaultMinutes => update({ defaultMinutes })}
        options={SESSION_MINUTES.map(m => ({ value: m, label: `${m} min` }))}
      />
      <Text style={[type.small, { marginTop: space.sm }]}>
        Marque na aba Nutrição o que você treinou em cada dia: as calorias e a água daquele dia sobem na hora.
      </Text>
    </>
  );
}
