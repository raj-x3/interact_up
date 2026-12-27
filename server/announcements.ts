import { Router, type RequestHandler } from 'express';
import type { DB } from './db';

export const CATEGORIES = ['Community', 'Events', 'Programmes', 'Opportunities', 'Workshops', 'Newsletter', 'Achievements', 'Notices'];
export const MIGRATION_4 = `
ALTER TABLE announcements ADD COLUMN category TEXT NOT NULL DEFAULT 'Notices';
ALTER TABLE announcements ADD COLUMN url TEXT NOT NULL DEFAULT '';
ALTER TABLE announcements ADD COLUMN status TEXT NOT NULL DEFAULT 'unpublished';
ALTER TABLE announcements ADD COLUMN published_at TEXT;
`;
const SELECT = "SELECT *, (expires_at IS NOT NULL AND expires_at<date('now')) AS expired FROM announcements";

export function announcementRoutes(db: DB, adminOnly: RequestHandler) {
  const r = Router();
  r.get('/announcements', (_req, res) => { res.json(db.prepare(`${SELECT} WHERE status='published' ORDER BY published_at DESC, id DESC`).all()); });
  r.get('/admin/announcements', adminOnly, (_req, res) => { res.json(db.prepare(`${SELECT} ORDER BY id DESC`).all()); });
  const save: RequestHandler = (req, res) => {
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
      if (!db.prepare(`UPDATE announcements SET title=?,body=?,category=?,url=?,expires_at=?,status=?,published_at=${stamp} WHERE id=?`).run(...values, id).changes) {
        res.status(404).json({ error: 'Not found.' });
        return;
      }
    } else {
      id = Number(db.prepare("INSERT INTO announcements(title,body,category,url,expires_at,status,published_at) VALUES(?,?,?,?,?,?,CASE WHEN ?='published' THEN CURRENT_TIMESTAMP END)").run(...values).lastInsertRowid);
    }
    db.prepare('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)').run(res.locals.user.id, `announcement ${status}`, `announcement ${id}`);
    res.json({ id });
  };
  r.post('/admin/announcements', adminOnly, save);
  r.put('/admin/announcements/:id', adminOnly, save);
  return r;
}
