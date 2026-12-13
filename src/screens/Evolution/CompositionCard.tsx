import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { openSettings, useAppNavigation } from '../../app/navigation';
import { usePeriod } from '../../app/PeriodContext';
import { ESTIMATE_DISCLAIMER, isAdult, MINOR_NOTICE, missingFor, missingForAll, missingText } from '../../domain/body';
import { BODY_METRICS, type BodyMetric, type Profile } from '../../domain/types';
import { bodyData, type MetricData } from '../../hooks/useMetricData';
import { LinkButton } from '../../ui/components/Button';
import { Card } from '../../ui/components/Layout';
import { Sparkline } from '../../ui/components/MetricCard';
import { fmtDelta, fmtValue, METRIC_LABELS, periodPhrase } from '../../ui/format';
import { colors, metricColor, space, type } from '../../ui/theme';

/** IMC, % gordura, massa magra and TMB over the period, computed from the weight series + profile. */
export function CompositionCard({ weight, profile }: { weight: MetricData; profile: Profile }) {
  const nav = useAppNavigation();
  const { period } = usePeriod();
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
  const missing = missingForAll(BODY_METRICS, profile);
  return (
    <Card>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={type.label}>
          Composição estimada
        </Text>
      </View>
      {shown.map(({ metric, data }) => (
        <CompositionRow
          key={metric}
          metric={metric}
          last={data.points.at(-1)!.value}
          change={data.change}
          sparkline={data.points.map((p, i) => ({ x: i, y: p.value }))}
          onOpen={() => nav.navigate('Metrics', { metric })}
        />
      ))}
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

type RowProps = {
  metric: BodyMetric;
  last: number;
  change: number | null;
  sparkline: { x: number; y: number }[];
  onOpen: () => void;
};

function CompositionRow({ metric, last, change, sparkline, onOpen }: RowProps) {
  const label = METRIC_LABELS[metric].long;
  const spokenChange =
    change != null ? `${fmtDelta(metric, change)} no período` : 'Variação aparece com mais pesagens.';
  return (
    <View style={styles.row}>
      <View accessible accessibilityLabel={`${label}: ${fmtValue(metric, last)}. ${spokenChange}`} style={styles.head}>
        <View style={[styles.swatch, { backgroundColor: metricColor[metric] }]} />
        <Text style={[type.body, { flex: 1, color: colors.ink }]}>{label}</Text>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[type.h3, { fontVariant: ['tabular-nums'] }]}>{fmtValue(metric, last)}</Text>
          <Text style={type.small}>{change != null ? fmtDelta(metric, change) : '—'}</Text>
        </View>
      </View>
      {sparkline.length > 1 ? <Sparkline points={sparkline} color={metricColor[metric]} /> : null}
      <View style={{ alignItems: 'flex-start' }}>
        <LinkButton title="Ver detalhes" accessibilityLabel={`Ver detalhes de ${label}`} onPress={onOpen} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 4, height: 16, borderRadius: 2 },
});
