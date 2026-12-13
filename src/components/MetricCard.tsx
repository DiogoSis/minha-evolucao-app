import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { Skeleton } from './Layout';
import { TrendBadge, trendSpoken, type TrendBadgeProps } from './TrendBadge';
import type { UiMetric } from '../format';
import type { BodyMetric } from '../health/types';
import { colors, maxScale, metricColor, radius, space, type } from '../theme';

export type MetricCardProps = {
  metric: UiMetric | BodyMetric;
  title: string;
  value: string | null;
  unit?: string;
  caption: string;
  trend?: TrendBadgeProps;
  sparkline?: { x: number; y: number }[];
  footnote?: string;
  variant?: 'hero' | 'default';
  onPress?: () => void;
  state?: 'ok' | 'loading' | 'empty';
  emptyText?: string;
  /** Spoken value when the visible one is abbreviated. */
  spokenValue?: string;
  children?: ReactNode;
};

/** Small trend line without axes (decorative: the card label carries the numbers). */
export function Sparkline({ points, color }: { points: { x: number; y: number }[]; color: string }) {
  const [width, setWidth] = useState(0);
  const h = 40,
    pad = 5;
  if (points.length < 2) return null;
  const xs = points.map(p => p.x),
    ys = points.map(p => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sx = (x: number) => pad + ((x - x0) / (x1 - x0 || 1)) * (width - 2 * pad);
  const sy = (y: number) => h - pad - ((y - y0) / (y1 - y0 || 1)) * (h - 2 * pad);
  const last = points.at(-1)!;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={styles.spark}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
    >
      {width ? (
        <Svg width={width} height={h}>
          <Polyline
            points={points.map(p => `${sx(p.x)},${sy(p.y)}`).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <Circle cx={sx(last.x)} cy={sy(last.y)} r={4} fill={color} stroke={colors.surface} strokeWidth={2} />
        </Svg>
      ) : null}
    </View>
  );
}

export function MetricCard(props: MetricCardProps) {
  const {
    metric,
    title,
    value,
    unit,
    caption,
    trend,
    sparkline,
    footnote,
    variant = 'default',
    onPress,
    state = 'ok',
    emptyText,
    spokenValue,
    children,
  } = props;
  const hero = variant === 'hero';
  const shown = state === 'empty' ? null : value;
  const label = [
    title.toLowerCase().replace(/^./, c => c.toUpperCase()),
    state === 'loading'
      ? 'carregando'
      : shown == null
        ? (emptyText ?? 'sem dados')
        : (spokenValue ?? `${shown}${unit ? ` ${unit}` : ''}`),
    shown != null ? caption : null,
    trend && shown != null ? trendSpoken(trend) : null,
    footnote,
  ]
    .filter(Boolean)
    .join('. ');
  const body = (
    <>
      <View style={styles.titleRow}>
        <View style={[styles.swatch, { backgroundColor: metricColor[metric] }]} />
        <Text style={[type.label, { flexShrink: 1 }]}>{title}</Text>
      </View>
      {state === 'loading' ? (
        <View style={{ gap: space.sm, marginTop: space.md }}>
          <Skeleton width="45%" height={hero ? 56 : 32} />
          <Skeleton width="70%" height={14} />
        </View>
      ) : (
        <>
          <View style={styles.valueRow}>
            <Text maxFontSizeMultiplier={hero ? maxScale.hero : maxScale.value} style={hero ? type.hero : type.value}>
              {shown ?? '—'}
            </Text>
            {shown != null && unit ? <Text style={[styles.unit, hero && { fontSize: 22 }]}>{unit}</Text> : null}
          </View>
          <Text style={type.small}>{shown == null ? (emptyText ?? caption) : caption}</Text>
          {shown != null && trend ? <TrendBadge {...trend} /> : null}
          {shown != null && sparkline ? <Sparkline points={sparkline} color={metricColor[metric]} /> : null}
        </>
      )}
      {footnote ? <Text style={[type.small, { marginTop: space.md }]}>{footnote}</Text> : null}
    </>
  );
  if (onPress)
    return (
      <View style={styles.card}>
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint="Abre o detalhe da métrica"
          onPress={onPress}
        >
          {body}
        </Pressable>
        {children}
      </View>
    );
  return (
    <View style={styles.card}>
      <View accessible accessibilityLabel={label}>
        {body}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.xl,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: space.lg,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 4, height: 16, borderRadius: 2 },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: space.md,
    marginBottom: space.xs,
  },
  unit: { fontSize: 16, color: colors.inkMuted },
  spark: { height: 40, marginTop: space.md },
});
