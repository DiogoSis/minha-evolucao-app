import { Text, View } from 'react-native';
import type { NutritionPlan } from '../../domain/nutrition';
import { Card } from '../../ui/components/Layout';
import { colors, radius, space, type } from '../../ui/theme';
import { nutritionStyles as s } from './styles';
import { macroRows, type MacroRow } from './viewModel';

/** Neutral tones (no red/green): the bar only shows each macro's share of the day's kcal. */
const TONE: Record<MacroRow['key'], string> = {
  protein: colors.primary,
  carbs: colors.inkMuted,
  fat: colors.divider,
};

/** Protein, carbohydrate and fat in grams, with a stacked bar of their share of the kcal. */
export function MacrosCard({ plan }: { plan: NutritionPlan }) {
  const rows = macroRows(plan);
  return (
    <Card style={s.card}>
      <Text style={s.title}>MACRONUTRIENTES DO DIA</Text>
      <View importantForAccessibility="no-hide-descendants" style={[s.track, { flexDirection: 'row', height: 14 }]}>
        {rows.map(r => (
          <View key={r.key} style={{ flex: r.share, backgroundColor: TONE[r.key] }} />
        ))}
      </View>
      {rows.map(r => (
        <View key={r.key} style={s.row} accessible accessibilityLabel={`${r.label}: ${r.grams}`}>
          <View style={{ width: 12, height: 12, borderRadius: radius.sm, backgroundColor: TONE[r.key] }} />
          <Text style={[type.body, { flex: 1, color: colors.ink }]}>{r.label}</Text>
          <Text style={[type.h3, { fontVariant: ['tabular-nums'] }]}>{r.grams}</Text>
        </View>
      ))}
      <Text style={[s.note, { marginTop: space.sm }]}>
        Proteína primeiro: ela preserva a massa muscular. A gordura tem um mínimo diário e o carboidrato completa o
        resto.
      </Text>
    </Card>
  );
}
