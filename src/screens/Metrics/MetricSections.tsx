// Sections under the chart of a stored metric: IMC of the last weighing, comparisons and goal.
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { classifyBmi, isAdult, missingText } from '../../domain/body';
import { comparePeriods, trendDirection } from '../../domain/comparison';
import type { DailyPoint } from '../../domain/series';
import type { Goal, MetricType, Profile } from '../../domain/types';
import { BmiScale } from '../../ui/components/BmiScale';
import { LinkButton } from '../../ui/components/Button';
import { GoalProgressFor } from '../../ui/components/GoalProgressFor';
import { Card, SectionHeader } from '../../ui/components/Layout';
import { TrendBadge } from '../../ui/components/TrendBadge';
import { formatterFor, METRIC_LABELS } from '../../ui/format';
import { colors, space, type } from '../../ui/theme';
import { metricStyles } from './styles';

export function BmiCard({ last, profile }: { last: DailyPoint; profile: Profile }) {
  const nav = useAppNavigation();
  const bmi = classifyBmi(last.value, profile, new Date(last.date));
  return (
    <Card>
      <Text accessibilityRole="header" style={type.label}>
        IMC · última pesagem
      </Text>
      {bmi && profile.heightCm != null ? (
        <BmiScale value={bmi.value} heightCm={profile.heightCm} adult={isAdult(profile)} />
      ) : (
        <View style={{ marginTop: space.md, alignItems: 'flex-start' }}>
          <Text style={type.body}>{missingText(['height'])}</Text>
          <LinkButton title="Informar altura" onPress={() => openSettings(nav, 'profile')} />
        </View>
      )}
    </Card>
  );
}

/** This week, this month and since the start, each against the previous window (finished days only). */
export function ComparisonsSection({
  metric,
  finished,
  goal,
}: {
  metric: MetricType;
  finished: DailyPoint[];
  goal: Goal | undefined;
}) {
  const fmt = formatterFor(metric);
  const comparisons = useMemo(
    () =>
      [
        ['Esta semana vs. anterior', comparePeriods(finished, 'week'), 'vs. semana anterior'],
        ['Este mês vs. anterior', comparePeriods(finished, 'month'), 'vs. mês anterior'],
        ['Desde o início', comparePeriods(finished, 'all'), 'vs. primeira semana'],
      ] as const,
    [finished],
  );
  return (
    <>
      <SectionHeader title="Comparações" />
      {comparisons.map(([title, c, compare]) => (
        <View key={title} style={metricStyles.row}>
          <Text style={[type.body, { color: colors.ink }]}>{title}</Text>
          {c.delta == null ? (
            <Text style={type.small}>— · Dados insuficientes</Text>
          ) : (
            <>
              <Text style={type.small}>{`Média ${fmt(c.current!)}${metric === 'steps' ? ' por dia' : ''}`}</Text>
              <TrendBadge
                metric={metric}
                delta={c.delta}
                direction={trendDirection(metric, c.delta, goal)}
                compareLabel={compare}
              />
            </>
          )}
        </View>
      ))}
    </>
  );
}

export function GoalSection({ metric, goal }: { metric: MetricType; goal: Goal | undefined }) {
  const nav = useAppNavigation();
  const edit = () => nav.navigate('GoalForm', { metric });
  return (
    <>
      <SectionHeader title="Meta" />
      {goal ? (
        <GoalProgressFor goal={goal} onEdit={edit} />
      ) : (
        <View style={{ alignItems: 'flex-start' }}>
          <LinkButton title={`Definir meta para ${METRIC_LABELS[metric].long.toLowerCase()}`} onPress={edit} />
        </View>
      )}
    </>
  );
}
