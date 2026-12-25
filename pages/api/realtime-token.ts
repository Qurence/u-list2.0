import { requireList, withUser } from '../../lib/api';
import { createToken } from '../../lib/realtime';

export default withUser({
  async GET(req, res, me) {
    const list = req.query.list ? await requireList(req.query.list, me.id) : null;
    const token = await createToken(me.id, list?.id);
    if (!token) return res.status(503).json({ error: 'Обновления в реальном времени не настроены' });
    res.setHeader('Cache-Control', 'no-store');
    res.json(token);
  },
});
