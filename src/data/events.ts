import type { DataTopic } from '../domain/types.ts';

type Listener = (topics: ReadonlySet<DataTopic>) => void;
const listeners = new Set<Listener>();

/** Subscribe to data changes. Returns the unsubscribe function. */
export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitDataChanged(topics: Iterable<DataTopic>): void {
  const set = new Set(topics);
  if (!set.size) return;
  for (const listener of [...listeners]) {
    try {
      listener(set);
    } catch {
      /* a broken listener must not break the write */
    }
  }
}
