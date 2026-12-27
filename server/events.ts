import { Router, type RequestHandler } from 'express';
import type { DB } from './db';

export const EVENT_TYPES = ['Workshop', 'Leader talk', 'Debate', 'Meetup', 'Campus activity', 'Community event'];
export const MIGRATION_5 = `
ALTER TABLE events ADD COLUMN category TEXT NOT NULL DEFAULT 'Community event';
ALTER TABLE events ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN location TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN image TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN status TEXT NOT NULL DEFAULT 'unpublished';
`;

export function eventRoutes(db: DB, adminOnly: RequestHandler) {
  const r = Router();
  const SELECT = "SELECT *, (starts_at<date('now')) AS past FROM events";
  r.get('/events', (_req, res) => { res.json(db.prepare(`${SELECT} WHERE status='published' ORDER BY starts_at DESC`).all()); });
  r.get('/admin/events', adminOnly, (_req, res) => { res.json(db.prepare(`${SELECT} ORDER BY id DESC`).all()); });
  const save: RequestHandler = (req, res) => {
    const { title, description, category, location = '', starts_at, url = '', image = '', status } = req.body ?? {};
    const bad = (error: string, code = 400) => { res.status(code).json({ error }); };
    const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
    if (!str(title, 200) || !title.trim() || !str(description, 4000) || !str(location, 200)) return bad('Check the title, description and location.');
    if (!EVENT_TYPES.includes(category) || !['published', 'unpublished'].includes(status)) return bad('Invalid type or visibility.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(starts_at) || Number.isNaN(Date.parse(starts_at))) return bad('A valid date is required.');
    if (url && !(str(url, 500) && /^https:\/\/\S+$/.test(url))) return bad('Link must start with https://');
    if (image && !db.prepare('SELECT 1 FROM uploads WHERE name=?').get(String(image).replace('/api/images/', ''))) return bad('Unknown image.');
    const values = [title.trim(), description, category, location, starts_at, url, image, status];
    let id = Number(req.params.id);
    if (req.params.id) {
      if (!db.prepare('UPDATE events SET title=?,description=?,category=?,location=?,starts_at=?,url=?,image=?,status=? WHERE id=?').run(...values, id).changes) return bad('Not found.', 404);
    } else {
      id = Number(db.prepare('INSERT INTO events(title,description,category,location,starts_at,url,image,status) VALUES(?,?,?,?,?,?,?,?)').run(...values).lastInsertRowid);
    }
    db.prepare('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)').run(res.locals.user.id, `event ${status}`, `event ${id}`);
    res.json({ id });
  };
  r.post('/admin/events', adminOnly, save);
  r.put('/admin/events/:id', adminOnly, save);
  return r;
}
