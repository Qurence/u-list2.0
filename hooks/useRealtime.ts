import { useEffect, useRef } from 'react';
import { api } from '../lib/client';

export interface RealtimeMessage {
  name: string;
  data: any;
}

/** Слушает личный канал и, если открыт список, канал списка. */
export function useRealtime(userId: string | undefined, listId: string | undefined, onMessage: (m: RealtimeMessage) => void) {
  const handler = useRef(onMessage);
  useEffect(() => {
    handler.current = onMessage;
  });

  useEffect(() => {
    if (!userId) return;
    let closed = false;
    let close = () => {};
    // Библиотека тяжёлая, поэтому грузим её после первого экрана
    import('ably').then(({ Realtime }) => {
      if (closed) return;
      const client = new Realtime({
        authCallback: (_, done) => {
          api<any>(`/api/realtime-token${listId ? `?list=${listId}` : ''}`)
            .then(token => done(null, token))
            .catch(error => done(error.message, null));
        },
      });
      close = () => client.close();
      const listen = (channel: string) =>
        client.channels
          .get(channel)
          .subscribe(m => handler.current({ name: m.name ?? '', data: m.data }))
          .catch(() => {});
      listen(`user-${userId}`);
      if (listId) listen(`list-${listId}`);
    }).catch(() => {});
    return () => {
      closed = true;
      close();
    };
  }, [userId, listId]);
}
