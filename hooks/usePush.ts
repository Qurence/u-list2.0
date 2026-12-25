import { useCallback, useEffect, useState } from 'react';
import { api, isIOS, isStandalone, messageOf, RequestError } from '../lib/client';
import type { PushPrefs } from '../lib/types';

export type PushStatus = 'loading' | 'needs-install' | 'unsupported' | 'unavailable' | 'denied' | 'off' | 'on';

const DEFAULTS: PushPrefs = { notifyInvites: true, notifyProducts: true };

function keyBytes(key: string) {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function currentSubscription() {
  if (!supported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export function usePush(userId: string | undefined) {
  const [status, setStatus] = useState<PushStatus>('loading');
  const [prefs, setPrefs] = useState<PushPrefs>(DEFAULTS);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    (async () => {
      if (!supported()) return isIOS() && !isStandalone() ? 'needs-install' : 'unsupported';
      const subscription = await currentSubscription();
      const { publicKey, device } = await api<{ publicKey: string | null; device: PushPrefs | null }>(
        '/api/push', 'POST', { endpoint: subscription?.endpoint },
      );
      if (!active) return 'loading';
      setPublicKey(publicKey);
      if (device) setPrefs(device);
      if (!publicKey) return 'unavailable';
      if (Notification.permission === 'denied') return 'denied';
      return subscription && device ? 'on' : 'off';
    })()
      .then((next: PushStatus) => active && setStatus(next))
      .catch(() => active && setStatus('unavailable'));
    return () => {
      active = false;
    };
  }, [userId]);

  const save = useCallback(async (subscription: PushSubscription, next: PushPrefs) => {
    setPrefs(await api<PushPrefs>('/api/push', 'PATCH', { subscription: subscription.toJSON(), prefs: next }));
  }, []);

  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof DOMException ? 'Не получилось включить уведомления на этом устройстве.' : messageOf(e));
    }
    setBusy(false);
  }, []);

  const enable = () =>
    run(async () => {
      // Запрос разрешения должен идти первым: iOS показывает его только сразу после нажатия
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return setStatus(permission === 'denied' ? 'denied' : 'off');
      const { pushManager } = await navigator.serviceWorker.ready;
      const options = { userVisibleOnly: true, applicationServerKey: keyBytes(publicKey!) };
      const subscribe = async () => save(await pushManager.subscribe(options), DEFAULTS);
      await subscribe().catch(async error => {
        if (error instanceof RequestError && error.status !== 502) throw error;
        // На устройстве осталась старая подписка: она отозвана или сделана с другим ключом
        await (await pushManager.getSubscription())?.unsubscribe();
        await subscribe();
      });
      setStatus('on');
    });

  const disable = () =>
    run(async () => {
      await forgetDevice();
      setStatus('off');
    });

  const change = (patch: Partial<PushPrefs>) =>
    run(async () => {
      const subscription = await currentSubscription();
      if (!subscription) return setStatus('off');
      await save(subscription, { ...prefs, ...patch });
    });

  return { status, prefs, error, busy, enable, disable, change };
}

/** Отписывает устройство, в том числе перед выходом из аккаунта. */
export async function forgetDevice() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await api('/api/push', 'DELETE', { endpoint: subscription.endpoint }).catch(() => {});
  await subscription.unsubscribe();
}
