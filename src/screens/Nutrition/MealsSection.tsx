import { Text, View } from 'react-native';
import type { Meal } from '../../domain/nutrition';
import { Card } from '../../ui/components/Layout';
import { colors, space, type } from '../../ui/theme';
import { nutritionStyles as s } from './styles';
import { mealSubtitle, mealTitle, plateLine } from './viewModel';

/** One card per meal: the plate in household measures (lunch, dinner) or a few ideas (breakfast, snacks). */
export function MealsSection({ meals }: { meals: Meal[] }) {
  return (
    <>
      {meals.map(meal => (
        <Card key={meal.kind} style={s.card}>
          <Text accessibilityRole="header" style={type.h3}>
            {mealTitle(meal)}
          </Text>
          <Text style={type.small}>{mealSubtitle(meal)}</Text>
          <MealBody meal={meal} />
        </Card>
      ))}
      <Text style={s.note}>
        Medidas caseiras aproximadas: uma concha cheia de arroz tem cerca de 100 g. Salada e legumes podem ser à
        vontade.
      </Text>
    </>
  );
}

function MealBody({ meal }: { meal: Meal }) {
  if (meal.type === 'ideas')
    return (
      <View style={{ marginTop: space.sm }}>
        <Text style={type.label}>OPÇÕES</Text>
        {meal.ideas.map(idea => (
          <Bullet key={idea} text={idea} />
        ))}
      </View>
    );
  return (
    <View style={{ marginTop: space.sm }}>
      {meal.plate.map(item => (
        <Bullet key={item.food} text={plateLine(item)} />
      ))}
      {meal.alternatives.length ? (
        <Text style={s.note}>{`Para variar a proteína: ${meal.alternatives.join(' ou ')}.`}</Text>
      ) : null}
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
      <Text style={[type.body, { color: colors.primary }]}>•</Text>
      <Text style={[type.body, { flex: 1, color: colors.ink }]}>{text}</Text>
    </View>
  );
}
