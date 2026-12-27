import { Router, type RequestHandler } from 'express';
import type { AsyncDB } from './pg/runtime';

export const MIGRATION_11_STARTUP = `
CREATE TABLE founder_profiles(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  skills TEXT NOT NULL DEFAULT '',
  interests TEXT NOT NULL DEFAULT '',
  availability TEXT NOT NULL DEFAULT '',
  links TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE startup_details(
  entry_id INTEGER PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'idea' CHECK(stage IN ('idea','validation','mvp','launched')),
  mvp_url TEXT NOT NULL DEFAULT '',
  skills_needed TEXT NOT NULL DEFAULT '',
  founder_interests TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE startup_milestones(
  id INTEGER PRIMARY KEY,
  entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','in_progress','completed')),
  progress_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE startup_checkins(
  id INTEGER PRIMARY KEY,
  entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_of TEXT NOT NULL,
  wins TEXT NOT NULL,
  blockers TEXT NOT NULL DEFAULT '',
  next_steps TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE startup_notifications(
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE startup_request_replies(
  request_id INTEGER PRIMARY KEY REFERENCES requests(id) ON DELETE CASCADE,
  reply TEXT NOT NULL,
  responded_by INTEGER NOT NULL REFERENCES users(id),
  responded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX startup_milestones_entry ON startup_milestones(entry_id);
CREATE INDEX startup_checkins_entry ON startup_checkins(entry_id);
CREATE INDEX startup_notifications_user ON startup_notifications(user_id, read_at);
`;

