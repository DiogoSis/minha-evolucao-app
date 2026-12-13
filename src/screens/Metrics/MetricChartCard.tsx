import { useMemo, type RefObject } from 'react';
import { Text, View } from 'react-native';
import { usePeriod } from '../../app/PeriodContext';
import { stepsDistanceKm } from '../../domain/body';
import { dayKey } from '../../domain/dates';
import { seriesTotal, weeklyMeans } from '../../domain/series';
import type { Goal, MetricType, Profile } from '../../domain/types';
import type { MetricData } from '../../hooks/useMetricData';
import { BarChart } from '../../ui/components/BarChart';
import { ErrorState } from '../../ui/components/ErrorState';
import { Card } from '../../ui/components/Layout';
import { LineChart, toChart } from '../../ui/components/LineChart';
import { barSummary, fmtDelta, fmtKm, fmtValue, formatterFor, lineSummary, METRIC_LABELS } from '../../ui/format';
import { metricColor, space, type } from '../../ui/theme';
import { MetricEmptyState } from './MetricEmptyState';
import { Summary } from './Summary';

type Props = {
  metric: MetricType;
  data: MetricData;
  goal: Goal | undefined;
  profile: Profile;
  titleRef: RefObject<Text | null>;
};

/** Chart of a stored metric (weight line or step bars) with its summary, or the right empty state. */
export function MetricChartCard({ metric, data, goal, profile, titleRef }: Props) {
  const content = () => {
    if (data.error) return <ErrorState onRetry={() => void data.reload()} />;
    if (data.loading && !data.points.length)
      return <Text style={[type.small, { marginTop: space.md }]}>Carregando…</Text>;
    if (!data.points.length) return <MetricEmptyState metric={metric} />;
    if (metric === 'steps') return <StepsChart data={data} goal={goal} profile={profile} />;
    const s = data.stats;
    if (!s) return <MetricEmptyState metric={metric} />;
    if (s.count === 1)
      return (
        <View style={{ paddingVertical: space.lg }}>
          <Text style={type.value}>{fmtValue(metric, s.last)}</Text>
          <Text style={[type.body, { marginTop: space.sm }]}>
            Poucos dados neste período. Escolha um período maior.
          </Text>
        </View>
      );
    return <LineChartWithSummary metric={metric} data={data} goal={goal} />;
  };
  return (
    <Card>
      <Text ref={titleRef} accessibilityRole="header" style={type.label}>
        {METRIC_LABELS[metric].long}
      </Text>
      {content()}
    </Card>
  );
}

function LineChartWithSummary({
  metric,
  data,
  goal,
}: {
  metric: MetricType;
  data: MetricData;
  goal: Goal | undefined;
}) {
  const { period } = usePeriod();
  const s = data.stats!;
  const fmt = formatterFor(metric);
  return (
    <>
      <LineChart
        metric={metric}
        points={toChart(data.points)}
        movingAvg={toChart(data.average7d)}
        goal={goal?.target}
        formatValue={fmt}
        summary={lineSummary(
          metric,
          period,
          data.average7d[0]?.value ?? s.first,
          data.average7d.at(-1)?.value ?? s.last,
          {
            averaged: true,
            goal: goal?.target,
          },
        )}
      />
      <Summary
        values={[
          { label: 'Média', value: fmt(s.mean) },
          { label: 'Mín.', value: fmt(s.min) },
          { label: 'Máx.', value: fmt(s.max) },
          { label: 'Variação', value: data.change != null ? fmtDelta(metric, data.change) : '—' },
        ]}
      />
    </>
  );
}

/** Daily (or weekly mean) bars; today is partial and stays out of the numbers. */
function StepsChart({ data, goal, profile }: { data: MetricData; goal: Goal | undefined; profile: Profile }) {
  const { period } = usePeriod();
  const bars = useMemo(() => weeklyMeans(data.points), [data.points]);
  const s = data.stats;
  const fmt = formatterFor('steps');
  const km = stepsDistanceKm(seriesTotal(data.complete), profile);
  const dash = (v: number | undefined) => (v != null ? fmt(v) : '—');
  return (
    <>
      {bars.weekly ? <Text style={[type.small, { marginTop: space.sm }]}>Médias semanais</Text> : null}
      <BarChart
        bars={bars.points}
        weekly={bars.weekly}
        color={metricColor.steps}
        formatValue={fmt}
        goal={goal?.target}
        partialDate={dayKey(new Date())}
        summary={
          s
            ? barSummary('steps', period, s.mean, s.min, s.max, bars.weekly)
            : `${METRIC_LABELS.steps.long}: só o dia de hoje, ainda parcial.`
        }
      />
      <Summary
        values={[
          { label: 'Média/dia', value: dash(s?.mean) },
          { label: 'Mín.', value: dash(s?.min) },
          { label: 'Máx.', value: dash(s?.max) },
          { label: 'Distância', value: km != null ? fmtKm(km) : '—' },
        ]}
      />
      <Text style={[type.small, { marginTop: space.md }]}>
        {km != null
          ? 'O dia de hoje ainda está em andamento e fica fora das médias. Distância estimada pela altura.'
          : 'O dia de hoje ainda está em andamento e fica fora das médias. Informe altura em Ajustes › Perfil para ver a distância.'}
      </Text>
    </>
  );
}
