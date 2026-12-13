import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePeriod } from '../../app/PeriodContext';
import { useGoals, useInsights, useProfile, useSampleCounts } from '../../hooks/useData';
import { useVisibility } from '../../hooks/useDevices';
import { useMetricData } from '../../hooks/useMetricData';
import { useSync } from '../../hooks/useSync';
import { ErrorState } from '../../ui/components/ErrorState';
import { DemoBanner, ScreenHeader, screenStyles } from '../../ui/components/Layout';
import { PeriodSelector } from '../../ui/components/PeriodSelector';
import { periodPhrase } from '../../ui/format';
import { CompositionCard } from './CompositionCard';
import { EvolutionEmptyState } from './EvolutionEmptyState';
import { GoalsSection, MilestonesSection, ObservationsSection } from './EvolutionSections';
import { StepsCard } from './StepsCard';
import { WeightHeroCard } from './WeightHeroCard';

export function EvolutionScreen() {
  const { period, setPeriod } = usePeriod();
  const sync = useSync({ auto: true });
  const weight = useMetricData('weight', period);
  const weightVis = useVisibility('weight');
  const stepsVis = useVisibility('steps');
  const profile = useProfile().data;
  const { data: goals } = useGoals();
  const insights = useInsights();
  const counts = useSampleCounts();
  const error = counts.error ?? weight.error;
  const nothingSaved = !counts.loading && !counts.error && counts.data.length === 0 && sync.status !== 'syncing';
  const showWeight = weightVis.visibility !== 'hidden';

  const body = () => {
    if (error)
      return (
        <ErrorState
          onRetry={() => {
            void counts.reload();
            void weight.reload();
          }}
        />
      );
    if (nothingSaved) return <EvolutionEmptyState scale={weightVis.connected} watch={stepsVis.connected} />;
    return (
      <>
        {showWeight ? (
          <WeightHeroCard
            weight={weight}
            visibility={weightVis}
            profile={profile}
            goal={goals.find(g => g.type === 'weight')}
          />
        ) : null}
        {showWeight && weight.all.length ? <CompositionCard weight={weight} profile={profile} /> : null}
        <StepsCard profile={profile} />
        <GoalsSection goals={goals} />
        <MilestonesSection milestones={insights.data.milestones} />
        <ObservationsSection observations={insights.data.observations} loading={insights.loading} />
      </>
    );
  };

  return (
    <SafeAreaView edges={['top']} style={screenStyles.root}>
      <ScrollView contentContainerStyle={screenStyles.content}>
        <ScreenHeader
          eyebrow="SEU ACOMPANHAMENTO PESSOAL"
          title="Minha evolução"
          subtitle={
            period === 'all'
              ? 'Como você está evoluindo desde o início.'
              : `Como você está evoluindo ${periodPhrase(period)}.`
          }
        />
        <DemoBanner />
        <PeriodSelector value={period} onChange={setPeriod} />
        {body()}
      </ScrollView>
    </SafeAreaView>
  );
}
