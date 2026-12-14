import { Text } from 'react-native';
import {
  ALLERGIES,
  ALLERGY_LABELS,
  CONDITION_LABELS,
  CONDITIONS,
  RESTRICTION_LABELS,
  RESTRICTIONS,
} from '../../domain/nutrition/preferences';
import { ChipGroup } from '../../ui/components/ChipGroup';
import { space, type } from '../../ui/theme';
import type { PrefsProps } from './types';
import { conditionNotice, toggleIn } from './viewModel';

const field = [type.label, { marginTop: space.lg, marginBottom: space.sm }];

/** Dietary restrictions, allergies and health conditions (they filter foods and can lock the plan). */
export function FoodSection({ prefs, update }: PrefsProps) {
  const notice = conditionNotice(prefs.conditions);
  return (
    <>
      <Text style={field}>Restrições alimentares</Text>
      <ChipGroup
        label="Restrições alimentares"
        value={prefs.restrictions}
        onToggle={r => update({ restrictions: toggleIn(prefs.restrictions, r, RESTRICTIONS) })}
        options={RESTRICTIONS.map(r => ({ value: r, label: RESTRICTION_LABELS[r] }))}
      />

      <Text style={field}>Alergias</Text>
      <ChipGroup
        label="Alergias"
        value={prefs.allergies}
        onToggle={a => update({ allergies: toggleIn(prefs.allergies, a, ALLERGIES) })}
        options={ALLERGIES.map(a => ({ value: a, label: ALLERGY_LABELS[a] }))}
      />
      <Text style={[type.small, { marginTop: space.sm }]}>
        As sugestões deixam de fora esses alimentos. Confira sempre os rótulos: o app não substitui o cuidado com
        alergias.
      </Text>

      <Text style={field}>Condições de saúde</Text>
      <ChipGroup
        label="Condições de saúde"
        value={prefs.conditions}
        onToggle={c => update({ conditions: toggleIn(prefs.conditions, c, CONDITIONS) })}
        options={CONDITIONS.map(c => ({ value: c, label: CONDITION_LABELS[c] }))}
      />
      {notice ? <Text style={[type.small, { marginTop: space.sm }]}>{notice}</Text> : null}
    </>
  );
}
