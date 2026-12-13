// Goals, export and demo data sections of Ajustes.
import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, Text, View } from 'react-native';
import { useAppNavigation } from '../../app/navigation';
import { isDemo } from '../../app/runtime';
import type { MetricType } from '../../domain/types';
import { useGoals, useSampleCounts } from '../../hooks/useData';
import { useSync } from '../../hooks/useSync';
import { shareBackup, shareCsv } from '../../platform/share/shareExport';
import { Button } from '../../ui/components/Button';
import { SectionHeader } from '../../ui/components/Layout';
import { confirmDestructive } from '../../ui/confirm';
import { METRIC_LABELS, num } from '../../ui/format';
import { colors, space, type } from '../../ui/theme';
import { settingsStyles } from './StatusBlock';
import type { Busy } from './types';
import { goalText, totalOf } from './viewModel';

export function GoalsList() {
  const nav = useAppNavigation();
  const { data: goals } = useGoals();
  return (
    <>
      {goals.length ? (
        goals.map(goal => {
          const text = goalText(goal);
          return (
            <Pressable
              key={goal.id}
              accessibilityRole="button"
              accessibilityLabel={`${text}. Editar meta`}
              style={settingsStyles.row}
              onPress={() => nav.navigate('GoalForm', { metric: goal.type })}
            >
              <Text style={[type.body, { flex: 1, color: colors.ink }]}>{text}</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
            </Pressable>
          );
        })
      ) : (
        <Text style={type.body}>Nenhuma meta ainda. Uma meta ajuda a ver o caminho, sem pressa.</Text>
      )}
      <Button secondary icon="add" title="Nova meta" onPress={() => nav.navigate('GoalForm')} />
    </>
  );
}

const EXPORT_TYPES: MetricType[] = ['weight', 'steps'];

function exportFailed(error: unknown) {
  const unavailable = error instanceof Error && /compartilhamento/i.test(error.message);
  Alert.alert(
    'Não foi possível exportar',
    unavailable ? 'Compartilhamento indisponível neste celular.' : 'Tente novamente.',
  );
}

/** CSV per metric and the full JSON backup, through the share sheet. */
export function ExportList({ busy, run }: Busy) {
  const counts = useSampleCounts().data;
  return (
    <>
      <Text style={[type.body, { marginBottom: space.sm }]}>
        Leve seus dados para uma planilha ou guarde uma cópia.
      </Text>
      {EXPORT_TYPES.map(t => {
        const n = totalOf(counts, c => c.type === t);
        const label = METRIC_LABELS[t].short;
        return (
          <View key={t} style={settingsStyles.row}>
            <Text style={[type.body, { flex: 1, color: colors.ink }]}>
              {`${label} · ${n ? `${num(n)} registros` : 'Sem registros'}`}
            </Text>
            <View style={{ minWidth: 112 }}>
              <Button
                secondary
                title={busy === t ? 'Gerando…' : 'CSV'}
                disabled={!n || !!busy}
                accessibilityHint={`Exporta ${label.toLowerCase()} em planilha`}
                onPress={() => void run(t, () => shareCsv(t), exportFailed)}
              />
            </View>
          </View>
        );
      })}
      <View style={[settingsStyles.row, { borderBottomWidth: 0 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[type.body, { color: colors.ink }]}>Backup completo (JSON)</Text>
          <Text style={type.small}>Todas as métricas, metas, conexões e perfil, para guardar ou restaurar depois.</Text>
        </View>
      </View>
      <Button
        title={busy === 'backup' ? 'Gerando…' : 'Exportar backup'}
        disabled={!!busy || !counts.length}
        onPress={() => void run('backup', shareBackup, exportFailed)}
      />
    </>
  );
}

/** Only while simulated records exist. */
export function DemoSection() {
  const counts = useSampleCounts().data;
  const sync = useSync();
  const demoCount = totalOf(counts, c => c.source === 'demo');
  if (!demoCount) return null;
  const clear = () =>
    confirmDestructive({
      title: 'Apagar dados de demonstração?',
      message: 'Só os registros simulados saem. Pesagens reais e dados do relógio continuam salvos.',
      confirm: 'Apagar',
      onConfirm: async () => {
        const removed = await sync.clearDemoData();
        Alert.alert('Pronto', `${num(removed)} registros simulados foram apagados.`);
      },
      error: { title: 'Não foi possível apagar', message: 'Tente novamente em instantes.' },
    });
  return (
    <>
      <SectionHeader title="Dados de demonstração" />
      <Text style={type.body}>
        {`${num(demoCount)} registros simulados.${isDemo ? ' No modo demonstração eles voltam na próxima vez que você abrir o app.' : ''}`}
      </Text>
      <Button secondary title="Apagar dados de demonstração" onPress={clear} />
    </>
  );
}
