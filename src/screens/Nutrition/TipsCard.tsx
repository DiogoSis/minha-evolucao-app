import { Text, View } from 'react-native';
import { Card } from '../../ui/components/Layout';
import { colors, space, type } from '../../ui/theme';
import { nutritionStyles as s } from './styles';

/** "Prefira" and "Evite" lists, already filtered by the restrictions, allergies and today's direction. */
export function TipsCard({ tips }: { tips: { avoid: string[]; prefer: string[] } }) {
  return (
    <Card style={s.card}>
      <List title="PREFIRA" items={tips.prefer} />
      <View style={{ height: space.lg }} />
      <List title="EVITE" items={tips.avoid} />
      <Text style={s.note}>Baseado no Guia Alimentar para a População Brasileira.</Text>
    </Card>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <View>
      <Text style={s.title}>{title}</Text>
      {items.map(item => (
        <Text key={item} style={[type.body, { color: colors.ink, marginTop: space.xs }]}>
          {`• ${item}`}
        </Text>
      ))}
    </View>
  );
}
