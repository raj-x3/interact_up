import { Router, type RequestHandler } from 'express';
import type { AsyncDB } from './pg/runtime';

export const MIGRATION_6 = `
CREATE TABLE entries(id INTEGER PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, kind TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '', private TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id));
CREATE TABLE requests(id INTEGER PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, kind TEXT NOT NULL, entry_id INTEGER NOT NULL DEFAULT 0,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', UNIQUE(kind,entry_id,user_id));
CREATE INDEX entries_kind ON entries(kind,status);
`;
const KINDS = ['startup', 'mind', 'immersion', 'impact', 'committee', 'arena'];

export function sectionRoutes(db: AsyncDB, auth: (...r: ('admin')[]) => RequestHandler) {
  const r = Router();
  const str = (v: unknown, max: number, required = true) => typeof v === 'string' && v.length <= max && (!required || !!v.trim());
  const known: RequestHandler = (req, res, next) => (KINDS.includes(String(req.params.kind)) ? next() : void res.status(404).json({ error: 'Not found.' }));

  r.get('/sections/:kind', known, async (req, res, next) => {
    try { res.json(await db.all("SELECT id,title,summary,detail FROM entries WHERE kind=? AND status='published' ORDER BY id DESC", String(req.params.kind))); }
    catch (e) { next(e); }
  });
  // The caller's own requests; private material only after acceptance.
  r.get('/sections/:kind/mine', auth(), known, async (req, res, next) => {
    try {
      res.json(await db.all(`SELECT q.entry_id, q.status, CASE WHEN q.status='accepted' THEN e.private ELSE '' END AS private
        FROM requests q LEFT JOIN entries e ON e.id=q.entry_id AND e.status='published' WHERE q.kind=? AND q.user_id=?`, String(req.params.kind), res.locals.user.id));
    } catch (e) { next(e); }
  });
  r.post('/sections/:kind/requests', auth(), known, async (req, res, next) => {
    try {
      const { entry_id = 0, message } = req.body ?? {}, kind = String(req.params.kind);
      if (!str(message, 2000)) return void res.status(400).json({ error: 'Write a short message.' });
      const exists = entry_id === 0 ? kind === 'impact' : !!(await db.one("SELECT 1 FROM entries WHERE id=? AND kind=? AND status='published'", Number(entry_id), kind));
      if (!exists) return void res.status(404).json({ error: 'Not found.' });
      const done = await db.run('INSERT OR IGNORE INTO requests(kind,entry_id,user_id,message) VALUES(?,?,?,?)', kind, Number(entry_id), res.locals.user.id, message.trim());
      if (!done.changes) return void res.status(409).json({ error: 'You have already sent a request for this.' });
      res.status(201).json({ ok: true });
    } catch (e) { next(e); }
  });
  // Founders see and answer requests for their own published startup.
  r.get('/founder/requests', auth(), async (_req, res, next) => {
    try {
      res.json(await db.all("SELECT q.id,q.message,q.status,e.title FROM requests q JOIN entries e ON e.id=q.entry_id WHERE q.kind='startup' AND e.user_id=? ORDER BY q.id DESC", res.locals.user.id));
    } catch (e) { next(e); }
  });
  r.patch('/founder/requests/:id', auth(), async (req, res, next) => {
    try {
      if (!['accepted', 'declined'].includes(req.body?.status)) return void res.status(400).json({ error: 'Invalid status.' });
      const u = await db.run("UPDATE requests SET status=? WHERE id=? AND kind='startup' AND entry_id IN (SELECT id FROM entries WHERE user_id=?)", req.body.status, Number(req.params.id), res.locals.user.id);
      res.status(u.changes ? 200 : 404).json(u.changes ? { ok: true } : { error: 'Not found.' });
    } catch (e) { next(e); }
  });
  // Members may only submit startup ideas, and they wait for review.
  const save: RequestHandler = async (req, res, next) => {
    try {
      const kind = String(req.params.kind), admin = res.locals.user.role === 'admin';
      const { title, summary, detail = '', private: secret = '', status } = req.body ?? {};
      if (!admin && kind !== 'startup') return void res.status(403).json({ error: 'You do not have access to this.' });
      if (!str(title, 200) || !str(summary, 2000) || !str(detail, 4000, false) || !str(secret, 4000, false)) return void res.status(400).json({ error: 'Check the required fields.' });
      if (kind === 'arena' && !/^\d{1,4}$/.test(detail)) return void res.status(400).json({ error: 'Points must be a whole number.' });
      const nextStatus = admin ? (['published', 'unpublished', 'rejected'].includes(status) ? status : 'unpublished') : 'pending';
      if (req.params.id) {
        const u = await db.run('UPDATE entries SET title=?,summary=?,detail=?,private=?,status=? WHERE id=? AND kind=?', title, summary, detail, secret, nextStatus, Number(req.params.id), kind);
        if (!u.changes) return void res.status(404).json({ error: 'Not found.' });
      } else {
        await db.run('INSERT INTO entries(kind,title,summary,detail,private,status,user_id) VALUES(?,?,?,?,?,?,?)', kind, title, summary, detail, secret, nextStatus, res.locals.user.id);
      }
      if (admin) await db.run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', res.locals.user.id, `${kind} ${nextStatus}`, title);
      res.json({ status: nextStatus });
    } catch (e) { next(e); }
  };
  r.post('/sections/:kind', auth(), known, save);
  r.put('/sections/:kind/:id', auth('admin'), known, save);
  r.get('/admin/sections/:kind', auth('admin'), known, async (req, res, next) => {
    try {
      const kind = String(req.params.kind);
      res.json({
        entries: await db.all('SELECT * FROM entries WHERE kind=? ORDER BY id DESC', kind),
        requests: await db.all(`SELECT q.*, u.email, e.title FROM requests q JOIN users u ON u.id=q.user_id LEFT JOIN entries e ON e.id=q.entry_id WHERE q.kind=? ORDER BY q.id DESC`, kind),
      });
    } catch (e) { next(e); }
  });
  r.patch('/admin/requests/:id', auth('admin'), async (req, res, next) => {
    try {
      if (!['accepted', 'declined'].includes(req.body?.status)) return void res.status(400).json({ error: 'Invalid status.' });
      const u = await db.run('UPDATE requests SET status=? WHERE id=?', req.body.status, Number(req.params.id));
      res.status(u.changes ? 200 : 404).json(u.changes ? { ok: true } : { error: 'Not found.' });
    } catch (e) { next(e); }
  });
  return r;
}
