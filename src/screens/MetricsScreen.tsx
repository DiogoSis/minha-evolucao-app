import {
  BODY_METRICS,
  isBodyMetric,
  type BodyMetric,
  type HealthSample,
  type MetricType,
  type Profile,
  type StepsData,
  type UiPeriod,
} from '../domain/types';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { AccessibilityInfo, Alert, findNodeHandle, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { BarChart } from '../components/BarChart';
import { BmiScale } from '../components/BmiScale';
import { Button, LinkButton } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Card, DemoBanner, MetricChips, ScreenHeader, SectionHeader, screenStyles } from '../components/Layout';
import { LineChart } from '../components/LineChart';
import { PeriodSelector } from '../components/PeriodSelector';
import { TrendBadge } from '../components/TrendBadge';
import {
  METRIC_LABELS,
  PERIOD_OPTIONS,
  barSummary,
  fmtDelta,
  fmtKm,
  fmtValue,
  fmtWeekdayDate,
  lineSummary,
  originLabel,
  periodPhrase,
} from '../format';
import { openSettings, useAppNavigation, type ScreenMetric, type TabParams } from '../navigation';
import { usePeriod } from '../PeriodContext';
import { isDemo } from '../app/runtime';
import { colors, metricColor, space, type } from '../theme';
import { formatterFor, GoalProgressFor, historyText, toChart } from './shared';
import { WeighCard } from './WeighCard';
import {
  BMI_DISCLAIMER,
  classifyBmi,
  ESTIMATE_DISCLAIMER,
  isAdult,
  MINOR_NOTICE,
  missingFor,
  missingText,
  type ProfileField,
  stepsToKm,
  strideM,
} from '../domain/body';
import { comparePeriods, trendDirection } from '../domain/comparison';
import { dayKey } from '../domain/dates';
import { weeklyMeans } from '../domain/series';
import { useGoals, useProfile, useSampleActions } from '../hooks/useData';
import { useSync } from '../hooks/useSync';
import { useVisibility, useWatchState } from '../hooks/useDevices';
import { bodyData, useMetricData } from '../hooks/useMetricData';

const PAGE = 50;
const DELETABLE = new Set(['scale', 'manual', 'demo']);

function Summary({ values }: { values: { label: string; value: string }[] }) {
  return (
    <View style={styles.summary} accessible accessibilityLabel={values.map(v => `${v.label} ${v.value}`).join(', ')}>
      {values.map(v => (
        <View key={v.label} style={styles.summaryCell}>
          <Text style={type.small}>{v.label}</Text>
          <Text style={[type.h3, { fontVariant: ['tabular-nums'] }]}>{v.value}</Text>
        </View>
      ))}
    </View>
  );
}

const stepsOrigins = (sample: HealthSample) => {
  const origins = (sample.data as StepsData | undefined)?.origins ?? (sample.origin ? [sample.origin] : []);
  return origins.length
    ? [...new Set(origins.map(o => originLabel(sample.source, o)))].join(', ')
    : originLabel(sample.source, sample.origin);
};

