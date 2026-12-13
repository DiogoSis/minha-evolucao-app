import { useCallback, useState } from 'react';

/**
 * One async action at a time, identified by a key (to show "Salvando…" on the right button).
 * `run` ignores calls while another action is busy; errors go to `onError`.
 */
export function useBusy<K extends string>() {
  const [busy, setBusy] = useState<K | null>(null);
  const run = useCallback(
    async (key: K, task: () => Promise<void>, onError: (error: unknown) => void) => {
      if (busy) return;
      setBusy(key);
      try {
        await task();
      } catch (error) {
        onError(error);
      } finally {
        setBusy(null);
      }
    },
    [busy],
  );
  return { busy, run };
}
