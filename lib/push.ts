import webpush from 'web-push';
import type { Prisma, PushSubscription } from '@prisma/client';
import type { Me } from './api';
import { prisma } from './prisma';

const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;

export const pushPublicKey =
  VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && VAPID_SUBJECT ? VAPID_PUBLIC_KEY : null;

if (pushPublicKey) webpush.setVapidDetails(VAPID_SUBJECT!, VAPID_PUBLIC_KEY!, VAPID_PRIVATE_KEY!);

// Адрес присылает браузер, а запрос на него делает наш сервер, поэтому принимаем только известные службы
const PUSH_HOSTS = [
  'push.apple.com',
  'fcm.googleapis.com',
  'push.services.mozilla.com',
  'notify.windows.com',
];

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1000) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.port &&
      PUSH_HOSTS.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`))
    );
  } catch {
    return false;
  }
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  /** Новое уведомление с тем же tag заменяет старое */
  tag: string;
}

export async function sendTo(subscription: PushSubscription, message: PushMessage) {
  try {
    await webpush.sendNotification(
      { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
      JSON.stringify(message),
      { TTL: 24 * 60 * 60, timeout: 4000 },
    );
    return 'sent' as const;
  } catch (error: any) {
    // Подписка отозвана: приложение удалили или запретили уведомления
    if (error?.statusCode === 404 || error?.statusCode === 410) {
      await prisma.pushSubscription.deleteMany({ where: { id: subscription.id } });
      return 'gone' as const;
    }
    console.error('Push failed', error?.statusCode, error?.body || error?.message);
    return 'failed' as const;
  }
}

/** Уведомление — дополнение к действию: если оно не ушло, само действие всё равно выполнено. */
async function quietly(send: () => Promise<unknown>) {
  if (!pushPublicKey) return;
  try {
    await send();
  } catch (error) {
    console.error('Push failed', error);
  }
}

interface ListRef {
  id: string;
  name: string;
}

export const notifyInvited = (list: ListRef, me: Me, userId: string) =>
  quietly(async () => {
    const subscriptions = await prisma.pushSubscription.findMany({ where: { userId, notifyInvites: true } });
    const message = {
      title: 'Вас добавили в список',
      body: `${me.name} приглашает в «${list.name}»`,
      url: `/lists/${list.id}`,
      tag: `invite-${list.id}`,
    };
    await Promise.all(subscriptions.map(s => sendTo(s, message)));
  });

export const notifyJoined = (list: ListRef, me: Me, memberIds: string[]) =>
  quietly(async () => {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId: { in: memberIds, not: me.id }, notifyInvites: true },
    });
    const message = {
      title: list.name,
      body: `${me.name} теперь в списке`,
      url: `/lists/${list.id}`,
      tag: `joined-${list.id}`,
    };
    await Promise.all(subscriptions.map(s => sendTo(s, message)));
  });

const QUIET = 10 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** Продукты обычно добавляют пачкой, поэтому по одному списку — не чаще раза в 10 минут на устройство. */
export const notifyProductsAdded = (
  list: ListRef & { members: { id: string }[] },
  me: Me,
  names: string[],
) =>
  quietly(async () => {
    const others = list.members.map(m => m.id).filter(id => id !== me.id);
    if (!others.length) return;
    const now = Date.now();
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId: { in: others }, notifyProducts: true },
    });
    await Promise.all(
      subscriptions.map(async s => {
        const last = (s.lastProductPush ?? {}) as Record<string, number>;
        if (now - (last[list.id] ?? 0) < QUIET) return;
        const recent = Object.fromEntries(Object.entries(last).filter(([, time]) => now - time < DAY));
        await prisma.pushSubscription.updateMany({
          where: { id: s.id },
          data: { lastProductPush: { ...recent, [list.id]: now } as Prisma.InputJsonValue },
        });
        await sendTo(s, {
          title: list.name,
          body: `${me.name} добавляет: ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}`,
          url: `/lists/${list.id}`,
          tag: `products-${list.id}`,
        });
      }),
    );
  });
