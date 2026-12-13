// Lower sections of Evolução: goals, milestones and observations.
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useAppNavigation } from '../../app/navigation';
import type { Milestone, Observation } from '../../domain/insights';
import type { Goal } from '../../domain/types';
import { EmptyState } from '../../ui/components/EmptyState';
import { GoalProgressFor } from '../../ui/components/GoalProgressFor';
import { SectionHeader, Skeleton } from '../../ui/components/Layout';
import { fmtDayMonth } from '../../ui/format';
import { colors, space, type } from '../../ui/theme';

/** Goals other than weight (the weight goal lives in the weight card). */
export function GoalsSection({ goals }: { goals: Goal[] }) {
  const nav = useAppNavigation();
  const others = goals.filter(g => g.type !== 'weight');
  const content = () => {
    if (!goals.length)
      return (
        <EmptyState
          title="Nenhuma meta por enquanto"
          text="Defina uma meta para ver seu progresso e uma previsão de quando você chega lá."
          action={{ title: 'Criar meta', onPress: () => nav.navigate('GoalForm') }}
        />
      );
    if (!others.length) return <Text style={type.small}>Sua meta de peso aparece no cartão acima.</Text>;
    return others.map(goal => (
      <GoalProgressFor key={goal.id} goal={goal} onEdit={() => nav.navigate('GoalForm', { metric: goal.type })} />
    ));
  };
  return (
    <>
      <SectionHeader title="Metas" />
      {content()}
    </>
  );
}

export function MilestonesSection({ milestones }: { milestones: Milestone[] }) {
  if (!milestones.length) return null;
  return (
    <>
      <SectionHeader title="Marcos" />
      <Text style={[type.body, { marginBottom: space.sm }]}>
        Constância é o que faz a diferença. Olha só o que você já conquistou:
      </Text>
      {milestones.map(m => (
        <View key={m.id} accessible style={styles.milestone}>
          <Ionicons
            name={m.kind === 'goal_reached' ? 'trophy-outline' : 'flag-outline'}
            size={18}
            color={colors.inkMuted}
          />
          <Text style={[type.body, { flex: 1, color: colors.ink }]}>
            {m.title}
            <Text style={type.small}>{` · ${fmtDayMonth(m.date)}`}</Text>
          </Text>
        </View>
      ))}
    </>
  );
}

const MAX_OBSERVATIONS = 3;

export function ObservationsSection({ observations, loading }: { observations: Observation[]; loading: boolean }) {
  const content = () => {
    if (loading && !observations.length) return <Skeleton width="90%" height={40} />;
    if (!observations.length)
      return <Text style={type.body}>As observações aparecem depois de 4 semanas com peso e passos registrados.</Text>;
    return observations.slice(0, MAX_OBSERVATIONS).map(o => (
      <Text key={o.id} style={[type.body, styles.observation]}>
        {o.text}
      </Text>
    ));
  };
  return (
    <>
      <SectionHeader title="Observações" />
      {content()}
      <Text style={[type.small, { marginTop: space.md }]}>
        Observações mostram coincidências nos seus dados, não causa e efeito.
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  milestone: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.sm },
  observation: { marginBottom: space.md },
});
