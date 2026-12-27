import { Router, type Request, type Response, type NextFunction, type RequestHandler } from 'express';
import type { AsyncDB } from './pg/runtime';

export const MIGRATION_7 = `
CREATE TABLE members(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, role_title TEXT NOT NULL, tenure TEXT NOT NULL DEFAULT '', can_manage INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE tasks(id INTEGER PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, created_by INTEGER NOT NULL REFERENCES users(id), title TEXT NOT NULL, detail TEXT NOT NULL,
  assignee_id INTEGER REFERENCES users(id), reviewer_id INTEGER NOT NULL REFERENCES users(id), points INTEGER NOT NULL DEFAULT 0, submission TEXT NOT NULL DEFAULT '', status TEXT NOT NULL CHECK(status IN ('open','assigned','submitted','completed')));
CREATE TABLE appreciation(id INTEGER PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP, from_id INTEGER NOT NULL REFERENCES users(id), to_id INTEGER NOT NULL REFERENCES users(id), message TEXT NOT NULL);
CREATE TABLE records(id INTEGER PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP, user_id INTEGER NOT NULL REFERENCES users(id), author_id INTEGER NOT NULL REFERENCES users(id), note TEXT NOT NULL);
CREATE TABLE policy(key TEXT PRIMARY KEY, value INTEGER NOT NULL);
INSERT INTO policy VALUES('show_appreciation_author',0),('managers_read_all_records',0);
`;

export const MIGRATION_8_COMMITTEE = `
CREATE TABLE member_profiles(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT NOT NULL DEFAULT '',
  skills TEXT NOT NULL DEFAULT '',
  privileges_note TEXT NOT NULL DEFAULT '',
  availability TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE task_history(
  id INTEGER PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  actor_id INTEGER NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE peer_reviews(
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  subject_id INTEGER NOT NULL REFERENCES users(id),
  period TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  strengths TEXT NOT NULL DEFAULT '',
  areas_to_grow TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'assigned' CHECK(status IN ('assigned','submitted'))
);
INSERT OR IGNORE INTO policy VALUES('show_reviewer_identity',0),('subject_reads_peer_review',0),('managers_read_peer_reviews',0);
CREATE INDEX task_history_task ON task_history(task_id);
CREATE INDEX peer_reviews_reviewer ON peer_reviews(reviewer_id, status);
CREATE INDEX peer_reviews_subject ON peer_reviews(subject_id, status);
`;

const POLICY_KEYS = [
  'show_appreciation_author',
  'managers_read_all_records',
  'show_reviewer_identity',
  'subject_reads_peer_review',
  'managers_read_peer_reviews',
] as const;

