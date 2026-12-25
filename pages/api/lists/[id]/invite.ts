import { requireList, withUser } from '../../../../lib/api';
import { createInvite } from '../../../../lib/invite';

export default withUser({
  async POST(req, res, me) {
    const list = await requireList(req.query.id, me.id);
    res.json({ path: `/invite/${createInvite(list.id, me.id)}` });
  },
});
