import { StyleSheet, Text, View } from 'react-native';
import { fmtDelta, spokenDelta } from '../format';
import { colors, radius, space } from '../theme';
import type { BodyMetric, MetricType } from '../../domain/types';
import type { Direction } from '../../domain/comparison';

export type TrendBadgeProps = {
  metric: MetricType | BodyMetric;
  delta: number | null;
  direction: Direction;
  compareLabel: string;
};

const STATE: Record<Direction, string> = {
  toward: 'rumo à meta',
  away: 'afastando da meta',
  stable: 'estável',
  none: '',
};

/** Spoken version, without glyphs: "Queda de 0,80 quilos vs. 30 dias anteriores, rumo à meta". */
export function trendSpoken({ metric, delta, direction, compareLabel }: TrendBadgeProps): string {
  if (delta == null) return '';
  const change = direction === 'stable' ? 'Estável' : spokenDelta(metric, delta).replace(/^./, c => c.toUpperCase());
  return `${change} ${compareLabel}${direction === 'toward' || direction === 'away' ? `, ${STATE[direction]}` : ''}`;
}

/** "↓ −0,80 kg · rumo à meta" · "→ estável". Never red/green: only "rumo à meta" gets the tinted style. */
export function TrendBadge(props: TrendBadgeProps) {
  const { metric, delta, direction, compareLabel } = props;
  if (delta == null) return null;
  const stable = direction === 'stable';
  const text = stable
    ? '→ estável'
    : `${delta > 0 ? '↑' : '↓'} ${fmtDelta(metric, delta)}${STATE[direction] ? ` · ${STATE[direction]}` : ''}`;
  const toward = direction === 'toward';
  return (
    <View accessible accessibilityLabel={trendSpoken(props)} style={styles.row}>
      <View style={[styles.badge, { backgroundColor: toward ? colors.towardBg : colors.neutralBg }]}>
        <Text style={[styles.text, { color: toward ? colors.towardInk : colors.neutralInk }]}>{text}</Text>
      </View>
      <Text style={styles.compare}>{compareLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  text: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  compare: { fontSize: 12, color: colors.inkMuted },
});
