import type { NextApiRequest, NextApiResponse } from 'next';
import { ApiError, withUser } from '../../../lib/api';
import { readInvite } from '../../../lib/invite';
import { prisma } from '../../../lib/prisma';
import { notifyJoined } from '../../../lib/push';
import { listChannel, publish, userChannel } from '../../../lib/realtime';
import type { InviteInfo } from '../../../lib/types';

const accept = withUser({
  async POST(req, res, me) {
    const { list } = await readInvite(req.query.token);
    if (!list.users.some(u => u.userId === me.id)) {
      await prisma.listUser.create({ data: { listId: list.id, userId: me.id } });
      await Promise.all([
        publish(listChannel(list.id), 'list-changed', {}),
        publish(userChannel(me.id), 'lists-changed', {}),
        notifyJoined(list, me, list.users.map(u => u.userId)),
      ]);
    }
    res.json({ listId: list.id });
  },
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return accept(req, res);
  // Название видно до входа, чтобы человек понимал, куда его зовут
  try {
    const { list, inviterName } = await readInvite(req.query.token);
    const info: InviteInfo = {
      listId: list.id,
      listName: list.name,
      inviterName,
      memberCount: new Set(list.users.map(u => u.userId)).size,
    };
    res.json(info);
  } catch (error) {
    const known = error instanceof ApiError;
    if (!known) console.error(error);
    res.status(known ? error.status : 500).json({ error: known ? error.message : 'Не удалось открыть приглашение' });
  }
}
