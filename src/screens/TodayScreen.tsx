import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BmiLine } from '../components/BmiLine';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { DemoBanner, ScreenHeader, screenStyles } from '../components/Layout';
import { MetricCard } from '../components/MetricCard';
import { fmtDate, fmtKm, fmtLongDate, fmtSteps, fmtTime, fmtWeight, valueParts } from '../format';
import { openSettings, useAppNavigation } from '../navigation';
import { space, type } from '../theme';
import { historyText, watchEmptyText } from './shared';
import { stepsToKm, strideM } from '../domain/body';
import { dayKey } from '../domain/dates';
import { useDailySummary, useGoals, useProfile } from '../hooks/useData';
import { useSync } from '../hooks/useSync';
import { useVisibility, useWatchState } from '../hooks/useDevices';
import { useMetricData } from '../hooks/useMetricData';

export function TodayScreen() {
  const nav = useAppNavigation();
  const sync = useSync();
  const summary = useDailySummary();
  const watch = useWatchState();
  const profile = useProfile().data;
  const weightVis = useVisibility('weight');
  const stepsVis = useVisibility('steps');
  const { data: stepGoals } = useGoals('steps');
  const weekWeight = useMetricData('weight', '7d');
  const now = new Date();
  const today = summary.data;
  const w = today?.weight;
  const weighedToday = w && dayKey(w.at) === dayKey(now);
  const avg7 = weekWeight.average7d.at(-1)?.value;
  const loading = summary.loading && !today;
  const weigh = () => nav.navigate('Metrics', { metric: 'weight', focusCapture: true, request: Date.now() });
  const toProfile = () => openSettings(nav, 'profile');

  const steps = today?.steps;
  const stepsToday = steps?.today ?? null;
  const stride = profile.heightCm != null ? strideM(profile.heightCm, profile.sex) : null;
  const goal = stepGoals[0];
  const stepsCaption = [
    steps?.average7d != null
      ? `Média de 7 dias: ${fmtSteps(steps.average7d)}`
      : 'A média aparece depois de alguns dias completos.',
    stepsToday != null && stride ? `Distância: ${fmtKm(stepsToKm(stepsToday, stride))}` : null,
    stepsToday != null && goal
      ? `${Math.round((stepsToday / goal.target) * 100)}% da meta de ${fmtSteps(goal.target)}`
      : null,
  ]
    .filter(Boolean)
    .join('\n');
  const nothing =
    !weightVis.loading && !stepsVis.loading && weightVis.visibility === 'hidden' && stepsVis.visibility === 'hidden';

  return (
    <SafeAreaView edges={['top']} style={screenStyles.root}>
      <ScrollView contentContainerStyle={screenStyles.content}>
        <ScreenHeader title="Hoje" subtitle={fmtLongDate(now).replace(/^./, c => c.toUpperCase())} />
        <DemoBanner />
        {summary.error ? (
          <EmptyState
            tone="error"
            title="Não foi possível abrir seus dados"
            text="Algo falhou ao ler o celular. Tente novamente."
            action={{ title: 'Tentar novamente', onPress: () => void summary.reload() }}
          />
        ) : nothing ? (
          <EmptyState
            title="Nenhum aparelho conectado"
            text="Conecte a balança ou o relógio para ver seu dia aqui."
            action={{ title: 'Conectar em Ajustes', onPress: () => openSettings(nav, 'connections') }}
          />
        ) : (
          <>
            {weightVis.visibility !== 'hidden' ? (
              <MetricCard
                variant="hero"
                metric="weight"
                title="PESO"
                value={weighedToday ? valueParts('weight', w.value).value : null}
                unit="kg"
                caption={weighedToday ? `Pesado às ${fmtTime(w.at)}` : ''}
                state={loading ? 'loading' : weighedToday ? 'ok' : 'empty'}
                emptyText={
                  w
                    ? `Sem pesagem hoje · última: ${fmtWeight(w.value)}, ${fmtDate(w.at, now).replace(/^(hoje|ontem), .*/, '$1')}`
                    : 'Nenhuma pesagem ainda. Quando quiser, é só subir na balança.'
                }
              >
                {weighedToday && avg7 != null ? (
                  <Text style={[type.body, { marginTop: space.sm }]}>{`Média de 7 dias: ${fmtWeight(avg7)}`}</Text>
                ) : null}
                {w ? <BmiLine kg={w.value} profile={profile} at={new Date(w.at)} onOpenProfile={toProfile} /> : null}
                {weightVis.connected ? (
                  <Button
                    title="Pesar"
                    icon="scale-outline"
                    onPress={weigh}
                    accessibilityHint="Abre a captura da balança em Métricas"
                  />
                ) : (
                  <Text style={[type.small, { marginTop: space.md }]}>{historyText('scale')}</Text>
                )}
              </MetricCard>
            ) : null}

            {stepsVis.visibility !== 'hidden' ? (
              <MetricCard
                metric="steps"
                title="PASSOS HOJE"
                value={stepsToday != null ? valueParts('steps', stepsToday).value : null}
                unit={stepsToday != null ? valueParts('steps', stepsToday).unit : undefined}
                caption={stepsCaption}
                state={loading ? 'loading' : stepsToday != null ? 'ok' : 'empty'}
                emptyText={
                  stepsVis.connected
                    ? watchEmptyText(watch, 'Nenhum passo registrado hoje ainda.')
                    : 'Nenhum passo hoje.'
                }
                footnote={
                  stepsVis.connected
                    ? steps?.updatedAt
                      ? `Parcial · atualizado ${fmtDate(steps.updatedAt, now)}`
                      : undefined
                    : historyText('watch')
                }
                onPress={() => nav.navigate('Metrics', { metric: 'steps' })}
              />
            ) : null}
          </>
        )}

        {sync.isDemo ? (
          <View style={styles.footer}>
            <Text style={[type.small, { textAlign: 'center' }]}>Dados de demonstração · Salvo neste celular</Text>
          </View>
        ) : stepsVis.connected ? (
          <View style={styles.footer}>
            <Text accessibilityLiveRegion="polite" style={[type.small, { textAlign: 'center' }]}>
              {sync.status === 'syncing'
                ? 'Sincronizando com o Health Connect…'
                : sync.status === 'error'
                  ? (sync.error ?? 'Não foi possível sincronizar. Tente novamente.')
                  : sync.lastSyncedAt
                    ? `Última sincronização: ${fmtDate(sync.lastSyncedAt, now)}`
                    : 'Ainda não sincronizado com o Health Connect.'}
            </Text>
            {sync.granted?.length ? (
              <Button
                secondary
                title={sync.status === 'syncing' ? 'Sincronizando…' : 'Sincronizar'}
                disabled={sync.status === 'syncing'}
                onPress={() => void sync.sync()}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  footer: { marginTop: 30 },
});
