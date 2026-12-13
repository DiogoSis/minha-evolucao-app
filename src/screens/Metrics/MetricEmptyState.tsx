import { openSettings, useAppNavigation } from '../../app/navigation';
import type { MetricType } from '../../domain/types';
import { useVisibility, useWatchState } from '../../hooks/useDevices';
import { useSync } from '../../hooks/useSync';
import { EmptyState } from '../../ui/components/EmptyState';
import { metricEmpty } from './viewModel';

/** Chart card of a stored metric with nothing to show: first weighing, connect a device or allow access. */
export function MetricEmptyState({ metric }: { metric: MetricType }) {
  const nav = useAppNavigation();
  const sync = useSync();
  const watch = useWatchState();
  const scale = useVisibility('weight').connected;
  const watchConnected = useVisibility('steps').connected;
  const toConnections = () => openSettings(nav, 'connections');
  switch (metricEmpty(metric, scale, watchConnected, watch)) {
    case 'weigh_first':
      return (
        <EmptyState
          title="Sua primeira pesagem começa aqui"
          text="Inicie a captura, confira o peso e toque em salvar."
        />
      );
    case 'scale_off':
      return (
        <EmptyState
          title="Balança não conectada"
          text="Conecte a balança em Ajustes para registrar seu peso."
          action={{ title: 'Conectar em Ajustes', onPress: toConnections }}
        />
      );
    case 'watch_off':
      return (
        <EmptyState
          title="Relógio não conectado"
          text="Conecte o relógio em Ajustes para trazer os passos do Health Connect."
          action={{ title: 'Conectar em Ajustes', onPress: toConnections }}
        />
      );
    case 'no_permission':
      return (
        <EmptyState
          title="Sem acesso ao Health Connect"
          text="Permita a leitura de passos para ver esta métrica."
          action={{ title: 'Permitir acesso', onPress: () => void sync.requestPermissions() }}
        />
      );
    case 'no_steps':
      return (
        <EmptyState
          title="Nenhum passo ainda"
          text="Os passos aparecem aqui depois da sincronização com o Health Connect."
          action={{ title: 'Abrir Ajustes', onPress: toConnections }}
        />
      );
  }
}
