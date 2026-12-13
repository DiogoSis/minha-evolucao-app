import { openSettings, useAppNavigation } from '../../app/navigation';
import { useSync } from '../../hooks/useSync';
import { EmptyState } from '../../ui/components/EmptyState';
import { evolutionEmpty } from './viewModel';

/** "Sua evolução começa aqui", with the next step for what is connected. */
export function EvolutionEmptyState({ scale, watch }: { scale: boolean; watch: boolean }) {
  const nav = useAppNavigation();
  const sync = useSync();
  const { text, action } = evolutionEmpty(scale, watch);
  const actions = {
    connect: { title: 'Conectar em Ajustes', onPress: () => openSettings(nav, 'connections') },
    weigh: {
      title: 'Pesar agora',
      onPress: () => nav.navigate('Metrics', { metric: 'weight', focusCapture: true, request: Date.now() }),
    },
    sync: {
      title: sync.status === 'syncing' ? 'Sincronizando…' : 'Sincronizar agora',
      onPress: () => void sync.sync(),
    },
  };
  return <EmptyState title="Sua evolução começa aqui" text={text} action={actions[action]} />;
}
