import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { LinkButton } from '../../ui/components/Button';
import { Card } from '../../ui/components/Layout';
import { colors, type } from '../../ui/theme';
import { nutritionStyles as s } from './styles';
import type { UpcomingRow } from './viewModel';

/** Next meal and water times of today, and whether the reminders are on. */
export function UpcomingCard({ rows, status }: { rows: UpcomingRow[]; status: string }) {
  const nav = useAppNavigation();
  return (
    <Card style={s.card}>
      <Text style={s.title}>PRÓXIMOS HORÁRIOS</Text>
      {rows.length ? null : <Text style={type.body}>Por hoje é só. Amanhã a rotina recomeça.</Text>}
      {rows.map(r => (
        <View key={r.id} style={s.row} accessible accessibilityLabel={`${r.time}, ${r.text}`}>
          <Ionicons
            name={r.kind === 'water' ? 'water-outline' : 'restaurant-outline'}
            size={18}
            color={colors.inkSecondary}
          />
          <Text style={[type.h3, { fontVariant: ['tabular-nums'] }]}>{r.time}</Text>
          <Text style={[type.body, { flex: 1 }]}>{r.text}</Text>
        </View>
      ))}
      <Text style={s.note}>{status}</Text>
      <View style={{ alignItems: 'flex-start' }}>
        <LinkButton title="Horários e lembretes em Ajustes" onPress={() => openSettings(nav, 'nutrition')} />
      </View>
    </Card>
  );
}
