import { Text, View } from 'react-native';
import { NUTRITION_DISCLAIMER, type NutritionPlan, type NutritionPrefs } from '../../domain/nutrition';
import { Card } from '../../ui/components/Layout';
import { num } from '../../ui/format';
import { maxScale, space, type } from '../../ui/theme';
import { nutritionStyles as s } from './styles';
import { adjustmentText, bmiText, expenditureText, planNotices, targetText } from './viewModel';

/** The day's calorie target, how it was computed, where it leads, safety notices and the disclaimer. */
export function CaloriesCard({ plan, prefs }: { plan: NutritionPlan; prefs: NutritionPrefs }) {
  const target = targetText(plan);
  return (
    <Card>
      <Text style={s.title}>CALORIAS PARA HOJE</Text>
      <View
        accessible
        accessibilityLabel={`${num(plan.target)} quilocalorias para hoje. ${adjustmentText(plan)}.`}
        style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}
      >
        <Text style={type.hero} maxFontSizeMultiplier={maxScale.hero}>
          {num(plan.target)}
        </Text>
        <Text style={type.h3}>kcal</Text>
      </View>
      <Text style={[type.h3, { marginTop: space.xs }]}>{adjustmentText(plan)}</Text>
      <Text style={s.line}>{expenditureText(plan)}</Text>
      <Text style={s.line}>{bmiText(plan)}</Text>
      {target ? <Text style={s.line}>{target}</Text> : null}
      {planNotices(plan, prefs).map(notice => (
        <Text key={notice} style={s.note}>
          {notice}
        </Text>
      ))}
      <Text style={s.note}>{NUTRITION_DISCLAIMER}</Text>
    </Card>
  );
}
