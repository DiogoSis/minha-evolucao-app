import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BmiLine } from '../components/BmiLine';
import { LinkButton } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Card, DemoBanner, ScreenHeader, SectionHeader, Skeleton, screenStyles } from '../components/Layout';
import { LineChart } from '../components/LineChart';
import { MetricCard, Sparkline } from '../components/MetricCard';
import { PeriodSelector } from '../components/PeriodSelector';
import {
  METRIC_LABELS,
  compareLabel,
  fmtDayMonth,
  fmtDelta,
  fmtKm,
  fmtValue,
  fmtWeight,
  lineSummary,
  periodPhrase,
  valueParts,
} from '../format';
import {
  ESTIMATE_DISCLAIMER,
  MINOR_NOTICE,
  healthyWeightRange,
  isAdult,
  missingFor,
  missingText,
  stepsToKm,
  strideM,
  type ProfileField,
} from '../health/body';
import type { BodyMetric } from '../health/types';
import { useGoals, useInsights, useProfile, useSampleCounts, useSync } from '../health/useHealth';
import { trendDirection, type GoalMetric } from '../health/view';
import { openSettings, useAppNavigation } from '../navigation';
import { usePeriod } from '../PeriodContext';
import { colors, metricColor, space, type } from '../theme';
import {
  formatterFor,
  GoalProgressFor,
  historyText,
  toChart,
  useVisibility,
  useWatchState,
  watchEmptyText,
} from './shared';
import { bodyData, useMetricData } from './useMetricData';

const BODY_METRICS: BodyMetric[] = ['bmi', 'body_fat', 'lean_mass', 'bmr'];

/** IMC, % gordura, massa magra and TMB over the period, computed from the weight series + profile. */
function CompositionCard({ weight }: { weight: ReturnType<typeof useMetricData> }) {
  const nav = useAppNavigation();
  const { period } = usePeriod();
  const profile = useProfile().data;
  const adult = isAdult(profile);
  const rows = useMemo(
    () =>
      BODY_METRICS.map(metric => ({
        metric,
        missing: missingFor(metric, profile),
        data: bodyData(weight, profile, metric, period),
      })),
    [weight, profile, period],
  );
  // Adult formulas: % gordura (Deurenberg) is not shown before 18.
  const shown = rows.filter(
    r => !r.missing.length && r.data.points.length && !(adult === false && r.metric === 'body_fat'),
  );
  const missing = [...new Set(rows.flatMap(r => r.missing))] as ProfileField[];
  return (
    <Card>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={type.label}>
          Composição estimada
        </Text>
      </View>
      {shown.map(({ metric, data }) => {
        const last = data.points.at(-1)!.value;
        const label = METRIC_LABELS[metric].long;
        const change =
          data.change != null ? `${fmtDelta(metric, data.change)} no período` : 'Variação aparece com mais pesagens.';
        return (
          <View key={metric} style={styles.compRow}>
            <View
              accessible
              accessibilityLabel={`${label}: ${fmtValue(metric, last)}. ${change}`}
              style={styles.compHead}
            >
              <View style={[styles.swatch, { backgroundColor: metricColor[metric] }]} />
              <Text style={[type.body, { flex: 1, color: colors.ink }]}>{label}</Text>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[type.h3, { fontVariant: ['tabular-nums'] }]}>{fmtValue(metric, last)}</Text>
                <Text style={type.small}>{data.change != null ? fmtDelta(metric, data.change) : '—'}</Text>
              </View>
            </View>
            {data.points.length > 1 ? (
              <Sparkline points={data.points.map((p, i) => ({ x: i, y: p.value }))} color={metricColor[metric]} />
            ) : null}
            <View style={{ alignItems: 'flex-start' }}>
              <LinkButton
                title="Ver detalhes"
                accessibilityLabel={`Ver detalhes de ${label}`}
                onPress={() => nav.navigate('Metrics', { metric })}
              />
            </View>
          </View>
        );
      })}
      {!shown.length && !missing.length ? (
        <Text style={[type.body, { marginTop: space.md }]}>{`Nenhuma pesagem ${periodPhrase(period)}.`}</Text>
      ) : null}
      {missing.length ? (
        <View style={{ marginTop: space.md, alignItems: 'flex-start' }}>
          <Text style={type.small}>{missingText(missing)}</Text>
          <LinkButton title="Completar perfil" onPress={() => openSettings(nav, 'profile')} />
        </View>
      ) : null}
      {adult === false ? <Text style={[type.small, { marginTop: space.sm }]}>{MINOR_NOTICE}</Text> : null}
      <Text style={[type.small, { marginTop: space.md }]}>{ESTIMATE_DISCLAIMER}</Text>
    </Card>
  );
}

