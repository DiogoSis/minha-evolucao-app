import { Text } from 'react-native';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { usePeriod } from '../../app/PeriodContext';
import { healthyWeightRange } from '../../domain/body';
import { trendDirection } from '../../domain/comparison';
import type { Goal, Profile } from '../../domain/types';
import type { Visibility } from '../../hooks/useDevices';
import type { MetricData } from '../../hooks/useMetricData';
import { BmiLine } from '../../ui/components/BmiLine';
import { GoalProgressFor } from '../../ui/components/GoalProgressFor';
import { LineChart, toChart } from '../../ui/components/LineChart';
import { MetricCard } from '../../ui/components/MetricCard';
import { formatterFor, fmtWeight, historyText, lineSummary, periodPhrase, valueParts } from '../../ui/format';
import { space, type } from '../../ui/theme';

type Props = { weight: MetricData; visibility: Visibility; profile: Profile; goal: Goal | undefined };

/** 7-day average weight of the period: chart, BMI line, healthy range and the weight goal. */
export function WeightHeroCard({ weight, visibility, profile, goal }: Props) {
  const nav = useAppNavigation();
  const { period } = usePeriod();
  const avgLast = weight.average7d.at(-1)?.value;
  const range = profile.heightCm != null ? healthyWeightRange(profile.heightCm) : null;
  return (
    <MetricCard
      variant="hero"
      metric="weight"
      title="PESO"
      value={avgLast != null ? valueParts('weight', avgLast).value : null}
      unit="kg"
      caption="Média de 7 dias"
      state={weight.loading && avgLast == null ? 'loading' : avgLast == null ? 'empty' : 'ok'}
      emptyText={`Nenhuma pesagem ${periodPhrase(period)}.${visibility.connected ? ' Que tal subir na balança hoje?' : ''}`}
      trend={{
        metric: 'weight',
        delta: weight.change,
        direction: trendDirection('weight', weight.change, goal),
        compareLabel: 'no período',
      }}
      footnote={visibility.connected ? undefined : historyText('scale')}
      onPress={() => nav.navigate('Metrics', { metric: 'weight' })}
    >
      {weight.average7d.length > 1 ? (
        <LineChart
          metric="weight"
          height={140}
          points={toChart(weight.points)}
          movingAvg={toChart(weight.average7d)}
          goal={goal?.target}
          formatValue={formatterFor('weight')}
          summary={lineSummary('weight', period, weight.average7d[0].value, avgLast!, {
            averaged: true,
            goal: goal?.target,
          })}
        />
      ) : null}
      {avgLast != null ? (
        <BmiLine
          kg={avgLast}
          profile={profile}
          prefix="IMC (média de 7 dias)"
          onOpenProfile={() => openSettings(nav, 'profile')}
        />
      ) : null}
      {avgLast != null && range ? (
        <Text style={[type.small, { marginTop: space.xs }]}>
          {`Faixa de peso saudável para sua altura: ${fmtWeight(range.min)} a ${fmtWeight(range.max)}`}
        </Text>
      ) : null}
      {goal ? <GoalProgressFor goal={goal} /> : null}
    </MetricCard>
  );
}
