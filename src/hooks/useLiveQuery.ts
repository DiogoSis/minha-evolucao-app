// Reactive reads: run a query now and again whenever one of its data topics changes (see data/events).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { onDataChanged } from '../data/events';
import type { DataTopic } from '../domain/types';

export type AsyncState<T> = { data: T; loading: boolean; error: string | null; reload: () => Promise<void> };

const LOAD_ERROR = 'Não foi possível carregar seus dados. Tente novamente.';

type Result<T> = { token: string | null; data: T; error: string | null };

/**
 * Loads `load()` now, whenever `key` changes and whenever one of `topics` is announced. Keeps the previous
 * data while reloading; a newer request always wins over an older one still in flight.
 */
export function useLiveQuery<T>(
  load: () => Promise<T>,
  initial: T,
  topics: readonly DataTopic[],
  key: string,
): AsyncState<T> {
  const loadRef = useRef(load);
  useLayoutEffect(() => {
    loadRef.current = load;
  });

  // Every reload request (topic announced, reload()) bumps the request number; key + request = token.
  const [request, setRequest] = useState(0);
  const token = `${key}#${request}`;
  const [result, setResult] = useState<Result<T>>({ token: null, data: initial, error: null });
  const waiting = useRef<(() => void)[]>([]);

  useEffect(() => {
    let current = true;
    const settle = (next: (previous: Result<T>) => Result<T>) => {
      if (!current) return;
      setResult(next);
      waiting.current.splice(0).forEach(resolve => resolve());
    };
    loadRef.current().then(
      data => settle(() => ({ token, data, error: null })),
      () => settle(previous => ({ token, data: previous.data, error: LOAD_ERROR })),
    );
    return () => {
      current = false;
    };
  }, [token]);

  const topicList = topics.join('|');
  useEffect(() => {
    const wanted = new Set(topicList.split('|'));
    return onDataChanged(changed => {
      if ([...changed].some(topic => wanted.has(topic))) setRequest(r => r + 1);
    });
  }, [topicList]);

  const reload = useCallback(
    () =>
      new Promise<void>(resolve => {
        waiting.current.push(resolve);
        setRequest(r => r + 1);
      }),
    [],
  );

  return { data: result.data, loading: result.token !== token, error: result.error, reload };
}
