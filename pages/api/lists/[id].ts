import { ApiError, cleanName, requireList, withUser } from '../../../lib/api';
import { prisma } from '../../../lib/prisma';
import { listChannel, publish, userChannel } from '../../../lib/realtime';

export default withUser({
  async GET(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    const products = await prisma.product.findMany({ where: { listId: list.id }, orderBy: { createdAt: 'asc' } });
    res.json({ id: list.id, name: list.name, ownerId: list.ownerId, members: list.members, products });
  },

  async PATCH(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    const name = cleanName(req.body?.name, 60);
    await prisma.list.update({ where: { id: list.id }, data: { name } });
    await publish(listChannel(list.id), 'list-changed', {});
    res.json({ id: list.id, name });
  },

  async DELETE(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    if (!list.isOwner) throw new ApiError(403, 'Удалить список может только владелец');
    await prisma.list.delete({ where: { id: list.id } });
    await Promise.all([
      publish(listChannel(list.id), 'list-changed', {}),
      ...list.members.map(m => publish(userChannel(m.id), 'lists-changed', {})),
    ]);
    res.status(204).end();
  },
});
