import type { RefObject } from 'react';
import type { Text } from 'react-native';
import type { MetricType, Profile } from '../../domain/types';
import { useGoals } from '../../hooks/useData';
import type { MetricData } from '../../hooks/useMetricData';
import { HistorySection } from './HistorySection';
import { MetricChartCard } from './MetricChartCard';
import { BmiCard, ComparisonsSection, GoalSection } from './MetricSections';

type Props = { metric: MetricType; data: MetricData; profile: Profile; titleRef: RefObject<Text | null> };

/** Peso or Passos: chart, IMC, comparisons, goal and history. */
export function StoredMetricView({ metric, data, profile, titleRef }: Props) {
  const goal = useGoals(metric).data[0];
  const lastWeight = metric === 'weight' ? data.all.at(-1) : undefined;
  return (
    <>
      <MetricChartCard metric={metric} data={data} goal={goal} profile={profile} titleRef={titleRef} />
      {lastWeight ? <BmiCard last={lastWeight} profile={profile} /> : null}
      {data.stats ? <ComparisonsSection metric={metric} finished={data.finished} goal={goal} /> : null}
      <GoalSection metric={metric} goal={goal} />
      <HistorySection key={metric} metric={metric} samples={data.samples} loading={data.loading} />
    </>
  );
}