function StepsCard() {
  const nav = useAppNavigation();
  const { period } = usePeriod();
  const steps = useMetricData('steps', period);
  const vis = useVisibility('steps');
  const watch = useWatchState();
  const profile = useProfile().data;
  const { data: goals } = useGoals('steps');
  if (vis.visibility === 'hidden') return null;
  const s = steps.stats;
  const parts = s ? valueParts('steps', s.mean) : null;
  const stride = profile.heightCm != null ? strideM(profile.heightCm, profile.sex) : null;
  const total = steps.complete.reduce((sum, p) => sum + p.value, 0);
  const caption = ['Média por dia', s && stride ? `${fmtKm(stepsToKm(total, stride))} no período` : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <MetricCard
      metric="steps"
      title="PASSOS"
      value={parts?.value ?? null}
      unit={parts?.unit}
      caption={caption}
      state={steps.loading && !s ? 'loading' : s ? 'ok' : 'empty'}
      emptyText={
        vis.connected
          ? watchEmptyText(watch, `Sem passos ${periodPhrase(period)}.`)
          : `Sem passos ${periodPhrase(period)}.`
      }
      trend={{
        metric: 'steps',
        delta: steps.comparison.delta,
        direction: trendDirection('steps', steps.comparison.delta, goals[0]),
        compareLabel: compareLabel(period),
      }}
      sparkline={steps.complete.length > 1 ? steps.complete.map((p, i) => ({ x: i, y: p.value })) : undefined}
      footnote={vis.connected ? undefined : historyText('watch')}
      onPress={() =>
        vis.connected && !s && (watch === 'no_permission' || watch === 'unavailable')
          ? openSettings(nav, 'connections')
          : nav.navigate('Metrics', { metric: 'steps' })
      }
    />
  );
}

