import { EmptyState } from './EmptyState';

/** Read failure of the local data, with a retry. */
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      tone="error"
      title="Não foi possível abrir seus dados"
      text="Algo falhou ao ler o celular. Tente novamente."
      action={{ title: 'Tentar novamente', onPress: onRetry }}
    />
  );
}
