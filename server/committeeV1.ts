import { Router, type RequestHandler } from 'express';
import type { AsyncDB } from './pg/runtime';

export const MIGRATION_14_COMMITTEE_V1 = `
CREATE TABLE committee_roles(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  committee_role TEXT NOT NULL DEFAULT 'member' CHECK(committee_role IN ('member','team_lead','committee_admin')),
  can_read_concerns INTEGER NOT NULL DEFAULT 0,
  public_appreciation_opt_in INTEGER NOT NULL DEFAULT 0,
  public_photo_url TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE committee_teams(
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  lead_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE committee_team_members(
  team_id INTEGER NOT NULL REFERENCES committee_teams(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(team_id, user_id)
);
CREATE TABLE committee_appreciation_v1(
  id INTEGER PRIMARY KEY,
  from_user_id INTEGER NOT NULL REFERENCES users(id),
  to_user_id INTEGER NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE committee_task_reviews_v1(
  id INTEGER PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  submitter_id INTEGER NOT NULL REFERENCES users(id),
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  score INTEGER,
  feedback TEXT NOT NULL DEFAULT '',
  internal_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'under_review' CHECK(status IN ('under_review','changes_requested','completed','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE committee_accountability_v1(
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  record_type TEXT NOT NULL DEFAULT 'note',
  description TEXT NOT NULL,
  evidence TEXT NOT NULL DEFAULT '',
  feedback TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','acknowledged','resolved')),
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE committee_concern_reports(
  id INTEGER PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id),
  subject_user_id INTEGER REFERENCES users(id),
  category TEXT NOT NULL DEFAULT 'general',
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','resolved','closed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE committee_sensitive_audit(
  id INTEGER PRIMARY KEY,
  actor_id INTEGER NOT NULL REFERENCES users(id),
  actor_role TEXT NOT NULL,
  record_type TEXT NOT NULL,
  record_id TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  auth_result TEXT NOT NULL CHECK(auth_result IN ('allowed','denied')),
  context TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX committee_appr_to ON committee_appreciation_v1(to_user_id);
CREATE INDEX committee_appr_from ON committee_appreciation_v1(from_user_id);
CREATE INDEX committee_acc_user ON committee_accountability_v1(user_id);
CREATE INDEX committee_audit_actor ON committee_sensitive_audit(actor_id, created_at);
`;

export type CommitteeRole = 'member' | 'team_lead' | 'committee_admin';

