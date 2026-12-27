import { Router, type RequestHandler } from 'express';
import type { AsyncDB } from './pg/runtime';

export const CATEGORIES = ['Community', 'Events', 'Programmes', 'Opportunities', 'Workshops', 'Newsletter', 'Achievements', 'Notices'];
export const MIGRATION_4 = `
ALTER TABLE announcements ADD COLUMN category TEXT NOT NULL DEFAULT 'Notices';
ALTER TABLE announcements ADD COLUMN url TEXT NOT NULL DEFAULT '';
ALTER TABLE announcements ADD COLUMN status TEXT NOT NULL DEFAULT 'unpublished';
ALTER TABLE announcements ADD COLUMN published_at TEXT;
`;
const SELECT = "SELECT *, (expires_at IS NOT NULL AND expires_at<date('now')) AS expired FROM announcements";

export function announcementRoutes(db: AsyncDB, adminOnly: RequestHandler) {
  const r = Router();
  r.get('/announcements', async (_req, res, next) => {
    try { res.json(await db.all(`${SELECT} WHERE status='published' ORDER BY published_at DESC, id DESC`)); }
    catch (e) { next(e); }
  });
  r.get('/admin/announcements', adminOnly, async (_req, res, next) => {
    try { res.json(await db.all(`${SELECT} ORDER BY id DESC`)); }
    catch (e) { next(e); }
  });
  const save: RequestHandler = async (req, res, next) => {
    try {
      const { title, body, category, url = '', expires_at = '', status } = req.body ?? {};
      const bad = (error: string) => { res.status(400).json({ error }); };
      const short = (v: unknown, max: number) => typeof v === 'string' && !!v.trim() && v.length <= max;
      if (!short(title, 200) || !short(body, 4000)) return bad('Title and message are required.');
      if (!CATEGORIES.includes(category) || !['published', 'unpublished'].includes(status)) return bad('Invalid category or status.');
      if (url && !(short(url, 500) && /^https:\/\/\S+$/.test(url))) return bad('Link must start with https://');
      if (expires_at && !(/^\d{4}-\d{2}-\d{2}$/.test(expires_at) && !Number.isNaN(Date.parse(expires_at)))) return bad('Invalid expiry date.');
      const values = [title.trim(), body.trim(), category, url, expires_at || null, status, status];
      const stamp = "CASE WHEN ?='published' THEN COALESCE(published_at,CURRENT_TIMESTAMP) ELSE published_at END";
      let id = Number(req.params.id);
      if (req.params.id) {
        const u = await db.run(`UPDATE announcements SET title=?,body=?,category=?,url=?,expires_at=?,status=?,published_at=${stamp} WHERE id=?`, ...values, id);
        if (!u.changes) {
          res.status(404).json({ error: 'Not found.' });
          return;
        }
      } else {
        id = (await db.run("INSERT INTO announcements(title,body,category,url,expires_at,status,published_at) VALUES(?,?,?,?,?,?,CASE WHEN ?='published' THEN CURRENT_TIMESTAMP END)", ...values)).lastInsertRowid;
      }
      await db.run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', res.locals.user.id, `announcement ${status}`, `announcement ${id}`);
      res.json({ id });
    } catch (e) { next(e); }
  };
  r.post('/admin/announcements', adminOnly, save);
  r.put('/admin/announcements/:id', adminOnly, save);
  return r;
}
