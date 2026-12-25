import { cleanName, effectiveOwnerId, personSelect, withUser } from '../../../lib/api';
import { prisma } from '../../../lib/prisma';
import type { ListSummary } from '../../../lib/types';

export default withUser({
  async GET(req, res, me) {
    const lists = await prisma.list.findMany({
      where: { users: { some: { userId: me.id } } },
      orderBy: { createdAt: 'desc' },
      include: {
        users: { orderBy: { joinedAt: 'asc' }, include: { user: { select: personSelect } } },
        products: { where: { checked: false }, orderBy: { createdAt: 'asc' }, take: 4, select: { name: true } },
      },
    });
    const counts = await prisma.product.groupBy({
      by: ['listId', 'checked'],
      where: { listId: { in: lists.map(l => l.id) } },
      _count: { _all: true },
    });
    const count = (listId: string, checked: boolean) =>
      counts.find(c => c.listId === listId && c.checked === checked)?._count._all ?? 0;

    const result: ListSummary[] = lists.map(list => {
      const members = Array.from(new Map(list.users.map(u => [u.userId, u.user])).values());
      const bought = count(list.id, true);
      return {
        id: list.id,
        name: list.name,
        isOwner: effectiveOwnerId(list.ownerId, members.map(m => m.id)) === me.id,
        total: bought + count(list.id, false),
        bought,
        preview: list.products.map(p => p.name),
        members,
      };
    });
    res.json(result);
  },

  async POST(req, res, me) {
    const list = await prisma.list.create({
      data: { name: cleanName(req.body?.name, 60), ownerId: me.id, users: { create: { userId: me.id } } },
    });
    res.status(201).json({ id: list.id, name: list.name });
  },
});