export function committeeV1Routes(db: AsyncDB, auth: (...r: ('admin')[]) => RequestHandler) {
  const r = Router();
  const str = (v: unknown, max = 2000) => typeof v === 'string' && !!v.trim() && v.length <= max;

  const getRoleInfo = async (userId: number) => {
    const member = await db.one('SELECT * FROM members WHERE user_id=? AND active=1', userId);
    const cr = await db.one('SELECT * FROM committee_roles WHERE user_id=?', userId);
    return {
      isMember: Boolean(member),
      member,
      committeeRole: (cr?.committee_role ?? (member?.can_manage ? 'committee_admin' : 'member')) as CommitteeRole,
      canReadConcerns: Boolean(cr?.can_read_concerns),
      publicAppreciationOptIn: Boolean(cr?.public_appreciation_opt_in),
      publicPhotoUrl: cr?.public_photo_url ?? '',
    };
  };

  const isLeadOf = async (leadId: number, targetUserId: number): Promise<boolean> =>
    Boolean(await db.one(
      `SELECT 1 FROM committee_teams t JOIN committee_team_members tm ON tm.team_id=t.id WHERE t.lead_user_id=? AND tm.user_id=?`,
      leadId, targetUserId,
    ));

  const auditSensitive = (
    actorId: number,
    actorRole: string,
    recordType: string,
    recordId: string | number,
    action: string,
    authResult: 'allowed' | 'denied',
    context = '',
  ) => db.run(
    `INSERT INTO committee_sensitive_audit(actor_id,actor_role,record_type,record_id,action,auth_result,context) VALUES(?,?,?,?,?,?,?)`,
    actorId, actorRole, recordType, String(recordId), action, authResult, context.slice(0, 500),
  );

  // --- Public Directory (explicitly public fields ONLY) ---
  r.get('/committee/v1/directory', async (_req, res, next) => {
    try {
      const rows = await db.all(`SELECT m.user_id, m.name, m.role_title, m.tenure,
        COALESCE(cr.public_photo_url, '') AS photo_url,
        COALESCE(cr.public_appreciation_opt_in, 0) AS opt_in
        FROM members m LEFT JOIN committee_roles cr ON cr.user_id=m.user_id
        WHERE m.active=1 ORDER BY m.name ASC`);
      const out = await Promise.all(rows.map(async (row) => ({
        name: row.name,
        role_title: row.role_title,
        tenure: row.tenure,
        photo_url: row.photo_url || null,
        ...(row.opt_in
          ? { appreciation_count: Number((await db.one('SELECT COUNT(*) n FROM committee_appreciation_v1 WHERE to_user_id=?', row.user_id)).n) }
          : {}),
      })));
      res.json(out);
    } catch (e) { next(e); }
  });

  r.get('/admin/committee/v1/teams', auth('admin'), async (_req, res, next) => {
    try {
      const teams = await db.all(`SELECT t.*, m.name AS lead_name FROM committee_teams t LEFT JOIN members m ON m.user_id=t.lead_user_id ORDER BY t.name ASC`);
      const out = await Promise.all(teams.map(async (t) => ({
        ...t,
        members: await db.all(`SELECT tm.user_id, m.name, m.role_title FROM committee_team_members tm JOIN members m ON m.user_id=tm.user_id WHERE tm.team_id=?`, t.id),
      })));
      res.json(out);
    } catch (e) { next(e); }
  });

  r.get('/admin/committee/v1/roles', auth('admin'), async (_req, res, next) => {
    try {
      res.json(await db.all(`SELECT u.id AS user_id, u.email, m.name, m.role_title, m.tenure,
        COALESCE(cr.committee_role, CASE WHEN m.can_manage=1 THEN 'committee_admin' ELSE 'member' END) AS committee_role,
        COALESCE(cr.can_read_concerns, 0) AS can_read_concerns
        FROM members m JOIN users u ON u.id=m.user_id LEFT JOIN committee_roles cr ON cr.user_id=m.user_id
        WHERE m.active=1 ORDER BY m.name ASC`));
    } catch (e) { next(e); }
  });

  r.get('/committee/v1/me', auth(), async (_req, res, next) => {
    try {
      const uid = res.locals.user.id;
      const info = await getRoleInfo(uid);
      if (!info.isMember) { res.status(403).json({ error: 'Committee membership required.' }); return; }
      res.json({
        user_id: uid,
        name: info.member.name,
        role_title: info.member.role_title,
        tenure: info.member.tenure,
        committee_role: info.committeeRole,
        can_read_concerns: info.canReadConcerns,
        public_appreciation_opt_in: info.publicAppreciationOptIn,
        teams: await db.all(`SELECT t.id, t.name, t.lead_user_id FROM committee_teams t
          LEFT JOIN committee_team_members tm ON tm.team_id=t.id
          WHERE t.lead_user_id=? OR tm.user_id=? GROUP BY t.id`, uid, uid),
      });
    } catch (e) { next(e); }
  });

  r.put('/admin/committee/v1/roles/:userId', auth('admin'), async (req, res, next) => {
    try {
      const targetId = Number(req.params.userId), b = req.body ?? {};
      const role = ['member', 'team_lead', 'committee_admin'].includes(b.committee_role) ? b.committee_role : 'member';
      if (!(await db.one('SELECT 1 FROM users WHERE id=?', targetId))) { res.status(404).json({ error: 'User not found.' }); return; }
      await db.run(
        `INSERT INTO committee_roles(user_id,committee_role,can_read_concerns,updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP)
         ON CONFLICT(user_id) DO UPDATE SET committee_role=excluded.committee_role,
         can_read_concerns=COALESCE(?, committee_roles.can_read_concerns), updated_at=CURRENT_TIMESTAMP`,
        targetId, role, b.can_read_concerns ? 1 : 0, b.can_read_concerns === undefined ? null : b.can_read_concerns ? 1 : 0,
      );
      await db.run('UPDATE members SET can_manage=? WHERE user_id=?', role === 'committee_admin' ? 1 : 0, targetId);
      await auditSensitive(res.locals.user.id, 'platform_admin', 'role', targetId, `set_role:${role}`, 'allowed');
      res.json({ ok: true, committee_role: role });
    } catch (e) { next(e); }
  });

  r.post('/admin/committee/v1/teams', auth('admin'), async (req, res) => {
    const b = req.body ?? {};
    if (!str(b.name, 120)) { res.status(400).json({ error: 'Team name is required.' }); return; }
    const leadId = b.lead_user_id ? Number(b.lead_user_id) : null;
    try {
      const id = (await db.run('INSERT INTO committee_teams(name,description,lead_user_id) VALUES(?,?,?)',
        b.name.trim(), String(b.description ?? '').slice(0, 500), leadId)).lastInsertRowid;
      if (leadId) {
        await db.run(`INSERT INTO committee_roles(user_id,committee_role) VALUES(?,'team_lead')
          ON CONFLICT(user_id) DO UPDATE SET committee_role=CASE WHEN committee_roles.committee_role='member' THEN 'team_lead' ELSE committee_roles.committee_role END`, leadId);
      }
      res.status(201).json({ id });
    } catch {
      res.status(409).json({ error: 'Team name already exists.' });
    }
  });

  r.post('/admin/committee/v1/teams/:teamId/members', auth('admin'), async (req, res, next) => {
    try {
      const teamId = Number(req.params.teamId), userId = Number(req.body?.user_id);
      if (!(await db.one('SELECT 1 FROM committee_teams WHERE id=?', teamId)) || !(await db.one('SELECT 1 FROM users WHERE id=?', userId))) {
        res.status(404).json({ error: 'Team or user not found.' }); return;
      }
      await db.run('INSERT OR IGNORE INTO committee_team_members(team_id,user_id) VALUES(?,?)', teamId, userId);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.put('/committee/v1/preferences', auth(), async (req, res, next) => {
    try {
      const uid = res.locals.user.id;
      if (!(await getRoleInfo(uid)).isMember) { res.status(403).json({ error: 'Committee membership required.' }); return; }
      const optIn = req.body?.public_appreciation_opt_in ? 1 : 0;
      await db.run(`INSERT INTO committee_roles(user_id,public_appreciation_opt_in,updated_at) VALUES(?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET public_appreciation_opt_in=excluded.public_appreciation_opt_in, updated_at=CURRENT_TIMESTAMP`,
        uid, optIn);
      res.json({ ok: true, public_appreciation_opt_in: Boolean(optIn) });
    } catch (e) { next(e); }
  });

  r.post('/committee/v1/appreciation', auth(), async (req, res, next) => {
    try {
      const from = res.locals.user.id, to = Number(req.body?.to_user_id), msg = req.body?.message;
      if (!(await getRoleInfo(from)).isMember || !(await getRoleInfo(to)).isMember) { res.status(403).json({ error: 'Active committee membership required.' }); return; }
      if (from === to || !str(msg, 1500)) { res.status(400).json({ error: 'Choose another member and write a message.' }); return; }
      const id = (await db.run('INSERT INTO committee_appreciation_v1(from_user_id,to_user_id,message) VALUES(?,?,?)', from, to, msg.trim())).lastInsertRowid;
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.get('/committee/v1/appreciation/me', auth(), async (_req, res, next) => {
    try {
      const uid = res.locals.user.id;
      const info = await getRoleInfo(uid);
      if (!info.isMember) { res.status(403).json({ error: 'Committee membership required.' }); return; }
      const received = await db.all(`SELECT a.id, a.message, a.created_at, m.name AS sender_name, m.role_title AS sender_role
        FROM committee_appreciation_v1 a JOIN members m ON m.user_id=a.from_user_id
        WHERE a.to_user_id=? ORDER BY a.id DESC`, uid);
      const sent = await db.all(`SELECT a.id, a.message, a.created_at, m.name AS recipient_name, m.role_title AS recipient_role
        FROM committee_appreciation_v1 a JOIN members m ON m.user_id=a.to_user_id
        WHERE a.from_user_id=? ORDER BY a.id DESC`, uid);
      res.json({ received, sent, total_received: received.length, public_opt_in: info.publicAppreciationOptIn });
    } catch (e) { next(e); }
  });

  r.get('/committee/v1/appreciation/user/:userId', auth(), async (req, res, next) => {
    try {
      const uid = res.locals.user.id, target = Number(req.params.userId);
      const info = await getRoleInfo(uid);
      if (uid === target) {
        res.json(await db.all('SELECT * FROM committee_appreciation_v1 WHERE to_user_id=? ORDER BY id DESC', target)); return;
      }
      await auditSensitive(uid, info.committeeRole, 'appreciation', target, 'read_other', 'denied');
      res.status(403).json({ error: 'Private appreciation messages cannot be viewed by other members.' });
    } catch (e) { next(e); }
  });

  r.get('/committee/v1/appreciation/moderation', auth(), async (req, res, next) => {
    try {
      const uid = res.locals.user.id, info = await getRoleInfo(uid);
      if (info.committeeRole !== 'committee_admin') {
        await auditSensitive(uid, info.committeeRole, 'appreciation_moderation', '*', 'read', 'denied');
        res.status(403).json({ error: 'Committee admin access required.' }); return;
      }
      await auditSensitive(uid, info.committeeRole, 'appreciation_moderation', '*', 'read', 'allowed', String(req.query.reason ?? 'moderation'));
      res.json(await db.all(`SELECT a.id, a.from_user_id, a.to_user_id, a.message, a.created_at, s.name AS sender_name, r.name AS recipient_name
        FROM committee_appreciation_v1 a JOIN members s ON s.user_id=a.from_user_id JOIN members r ON r.user_id=a.to_user_id
        ORDER BY a.id DESC LIMIT 100`));
    } catch (e) { next(e); }
  });

  r.post('/committee/v1/task-reviews', auth(), async (req, res, next) => {
    try {
      const reviewer = res.locals.user.id, b = req.body ?? {};
      const taskId = Number(b.task_id);
      const task = await db.one('SELECT * FROM tasks WHERE id=?', taskId);
      if (!task) { res.status(404).json({ error: 'Task not found.' }); return; }
      const info = await getRoleInfo(reviewer);
      if (task.reviewer_id !== reviewer && info.committeeRole !== 'committee_admin') {
        await auditSensitive(reviewer, info.committeeRole, 'task_review', taskId, 'create', 'denied');
        res.status(403).json({ error: 'Only the assigned reviewer or committee admin may submit this review.' }); return;
      }
      const status = ['under_review', 'changes_requested', 'completed', 'rejected'].includes(b.status) ? b.status : 'under_review';
      const id = (await db.run(
        `INSERT INTO committee_task_reviews_v1(task_id,submitter_id,reviewer_id,score,feedback,internal_notes,status) VALUES(?,?,?,?,?,?,?)`,
        taskId, task.assignee_id ?? task.created_by, reviewer,
        b.score === undefined ? null : Number(b.score),
        String(b.feedback ?? '').slice(0, 2000),
        String(b.internal_notes ?? '').slice(0, 2000),
        status,
      )).lastInsertRowid;
      await auditSensitive(reviewer, info.committeeRole, 'task_review', id, 'create', 'allowed');
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.get('/committee/v1/task-reviews/:id', auth(), async (req, res, next) => {
    try {
      const uid = res.locals.user.id, id = Number(req.params.id);
      const row = await db.one('SELECT * FROM committee_task_reviews_v1 WHERE id=?', id);
      if (!row) { res.status(404).json({ error: 'Review not found.' }); return; }
      const info = await getRoleInfo(uid);
      const canSeeInternal = row.reviewer_id === uid || info.committeeRole === 'committee_admin' || (await isLeadOf(uid, row.submitter_id));
      const canSeeFeedback = canSeeInternal || row.submitter_id === uid;
      if (!canSeeFeedback) {
        await auditSensitive(uid, info.committeeRole, 'task_review', id, 'read', 'denied');
        res.status(403).json({ error: 'You do not have access to this review.' }); return;
      }
      await auditSensitive(uid, info.committeeRole, 'task_review', id, canSeeInternal ? 'read_with_internal' : 'read_feedback', 'allowed');
      if (canSeeInternal) { res.json(row); return; }
      const { internal_notes: _omit, ...safe } = row;
      res.json(safe);
    } catch (e) { next(e); }
  });

  r.post('/committee/v1/accountability', auth(), async (req, res, next) => {
    try {
      const actor = res.locals.user.id, info = await getRoleInfo(actor), b = req.body ?? {};
      const target = Number(b.user_id);
      const allowed = info.committeeRole === 'committee_admin' || (info.committeeRole === 'team_lead' && (await isLeadOf(actor, target)));
      if (!allowed) {
        await auditSensitive(actor, info.committeeRole, 'accountability', target, 'create', 'denied');
        res.status(403).json({ error: 'Not authorized to create accountability records for this member.' }); return;
      }
      if (!str(b.description, 2000)) { res.status(400).json({ error: 'Description is required.' }); return; }
      const id = (await db.run(
        `INSERT INTO committee_accountability_v1(user_id,task_id,record_type,description,evidence,feedback,reviewer_id) VALUES(?,?,?,?,?,?,?)`,
        target, b.task_id ? Number(b.task_id) : null, String(b.record_type ?? 'note').slice(0, 60),
        b.description.trim(), String(b.evidence ?? '').slice(0, 1500), String(b.feedback ?? '').slice(0, 1500), actor,
      )).lastInsertRowid;
      await auditSensitive(actor, info.committeeRole, 'accountability', id, 'create', 'allowed', `target:${target}`);
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.get('/committee/v1/accountability/user/:userId', auth(), async (req, res, next) => {
    try {
      const actor = res.locals.user.id, target = Number(req.params.userId);
      const info = await getRoleInfo(actor);
      const allowed = actor === target || info.committeeRole === 'committee_admin' || (await isLeadOf(actor, target));
      if (!allowed) {
        await auditSensitive(actor, info.committeeRole, 'accountability', target, 'read', 'denied');
        res.status(403).json({ error: 'You are not authorized to view these accountability records.' }); return;
      }
      await auditSensitive(actor, info.committeeRole, 'accountability', target, 'read', 'allowed');
      res.json(await db.all('SELECT * FROM committee_accountability_v1 WHERE user_id=? ORDER BY id DESC', target));
    } catch (e) { next(e); }
  });

  r.post('/committee/v1/concerns', auth(), async (req, res, next) => {
    try {
      const reporter = res.locals.user.id, b = req.body ?? {};
      if (!str(b.details, 3000)) { res.status(400).json({ error: 'Concern details are required.' }); return; }
      const id = (await db.run('INSERT INTO committee_concern_reports(reporter_id,subject_user_id,category,details) VALUES(?,?,?,?)',
        reporter, b.subject_user_id ? Number(b.subject_user_id) : null, String(b.category ?? 'general').slice(0, 60), b.details.trim())).lastInsertRowid;
      await auditSensitive(reporter, (await getRoleInfo(reporter)).committeeRole, 'concern_report', id, 'submit', 'allowed');
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.get('/committee/v1/concerns', auth(), async (_req, res, next) => {
    try {
      const actor = res.locals.user.id, info = await getRoleInfo(actor);
      if (!(info.committeeRole === 'committee_admin' && info.canReadConcerns)) {
        await auditSensitive(actor, info.committeeRole, 'concern_report', '*', 'read', 'denied');
        res.status(403).json({ error: 'Designated concern-report authorization required.' }); return;
      }
      await auditSensitive(actor, info.committeeRole, 'concern_report', '*', 'read', 'allowed');
      res.json(await db.all('SELECT id, subject_user_id, category, details, status, created_at FROM committee_concern_reports ORDER BY id DESC'));
    } catch (e) { next(e); }
  });

  r.get('/committee/v1/audit', auth(), async (_req, res, next) => {
    try {
      const actor = res.locals.user.id, info = await getRoleInfo(actor);
      if (info.committeeRole !== 'committee_admin') {
        await auditSensitive(actor, info.committeeRole, 'sensitive_audit', '*', 'read', 'denied');
        res.status(403).json({ error: 'Committee admin access required.' }); return;
      }
      res.json(await db.all('SELECT * FROM committee_sensitive_audit ORDER BY id DESC LIMIT 100'));
    } catch (e) { next(e); }
  });

  return r;
}