export function startupRoutes(db: AsyncDB, auth: (...r: ('admin')[]) => RequestHandler) {
  const r = Router();
  const str = (v: unknown, max = 200) => typeof v === 'string' && !!v.trim() && v.length <= max;
  const opt = (v: unknown, max = 1000) => (v === undefined || v === null ? '' : typeof v === 'string' && v.length <= max ? v.trim() : null);

  r.get('/startup/discovery', async (_req, res, next) => {
    try {
      const items = await db.all(`SELECT e.id, e.title, e.summary, e.detail, e.created_at,
        COALESCE(d.stage,'idea') AS stage, COALESCE(d.mvp_url,'') AS mvp_url,
        COALESCE(d.skills_needed, e.detail) AS skills_needed, COALESCE(d.founder_interests,'') AS founder_interests,
        fp.display_name AS founder_name,
        (SELECT COUNT(*) FROM startup_milestones m WHERE m.entry_id=e.id AND m.status='completed') AS completed_milestones,
        (SELECT COUNT(*) FROM startup_milestones m WHERE m.entry_id=e.id) AS total_milestones,
        (SELECT COUNT(*) FROM startup_checkins c WHERE c.entry_id=e.id) AS checkin_count
        FROM entries e
        LEFT JOIN startup_details d ON d.entry_id=e.id
        LEFT JOIN founder_profiles fp ON fp.user_id=e.user_id
        WHERE e.kind='startup' AND e.status='published'
        ORDER BY e.id DESC`);
      res.json(items);
    } catch (e) { next(e); }
  });

  r.get('/startup/profile', auth(), async (_req, res, next) => {
    try {
      const p = await db.one('SELECT display_name,bio,skills,interests,availability,links,updated_at FROM founder_profiles WHERE user_id=?', res.locals.user.id);
      res.json(p ?? null);
    } catch (e) { next(e); }
  });

  r.put('/startup/profile', auth(), async (req, res, next) => {
    try {
      const b = req.body ?? {}, u = res.locals.user.id;
      if (!str(b.display_name, 120)) { res.status(400).json({ error: 'Display name is required.' }); return; }
      const bio = opt(b.bio, 1500), skills = opt(b.skills, 500), interests = opt(b.interests, 500), availability = opt(b.availability, 300), links = opt(b.links, 500);
      if ([bio, skills, interests, availability, links].includes(null)) { res.status(400).json({ error: 'One or more fields exceed the allowed length.' }); return; }
      if (links && !/^https:\/\/[^\s]+$/.test(links)) { res.status(400).json({ error: 'Profile link must start with https://' }); return; }
      await db.run(`INSERT INTO founder_profiles(user_id,display_name,bio,skills,interests,availability,links,updated_at)
        VALUES(?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name, bio=excluded.bio, skills=excluded.skills,
        interests=excluded.interests, availability=excluded.availability, links=excluded.links, updated_at=CURRENT_TIMESTAMP`,
        u, b.display_name.trim(), bio, skills, interests, availability, links);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.get('/startup/mine', auth(), async (_req, res, next) => {
    try {
      const u = res.locals.user.id;
      const startups = await db.all(`SELECT e.id, e.title, e.summary, e.detail, e.status, e.created_at,
        COALESCE(d.stage,'idea') AS stage, COALESCE(d.mvp_url,'') AS mvp_url,
        COALESCE(d.skills_needed, e.detail) AS skills_needed, COALESCE(d.founder_interests,'') AS founder_interests
        FROM entries e LEFT JOIN startup_details d ON d.entry_id=e.id
        WHERE e.kind='startup' AND e.user_id=? ORDER BY e.id DESC`, u);
      const ids = startups.map((s) => s.id);
      const milestones = ids.length ? await db.all(`SELECT * FROM startup_milestones WHERE entry_id IN (${ids.map(() => '?').join(',')}) ORDER BY id DESC`, ...ids) : [];
      const checkins = ids.length ? await db.all(`SELECT * FROM startup_checkins WHERE entry_id IN (${ids.map(() => '?').join(',')}) ORDER BY week_of DESC, id DESC`, ...ids) : [];
      res.json({ startups, milestones, checkins });
    } catch (e) { next(e); }
  });

  r.put('/startup/:entryId/details', auth(), async (req, res, next) => {
    try {
      const entryId = Number(req.params.entryId), u = res.locals.user.id, b = req.body ?? {};
      if (!(await db.one("SELECT id FROM entries WHERE id=? AND kind='startup' AND user_id=?", entryId, u))) { res.status(404).json({ error: 'Startup not found.' }); return; }
      const stage = ['idea', 'validation', 'mvp', 'launched'].includes(b.stage) ? b.stage : 'idea';
      const mvpUrl = opt(b.mvp_url, 500);
      if (mvpUrl === null || (mvpUrl && !/^https:\/\/[^\s]+$/.test(mvpUrl))) { res.status(400).json({ error: 'MVP URL must start with https://' }); return; }
      const skillsNeeded = opt(b.skills_needed, 500) ?? '', founderInterests = opt(b.founder_interests, 500) ?? '';
      await db.run(`INSERT INTO startup_details(entry_id,stage,mvp_url,skills_needed,founder_interests,updated_at)
        VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(entry_id) DO UPDATE SET stage=excluded.stage, mvp_url=excluded.mvp_url,
        skills_needed=excluded.skills_needed, founder_interests=excluded.founder_interests, updated_at=CURRENT_TIMESTAMP`,
        entryId, stage, mvpUrl, skillsNeeded, founderInterests);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/startup/:entryId/milestones', auth(), async (req, res, next) => {
    try {
      const entryId = Number(req.params.entryId), u = res.locals.user.id, b = req.body ?? {};
      if (!(await db.one("SELECT id FROM entries WHERE id=? AND kind='startup' AND user_id=?", entryId, u))) { res.status(404).json({ error: 'Startup not found.' }); return; }
      if (!str(b.title, 200)) { res.status(400).json({ error: 'Milestone title is required.' }); return; }
      const status = ['planned', 'in_progress', 'completed'].includes(b.status) ? b.status : 'planned';
      const id = (await db.run('INSERT INTO startup_milestones(entry_id,user_id,title,target_date,status,progress_note) VALUES(?,?,?,?,?,?)',
        entryId, u, b.title.trim(), String(b.target_date ?? '').slice(0, 20), status, String(b.progress_note ?? '').slice(0, 1000))).lastInsertRowid;
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.patch('/startup/milestones/:id', auth(), async (req, res, next) => {
    try {
      const id = Number(req.params.id), u = res.locals.user.id, b = req.body ?? {};
      const status = ['planned', 'in_progress', 'completed'].includes(b.status) ? b.status : null;
      if (!status) { res.status(400).json({ error: 'Invalid status.' }); return; }
      const done = await db.run('UPDATE startup_milestones SET status=?, progress_note=? WHERE id=? AND user_id=?', status, String(b.progress_note ?? '').slice(0, 1000), id, u);
      res.status(done.changes ? 200 : 404).json(done.changes ? { ok: true } : { error: 'Not found.' });
    } catch (e) { next(e); }
  });

  r.post('/startup/:entryId/checkins', auth(), async (req, res, next) => {
    try {
      const entryId = Number(req.params.entryId), u = res.locals.user.id, b = req.body ?? {};
      if (!(await db.one("SELECT id FROM entries WHERE id=? AND kind='startup' AND user_id=?", entryId, u))) { res.status(404).json({ error: 'Startup not found.' }); return; }
      if (!str(b.wins, 2000)) { res.status(400).json({ error: 'Write a short update for this week.' }); return; }
      const weekOf = str(b.week_of, 20) ? b.week_of.trim() : new Date().toISOString().slice(0, 10);
      const id = (await db.run('INSERT INTO startup_checkins(entry_id,user_id,week_of,wins,blockers,next_steps) VALUES(?,?,?,?,?,?)',
        entryId, u, weekOf, b.wins.trim(), String(b.blockers ?? '').slice(0, 1000), String(b.next_steps ?? '').slice(0, 1000))).lastInsertRowid;
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.get('/startup/notifications', auth(), async (_req, res, next) => {
    try { res.json(await db.all('SELECT * FROM startup_notifications WHERE user_id=? ORDER BY id DESC LIMIT 30', res.locals.user.id)); }
    catch (e) { next(e); }
  });

  r.post('/startup/notifications/:id/read', auth(), async (req, res, next) => {
    try {
      await db.run('UPDATE startup_notifications SET read_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?', Number(req.params.id), res.locals.user.id);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.get('/startup/requests/history', auth(), async (_req, res, next) => {
    try {
      const u = res.locals.user.id;
      const incoming = await db.all(`SELECT q.id, q.entry_id, q.message, q.status, q.created_at, e.title,
        u.email AS requester_email, fp.display_name AS requester_name, rr.reply, rr.responded_at
        FROM requests q
        JOIN entries e ON e.id=q.entry_id
        JOIN users u ON u.id=q.user_id
        LEFT JOIN founder_profiles fp ON fp.user_id=q.user_id
        LEFT JOIN startup_request_replies rr ON rr.request_id=q.id
        WHERE q.kind='startup' AND e.user_id=? ORDER BY q.id DESC`, u);
      const outgoing = await db.all(`SELECT q.id, q.entry_id, q.message, q.status, q.created_at, e.title,
        rr.reply, rr.responded_at
        FROM requests q
        JOIN entries e ON e.id=q.entry_id
        LEFT JOIN startup_request_replies rr ON rr.request_id=q.id
        WHERE q.kind='startup' AND q.user_id=? ORDER BY q.id DESC`, u);
      res.json({ incoming, outgoing });
    } catch (e) { next(e); }
  });

  r.post('/startup/requests/:id/respond', auth(), async (req, res, next) => {
    try {
      const reqId = Number(req.params.id), u = res.locals.user.id, b = req.body ?? {};
      if (!['accepted', 'declined'].includes(b.status)) { res.status(400).json({ error: 'Invalid status.' }); return; }
      const q = await db.one(`SELECT q.id, q.user_id AS requester_id, e.title FROM requests q JOIN entries e ON e.id=q.entry_id
        WHERE q.id=? AND q.kind='startup' AND e.user_id=?`, reqId, u);
      if (!q) { res.status(404).json({ error: 'Collaboration request not found.' }); return; }
      const reply = opt(b.reply, 1500) ?? '';
      await db.tx(async () => {
        await db.run('UPDATE requests SET status=? WHERE id=?', b.status, reqId);
        if (reply) {
          await db.run(`INSERT INTO startup_request_replies(request_id,reply,responded_by,responded_at)
            VALUES(?,?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(request_id) DO UPDATE SET reply=excluded.reply, responded_by=excluded.responded_by, responded_at=CURRENT_TIMESTAMP`,
            reqId, reply, u);
        }
        await db.run('INSERT INTO startup_notifications(user_id,kind,title,body) VALUES(?,?,?,?)',
          q.requester_id, 'collaboration_response', `Collaboration ${b.status}: ${q.title}`,
          reply || `Your request to collaborate on ${q.title} was ${b.status}.`);
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}
