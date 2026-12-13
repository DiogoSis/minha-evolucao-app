import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { Alert } from 'react-native';
import { deadlineAfter, DEFAULT_DIRECTION, parseCount, parseDecimal, validateGoalTarget } from '../../domain/goals';
import type { Goal, MetricType } from '../../domain/types';
import { useGoals } from '../../hooks/useData';
import { useMetricData } from '../../hooks/useMetricData';
import { confirmDestructive } from '../../ui/confirm';
import { formatterFor, METRIC_LABELS } from '../../ui/format';

export type Deadline = 'keep' | 'none' | 1 | 3 | 6;

/** How a saved target shows in the input ("75,00", "8000"). */
const targetText = (metric: MetricType, target: number | undefined) => {
  if (target == null) return '';
  return metric === 'weight' ? target.toFixed(2).replace('.', ',') : String(Math.round(target));
};

/**
 * State, validation, save and remove of the goal form. There is one goal per metric: choosing a metric
 * fills the form from its goal (or the defaults).
 */
export function useGoalForm(initialMetric: MetricType | undefined, onDone: () => void) {
  const { data: goals, saveGoal, deleteGoal, loading } = useGoals();
  const [metric, setMetric] = useState<MetricType>(initialMetric ?? 'weight');
  const existing = goals.find(g => g.type === metric);
  const [direction, setDirection] = useState<Goal['direction']>(DEFAULT_DIRECTION[metric]);
  const [text, setText] = useState('');
  const [deadline, setDeadline] = useState<Deadline>('none');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const current = useMetricData(metric, '30d').average7d.at(-1)?.value ?? null;
  const fmt = formatterFor(metric);

  // Fill once per (metric, goal) after the goals load.
  const formFor = loading ? null : `${metric}|${existing?.id ?? ''}`;
  const [filledFor, setFilledFor] = useState<string | null>(null);
  if (formFor !== null && formFor !== filledFor) {
    setFilledFor(formFor);
    setDirection(existing?.direction ?? DEFAULT_DIRECTION[metric]);
    setText(targetText(metric, existing?.target));
    setDeadline(existing?.deadline ? 'keep' : 'none');
    setTried(false);
  }

  const target = metric === 'steps' ? parseCount(text) : parseDecimal(text);
  const error = validateGoalTarget(metric, direction, target, direction === 'keep' ? null : current, fmt);

  const save = async () => {
    setTried(true);
    if (error || target == null || saving) return;
    setSaving(true);
    const startAt = new Date().toISOString();
    const goal: Goal = { id: existing?.id ?? randomUUID(), type: metric, target, direction, startAt };
    const end =
      deadline === 'keep' ? existing?.deadline : deadline === 'none' ? undefined : deadlineAfter(startAt, deadline);
    if (end && direction !== 'keep') goal.deadline = end;
    try {
      await saveGoal(goal);
      onDone();
    } catch {
      Alert.alert('Não foi possível salvar a meta', 'Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!existing) return;
    confirmDestructive({
      title: 'Remover meta?',
      message: `A meta de ${METRIC_LABELS[metric].short.toLowerCase()} será removida. Seus registros continuam salvos.`,
      confirm: 'Remover',
      onConfirm: async () => {
        await deleteGoal(existing.id);
        onDone();
      },
      error: { title: 'Não foi possível remover a meta', message: 'Tente novamente.' },
    });
  };

  return {
    metric,
    setMetric,
    existing,
    direction,
    setDirection,
    text,
    setText,
    deadline,
    setDeadline,
    current,
    fmt,
    error: tried ? error : null,
    saving,
    save,
    remove,
  };
}
