import { useCallback, useEffect, useState } from 'react';
import { api, messageOf, store } from '../lib/client';
import { onOutbox } from '../lib/outbox';
import type { ListSummary } from '../lib/types';
import { useRealtime } from './useRealtime';
import { useRefresh } from './useRefresh';

export function useLists(userId: string | undefined) {
  const [lists, setLists] = useState<ListSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const fresh = await api<ListSummary[]>('/api/lists');
      setLists(fresh);
      setError(null);
      store.set(`${userId}:lists`, fresh);
    } catch (e) {
      setError(messageOf(e));
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    setLists(store.get<ListSummary[]>(`${userId}:lists`));
    load();
    return onOutbox(event => event.type === 'change' && load());
  }, [userId, load]);

  useRefresh(load);
  useRealtime(userId, undefined, load);

  return { lists, error, reload: load };
}
