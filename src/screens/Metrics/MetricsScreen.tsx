import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openSettings, useAppNavigation, type ScreenMetric, type TabParams } from '../../app/navigation';
import { usePeriod } from '../../app/PeriodContext';
import { missingForAll, missingText } from '../../domain/body';
import { BODY_METRICS, isBodyMetric, type MetricType } from '../../domain/types';
import { useProfile } from '../../hooks/useData';
import { useVisibility } from '../../hooks/useDevices';
import { useMetricData } from '../../hooks/useMetricData';
import { LinkButton } from '../../ui/components/Button';
import { DemoBanner, MetricChips, ScreenHeader, screenStyles } from '../../ui/components/Layout';
import { PeriodSelector } from '../../ui/components/PeriodSelector';
import { historyText } from '../../ui/format';
import { space, type } from '../../ui/theme';
import { BodyView } from './BodyView';
import { StoredMetricView } from './StoredMetricView';
import { focusLater, useFocusCapture } from './useFocusCapture';
import { metricChips } from './viewModel';
import { WeighCard } from './WeighCard';

const WEIGHT_DEMO = 'Peso simulado para testar as telas e o histórico. Nenhum dado vem da balança.';

export function MetricsScreen({ route }: BottomTabScreenProps<TabParams, 'Metrics'>) {
  const nav = useAppNavigation();
  const params = route.params;
  const { period, setPeriod } = usePeriod();
  const profile = useProfile().data;
  const weightVis = useVisibility('weight');
  const stepsVis = useVisibility('steps');
  const showWeight = weightVis.visibility !== 'hidden';
  const chips = useMemo(
    () => metricChips(showWeight, stepsVis.visibility !== 'hidden', profile),
    [showWeight, stepsVis.visibility, profile],
  );
  const bodyMissing = useMemo(() => missingForAll(BODY_METRICS, profile), [profile]);

  // The metric follows the chips, and every navigation that names one ("Ver detalhes", "Pesar").
  const [chosen, setChosen] = useState<ScreenMetric>(params?.metric ?? 'weight');
  const [seenParams, setSeenParams] = useState(params);
  if (params !== seenParams) {
    setSeenParams(params);
    if (params?.metric) setChosen(params.metric);
  }
  const ready = !weightVis.loading && !stepsVis.loading;
  const metric = ready && !chips.includes(chosen) ? chips[0] : chosen;

  const { scroll, capture, onCaptureLayout } = useFocusCapture(params?.focusCapture, params?.request);
  const chartTitle = useRef<Text>(null);
  const choose = (m: ScreenMetric) => {
    setChosen(m);
    focusLater(chartTitle, 300);
  };

  const base: MetricType = isBodyMetric(metric) ? 'weight' : metric;
  const data = useMetricData(base, period, 'all');

  return (
    <SafeAreaView edges={['top']} style={screenStyles.root}>
      <ScrollView ref={scroll} contentContainerStyle={screenStyles.content}>
        <ScreenHeader title="Métricas" />
        <MetricChips value={metric} onChange={choose} metrics={chips} />
        {showWeight && bodyMissing.length ? (
          <View style={styles.notice}>
            <Text style={type.small}>
              {`IMC, % de gordura, massa magra e TMB usam seu perfil. ${missingText(bodyMissing)}`}
            </Text>
            <LinkButton title="Completar perfil" onPress={() => openSettings(nav, 'profile')} />
          </View>
        ) : null}
        <DemoBanner text={metric === 'weight' ? WEIGHT_DEMO : undefined} />
        {metric === 'weight' && weightVis.connected ? (
          <View onLayout={e => onCaptureLayout(e.nativeEvent.layout.y)}>
            <WeighCard ref={capture} />
          </View>
        ) : null}
        {metric === 'weight' && !weightVis.connected && weightVis.hasData ? (
          <Text style={styles.history}>{historyText('scale')}</Text>
        ) : null}
        {metric === 'steps' && !stepsVis.connected && stepsVis.hasData ? (
          <Text style={styles.history}>{historyText('watch')}</Text>
        ) : null}
        <PeriodSelector value={period} onChange={setPeriod} />
        {isBodyMetric(metric) ? (
          <BodyView metric={metric} weight={data} profile={profile} titleRef={chartTitle} />
        ) : (
          <StoredMetricView metric={metric} data={data} profile={profile} titleRef={chartTitle} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  notice: { marginTop: space.md, alignItems: 'flex-start' },
  history: { ...type.small, marginTop: space.lg },
});