export function EvolutionScreen() {
  const nav = useAppNavigation();
  const { period, setPeriod } = usePeriod();
  const sync = useSync({ auto: true });
  const weight = useMetricData('weight', period);
  const weightVis = useVisibility('weight');
  const stepsVis = useVisibility('steps');
  const profile = useProfile().data;
  const { data: goals } = useGoals();
  const insights = useInsights();
  const counts = useSampleCounts();
  const weightGoal = goals.find(g => g.type === 'weight');
  const otherGoals = goals.filter(g => g.type !== 'weight');
  const nothing = !counts.loading && !counts.error && counts.data.length === 0 && sync.status !== 'syncing';
  const noDevice = !weightVis.connected && !stepsVis.connected;
  const error = counts.error ?? weight.error;
  const avgLast = weight.average7d.at(-1)?.value;
  const fmtW = formatterFor('weight');
  const weighed = insights.data.milestones;
  const range = profile.heightCm != null ? healthyWeightRange(profile.heightCm) : null;
  const showWeight = weightVis.visibility !== 'hidden';

  const empty = noDevice ? (
    <EmptyState
      title="Sua evolução começa aqui"
      text="Conecte a balança, o relógio ou os dois para começar a acompanhar."
      action={{ title: 'Conectar em Ajustes', onPress: () => openSettings(nav, 'connections') }}
    />
  ) : weightVis.connected ? (
    <EmptyState
      title="Sua evolução começa aqui"
      text={
        stepsVis.connected
          ? 'Faça a primeira pesagem. Os passos chegam do relógio na próxima sincronização.'
          : 'Faça a primeira pesagem para ver sua evolução.'
      }
      action={{
        title: 'Pesar agora',
        onPress: () => nav.navigate('Metrics', { metric: 'weight', focusCapture: true, request: Date.now() }),
      }}
    />
  ) : (
    <EmptyState
      title="Sua evolução começa aqui"
      text="Os passos do relógio aparecem aqui depois da primeira sincronização com o Health Connect."
      action={{
        title: sync.status === 'syncing' ? 'Sincronizando…' : 'Sincronizar agora',
        onPress: () => void sync.sync(),
      }}
    />
  );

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
        {error ? (
          <EmptyState
            tone="error"
            title="Não foi possível abrir seus dados"
            text="Algo falhou ao ler o celular. Tente novamente."
            action={{
              title: 'Tentar novamente',
              onPress: () => {
                void counts.reload();
                void weight.reload();
              },
            }}
          />
        ) : nothing ? (
          empty
        ) : (
          <>
            {showWeight ? (
              <MetricCard
                variant="hero"
                metric="weight"
                title="PESO"
                value={avgLast != null ? valueParts('weight', avgLast).value : null}
                unit="kg"
                caption="Média de 7 dias"
                state={weight.loading && avgLast == null ? 'loading' : avgLast == null ? 'empty' : 'ok'}
                emptyText={`Nenhuma pesagem ${periodPhrase(period)}.${weightVis.connected ? ' Que tal subir na balança hoje?' : ''}`}
                trend={{
                  metric: 'weight',
                  delta: weight.change,
                  direction: trendDirection('weight', weight.change, weightGoal),
                  compareLabel: 'no período',
                }}
                footnote={weightVis.connected ? undefined : historyText('scale')}
                onPress={() => nav.navigate('Metrics', { metric: 'weight' })}
              >
                {weight.average7d.length > 1 ? (
                  <LineChart
                    metric="weight"
                    height={140}
                    points={toChart(weight.points)}
                    movingAvg={toChart(weight.average7d)}
                    goal={weightGoal?.target}
                    formatValue={fmtW}
                    summary={lineSummary('weight', period, weight.average7d[0].value, avgLast!, {
                      averaged: true,
                      goal: weightGoal?.target,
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
                  <Text
                    style={[type.small, { marginTop: space.xs }]}
                  >{`Faixa de peso saudável para sua altura: ${fmtWeight(range.min)} a ${fmtWeight(range.max)}`}</Text>
                ) : null}
                {weightGoal ? <GoalProgressFor goal={weightGoal} /> : null}
              </MetricCard>
            ) : null}
            {showWeight && weight.all.length ? <CompositionCard weight={weight} /> : null}
            <StepsCard />

            <SectionHeader title="Metas" />
            {goals.length === 0 ? (
              <EmptyState
                title="Nenhuma meta por enquanto"
                text="Defina uma meta para ver seu progresso e uma previsão de quando você chega lá."
                action={{ title: 'Criar meta', onPress: () => nav.navigate('GoalForm') }}
              />
            ) : otherGoals.length === 0 ? (
              <Text style={type.small}>Sua meta de peso aparece no cartão acima.</Text>
            ) : (
              otherGoals.map(goal => (
                <GoalProgressFor
                  key={goal.id}
                  goal={goal}
                  onEdit={() => nav.navigate('GoalForm', { metric: goal.type as GoalMetric })}
                />
              ))
            )}

            {weighed.length ? (
              <>
                <SectionHeader title="Marcos" />
                <Text style={[type.body, { marginBottom: space.sm }]}>
                  Constância é o que faz a diferença. Olha só o que você já conquistou:
                </Text>
                {weighed.map(m => (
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
            ) : null}

            <SectionHeader title="Observações" />
            {insights.loading && !insights.data.observations.length ? (
              <Skeleton width="90%" height={40} />
            ) : insights.data.observations.length ? (
              insights.data.observations.slice(0, 3).map(o => (
                <Text key={o.id} style={[type.body, styles.observation]}>
                  {o.text}
                </Text>
              ))
            ) : (
              <Text style={type.body}>As observações aparecem depois de 4 semanas com peso e passos registrados.</Text>
            )}
            <Text style={[type.small, { marginTop: space.md }]}>
              Observações mostram coincidências nos seus dados, não causa e efeito.
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  milestone: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.sm },
  observation: { marginBottom: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  compRow: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  compHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 4, height: 16, borderRadius: 2 },
});
