import { Router, type RequestHandler } from 'express';
import type { AsyncDB } from './pg/runtime';

export const EVENT_TYPES = ['Workshop', 'Leader talk', 'Debate', 'Meetup', 'Campus activity', 'Community event'];
export const MIGRATION_5 = `
ALTER TABLE events ADD COLUMN category TEXT NOT NULL DEFAULT 'Community event';
ALTER TABLE events ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN location TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN image TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN status TEXT NOT NULL DEFAULT 'unpublished';
`;

export function eventRoutes(db: AsyncDB, adminOnly: RequestHandler) {
  const r = Router();
  const SELECT = "SELECT *, (starts_at<date('now')) AS past FROM events";
  r.get('/events', async (_req, res, next) => {
    try { res.json(await db.all(`${SELECT} WHERE status='published' ORDER BY starts_at DESC`)); }
    catch (e) { next(e); }
  });
  r.get('/admin/events', adminOnly, async (_req, res, next) => {
    try { res.json(await db.all(`${SELECT} ORDER BY id DESC`)); }
    catch (e) { next(e); }
  });
  const save: RequestHandler = async (req, res, next) => {
    try {
      const { title, description, category, location = '', starts_at, url = '', image = '', status } = req.body ?? {};
      const bad = (error: string, code = 400) => { res.status(code).json({ error }); };
      const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
      if (!str(title, 200) || !title.trim() || !str(description, 4000) || !str(location, 200)) return bad('Check the title, description and location.');
      if (!EVENT_TYPES.includes(category) || !['published', 'unpublished'].includes(status)) return bad('Invalid type or visibility.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(starts_at) || Number.isNaN(Date.parse(starts_at))) return bad('A valid date is required.');
      if (url && !(str(url, 500) && /^https:\/\/\S+$/.test(url))) return bad('Link must start with https://');
      if (image) {
        const cleanRef = String(image).replace('/api/images/', '').replace(/^https:\/\/[^/]+\/storage\/v1\/object\/public\//, '');
        if (!(await db.one('SELECT 1 FROM uploads WHERE name=?', cleanRef))) return bad('Unknown image.');
      }
      const values = [title.trim(), description, category, location, starts_at, url, image, status];
      let id = Number(req.params.id);
      if (req.params.id) {
        if (!(await db.run('UPDATE events SET title=?,description=?,category=?,location=?,starts_at=?,url=?,image=?,status=? WHERE id=?', ...values, id)).changes) return bad('Not found.', 404);
      } else {
        id = (await db.run('INSERT INTO events(title,description,category,location,starts_at,url,image,status) VALUES(?,?,?,?,?,?,?,?)', ...values)).lastInsertRowid;
      }
      await db.run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', res.locals.user.id, `event ${status}`, `event ${id}`);
      res.json({ id });
    } catch (e) { next(e); }
  };
  r.post('/admin/events', adminOnly, save);
  r.put('/admin/events/:id', adminOnly, save);
  return r;
}
