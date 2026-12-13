import { useMemo } from 'react';
import { goalProgress, goalReachedAt } from '../../domain/goals';
import { completeDays, dailySeries } from '../../domain/series';
import type { Goal } from '../../domain/types';
import { useSamples } from '../../hooks/useData';
import { formatterFor, METRIC_LABELS } from '../format';
import { GoalProgress } from './GoalProgress';

/** GoalProgress fed with every sample since the goal started (steps: only finished days). */
export function GoalProgressFor({ goal, onEdit }: { goal: Goal; onEdit?: () => void }) {
  const { data } = useSamples(goal.type, { from: goal.startAt });
  const points = useMemo(
    () => (goal.type === 'steps' ? completeDays(dailySeries(data)) : dailySeries(data)),
    [data, goal.type],
  );
  const progress = useMemo(() => goalProgress(goal, points), [goal, points]);
  if (!progress) return null;
  return (
    <GoalProgress
      goal={goal}
      metricLabel={METRIC_LABELS[goal.type].short}
      startValue={progress.start}
      currentValue={progress.current}
      percent={progress.percent}
      ratePerWeek={progress.ratePerWeek}
      projectedAt={progress.projectedDate}
      formatValue={formatterFor(goal.type)}
      onEdit={onEdit}
      achievedAt={progress.achieved ? goalReachedAt(goal, points) : null}
    />
  );
}
