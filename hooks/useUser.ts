import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { api } from '../lib/client';
import { startOutbox } from '../lib/outbox';

/** Для экранов, где нужен вход. Без входа отправляет на главную и потом возвращает обратно. */
export function useUser() {
  const { data, status, update } = useSession();
  const router = useRouter();
  const user = data?.user;

  useEffect(() => {
    if (status !== 'unauthenticated') return;
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    // next-auth считает вышедшим и того, у кого просто пропала связь. Верим только ответу сервера.
    const check = () =>
      api<{ user?: unknown }>('/api/auth/session')
        .then(session => {
          if (!active) return;
          if (session?.user) update();
          else router.replace(`/?next=${encodeURIComponent(router.asPath)}`);
        })
        .catch(() => {
          if (active) timer = setTimeout(check, 3000);
        });
    check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [status]); // eslint-disable-line

  useEffect(() => {
    if (user?.id) startOutbox(user.id);
  }, [user?.id]);

  return user;
}
