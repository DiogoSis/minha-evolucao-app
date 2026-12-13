import { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { fmtShortDate, fmtWeekdayDate, num } from '../format';
import { chart, colors, radius, space } from '../theme';
import { countScale } from '../../domain/chartScale';

export type Bar = { date: string; value: number };
export type BarChartProps = {
  bars: readonly Bar[];
  color: string;
  formatValue: (v: number) => string;
  summary: string;
  /** Bars are weekly means (labelled "semana de …"). */
  weekly?: boolean;
  /** Day still in progress, drawn lighter and read as "(parcial)". */
  partialDate?: string;
  goal?: number;
  height?: number;
};

/** Rect with only the top corners rounded. */
function topRounded(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

/** "8 mil", "12,5 mil", "500". */
const tickLabel = (v: number) => (v >= 1000 ? `${num(v / 1000, v % 1000 ? 1 : 0)} mil` : num(v));

const LEFT = 44,
  RIGHT = 8,
  TOP = 22,
  BOTTOM = 24;

/** Counts per day (or weekly means), axis from zero. Tap a bar to read it. */
export function BarChart({
  bars,
  color,
  formatValue,
  summary,
  weekly = false,
  partialDate,
  goal,
  height = 180,
}: BarChartProps) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  if (!bars.length) return null;
  const scale = countScale(Math.max(...bars.map(b => b.value), goal ?? 0));
  const plotW = Math.max(1, width - LEFT - RIGHT),
    plotH = height - TOP - BOTTOM;
  const slot = plotW / bars.length,
    barW = Math.max(1, slot - chart.barGap);
  const y = (v: number) => TOP + plotH - (v / (scale.max || 1)) * plotH;
  const pick = (e: GestureResponderEvent) => {
    const i = Math.floor((e.nativeEvent.locationX - LEFT) / slot);
    if (i >= 0 && i < bars.length) setSelected(current => (current === i ? null : i));
  };
  const sel = selected != null ? bars[selected] : null;
  const tip = sel
    ? [
        weekly ? `semana de ${fmtShortDate(sel.date)}` : fmtWeekdayDate(sel.date),
        `${weekly ? 'média ' : ''}${formatValue(sel.value)}${!weekly && sel.date === partialDate ? ' (parcial)' : ''}`,
      ].join(' · ')
    : '';

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
      accessibilityHint="Toque em uma barra para ler o valor"
      style={{ height, marginTop: space.md }}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderRelease={pick}
    >
      {width ? (
        <Svg width={width} height={height}>
          {scale.ticks.map(t => (
            <G key={t}>
              {t ? <Line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} stroke={chart.grid} strokeWidth={1} /> : null}
              <SvgText x={LEFT - 6} y={y(t) + 4} fontSize={chart.axisSize} fill={chart.axisText} textAnchor="end">
                {tickLabel(t)}
              </SvgText>
            </G>
          ))}
          {bars.map((b, i) => {
            const x = LEFT + i * slot + chart.barGap / 2;
            const partial = !weekly && b.date === partialDate;
            const faded = selected != null && selected !== i ? 0.5 : partial ? 0.45 : 1;
            return (
              <Path
                key={b.date}
                d={topRounded(x, y(b.value), barW, Math.max(0, y(0) - y(b.value)), chart.barRadius)}
                fill={color}
                opacity={faded}
              />
            );
          })}
          <Line x1={LEFT} x2={width - RIGHT} y1={y(0)} y2={y(0)} stroke={chart.baseline} strokeWidth={1} />
          {[0, Math.floor((bars.length - 1) / 2), bars.length - 1]
            .filter((v, i, a) => a.indexOf(v) === i)
            .map((i, k, list) => (
              <SvgText
                key={i}
                x={LEFT + i * slot + slot / 2}
                y={height - 6}
                fontSize={chart.axisSize}
                fill={chart.axisText}
                textAnchor={
                  list.length > 1 && k === 0 ? 'start' : k === list.length - 1 && list.length > 1 ? 'end' : 'middle'
                }
              >
                {fmtShortDate(bars[i].date)}
              </SvgText>
            ))}
          {goal ? (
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
              >{`Meta ${formatValue(goal)}`}</SvgText>
            </G>
          ) : null}
        </Svg>
      ) : null}
      {sel ? (
        <View pointerEvents="none" style={styles.tip}>
          <Text accessibilityLiveRegion="polite" style={styles.tipText}>
            {tip}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tip: {
    position: 'absolute',
    top: -4,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 6,
  },
  tipText: { fontSize: 12, color: colors.ink, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
