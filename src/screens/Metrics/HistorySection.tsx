import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { isDemo } from '../../app/runtime';
import { dayKey } from '../../domain/dates';
import type { HealthSample, MetricType } from '../../domain/types';
import { useSampleActions } from '../../hooks/useData';
import { Button, LinkButton } from '../../ui/components/Button';
import { SectionHeader, screenStyles } from '../../ui/components/Layout';
import { confirmDestructive } from '../../ui/confirm';
import { fmtValue } from '../../ui/format';
import { colors, space, type } from '../../ui/theme';
import { metricStyles, PAGE } from './styles';
import { historyOrigin, historyWhen, isDeletable } from './viewModel';

/** Saved records of a stored metric, newest first, 50 at a time. */
export function HistorySection({
  metric,
  samples,
  loading,
}: {
  metric: MetricType;
  samples: HealthSample[];
  loading: boolean;
}) {
  const [limit, setLimit] = useState(PAGE);
  const history = [...samples].reverse();
  const today = dayKey(new Date());
  const fromWatch = history.some(s => s.source === 'health_connect');
  return (
    <>
      <SectionHeader title="Histórico" trailing={`${history.length} ${metric === 'steps' ? 'dias' : 'registros'}`} />
      {!history.length && !loading ? (
        <Text style={type.body}>
          {metric === 'weight'
            ? 'Suas pesagens salvas aparecem aqui.'
            : 'Os passos de cada dia aparecem aqui depois da sincronização.'}
        </Text>
      ) : null}
      {history.slice(0, limit).map(sample => (
        <HistoryRow key={sample.id} metric={metric} sample={sample} today={today} />
      ))}
      {history.length > limit ? (
        <Button secondary title="Mostrar mais" onPress={() => setLimit(l => l + PAGE)} />
      ) : null}
      {fromWatch ? (
        <Text style={[type.small, { marginTop: space.lg }]}>
          Passos vêm do total diário do Health Connect; se você excluir aqui, eles voltam na próxima sincronização.
        </Text>
      ) : null}
      {metric === 'weight' ? (
        <Text style={screenStyles.footer}>
          {isDemo ? 'Histórico de demonstração · Salvo neste celular' : 'Salvo neste celular · Peso, data e hora'}
        </Text>
      ) : null}
    </>
  );
}

function HistoryRow({ metric, sample, today }: { metric: MetricType; sample: HealthSample; today: string }) {
  const { deleteSample } = useSampleActions();
  const when = historyWhen(metric, sample, today);
  const value = fmtValue(metric, sample.value);
  const remove = () =>
    confirmDestructive({
      title: metric === 'weight' ? 'Excluir pesagem?' : 'Excluir registro?',
      message: `${value} será removido do histórico.`,
      confirm: 'Excluir',
      onConfirm: () => deleteSample(sample.id),
      error: { title: 'Não foi possível excluir', message: 'Tente novamente em instantes.' },
    });
  return (
    <View style={metricStyles.record}>
      <View style={{ flex: 1 }} accessible>
        <Text style={type.h3}>{value}</Text>
        {sample.source === 'demo' ? <Text style={styles.demoTag}>SIMULAÇÃO</Text> : null}
        <Text style={[type.small, { marginTop: 4 }]}>{`${when} · ${historyOrigin(metric, sample)}`}</Text>
      </View>
      {isDeletable(sample) ? (
        <LinkButton danger title="Excluir" accessibilityLabel={`Excluir registro de ${when}`} onPress={remove} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  demoTag: { color: colors.demoTag, fontSize: 10, fontWeight: '700', marginTop: 5 },
});
