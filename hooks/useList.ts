import { useCallback, useEffect, useRef, useState } from 'react';
import { api, messageOf, ORIGIN, RequestError, store, uid } from '../lib/client';
import { enqueue, hasPending, isStuck, onOutbox } from '../lib/outbox';
import type { ListDetail, Product } from '../lib/types';
import { useRealtime } from './useRealtime';
import { useRefresh } from './useRefresh';

type Draft = Pick<Product, 'name' | 'quantity'>;

export function useList(userId: string | undefined, listId: string | undefined, onError: (message: string) => void) {
  const [list, setList] = useState<ListDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [waiting, setWaiting] = useState(false);
  // Пока свои изменения не дошли до сервера, его ответ устарел: запоминаем и перечитываем позже
  const stale = useRef(false);
  const report = useRef(onError);
  useEffect(() => {
    report.current = onError;
  });

  const key = `${userId}:list:${listId}`;

  const update = useCallback(
    (change: (products: Product[]) => Product[]) =>
      setList(prev => prev && { ...prev, products: change(prev.products) }),
    [],
  );

  const load = useCallback(async () => {
    if (!userId || !listId) return;
    if (hasPending(listId)) {
      stale.current = true;
      return;
    }
    try {
      const fresh = await api<ListDetail>(`/api/lists/${listId}`);
      if (hasPending(listId)) {
        stale.current = true;
        return;
      }
      stale.current = false;
      setList(fresh);
      setError(null);
    } catch (e) {
      if (e instanceof RequestError && e.status === 404) {
        store.remove(`${userId}:list:${listId}`);
        setGone(true);
      } else {
        setError(messageOf(e));
      }
    }
  }, [userId, listId]);

  useEffect(() => {
    if (!userId || !listId) return;
    setGone(false);
    setList(store.get<ListDetail>(`${userId}:list:${listId}`));
    load();
  }, [userId, listId, load]);

  useEffect(() => {
    if (list && list.id === listId) store.set(key, list);
  }, [list, key, listId]);

  useEffect(
    () =>
      onOutbox(event => {
        setWaiting(isStuck());
        if (event.type === 'rejected' && event.listId === listId) {
          report.current(event.error.message);
          stale.current = true;
        }
        if (listId && stale.current && !hasPending(listId)) load();
      }),
    [listId, load],
  );

  useRefresh(load);
  useRealtime(userId, listId, ({ name, data }) => {
    if (name === 'list-changed' || name === 'lists-changed') return void load();
    if (data?.origin === ORIGIN) return;
    if (listId && hasPending(listId)) {
      stale.current = true;
      return;
    }
    if (name === 'products-upsert') {
      const incoming = new Map((data.products as Product[]).map(p => [p.id, p]));
      update(products => [
        ...products.map(p => {
          const next = incoming.get(p.id);
          incoming.delete(p.id);
          return next ?? p;
        }),
        ...Array.from(incoming.values()),
      ]);
    }
    if (name === 'products-remove') update(products => products.filter(p => !data.ids.includes(p.id)));
  });

  const send = (method: 'POST' | 'PATCH' | 'DELETE', body: unknown) => listId && enqueue(listId, method, body);

  return {
    list,
    error,
    gone,
    waiting,
    reload: load,

    add(draft: Draft) {
      const product: Product = { id: uid(), checked: false, createdAt: new Date().toISOString(), ...draft };
      update(products => [...products, product]);
      send('POST', { items: [{ id: product.id, ...draft }] });
      return product.id;
    },
    edit(id: string, change: Partial<Pick<Product, 'name' | 'quantity' | 'checked'>>) {
      update(products => products.map(p => (p.id === id ? { ...p, ...change } : p)));
      send('PATCH', { productId: id, ...change });
    },
    uncheckAll() {
      update(products => products.map(p => ({ ...p, checked: false })));
      send('PATCH', { uncheckAll: true });
    },
    remove(removed: Product[]) {
      const ids = removed.map(p => p.id);
      update(products => products.filter(p => !ids.includes(p.id)));
      send('DELETE', { ids });
    },
    restore(removed: Product[]) {
      update(products => [...products, ...removed]);
      send('POST', { items: removed, restore: true });
    },
  };
}
