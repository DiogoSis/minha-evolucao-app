import { DAY_MS, toDate } from '../../domain/dates';
import { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { fmtMonthYear, fmtShortDate, num } from '../format';
import { chart, colors, metricColor, radius, space } from '../theme';
import type { BodyMetric, MetricType } from '../../domain/types';
import { lineScale } from '../../domain/chartScale';
import type { DailyPoint } from '../../domain/series';

export type ChartPoint = { t: number; v: number };
/** Daily points → chart points (each day at local noon). */
export const toChart = (points: readonly DailyPoint[]): ChartPoint[] =>
  points.map(p => ({ t: toDate(p.date).getTime(), v: p.value }));
export type LineChartProps = {
  metric: MetricType | BodyMetric;
  points: ChartPoint[];
  movingAvg?: ChartPoint[];
  goal?: number;
  height?: number;
  formatValue: (v: number) => string;
  summary: string;
  goalLabel?: string;
};

const LEFT = 40,
  RIGHT = 8,
  TOP = 22,
  BOTTOM = 24;

/** One metric, one axis. Raw daily dots behind the 7-day average; press and drag to read a day. */
export function LineChart({
  metric,
  points,
  movingAvg,
  goal,
  height = 200,
  formatValue,
  summary,
  goalLabel,
}: LineChartProps) {
  const [width, setWidth] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const line = movingAvg?.length ? movingAvg : points;
  if (points.length < 2 && line.length < 2) return null;
  const color = metricColor[metric];
  const all = [...points, ...line];
  const scale = lineScale([...all.map(p => p.v), ...(goal != null ? [goal] : [])]);
  const t0 = Math.min(...all.map(p => p.t)),
    t1 = Math.max(...all.map(p => p.t));
  const plotW = Math.max(1, width - LEFT - RIGHT),
    plotH = height - TOP - BOTTOM;
  const x = (t: number) => LEFT + ((t - t0) / (t1 - t0 || 1)) * plotW;
  const y = (v: number) => TOP + (1 - (v - scale.min) / (scale.max - scale.min || 1)) * plotH;
  const longSpan = t1 - t0 > 365 * DAY_MS;
  const dateLabel = (t: number) => (longSpan ? fmtMonthYear(t) : fmtShortDate(t));
  const step = scale.ticks.length > 1 ? scale.ticks[1] - scale.ticks[0] : 1;
  const tick = (v: number) => num(v, Number.isInteger(step) ? 0 : step < 0.1 ? 2 : 1);
  const last = line.at(-1)!;

  const onTouch = (e: GestureResponderEvent) => {
    const tx = t0 + ((e.nativeEvent.locationX - LEFT) / plotW) * (t1 - t0);
    let best = 0;
    line.forEach((p, i) => {
      if (Math.abs(p.t - tx) < Math.abs(line[best].t - tx)) best = i;
    });
    setScrub(best);
  };
  const scrubbed = scrub != null ? line[scrub] : null;
  const raw = scrubbed ? points.find(p => p.t === scrubbed.t) : undefined;
  const tip = scrubbed
    ? [
        fmtShortDate(scrubbed.t),
        movingAvg?.length ? `média ${formatValue(scrubbed.v)}` : formatValue(scrubbed.v),
        movingAvg?.length && raw ? `dia ${formatValue(raw.v)}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
      style={{ height, marginTop: space.md }}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={onTouch}
      onResponderMove={onTouch}
      onResponderRelease={() => setScrub(null)}
      onResponderTerminate={() => setScrub(null)}
    >
      {width ? (
        <Svg width={width} height={height}>
          {scale.ticks.map(t => (
            <G key={t}>
              <Line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} stroke={chart.grid} strokeWidth={1} />
              <SvgText x={LEFT - 6} y={y(t) + 4} fontSize={chart.axisSize} fill={chart.axisText} textAnchor="end">
                {tick(t)}
              </SvgText>
            </G>
          ))}
          <Line
            x1={LEFT}
            x2={width - RIGHT}
            y1={TOP + plotH}
            y2={TOP + plotH}
            stroke={chart.baseline}
            strokeWidth={1}
          />
          {[t0, (t0 + t1) / 2, t1].map((t, i) => (
            <SvgText
              key={i}
              x={x(t)}
              y={height - 6}
              fontSize={chart.axisSize}
              fill={chart.axisText}
              textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
            >
              {dateLabel(t)}
            </SvgText>
          ))}
          {goal != null ? (
            <G>
              <Line
                x1={LEFT}
                x2={width - RIGHT}
                y1={y(goal)}
                y2={y(goal)}
                stroke={chart.goal}
                strokeWidth={chart.goalWidth}
                strokeDasharray={chart.goalDash}
              />
              <SvgText
                x={width - RIGHT}
                y={y(goal) - 5}
                fontSize={chart.axisSize}
                fill={colors.inkMuted}
                textAnchor="end"
              >
                {goalLabel ?? `Meta ${formatValue(goal)}`}
              </SvgText>
            </G>
          ) : null}
          {movingAvg?.length && points.length <= 120
            ? points.map(p => (
                <Circle
                  key={p.t}
                  cx={x(p.t)}
                  cy={y(p.v)}
                  r={chart.pointRadius}
                  fill={color}
                  opacity={chart.rawOpacity}
                />
              ))
            : null}
          <Polyline
            points={line.map(p => `${x(p.t)},${y(p.v)}`).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth={chart.lineWidth}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <Circle
            cx={x(last.t)}
            cy={y(last.v)}
            r={chart.pointRadius}
            fill={color}
            stroke={colors.surface}
            strokeWidth={2}
          />
          <SvgText
            x={Math.min(x(last.t), width - RIGHT)}
            y={Math.max(12, y(last.v) - 10)}
            fontSize={13}
            fontWeight="600"
            fill={colors.ink}
            textAnchor="end"
          >
            {formatValue(last.v)}
          </SvgText>
          {scrubbed ? (
            <Line
              x1={x(scrubbed.t)}
              x2={x(scrubbed.t)}
              y1={TOP}
              y2={TOP + plotH}
              stroke={chart.scrub}
              strokeWidth={1}
            />
          ) : null}
        </Svg>
      ) : null}
      {scrubbed ? (
        <View
          pointerEvents="none"
          style={[styles.tip, { left: Math.max(0, Math.min(x(scrubbed.t) - 110, width - 220)) }]}
        >
          <Text style={styles.tipText}>{tip}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tip: {
    position: 'absolute',
    top: -4,
    width: 220,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 6,
  },
  tipText: { fontSize: 12, color: colors.ink, fontVariant: ['tabular-nums'], textAlign: 'center' },
});
