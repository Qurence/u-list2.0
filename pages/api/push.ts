import { ApiError, withUser } from '../../lib/api';
import { prisma } from '../../lib/prisma';
import { isPushEndpoint, pushPublicKey, sendTo } from '../../lib/push';

export default withUser({
  // Ключ для подписки и настройки этого устройства, если оно уже подписано
  async POST(req, res, me) {
    const endpoint = req.body?.endpoint;
    const device = pushPublicKey && isPushEndpoint(endpoint)
      ? await prisma.pushSubscription.findFirst({
          where: { endpoint, userId: me.id },
          select: { notifyInvites: true, notifyProducts: true },
        })
      : null;
    res.json({ publicKey: pushPublicKey, device });
  },

  // Включить на этом устройстве или поменять, о чём уведомлять
  async PATCH(req, res, me) {
    if (!pushPublicKey) throw new ApiError(503, 'Уведомления пока не настроены на сервере');
    const { subscription, prefs } = req.body ?? {};
    const { p256dh, auth } = subscription?.keys ?? {};
    if (!isPushEndpoint(subscription?.endpoint) || typeof p256dh !== 'string' || typeof auth !== 'string') {
      throw new ApiError(400, 'Этот браузер не поддерживает уведомления');
    }
    const data = {
      userId: me.id,
      p256dh,
      auth,
      notifyInvites: prefs?.notifyInvites !== false,
      notifyProducts: prefs?.notifyProducts !== false,
    };
    const { endpoint } = subscription;
    const known = await prisma.pushSubscription.findUnique({ where: { endpoint } });
    const saved = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, ...data },
      update: data,
    });
    if (known?.userId !== me.id) {
      const result = await sendTo(saved, {
        title: 'Уведомления включены',
        body: 'Сообщим о приглашениях и новых продуктах',
        url: '/lists',
        tag: 'welcome',
      });
      if (result === 'gone') throw new ApiError(502, 'Устройство не приняло уведомление. Попробуйте ещё раз.');
    }
    res.json({ notifyInvites: saved.notifyInvites, notifyProducts: saved.notifyProducts });
  },

  async DELETE(req, res, me) {
    if (typeof req.body?.endpoint === 'string') {
      await prisma.pushSubscription.deleteMany({ where: { endpoint: req.body.endpoint, userId: me.id } });
    }
    res.status(204).end();
  },
});
