import { createHmac, timingSafeEqual } from 'crypto';
import { ApiError } from './api';
import { prisma } from './prisma';

const WEEK = 7 * 24 * 60 * 60 * 1000;

function sign(body: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set');
  return createHmac('sha256', secret).update(`invite:${body}`).digest('base64url').slice(0, 32);
}

/** Ссылка подписана и живёт неделю, поэтому хранить её в базе не нужно. */
export function createInvite(listId: string, inviterId: string) {
  const body = Buffer.from([listId, inviterId, (Date.now() + WEEK).toString(36)].join('.')).toString('base64url');
  return `${body}.${sign(body)}`;
}

export async function readInvite(token: unknown) {
  const gone = new ApiError(410, 'Приглашение больше не действует. Попросите прислать новое.');
  if (typeof token !== 'string') throw gone;
  const [body = '', signature = ''] = token.split('.');
  const expected = sign(body);
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) throw gone;

  const [listId, inviterId, expires] = Buffer.from(body, 'base64url').toString().split('.');
  if (parseInt(expires, 36) < Date.now()) throw gone;

  // Если пригласившего уже нет в списке, его ссылки перестают работать
  const list = await prisma.list.findFirst({
    where: { id: listId, users: { some: { userId: inviterId } } },
    include: { users: { include: { user: { select: { id: true, name: true, email: true } } } } },
  });
  if (!list) throw gone;
  const inviter = list.users.find(u => u.userId === inviterId)!.user;
  return { list, inviterId, inviterName: inviter.name || 'Участник списка' };
}
