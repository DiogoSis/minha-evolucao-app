import { randomUUID } from 'expo-crypto';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, LinkButton } from '../components/Button';
import { MetricChips, screenStyles } from '../components/Layout';
import { Segmented } from '../components/Segmented';
import { METRIC_LABELS, fmtDayMonth } from '../format';
import type { Goal } from '../health/types';
import { useGoals } from '../health/useHealth';
import {
  DEFAULT_DIRECTION,
  GOAL_METRICS,
  deadlineAfter,
  parseCount,
  parseDecimal,
  validateGoalTarget,
  type GoalMetric,
} from '../health/view';
import type { RootParams } from '../navigation';
import { colors, radius, space, touch, type } from '../theme';
import { formatterFor } from './shared';
import { useMetricData } from './useMetricData';

type Deadline = 'keep' | 'none' | 1 | 3 | 6;

const UNIT: Record<GoalMetric, string> = { weight: 'kg', steps: 'passos' };
export function GoalFormScreen({ route, navigation }: NativeStackScreenProps<RootParams, 'GoalForm'>) {
  const { data: goals, saveGoal, deleteGoal, loading } = useGoals();
  const [metric, setMetric] = useState<GoalMetric>(route.params?.metric ?? 'weight');
  const existing = goals.find(g => g.type === metric);
  const [direction, setDirection] = useState<Goal['direction']>(DEFAULT_DIRECTION[metric]);
  const [text, setText] = useState('');
  const [deadline, setDeadline] = useState<Deadline>('none');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const current = useMetricData(metric, '30d').average7d.at(-1)?.value ?? null;
  const fmt = formatterFor(metric);

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'Editar meta' : 'Nova meta' });
  }, [navigation, existing]);
  // Fill the form from the existing goal of this metric (one goal per metric), or the defaults.
  useEffect(() => {
    if (loading) return;
    setDirection(existing?.direction ?? DEFAULT_DIRECTION[metric]);
    const target = existing?.target;
    setText(
      target != null ? (metric === 'weight' ? target.toFixed(2).replace('.', ',') : String(Math.round(target))) : '',
    );
    setDeadline(existing?.deadline ? 'keep' : 'none');
    setTried(false);
  }, [metric, existing?.id, loading]); // eslint-disable-line react-hooks/exhaustive-deps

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
      navigation.goBack();
    } catch {
      Alert.alert('Não foi possível salvar a meta', 'Tente novamente.');
    } finally {
      setSaving(false);
    }
  };
  const remove = () =>
    existing &&
    Alert.alert(
      'Remover meta?',
      `A meta de ${METRIC_LABELS[metric].short.toLowerCase()} será removida. Seus registros continuam salvos.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteGoal(existing.id);
              navigation.goBack();
            } catch {
              Alert.alert('Não foi possível remover a meta', 'Tente novamente.');
            }
          },
        },
      ],
    );

  const deadlines: { value: Deadline; label: string }[] = [
    ...(existing?.deadline ? [{ value: 'keep' as const, label: `Até ${fmtDayMonth(existing.deadline)}` }] : []),
    { value: 'none', label: 'Sem prazo' },
    { value: 1, label: '1 mês' },
    { value: 3, label: '3 meses' },
    { value: 6, label: '6 meses' },
  ];

  return (
    <SafeAreaView edges={['bottom']} style={screenStyles.root}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={screenStyles.content}>
        <Text style={type.label}>Métrica</Text>
        {existing && route.params?.metric ? (
          <Text style={[type.h3, { marginTop: space.sm }]}>{METRIC_LABELS[metric].long}</Text>
        ) : (
          <MetricChips value={metric} onChange={setMetric} metrics={GOAL_METRICS} />
        )}

        <Text style={[type.label, styles.field]}>Objetivo</Text>
        <Segmented
          label="Objetivo"
          value={direction}
          onChange={setDirection}
          options={[
            { value: 'down', label: 'Diminuir' },
            { value: 'up', label: 'Aumentar' },
            { value: 'keep', label: 'Manter' },
          ]}
        />

        <Text style={[type.label, styles.field]}>Valor alvo</Text>
        <View style={styles.inputs}>
          <TextInput
            accessibilityLabel={`Valor alvo em ${METRIC_LABELS[metric].unit}`}
            style={[styles.input, { flex: 1 }]}
            keyboardType={metric === 'steps' ? 'number-pad' : 'decimal-pad'}
            value={text}
            onChangeText={setText}
            placeholder={metric === 'steps' ? '8000' : current != null ? fmt(current).split(' ')[0] : ''}
            placeholderTextColor={colors.inkMuted}
          />
          <Text style={type.body}>{UNIT[metric]}</Text>
        </View>
        <Text style={[type.small, { marginTop: space.xs }]}>
          {current != null
            ? `Agora: ${fmt(current)} (média de 7 dias${metric === 'steps' ? ' completos' : ''})`
            : 'Ainda sem dados recentes para comparar.'}
        </Text>
        <Text accessibilityLiveRegion="polite" style={[type.small, styles.error]}>
          {tried && error ? error : ''}
        </Text>

        {direction !== 'keep' ? (
          <>
            <Text style={[type.label, styles.field]}>Prazo</Text>
            <Segmented label="Prazo" value={deadline} onChange={setDeadline} options={deadlines} />
          </>
        ) : null}

        <Button title={saving ? 'Salvando…' : 'Salvar meta'} onPress={() => void save()} disabled={saving} />
        {existing ? (
          <View style={{ alignItems: 'center', marginTop: space.lg }}>
            <LinkButton danger title="Remover meta" onPress={remove} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: space.xl, marginBottom: space.sm },
  inputs: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: {
    minHeight: touch.min,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontSize: 17,
    color: colors.ink,
  },
  error: { marginTop: space.xs, minHeight: 20 },
});
