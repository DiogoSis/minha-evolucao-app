import { useMemo, useState, type RefObject } from 'react';
import { Text, View } from 'react-native';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { usePeriod } from '../../app/PeriodContext';
import { BMI_DISCLAIMER, ESTIMATE_DISCLAIMER, isAdult, MINOR_NOTICE, missingFor, missingText } from '../../domain/body';
import type { DailyPoint, Stats } from '../../domain/series';
import type { BodyMetric, Profile } from '../../domain/types';
import { bodyData, type MetricData } from '../../hooks/useMetricData';
import { Button, LinkButton } from '../../ui/components/Button';
import { EmptyState } from '../../ui/components/EmptyState';
import { Card, SectionHeader } from '../../ui/components/Layout';
import { LineChart, toChart } from '../../ui/components/LineChart';
import { fmtDelta, fmtWeekdayDate, formatterFor, METRIC_LABELS, periodPhrase, spokenPeriod } from '../../ui/format';
import { space, type } from '../../ui/theme';
import { metricStyles, PAGE } from './styles';
import { Summary } from './Summary';

type Props = { metric: BodyMetric; weight: MetricData; profile: Profile; titleRef: RefObject<Text | null> };

/** IMC, % gordura, massa magra or TMB: line of the derived series + estimate notice + values per weighing. */
export function BodyView({ metric, weight, profile, titleRef }: Props) {
  const { period } = usePeriod();
  const data = useMemo(() => bodyData(weight, profile, metric, period), [weight, profile, metric, period]);
  const missing = missingFor(metric, profile);
  const adult = isAdult(profile);
  return (
    <>
      <Card>
        <Text ref={titleRef} accessibilityRole="header" style={type.label}>
          {`${METRIC_LABELS[metric].long} · estimativa`}
        </Text>
        <BodyChart
          metric={metric}
          data={data}
          missing={missing.length > 0}
          loading={weight.loading}
          profile={profile}
        />
        {adult === false && (metric === 'bmi' || metric === 'body_fat') ? (
          <Text style={[type.small, { marginTop: space.md }]}>{MINOR_NOTICE}</Text>
        ) : null}
        <Text style={[type.small, { marginTop: space.md }]}>
          {metric === 'bmi' ? BMI_DISCLAIMER : ESTIMATE_DISCLAIMER}
        </Text>
      </Card>
      {!missing.length ? <DerivedValues metric={metric} points={data.all} /> : null}
    </>
  );
}

type ChartProps = {
  metric: BodyMetric;
  data: ReturnType<typeof bodyData>;
  missing: boolean;
  loading: boolean;
  profile: Profile;
};

function BodyChart({ metric, data, missing, loading, profile }: ChartProps) {
  const nav = useAppNavigation();
  const { period } = usePeriod();
  const s: Stats | null = data.stats;
  const fmt = formatterFor(metric);
  if (missing)
    return (
      <View style={{ paddingVertical: space.lg, alignItems: 'flex-start' }}>
        <Text style={type.body}>{missingText(missingFor(metric, profile))}</Text>
        <LinkButton title="Completar perfil" onPress={() => openSettings(nav, 'profile')} />
      </View>
    );
  if (loading && !s) return <Text style={[type.small, { marginTop: space.md }]}>Carregando…</Text>;
  if (!s)
    return (
      <EmptyState
        title={`Sem pesagens ${periodPhrase(period)}`}
        text="Esta estimativa é calculada a partir do seu peso."
      />
    );
  const first = data.average7d[0]?.value ?? s.first;
  const last = data.average7d.at(-1)?.value ?? s.last;
  const label = METRIC_LABELS[metric].long;
  return (
    <>
      {data.points.length > 1 ? (
        <LineChart
          metric={metric}
          points={toChart(data.points)}
          movingAvg={toChart(data.average7d)}
          formatValue={fmt}
          summary={`${label}, ${spokenPeriod(period)}: de ${fmt(first)} para ${fmt(last)}. Estimativa calculada a partir do peso.`}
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
  );
}

/** Value of the derived metric for every day with a weighing, newest first. */
function DerivedValues({ metric, points }: { metric: BodyMetric; points: DailyPoint[] }) {
  const [limit, setLimit] = useState(PAGE);
  const fmt = formatterFor(metric);
  const derived = useMemo(() => [...points].reverse(), [points]);
  if (!derived.length) return null;
  return (
    <>
      <SectionHeader title="Valores calculados por pesagem" trailing={`${derived.length} dias`} />
      {derived.slice(0, limit).map(p => (
        <View key={p.date} style={metricStyles.record} accessible>
          <Text style={type.h3}>{fmt(p.value)}</Text>
          <Text style={type.small}>{fmtWeekdayDate(p.date)}</Text>
        </View>
      ))}
      {derived.length > limit ? (
        <Button secondary title="Mostrar mais" onPress={() => setLimit(l => l + PAGE)} />
      ) : null}
    </>
  );
}
