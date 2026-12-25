import { ApiError, requireList, withUser } from '../../../../lib/api';
import { prisma } from '../../../../lib/prisma';
import { notifyInvited } from '../../../../lib/push';
import { listChannel, publish, userChannel } from '../../../../lib/realtime';

export default withUser({
  // Добавить человека по почте. Если он ещё не заходил в приложение, нужна ссылка-приглашение.
  async POST(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    if (!email) throw new ApiError(400, 'Введите почту');
    const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (!user) throw new ApiError(404, 'Этот человек ещё не заходил в U-List. Отправьте ему ссылку.');
    if (list.members.some(m => m.id === user.id)) throw new ApiError(409, 'Этот человек уже в списке');

    await prisma.listUser.create({ data: { listId: list.id, userId: user.id } });
    await Promise.all([
      publish(listChannel(list.id), 'list-changed', {}),
      publish(userChannel(user.id), 'lists-changed', {}),
      notifyInvited(list, me, user.id),
    ]);
    res.status(201).json({ name: user.name || user.email });
  },

  // Убрать участника (владелец) или выйти самому
  async DELETE(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    const userId = req.body?.userId;
    if (!list.members.some(m => m.id === userId)) throw new ApiError(404, 'Этого человека уже нет в списке');
    if (userId !== me.id && !list.isOwner) throw new ApiError(403, 'Убирать участников может только владелец');

    const rest = list.members.filter(m => m.id !== userId);
    if (!rest.length) throw new ApiError(409, 'Вы единственный участник. Список можно только удалить.');

    await prisma.$transaction([
      prisma.listUser.deleteMany({ where: { listId: list.id, userId } }),
      // Владелец вышел: список переходит к тому, кто в нём дольше всех
      ...(userId === list.ownerId
        ? [prisma.list.update({ where: { id: list.id }, data: { ownerId: rest[0].id } })]
        : []),
    ]);
    await Promise.all([
      publish(listChannel(list.id), 'list-changed', {}),
      publish(userChannel(userId), 'lists-changed', {}),
    ]);
    res.status(204).end();
  },
});