export function committeeRoutes(db: AsyncDB, auth: (...r: ('admin')[]) => RequestHandler) {
  const r = Router();
  const log = (who: number, action: string, target: string) => db.run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', who, action, target);
  const no = (res: any, code: number, error: string) => void res.status(code).json({ error });
  const str = (v: unknown, max = 2000) => typeof v === 'string' && !!v.trim() && v.length <= max;
  const opt = (v: unknown, max = 2000) => (v === undefined || v === null ? '' : typeof v === 'string' && v.length <= max ? v.trim() : null);
  const member = (id: number) => db.one('SELECT * FROM members WHERE user_id=? AND active=1', id);
  const getPolicy = async () => Object.fromEntries((await db.all('SELECT key,value FROM policy')).map((p) => [p.key, !!p.value]));
  const gate = (manage = false): [RequestHandler, RequestHandler] => [auth(), async (_req, res, next) => {
    try {
      const m = await member(res.locals.user.id);
      if (!m || (manage && !m.can_manage)) return no(res, 403, 'Committee access required.');
      res.locals.member = m;
      next();
    } catch (e) { next(e); }
  }];

  r.get('/admin/members', auth('admin'), async (_req, res, next) => {
    try {
      res.json({
        members: await db.all(`SELECT m.user_id, u.email, m.name, m.role_title, m.tenure, m.can_manage, m.active, COALESCE(p.privileges_note,'') AS privileges_note
          FROM members m JOIN users u ON u.id=m.user_id LEFT JOIN member_profiles p ON p.user_id=m.user_id ORDER BY m.name`),
        policy: await getPolicy(),
      });
    } catch (e) { next(e); }
  });

  r.post('/admin/members', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      const u = str(b.email, 200) && (await db.one('SELECT id FROM users WHERE email=?', b.email.trim().toLowerCase()));
      if (!u || !str(b.name, 100) || !str(b.role_title, 100)) return no(res, 400, 'Use a registered email, a name and a role.');
      const priv = opt(b.privileges_note, 1000);
      if (priv === null) return no(res, 400, 'Career privileges note is too long.');
      await db.tx(async () => {
        await db.run(`INSERT INTO members(user_id,name,role_title,tenure,can_manage,active) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET name=excluded.name, role_title=excluded.role_title, tenure=excluded.tenure, can_manage=excluded.can_manage, active=excluded.active`,
          u.id, b.name.trim(), b.role_title.trim(), String(b.tenure ?? '').slice(0, 100), b.can_manage ? 1 : 0, b.active === false ? 0 : 1);
        if (b.privileges_note !== undefined) {
          await db.run(`INSERT INTO member_profiles(user_id,privileges_note) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET privileges_note=excluded.privileges_note, updated_at=CURRENT_TIMESTAMP`, u.id, priv);
        }
        await log(res.locals.user.id, 'committee member saved', `user ${u.id}`);
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.get('/admin/committee/policy', auth('admin'), async (_req, res, next) => {
    try { res.json(await getPolicy()); } catch (e) { next(e); }
  });
  r.put('/admin/committee/policy', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      await db.tx(async () => {
        for (const k of POLICY_KEYS) {
          if (k in b) await db.run('INSERT INTO policy(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, b[k] ? 1 : 0);
        }
        await log(res.locals.user.id, 'committee policy updated', 'policy');
      });
      res.json(await getPolicy());
    } catch (e) { next(e); }
  });

  r.get('/committee/me', gate(), async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const m = res.locals.member, id = m.user_id;
      const policy = await getPolicy();
      const profile = (await db.one('SELECT bio,skills,privileges_note,availability,updated_at FROM member_profiles WHERE user_id=?', id))
        ?? { bio: '', skills: '', privileges_note: '', availability: '', updated_at: null };
      const tasks = await db.all("SELECT * FROM tasks WHERE assignee_id=? OR status='open' OR (?=1 AND created_by=?) ORDER BY id DESC", id, m.can_manage, id);
      const taskIds = tasks.map((t) => t.id);
      const history = taskIds.length
        ? await db.all(`SELECT h.id,h.task_id,h.action,h.note,h.created_at,m.name AS actor_name FROM task_history h LEFT JOIN members m ON m.user_id=h.actor_id
            WHERE h.task_id IN (${taskIds.map(() => '?').join(',')}) ORDER BY h.id DESC LIMIT 60`, ...taskIds)
        : [];
      const assignedReviews = await db.all(`SELECT pr.id,pr.period,pr.summary,pr.strengths,pr.areas_to_grow,pr.status,pr.updated_at,m.name AS subject_name,m.role_title AS subject_role
        FROM peer_reviews pr JOIN members m ON m.user_id=pr.subject_id WHERE pr.reviewer_id=? ORDER BY pr.id DESC`, id);
      const receivedReviews = policy.subject_reads_peer_review
        ? await db.all(`SELECT pr.id,pr.period,pr.summary,pr.strengths,pr.areas_to_grow,pr.updated_at, ${policy.show_reviewer_identity ? 'm.name' : 'NULL'} AS reviewer_name
            FROM peer_reviews pr JOIN members m ON m.user_id=pr.reviewer_id WHERE pr.subject_id=? AND pr.status='submitted' ORDER BY pr.id DESC`, id)
        : [];
      const managedReviews = m.can_manage && policy.managers_read_peer_reviews
        ? await db.all(`SELECT pr.id,pr.period,pr.status,pr.summary,pr.strengths,pr.areas_to_grow,pr.updated_at,s.name AS subject_name, ${policy.show_reviewer_identity ? 'rv.name' : 'NULL'} AS reviewer_name
            FROM peer_reviews pr JOIN members s ON s.user_id=pr.subject_id JOIN members rv ON rv.user_id=pr.reviewer_id ORDER BY pr.id DESC`)
        : [];
      res.json({
        member: m,
        profile,
        policy,
        people: await db.all('SELECT user_id AS id,name,role_title FROM members WHERE active=1'),
        points: Number((await db.one("SELECT COALESCE(SUM(points),0) n FROM tasks WHERE assignee_id=? AND status='completed'", id)).n),
        completed_count: Number((await db.one("SELECT COUNT(*) n FROM tasks WHERE assignee_id=? AND status='completed'", id)).n),
        tasks,
        history,
        reviews: await db.all("SELECT * FROM tasks WHERE reviewer_id=? AND status='submitted'", id),
        assigned_reviews: assignedReviews,
        received_reviews: receivedReviews,
        managed_reviews: managedReviews,
        appreciation: await db.all(`SELECT a.id,a.message,a.created_at, ${policy.show_appreciation_author ? 'm.name' : 'NULL'} AS author FROM appreciation a JOIN members m ON m.user_id=a.from_id WHERE a.to_id=? ORDER BY a.id DESC`, id),
        records: await db.all(`SELECT id,user_id,note,created_at FROM records WHERE user_id=? OR (?=1 AND (author_id=? OR ?=1)) ORDER BY id DESC`, id, m.can_manage, id, policy.managers_read_all_records ? 1 : 0),
      });
    } catch (e) { next(e); }
  });

  r.put('/committee/profile', gate(), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const b = req.body ?? {}, id = res.locals.user.id;
      const bio = opt(b.bio, 1500), skills = opt(b.skills, 500), availability = opt(b.availability, 300);
      if (bio === null || skills === null || availability === null) return no(res, 400, 'Check the length of your profile fields.');
      await db.run(`INSERT INTO member_profiles(user_id,bio,skills,availability,updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET bio=excluded.bio, skills=excluded.skills, availability=excluded.availability, updated_at=CURRENT_TIMESTAMP`,
        id, bio, skills, availability);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/committee/tasks', gate(true), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const b = req.body ?? {}, assignee = b.assignee_id ? Number(b.assignee_id) : null, reviewer = Number(b.reviewer_id), points = Number(b.points || 0);
      if (!str(b.title, 200) || !str(b.detail) || !(await member(reviewer)) || (assignee && !(await member(assignee))) || assignee === reviewer || !Number.isInteger(points) || points < 0 || points > 1000)
        return no(res, 400, 'Check the title, details, points and people. Reviewer and assignee must differ.');
      const status = assignee ? 'assigned' : 'open';
      await db.tx(async () => {
        const taskId = (await db.run('INSERT INTO tasks(created_by,title,detail,assignee_id,reviewer_id,points,status) VALUES(?,?,?,?,?,?,?)', res.locals.user.id, b.title.trim(), b.detail.trim(), assignee, reviewer, points, status)).lastInsertRowid;
        await db.run('INSERT INTO task_history(task_id,actor_id,action,note) VALUES(?,?,?,?)', taskId, res.locals.user.id, assignee ? 'assigned' : 'created', b.title.trim());
        await log(res.locals.user.id, 'task created', b.title.trim());
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/committee/tasks/:id/:action', gate(), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id), me = res.locals.user.id, text = req.body?.text;
      const set = 'updated_at=CURRENT_TIMESTAMP';
      let changes = 0;
      const action = req.params.action;
      await db.tx(async () => {
        if (action === 'claim') changes = (await db.run(`UPDATE tasks SET assignee_id=?, status='assigned', ${set} WHERE id=? AND status='open' AND reviewer_id<>?`, me, id, me)).changes;
        if (action === 'submit' && str(text, 4000)) changes = (await db.run(`UPDATE tasks SET submission=?, status='submitted', ${set} WHERE id=? AND assignee_id=? AND status='assigned'`, text.trim(), id, me)).changes;
        if (action === 'approve') changes = (await db.run(`UPDATE tasks SET status='completed', ${set} WHERE id=? AND reviewer_id=? AND status='submitted'`, id, me)).changes;
        if (action === 'return') changes = (await db.run(`UPDATE tasks SET status='assigned', ${set} WHERE id=? AND reviewer_id=? AND status='submitted'`, id, me)).changes;
        if (changes) {
          await db.run('INSERT INTO task_history(task_id,actor_id,action,note) VALUES(?,?,?,?)', id, me, String(action), str(text, 400) ? text.trim() : '');
          await log(me, `task ${action}`, `task ${id}`);
        }
      });
      if (!changes) return no(res, 403, 'That action is not available for this task.');
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/committee/peer-reviews', gate(true), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const b = req.body ?? {}, reviewer = Number(b.reviewer_id), subject = Number(b.subject_id);
      if (!(await member(reviewer)) || !(await member(subject)) || reviewer === subject || !str(b.period, 100))
        return no(res, 400, 'Choose two different active members and a review period.');
      await db.run('INSERT INTO peer_reviews(reviewer_id,subject_id,period) VALUES(?,?,?)', reviewer, subject, b.period.trim());
      await log(res.locals.user.id, 'peer review assigned', `user ${subject}`);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/committee/peer-reviews/:id/submit', gate(), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const b = req.body ?? {}, id = Number(req.params.id), me = res.locals.user.id;
      if (!str(b.summary, 2000)) return no(res, 400, 'Write a brief review summary.');
      const strengths = opt(b.strengths, 1000) ?? '', areas = opt(b.areas_to_grow, 1000) ?? '';
      const rUpdate = await db.run(`UPDATE peer_reviews SET summary=?, strengths=?, areas_to_grow=?, status='submitted', updated_at=CURRENT_TIMESTAMP WHERE id=? AND reviewer_id=? AND status='assigned'`,
        b.summary.trim(), strengths, areas, id, me);
      if (!rUpdate.changes) return no(res, 403, 'You cannot submit this review.');
      await log(me, 'peer review submitted', `review ${id}`);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/committee/:kind', gate(), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const to = Number(req.body?.to), me = res.locals.user.id, text = req.body?.text;
      if (!str(text) || !(await member(to)) || to === me) return no(res, 400, 'Choose another member and write a message.');
      if (req.params.kind === 'appreciation') await db.run('INSERT INTO appreciation(from_id,to_id,message) VALUES(?,?,?)', me, to, text.trim());
      else if (req.params.kind === 'records' && res.locals.member.can_manage) {
        await db.run('INSERT INTO records(user_id,author_id,note) VALUES(?,?,?)', to, me, text.trim());
        await log(me, 'record added', `user ${to}`);
      } else return no(res, 403, 'You do not have access to this.');
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  return r;
}
