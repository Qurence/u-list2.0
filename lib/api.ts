import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from './auth';
import { prisma } from './prisma';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface Me {
  id: string;
  name: string;
}

type Handler = (req: NextApiRequest, res: NextApiResponse, me: Me) => Promise<unknown>;
type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

function fail(res: NextApiResponse, error: unknown) {
  if (error instanceof ApiError) return res.status(error.status).json({ error: error.message });
  console.error(error);
  return res.status(500).json({ error: 'Что-то пошло не так. Попробуйте ещё раз.' });
}

/** Проверяет вход и метод, превращает ошибки в понятный JSON. */
export function withUser(handlers: Partial<Record<Method, Handler>>) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    try {
      const session = await getServerSession(req, res, authOptions);
      if (!session?.user?.id) throw new ApiError(401, 'Нужно войти в аккаунт');
      const handler = handlers[req.method as Method];
      if (!handler) {
        res.setHeader('Allow', Object.keys(handlers));
        throw new ApiError(405, 'Метод не поддерживается');
      }
      const { id, name, email } = session.user;
      await handler(req, res, { id, name: name || email || 'Участник' });
    } catch (error) {
      fail(res, error);
    }
  };
}

export const personSelect = { id: true, name: true, email: true, image: true } as const;

/**
 * Владелец списка. В старых данных встречаются списки, из которых владелец вышел:
 * тогда владельцем считается тот, кто дольше всех в списке.
 */
export function effectiveOwnerId(ownerId: string, memberIds: string[]) {
  return memberIds.includes(ownerId) ? ownerId : memberIds[0] ?? ownerId;
}

/** Возвращает список, только если пользователь в нём состоит. Чужой список неотличим от несуществующего. */
export async function requireList(listId: unknown, userId: string) {
  const list =
    typeof listId === 'string'
      ? await prisma.list.findFirst({
          where: { id: listId, users: { some: { userId } } },
          include: { users: { orderBy: { joinedAt: 'asc' }, include: { user: { select: personSelect } } } },
        })
      : null;
  if (!list) throw new ApiError(404, 'Список не найден');

  const members = Array.from(new Map(list.users.map(u => [u.userId, u.user])).values());
  const ownerId = effectiveOwnerId(list.ownerId, members.map(m => m.id));
  return { id: list.id, name: list.name, ownerId, isOwner: ownerId === userId, members };
}

export function cleanName(value: unknown, max = 120) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!name) throw new ApiError(400, 'Введите название');
  if (name.length > max) throw new ApiError(400, `Слишком длинное название, максимум ${max} символов`);
  return name;
}

export function cleanQuantity(value: unknown) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 999) throw new ApiError(400, 'Количество должно быть от 1 до 999');
  return n;
}
