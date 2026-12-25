import { api, RequestError, store, uid } from './client';

/**
 * Очередь изменений продуктов. Экран меняется сразу, запросы уходят по одному и по порядку.
 * Без связи очередь ждёт в localStorage и отправляется, когда связь появится.
 * Повторная отправка безопасна: id продукта создаёт браузер.
 */
interface Op {
  key: string;
  userId: string;
  listId: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  body: unknown;
  tries: number;
}

export type OutboxEvent = { type: 'change' } | { type: 'rejected'; listId: string; error: RequestError };

let ops: Op[] = [];
let owner: string | null = null;
let running = false;
let offline = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<(event: OutboxEvent) => void>();

const emit = (event: OutboxEvent) => listeners.forEach(fn => fn(event));

function save() {
  if (ops.length) store.set('outbox', ops);
  else store.remove('outbox');
  emit({ type: 'change' });
}

export function startOutbox(userId: string) {
  if (owner === userId) return;
  owner = userId;
  ops = (store.get<Op[]>('outbox') ?? []).filter(op => op.userId === userId);
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && flush());
  flush();
}

export function enqueue(listId: string, method: Op['method'], body: unknown) {
  if (!owner) return;
  ops.push({ key: uid(), userId: owner, listId, method, body, tries: 0 });
  save();
  flush();
}

export const hasPending = (listId: string) => ops.some(op => op.listId === listId);
export const isStuck = () => offline && ops.length > 0;

export function onOutbox(fn: (event: OutboxEvent) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export function resetOutbox() {
  ops = [];
  owner = null;
  offline = false;
  clearTimeout(timer);
}

async function flush() {
  if (running) return;
  running = true;
  clearTimeout(timer);
  while (ops.length) {
    const op = ops[0];
    try {
      await api(`/api/lists/${op.listId}/products`, op.method, op.body);
      offline = false;
      ops = ops.filter(o => o.key !== op.key);
      save();
    } catch (e) {
      const error = e as RequestError;
      op.tries += 1;
      if (error.status === 0 || (error.status >= 500 && op.tries < 5)) {
        offline = true;
        save();
        timer = setTimeout(flush, error.status === 0 ? 5000 : 1000 * op.tries);
        break;
      }
      offline = false;
      ops = ops.filter(o => o.key !== op.key);
      save();
      emit({ type: 'rejected', listId: op.listId, error });
    }
  }
  running = false;
}
