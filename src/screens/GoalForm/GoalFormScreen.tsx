import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { RootParams } from '../../app/navigation';
import { GOAL_METRICS } from '../../domain/goals';
import { METRIC_UNITS } from '../../domain/types';
import { Button, LinkButton } from '../../ui/components/Button';
import { MetricChips, screenStyles } from '../../ui/components/Layout';
import { Segmented } from '../../ui/components/Segmented';
import { fmtDayMonth, METRIC_LABELS } from '../../ui/format';
import { colors, radius, space, touch, type } from '../../ui/theme';
import { useGoalForm, type Deadline } from './useGoalForm';

export function GoalFormScreen({ route, navigation }: NativeStackScreenProps<RootParams, 'GoalForm'>) {
  const form = useGoalForm(route.params?.metric, () => navigation.goBack());
  const { metric, existing, direction, current, fmt } = form;

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'Editar meta' : 'Nova meta' });
  }, [navigation, existing]);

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
          <MetricChips value={metric} onChange={form.setMetric} metrics={GOAL_METRICS} />
        )}

        <Text style={[type.label, styles.field]}>Objetivo</Text>
        <Segmented
          label="Objetivo"
          value={direction}
          onChange={form.setDirection}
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
            value={form.text}
            onChangeText={form.setText}
            placeholder={metric === 'steps' ? '8000' : current != null ? fmt(current).split(' ')[0] : ''}
            placeholderTextColor={colors.inkMuted}
          />
          <Text style={type.body}>{METRIC_UNITS[metric]}</Text>
        </View>
        <Text style={[type.small, { marginTop: space.xs }]}>
          {current != null
            ? `Agora: ${fmt(current)} (média de 7 dias${metric === 'steps' ? ' completos' : ''})`
            : 'Ainda sem dados recentes para comparar.'}
        </Text>
        <Text accessibilityLiveRegion="polite" style={[type.small, styles.error]}>
          {form.error ?? ''}
        </Text>

        {direction !== 'keep' ? (
          <>
            <Text style={[type.label, styles.field]}>Prazo</Text>
            <Segmented label="Prazo" value={form.deadline} onChange={form.setDeadline} options={deadlines} />
          </>
        ) : null}

        <Button
          title={form.saving ? 'Salvando…' : 'Salvar meta'}
          onPress={() => void form.save()}
          disabled={form.saving}
        />
        {existing ? (
          <View style={{ alignItems: 'center', marginTop: space.lg }}>
            <LinkButton danger title="Remover meta" onPress={form.remove} />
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
