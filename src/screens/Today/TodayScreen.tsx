import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { useDailySummary, useProfile } from '../../hooks/useData';
import { useVisibility } from '../../hooks/useDevices';
import { EmptyState } from '../../ui/components/EmptyState';
import { ErrorState } from '../../ui/components/ErrorState';
import { DemoBanner, ScreenHeader, screenStyles } from '../../ui/components/Layout';
import { SyncFooter } from '../../ui/components/SyncFooter';
import { fmtLongDate } from '../../ui/format';
import { TodayStepsCard } from './TodayStepsCard';
import { TodayWeightCard } from './TodayWeightCard';
import { capitalize } from './viewModel';

export function TodayScreen() {
  const nav = useAppNavigation();
  const summary = useDailySummary();
  const profile = useProfile().data;
  const weight = useVisibility('weight');
  const steps = useVisibility('steps');
  const now = new Date();
  const loading = summary.loading && !summary.data;
  const nothingConnected =
    !weight.loading && !steps.loading && weight.visibility === 'hidden' && steps.visibility === 'hidden';

  const body = () => {
    if (summary.error) return <ErrorState onRetry={() => void summary.reload()} />;
    if (nothingConnected)
      return (
        <EmptyState
          title="Nenhum aparelho conectado"
          text="Conecte a balança ou o relógio para ver seu dia aqui."
          action={{ title: 'Conectar em Ajustes', onPress: () => openSettings(nav, 'connections') }}
        />
      );
    return (
      <>
        {weight.visibility !== 'hidden' ? (
          <TodayWeightCard
            last={summary.data?.weight ?? null}
            loading={loading}
            profile={profile}
            visibility={weight}
            now={now}
          />
        ) : null}
        {steps.visibility !== 'hidden' ? (
          <TodayStepsCard
            steps={summary.data?.steps ?? null}
            loading={loading}
            profile={profile}
            visibility={steps}
            now={now}
          />
        ) : null}
      </>
    );
  };

  return (
    <SafeAreaView edges={['top']} style={screenStyles.root}>
      <ScrollView contentContainerStyle={screenStyles.content}>
        <ScreenHeader title="Hoje" subtitle={capitalize(fmtLongDate(now))} />
        <DemoBanner />
        {body()}
        <SyncFooter watchConnected={steps.connected} now={now} />
      </ScrollView>
    </SafeAreaView>
  );
}