function HistoryRow({ metric, sample, today }: { metric: MetricType; sample: HealthSample; today: string }) {
  const { deleteSample } = useSampleActions();
  const steps = metric === 'steps';
  const day = dayKey(sample.startAt);
  const when = steps
    ? day === today
      ? 'hoje (parcial)'
      : fmtWeekdayDate(day)
    : new Date(sample.startAt).toLocaleString('pt-BR');
  const value = fmtValue(metric, sample.value);
  const remove = () =>
    Alert.alert(
      metric === 'weight' ? 'Excluir pesagem?' : 'Excluir registro?',
      `${value} será removido do histórico.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSample(sample.id);
            } catch {
              Alert.alert('Não foi possível excluir', 'Tente novamente em instantes.');
            }
          },
        },
      ],
    );
  return (
    <View style={styles.record}>
      <View style={{ flex: 1 }} accessible>
        <Text style={type.h3}>{value}</Text>
        {sample.source === 'demo' ? <Text style={styles.demoTag}>SIMULAÇÃO</Text> : null}
        <Text
          style={[type.small, { marginTop: 4 }]}
        >{`${when} · ${steps ? stepsOrigins(sample) : originLabel(sample.source, sample.origin)}`}</Text>
      </View>
      {DELETABLE.has(sample.source) ? (
        <LinkButton danger title="Excluir" accessibilityLabel={`Excluir registro de ${when}`} onPress={remove} />
      ) : null}
    </View>
  );
}

const spokenPeriod = (period: UiPeriod) => PERIOD_OPTIONS.find(p => p.value === period)!.spoken.toLowerCase();

/** IMC, % gordura, massa magra or TMB: line of the derived series + estimate notice. */
function BodyView({
  metric,
  weight,
  profile,
  titleRef,
}: {
  metric: BodyMetric;
  weight: ReturnType<typeof useMetricData>;
  profile: Profile;
  titleRef: RefObject<Text | null>;
}) {
  const nav = useAppNavigation();
  const { period } = usePeriod();
  const [limit, setLimit] = useState(PAGE);
  const data = useMemo(() => bodyData(weight, profile, metric, period), [weight, profile, metric, period]);
  const fmt = formatterFor(metric);
  const label = METRIC_LABELS[metric];
  const missing = missingFor(metric, profile);
  const s = data.stats;
  const adult = isAdult(profile);
  const derived = useMemo(() => [...data.all].reverse(), [data.all]);
  const first = data.average7d[0]?.value ?? s?.first,
    last = data.average7d.at(-1)?.value ?? s?.last;
  return (
    <>
      <Card>
        <Text ref={titleRef} accessibilityRole="header" style={type.label}>{`${label.long} · estimativa`}</Text>
        {missing.length ? (
          <View style={{ paddingVertical: space.lg, alignItems: 'flex-start' }}>
            <Text style={type.body}>{missingText(missing)}</Text>
            <LinkButton title="Completar perfil" onPress={() => openSettings(nav, 'profile')} />
          </View>
        ) : weight.loading && !s ? (
          <Text style={[type.small, { marginTop: space.md }]}>Carregando…</Text>
        ) : !s ? (
          <EmptyState
            title={`Sem pesagens ${periodPhrase(period)}`}
            text="Esta estimativa é calculada a partir do seu peso."
          />
        ) : (
          <>
            {data.points.length > 1 ? (
              <LineChart
                metric={metric}
                points={toChart(data.points)}
                movingAvg={toChart(data.average7d)}
                formatValue={fmt}
                summary={`${label.long}, ${spokenPeriod(period)}: de ${fmt(first!)} para ${fmt(last!)}. Estimativa calculada a partir do peso.`}
              />
            ) : (
              <Text style={[type.value, { marginTop: space.md }]}>{fmt(s.last)}</Text>
            )}
            <Summary
              values={[
                { label: 'Atual', value: fmt(s.last) },
                { label: 'Mín.', value: fmt(s.min) },
                { label: 'Máx.', value: fmt(s.max) },
                { label: 'Variação', value: data.change != null ? fmtDelta(metric, data.change) : '—' },
              ]}
            />
          </>
        )}
        {adult === false && (metric === 'bmi' || metric === 'body_fat') ? (
          <Text style={[type.small, { marginTop: space.md }]}>{MINOR_NOTICE}</Text>
        ) : null}
        <Text style={[type.small, { marginTop: space.md }]}>
          {metric === 'bmi' ? BMI_DISCLAIMER : ESTIMATE_DISCLAIMER}
        </Text>
      </Card>
      {derived.length && !missing.length ? (
        <>
          <SectionHeader title="Valores calculados por pesagem" trailing={`${derived.length} dias`} />
          {derived.slice(0, limit).map(p => (
            <View key={p.date} style={styles.record} accessible>
              <Text style={type.h3}>{fmt(p.value)}</Text>
              <Text style={type.small}>{fmtWeekdayDate(p.date)}</Text>
            </View>
          ))}
          {derived.length > limit ? (
            <Button secondary title="Mostrar mais" onPress={() => setLimit(l => l + PAGE)} />
          ) : null}
        </>
      ) : null}
    </>
  );
}

export function MetricsScreen({ route }: BottomTabScreenProps<TabParams, 'Metrics'>) {
  const nav = useAppNavigation();
  const { period, setPeriod } = usePeriod();
  const [metric, setMetric] = useState<ScreenMetric>(route.params?.metric ?? 'weight');
  const [limit, setLimit] = useState(PAGE);
  const scroll = useRef<ScrollView>(null);
  const capture = useRef<Text>(null);
  const captureY = useRef(0);
  const chartTitle = useRef<Text>(null);
  const sync = useSync();
  const watch = useWatchState();
  const profile = useProfile().data;
  const weightVis = useVisibility('weight');
  const stepsVis = useVisibility('steps');
  const base: MetricType = isBodyMetric(metric) ? 'weight' : metric;
  const data = useMetricData(base, period, 'all');
  const { data: goals } = useGoals(base);
  const goal = isBodyMetric(metric) ? undefined : goals[0];
  const label = METRIC_LABELS[metric];
  const fmt = formatterFor(base);
  const today = dayKey(new Date());

  // Chips: stored series that are visible (both when nothing is connected yet) + the derived ones the profile allows.
  const showWeight = weightVis.visibility !== 'hidden',
    showSteps = stepsVis.visibility !== 'hidden';
  const bodyMissing = useMemo(
    () => [...new Set(BODY_METRICS.flatMap(m => missingFor(m, profile)))] as ProfileField[],
    [profile],
  );
  const chips = useMemo<ScreenMetric[]>(() => {
    const stored: ScreenMetric[] =
      showWeight || showSteps
        ? [...(showWeight ? ['weight' as const] : []), ...(showSteps ? ['steps' as const] : [])]
        : ['weight', 'steps'];
    return [...stored, ...(showWeight ? BODY_METRICS.filter(m => !missingFor(m, profile).length) : [])];
  }, [showWeight, showSteps, profile]);
  useEffect(() => {
    if (!weightVis.loading && !stepsVis.loading && !chips.includes(metric)) setMetric(chips[0]);
  }, [chips, weightVis.loading, stepsVis.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Pesar" from Hoje: open Peso, scroll to the capture card and move screen-reader focus there.
  useEffect(() => {
    const params = route.params;
    if (params?.metric) setMetric(params.metric);
    if (params?.focusCapture) {
      const timer = setTimeout(() => {
        scroll.current?.scrollTo({ y: Math.max(0, captureY.current - space.lg), animated: true });
        const node = capture.current && findNodeHandle(capture.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [route.params?.metric, route.params?.focusCapture, route.params?.request]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setLimit(PAGE);
  }, [metric]);
  const choose = (m: ScreenMetric) => {
    setMetric(m);
    setTimeout(() => {
      const node = chartTitle.current && findNodeHandle(chartTitle.current);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }, 300);
  };

  const bars = useMemo(() => (base === 'steps' ? weeklyMeans(data.points) : null), [base, data.points]);
  const comparisons = useMemo(
    () =>
      [
        ['Esta semana vs. anterior', comparePeriods(data.finished, 'week'), 'vs. semana anterior'],
        ['Este mês vs. anterior', comparePeriods(data.finished, 'month'), 'vs. mês anterior'],
        ['Desde o início', comparePeriods(data.finished, 'all'), 'vs. primeira semana'],
      ] as const,
    [data.finished],
  );
  const history = useMemo(() => [...data.samples].reverse(), [data.samples]);
  const fromWatch = history.some(s => s.source === 'health_connect');
  const s = data.stats;
  const lastWeight = data.all.at(-1);
  const bmi =
    base === 'weight' && lastWeight ? classifyBmi(lastWeight.value, profile, new Date(lastWeight.date)) : null;
  const stride = profile.heightCm != null ? strideM(profile.heightCm, profile.sex) : null;
  const distance =
    base === 'steps' && stride
      ? fmtKm(
          stepsToKm(
            data.complete.reduce((sum, p) => sum + p.value, 0),
            stride,
          ),
        )
      : '—';

  const emptyState = () => {
    if (base === 'weight')
      return weightVis.connected ? (
        <EmptyState
          title="Sua primeira pesagem começa aqui"
          text="Inicie a captura, confira o peso e toque em salvar."
        />
      ) : (
        <EmptyState
          title="Balança não conectada"
          text="Conecte a balança em Ajustes para registrar seu peso."
          action={{ title: 'Conectar em Ajustes', onPress: () => openSettings(nav, 'connections') }}
        />
      );
    if (!stepsVis.connected)
      return (
        <EmptyState
          title="Relógio não conectado"
          text="Conecte o relógio em Ajustes para trazer os passos do Health Connect."
          action={{ title: 'Conectar em Ajustes', onPress: () => openSettings(nav, 'connections') }}
        />
      );
    if (watch === 'no_permission')
      return (
        <EmptyState
          title="Sem acesso ao Health Connect"
          text="Permita a leitura de passos para ver esta métrica."
          action={{ title: 'Permitir acesso', onPress: () => void sync.requestPermissions() }}
        />
      );
    return (
      <EmptyState
        title="Nenhum passo ainda"
        text="Os passos aparecem aqui depois da sincronização com o Health Connect."
        action={{ title: 'Abrir Ajustes', onPress: () => openSettings(nav, 'connections') }}
      />
    );
  };

  return (
    <SafeAreaView edges={['top']} style={screenStyles.root}>
      <ScrollView ref={scroll} contentContainerStyle={screenStyles.content}>
        <ScreenHeader title="Métricas" />
        <MetricChips value={metric} onChange={choose} metrics={chips} />
        {showWeight && bodyMissing.length ? (
          <View style={styles.notice}>
            <Text
              style={type.small}
            >{`IMC, % de gordura, massa magra e TMB usam seu perfil. ${missingText(bodyMissing)}`}</Text>
            <LinkButton title="Completar perfil" onPress={() => openSettings(nav, 'profile')} />
          </View>
        ) : null}
        <DemoBanner
          text={
            metric === 'weight'
              ? 'Peso simulado para testar as telas e o histórico. Nenhum dado vem da balança.'
              : undefined
          }
        />
        {metric === 'weight' && weightVis.connected ? (
          <View
            onLayout={e => {
              captureY.current = e.nativeEvent.layout.y;
            }}
          >
            <WeighCard ref={capture} />
          </View>
        ) : null}
        {metric === 'weight' && !weightVis.connected && weightVis.hasData ? (
          <Text style={[type.small, { marginTop: space.lg }]}>{historyText('scale')}</Text>
        ) : null}
        {metric === 'steps' && !stepsVis.connected && stepsVis.hasData ? (
          <Text style={[type.small, { marginTop: space.lg }]}>{historyText('watch')}</Text>
        ) : null}
        <PeriodSelector value={period} onChange={setPeriod} />

        {isBodyMetric(metric) ? (
          <BodyView metric={metric} weight={data} profile={profile} titleRef={chartTitle} />
        ) : (
          <>
            <Card>
              <Text ref={chartTitle} accessibilityRole="header" style={type.label}>
                {label.long}
              </Text>
              {data.error ? (
                <EmptyState
                  tone="error"
                  title="Não foi possível abrir seus dados"
                  text="Algo falhou ao ler o celular. Tente novamente."
                  action={{ title: 'Tentar novamente', onPress: () => void data.reload() }}
                />
              ) : data.loading && !data.points.length ? (
                <Text style={[type.small, { marginTop: space.md }]}>Carregando…</Text>
              ) : !data.points.length ? (
                emptyState()
              ) : base === 'steps' && bars ? (
                <>
                  {bars.weekly ? <Text style={[type.small, { marginTop: space.sm }]}>Médias semanais</Text> : null}
                  <BarChart
                    bars={bars.points}
                    weekly={bars.weekly}
                    color={metricColor.steps}
                    formatValue={fmt}
                    goal={goal?.target}
                    partialDate={today}
                    summary={
                      s
                        ? barSummary('steps', period, s.mean, s.min, s.max, bars.weekly)
                        : `${label.long}: só o dia de hoje, ainda parcial.`
                    }
                  />
                  <Summary
                    values={[
                      { label: 'Média/dia', value: s ? fmt(s.mean) : '—' },
                      { label: 'Mín.', value: s ? fmt(s.min) : '—' },
                      { label: 'Máx.', value: s ? fmt(s.max) : '—' },
                      { label: 'Distância', value: distance },
                    ]}
                  />
                  <Text style={[type.small, { marginTop: space.md }]}>
                    {stride
                      ? 'O dia de hoje ainda está em andamento e fica fora das médias. Distância estimada pela altura.'
                      : 'O dia de hoje ainda está em andamento e fica fora das médias. Informe altura em Ajustes › Perfil para ver a distância.'}
                  </Text>
                </>
              ) : s && s.count === 1 ? (
                <View style={{ paddingVertical: space.lg }}>
                  <Text style={type.value}>{fmtValue(base, s.last)}</Text>
                  <Text style={[type.body, { marginTop: space.sm }]}>
                    Poucos dados neste período. Escolha um período maior.
                  </Text>
                </View>
              ) : s ? (
                <>
                  <LineChart
                    metric={base}
                    points={toChart(data.points)}
                    movingAvg={toChart(data.average7d)}
                    goal={goal?.target}
                    formatValue={fmt}
                    summary={lineSummary(
                      base,
                      period,
                      data.average7d[0]?.value ?? s.first,
                      data.average7d.at(-1)?.value ?? s.last,
                      { averaged: true, goal: goal?.target },
                    )}
                  />
                  <Summary
                    values={[
                      { label: 'Média', value: fmt(s.mean) },
                      { label: 'Mín.', value: fmt(s.min) },
                      { label: 'Máx.', value: fmt(s.max) },
                      { label: 'Variação', value: data.change != null ? fmtDelta(base, data.change) : '—' },
                    ]}
                  />
                </>
              ) : (
                emptyState()
              )}
            </Card>

            {base === 'weight' && lastWeight ? (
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
            ) : null}

            {s ? (
              <>
                <SectionHeader title="Comparações" />
                {comparisons.map(([title, c, compare]) => (
                  <View key={title} style={styles.compareRow}>
                    <Text style={[type.body, { color: colors.ink }]}>{title}</Text>
                    {c.delta == null ? (
                      <Text style={type.small}>— · Dados insuficientes</Text>
                    ) : (
                      <>
                        <Text
                          style={type.small}
                        >{`Média ${fmt(c.current!)}${base === 'steps' ? ' por dia' : ''}`}</Text>
                        <TrendBadge
                          metric={base}
                          delta={c.delta}
                          direction={trendDirection(base, c.delta, goal)}
                          compareLabel={compare}
                        />
                      </>
                    )}
                  </View>
                ))}
              </>
            ) : null}

            <SectionHeader title="Meta" />
            {goal ? (
              <GoalProgressFor goal={goal} onEdit={() => nav.navigate('GoalForm', { metric: base as MetricType })} />
            ) : (
              <View style={{ alignItems: 'flex-start' }}>
                <LinkButton
                  title={`Definir meta para ${label.long.toLowerCase()}`}
                  onPress={() => nav.navigate('GoalForm', { metric: base as MetricType })}
                />
              </View>
            )}

            <SectionHeader
              title="Histórico"
              trailing={`${history.length} ${base === 'steps' ? 'dias' : 'registros'}`}
            />
            {!history.length && !data.loading ? (
              <Text style={type.body}>
                {base === 'weight'
                  ? 'Suas pesagens salvas aparecem aqui.'
                  : 'Os passos de cada dia aparecem aqui depois da sincronização.'}
              </Text>
            ) : null}
            {history.slice(0, limit).map(sample => (
              <HistoryRow key={sample.id} metric={base} sample={sample} today={today} />
            ))}
            {history.length > limit ? (
              <Button secondary title="Mostrar mais" onPress={() => setLimit(l => l + PAGE)} />
            ) : null}
            {fromWatch ? (
              <Text style={[type.small, { marginTop: space.lg }]}>
                Passos vêm do total diário do Health Connect; se você excluir aqui, eles voltam na próxima
                sincronização.
              </Text>
            ) : null}
            {base === 'weight' ? (
              <Text style={screenStyles.footer}>
                {isDemo ? 'Histórico de demonstração · Salvo neste celular' : 'Salvo neste celular · Peso, data e hora'}
              </Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.lg, rowGap: space.md },
  summaryCell: { flexGrow: 1, flexBasis: '25%', minWidth: 72 },
  compareRow: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  record: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  demoTag: { color: colors.demoTag, fontSize: 10, fontWeight: '700', marginTop: 5 },
  notice: { marginTop: space.md, alignItems: 'flex-start' },
});
