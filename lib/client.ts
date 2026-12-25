/** Всё, что нужно только браузеру: запросы, локальный кеш, мелкие форматтеры. */

export class RequestError extends Error {
  /** status 0 — до сервера не достучались */
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function uid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export const ORIGIN = typeof window === 'undefined' ? '' : uid();

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Origin': ORIGIN },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new RequestError(0, 'Нет связи. Проверьте интернет.');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new RequestError(res.status, data?.error ?? 'Что-то пошло не так. Попробуйте ещё раз.');
  return data;
}

export const messageOf = (error: unknown) =>
  error instanceof RequestError ? error.message : 'Что-то пошло не так. Попробуйте ещё раз.';

const PREFIX = 'ulist:';

/** localStorage бывает недоступен или переполнен — приложение должно работать и без него. */
export const store = {
  get<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {}
  },
  remove(key: string) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {}
  },
  clear() {
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith(PREFIX))
        .forEach(k => localStorage.removeItem(k));
    } catch {}
  },
};

const HUES = ['mint', 'peach', 'sky', 'lilac', 'butter', 'rose'] as const;

/** Цвет списка постоянный: вычисляется из id, поэтому одинаков у всех участников. */
export function hueOf(id: string) {
  let hash = 7;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hue-${HUES[hash % HUES.length]}`;
}

export const displayName = (p: { name: string | null; email: string | null }) => p.name || p.email || 'Участник';

export function isIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function isStandalone() {
  return matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}
