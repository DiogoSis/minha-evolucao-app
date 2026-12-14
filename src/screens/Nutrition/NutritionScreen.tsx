import { Alert, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { useNutrition, type NutritionData } from '../../hooks/useNutrition';
import { EmptyState } from '../../ui/components/EmptyState';
import { ErrorState } from '../../ui/components/ErrorState';
import { DemoBanner, ScreenHeader, SectionHeader, Skeleton, screenStyles } from '../../ui/components/Layout';
import { CaloriesCard } from './CaloriesCard';
import { MacrosCard } from './MacrosCard';
import { MealsSection } from './MealsSection';
import { TipsCard } from './TipsCard';
import { TrainingChecklist } from './TrainingChecklist';
import { UpcomingCard } from './UpcomingCard';
import { WaterCard } from './WaterCard';
import { nutritionEmpty, remindersStatus, upcomingRows } from './viewModel';

const saveError = () => Alert.alert('Não foi possível salvar', 'Tente novamente.');

export function NutritionScreen() {
  const now = new Date();
  const data = useNutrition(now);
  return (
    <SafeAreaView edges={['top']} style={screenStyles.root}>
      <ScrollView contentContainerStyle={screenStyles.content}>
        <ScreenHeader
          title="Nutrição"
          subtitle="Calorias, prato e água do dia, a partir do seu peso e do seu treino."
        />
        <DemoBanner />
        <NutritionBody data={data} now={now} />
      </ScrollView>
    </SafeAreaView>
  );
}

function NutritionBody({ data, now }: { data: NutritionData; now: Date }) {
  const nav = useAppNavigation();
  if (data.error) return <ErrorState onRetry={() => void data.reload()} />;
  if (data.loading) return <Skeleton width="100%" height={220} />;
  const empty = nutritionEmpty(data.result);
  if (empty || data.result.status !== 'ok')
    return (
      <EmptyState
        title={empty?.title ?? ''}
        text={empty?.text ?? ''}
        action={
          empty?.action === 'profile'
            ? { title: 'Completar perfil em Ajustes', onPress: () => openSettings(nav, 'profile') }
            : {
                title: 'Pesar',
                onPress: () =>
                  nav.navigate('Tabs', {
                    screen: 'Metrics',
                    params: { metric: 'weight', focusCapture: true, request: Date.now() },
                  }),
              }
        }
      />
    );
  const { plan } = data.result;
  const { prefs, log, actions } = data;
  const addWater = (ml: number) => void actions.addWater(ml).catch(saveError);
  return (
    <>
      <CaloriesCard plan={plan} prefs={prefs} />
      <TrainingChecklist
        prefs={prefs}
        today={log.activities}
        exercise={plan.exercise}
        actions={actions}
        onError={saveError}
      />
      <WaterCard drankMl={log.waterMl} goalMl={plan.water.goalMl} cupMl={prefs.cupMl} onAdd={addWater} />
      <UpcomingCard
        rows={upcomingRows({ prefs, plan, waterDone: log.waterMl >= plan.water.goalMl, now })}
        status={remindersStatus(prefs)}
      />
      <MacrosCard plan={plan} />
      <SectionHeader title="Refeições do dia" />
      <MealsSection meals={plan.meals} />
      <SectionHeader title="Dicas" />
      <TipsCard tips={plan.tips} />
      <Text style={screenStyles.footer}>Calculado neste celular. Nada é enviado para a internet.</Text>
    </>
  );
}
