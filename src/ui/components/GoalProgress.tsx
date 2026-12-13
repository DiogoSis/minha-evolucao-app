import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { LinkButton } from './Button';
import { fmtDayMonth, fmtDelta } from '../format';
import { colors, radius, space, type } from '../theme';
import { KEEP_BAND } from '../../domain/goals';
import type { Goal, MetricType } from '../../domain/types';

export type GoalProgressProps = {
  goal: Goal;
  metricLabel: string;
  startValue: number;
  currentValue: number;
  percent: number;
  ratePerWeek: number | null;
  projectedAt: string | null;
  formatValue: (v: number) => string;
  onEdit?: () => void;
  /** Day the goal was reached (from the milestones), when known. */
  achievedAt?: string | null;
};

export function GoalProgress({
  goal,
  metricLabel,
  startValue,
  currentValue,
  percent,
  ratePerWeek,
  projectedAt,
  formatValue,
  onEdit,
  achievedAt,
}: GoalProgressProps) {
  const metric = goal.type as MetricType;
  const title = `Meta de ${metricLabel.toLowerCase()}: ${formatValue(goal.target)}`;
  let lines: string[];
  let achieved = false;
  if (goal.direction === 'keep') {
    const band = KEEP_BAND[metric] ?? 0;
    const inside = Math.abs(currentValue - goal.target) <= band;
    lines = [
      `Manter ${formatValue(goal.target)} ± ${formatValue(band)} · agora ${formatValue(currentValue)} · ${inside ? 'dentro da faixa' : 'fora da faixa'}`,
    ];
  } else {
    achieved = percent >= 100;
    lines = achieved
      ? [achievedAt ? `Meta atingida em ${fmtDayMonth(achievedAt)}. Que conquista!` : 'Meta atingida. Que conquista!']
      : [
          `${Math.round(percent)}% · de ${formatValue(startValue)} para ${formatValue(goal.target)} · agora ${formatValue(currentValue)}`,
          projectedAt && ratePerWeek != null
            ? `No ritmo atual (${fmtDelta(metric, ratePerWeek)}/semana), você chega lá por volta de ${fmtDayMonth(projectedAt)}.`
            : 'No ritmo atual, ainda não dá para prever uma data. Cada registro ajuda.',
        ];
    if (goal.deadline && !achieved) lines.push(`Prazo: ${fmtDayMonth(goal.deadline)}`);
  }
  return (
    <View style={styles.root}>
      <View
        accessible
        accessibilityRole={goal.direction === 'keep' ? undefined : 'progressbar'}
        accessibilityValue={goal.direction === 'keep' ? undefined : { min: 0, max: 100, now: Math.round(percent) }}
        accessibilityLabel={[title, ...lines].join('. ')}
      >
        <View style={styles.titleRow}>
          {achieved ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} /> : null}
          <Text style={[type.h3, { flexShrink: 1 }]}>{title}</Text>
        </View>
        {goal.direction !== 'keep' ? (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, percent))}%` }]} />
          </View>
        ) : null}
        {lines.map(line => (
          <Text key={line} style={[type.small, { marginTop: space.xs }]}>
            {line}
          </Text>
        ))}
      </View>
      {onEdit ? <LinkButton title="Editar meta" onPress={onEdit} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    marginTop: space.md,
    marginBottom: space.xs,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
});
