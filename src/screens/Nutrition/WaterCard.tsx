import { Text, View } from 'react-native';
import { Button, LinkButton } from '../../ui/components/Button';
import { Card } from '../../ui/components/Layout';
import { num } from '../../ui/format';
import { space, type } from '../../ui/theme';
import { nutritionStyles as s } from './styles';
import { waterView } from './viewModel';

type Props = { drankMl: number; goalMl: number; cupMl: number; onAdd: (ml: number) => void };

/** Today's water against the goal (35 ml/kg + training), with "+ copo" and "desfazer". */
export function WaterCard({ drankMl, goalMl, cupMl, onAdd }: Props) {
  const view = waterView(drankMl, goalMl, cupMl);
  return (
    <Card style={s.card}>
      <Text style={s.title}>ÁGUA HOJE</Text>
      <Text accessibilityLiveRegion="polite" style={type.value}>
        {view.text}
      </Text>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(view.progress * 100) }}
        style={[s.track, { marginTop: space.md }]}
      >
        <View style={[s.fill, { width: `${view.progress * 100}%` }]} />
      </View>
      <Text style={s.note}>{view.cups}</Text>
      <Button title={`Bebi um copo (${num(cupMl)} ml)`} icon="water-outline" onPress={() => onAdd(cupMl)} />
      {drankMl > 0 ? (
        <View style={{ alignItems: 'flex-start' }}>
          <LinkButton title="Desfazer um copo" onPress={() => onAdd(-cupMl)} />
        </View>
      ) : null}
      <Text style={s.note}>Meta: 35 ml por kg, mais 500 ml por hora de treino marcada hoje.</Text>
    </Card>
  );
}
