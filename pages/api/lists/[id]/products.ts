import type { NextApiRequest } from 'next';
import type { Prisma } from '@prisma/client';
import { ApiError, cleanName, cleanQuantity, requireList, withUser } from '../../../../lib/api';
import { prisma } from '../../../../lib/prisma';
import { notifyProductsAdded } from '../../../../lib/push';
import { listChannel, publish } from '../../../../lib/realtime';

const ID = /^[a-z0-9-]{20,40}$/i;

// По origin вкладка узнаёт собственное событие и не применяет его второй раз
const origin = (req: NextApiRequest) => String(req.headers['x-origin'] ?? '');

export default withUser({
  // Добавить продукты. restore: true — отмена удаления, о ней не уведомляем.
  async POST(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    const items: any[] = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!items.length || items.length > 200) throw new ApiError(400, 'Нет продуктов для добавления');

    const now = Date.now();
    const data = items.map((item, i) => {
      if (!ID.test(item?.id)) throw new ApiError(400, 'Неверный продукт');
      const created = item.createdAt ? new Date(item.createdAt) : null;
      return {
        id: String(item.id),
        listId: list.id,
        name: cleanName(item.name),
        quantity: cleanQuantity(item.quantity ?? 1),
        checked: item.checked === true,
        createdAt: created && created.getTime() <= now ? created : new Date(now + i),
      };
    });
    // Повтор запроса с теми же id не создаёт дублей
    await prisma.product.createMany({ data, skipDuplicates: true });
    const products = await prisma.product.findMany({
      where: { listId: list.id, id: { in: data.map(d => d.id) } },
      orderBy: { createdAt: 'asc' },
    });
    await Promise.all([
      publish(listChannel(list.id), 'products-upsert', { origin: origin(req), products }),
      req.body.restore === true ? null : notifyProductsAdded(list, me, products.map(p => p.name)),
    ]);
    res.status(201).json(products);
  },

  // Изменить один продукт или, с { uncheckAll: true }, снять все отметки
  async PATCH(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    const { productId, name, quantity, checked, uncheckAll } = req.body ?? {};

    let where: Prisma.ProductWhereInput;
    const data: Prisma.ProductUpdateManyMutationInput = {};
    if (uncheckAll === true) {
      where = { listId: list.id, checked: true };
      data.checked = false;
    } else {
      if (typeof productId !== 'string') throw new ApiError(400, 'Не указан продукт');
      where = { listId: list.id, id: productId };
      if (name !== undefined) data.name = cleanName(name);
      if (quantity !== undefined) data.quantity = cleanQuantity(quantity);
      if (checked !== undefined) data.checked = checked === true;
    }

    const ids = (await prisma.product.findMany({ where, select: { id: true } })).map(p => p.id);
    if (!ids.length && !uncheckAll) throw new ApiError(404, 'Этот продукт уже удалили');
    await prisma.product.updateMany({ where: { listId: list.id, id: { in: ids } }, data });
    const products = await prisma.product.findMany({ where: { listId: list.id, id: { in: ids } } });
    await publish(listChannel(list.id), 'products-upsert', { origin: origin(req), products });
    res.json(products);
  },

  async DELETE(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    const ids: unknown = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || !ids.every(id => typeof id === 'string')) {
      throw new ApiError(400, 'Не указаны продукты');
    }
    await prisma.product.deleteMany({ where: { listId: list.id, id: { in: ids } } });
    await publish(listChannel(list.id), 'products-remove', { origin: origin(req), ids });
    res.status(204).end();
  },
});
