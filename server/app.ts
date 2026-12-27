import express, { type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { tx, type DB } from './db';
import { diskStorage, imageExt, newName, rawImage } from './uploads';
import { createSupabaseStorage, getSupabaseConfig, type BucketKind } from './storage';
import { checkPgHealth } from './pg/db';
import type { Pool } from 'pg';
import { announcementRoutes } from './announcements';
import { eventRoutes } from './events';
import { sectionRoutes } from './sections';
import { committeeRoutes } from './committee';
import { committeeV1Routes } from './committeeV1';
import { arenaRoutes } from './arena';
import { arenaV1Routes } from './arenaV1';
import { speakRoutes, type SpeakEvaluator } from './speak';
import { startupRoutes } from './startup';
import { securityRoutes, type EmailProvider } from './security';
import { LIVE } from './market';

class Fail extends Error { constructor(public status: number, message: string) { super(message); } }
type User = { id: number; email: string; role: 'user' | 'partner' | 'admin' };
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const text = (v: unknown, name: string, max = 200) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Fail(400, `Invalid ${name}.`);
  return v.trim();
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], name: string): T => {
  if (!list.includes(v as T)) throw new Fail(400, `Invalid ${name}.`);
  return v as T;
};
const list = (v: unknown) => {
  if (!Array.isArray(v) || v.length > 500) throw new Fail(400, 'Invalid list.');
  return v;
};
const webUrl = (v: unknown) => {
  const s = text(v, 'URL', 500);
  if (!/^https:\/\/[^\s]+$/.test(s)) throw new Fail(400, 'URL must start with https://');
  return s;
};

export function createApp(db: DB, { secure = false, uploadDir = 'data/uploads', emailProvider, speakEvaluator, pgPool = null }: { secure?: boolean; uploadDir?: string; emailProvider?: EmailProvider; speakEvaluator?: SpeakEvaluator; pgPool?: Pool | null } = {}) {
  const app = express();
  app.use(express.json({ limit: '50kb' }));
  const run = (sql: string, ...a: (string | number | null)[]) => db.prepare(sql).run(...a);
  const all = (sql: string, ...a: (string | number | null)[]) => db.prepare(sql).all(...a) as any[];
  const one = (sql: string, ...a: (string | number | null)[]) => db.prepare(sql).get(...a) as any;

  const files = diskStorage(uploadDir);
  const supaCfg = getSupabaseConfig();
  const supaStorage = supaCfg ? createSupabaseStorage(supaCfg) : null;
  app.use('/api/images', files.serve());
  // Cross-site forms cannot send JSON, which blocks CSRF alongside SameSite.
  app.use('/api', (req, _res, next) => next(req.method === 'GET' || req.is('application/json') || (req.path === '/uploads' && req.is('image/*')) || req.headers['content-type'] === 'application/json' ? undefined : new Fail(415, 'Send JSON.')));

  const token = (req: Request) => /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1];
  const auth = (...roles: User['role'][]) => (req: Request, res: Response, next: NextFunction) => {
    const t = token(req);
    const user = t && one('SELECT u.id,u.email,u.role,u.email_verified FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=? AND expires_at>?', sha(t), Date.now());
    if (!user) return next(new Fail(401, 'Please log in.'));
    if (roles.length && !roles.includes(user.role)) return next(new Fail(403, 'You do not have access to this.'));
    res.locals.user = user;
    next();
  };
  const cookie = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/' };
  const startSession = (res: Response, userId: number) => {
    const t = randomBytes(32).toString('hex');
    run('DELETE FROM sessions WHERE expires_at<?', Date.now());
    run('INSERT INTO sessions VALUES(?,?,?)', sha(t), userId, Date.now() + 7 * 864e5);
    res.cookie('sid', t, { ...cookie, maxAge: 7 * 864e5 });
  };
  const hits = new Map<string, { n: number; until: number }>();
  const limit = (req: Request, _res: Response, next: NextFunction) => {
    const key = `${req.ip}`;
    const h = hits.get(key);
    const cur = h && h.until > Date.now() ? h : { n: 0, until: Date.now() + 15 * 60e3 };
    hits.set(key, { ...cur, n: cur.n + 1 });
    next(cur.n >= 20 ? new Fail(429, 'Too many attempts. Try again in 15 minutes.') : undefined);
  };

  app.post('/api/auth/register', limit, async (req, res, next) => {
    try {
      const email = text(req.body.email, 'email').toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Fail(400, 'Invalid email.');
      const pw = req.body.password;
      if (typeof pw !== 'string' || pw.length < 10 || Buffer.byteLength(pw) > 72) throw new Fail(400, 'Password must be 10 to 72 characters.');
      const hash = await bcrypt.hash(pw, 12);
      if (one('SELECT 1 FROM users WHERE email=?', email)) throw new Fail(409, 'That email is already registered.');
      const userId = Number(run('INSERT INTO users(email,password_hash) VALUES(?,?)', email, hash).lastInsertRowid);
      startSession(res, userId);
      res.status(201).json({ id: userId, email, role: 'user' });
    } catch (e) { next(e); }
  });
  app.post('/api/auth/login', limit, async (req, res, next) => {
    try {
      const u = one('SELECT * FROM users WHERE email=?', text(req.body.email, 'email').toLowerCase());
      if (!u || !(await bcrypt.compare(String(req.body.password), u.password_hash))) throw new Fail(401, 'Wrong email or password.');
      startSession(res, u.id);
      res.json({ id: u.id, email: u.email, role: u.role });
    } catch (e) { next(e); }
  });
  app.post('/api/auth/logout', (req, res) => {
    const t = token(req);
    if (t) run('DELETE FROM sessions WHERE token_hash=?', sha(t));
    res.clearCookie('sid', cookie).json({ ok: true });
  });
  app.get('/api/auth/me', auth(), (_req, res) => { res.json({ ...res.locals.user, email_verified: Boolean(res.locals.user.email_verified) }); });
  app.use('/api', securityRoutes(db, auth, limit, (req) => { const t = token(req); return t ? sha(t) : null; }, emailProvider));

  const shape = (r: any) => ({ ...JSON.parse(r.data), verification: r.verification, source: r.source, deadline: r.deadline ?? undefined });
  app.get('/api/health', async (_req, res) => {
    try {
      const ok = db.prepare('SELECT 1 AS ok').get() as { ok: number };
      const ver = db.prepare('PRAGMA user_version').get() as { user_version: number };
      const pg = await checkPgHealth(pgPool);
      const healthy = ok?.ok === 1 && (!pg.configured || pg.connected);
      res.status(healthy ? 200 : 503).json({
        ok: healthy,
        schemaVersion: ver.user_version,
        storage: supaStorage ? 'supabase' : 'local',
        runtimeDatabase: pg.connected ? 'sqlite+postgres-verified' : 'sqlite',
        postgres: pg.configured ? (pg.connected ? { connected: true, tables: pg.tableCount } : { connected: false }) : { configured: false },
      });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  app.get('/api/opportunities', (_req, res) => {
    res.json(all(`SELECT * FROM opportunities WHERE ${LIVE} ORDER BY published_at DESC`).map(shape));
  });

  const published = (v: unknown) => {
    const oppId = text(v, 'opportunity id');
    if (!one(`SELECT 1 FROM opportunities WHERE id=? AND ${LIVE}`, oppId)) throw new Fail(404, 'Opportunity not found.');
    return oppId;
  };
  const state = (u: number) => {
    const p = one('SELECT audience,mode FROM profiles WHERE user_id=?', u);
    return {
      records: all('SELECT * FROM opportunities WHERE id IN (SELECT opp_id FROM saved WHERE user_id=? UNION SELECT opp_id FROM decisions WHERE user_id=?)', u, u).map(shape),
      history: all('SELECT opp_id AS id,decision FROM decisions WHERE user_id=? ORDER BY seq', u),
      saved: all('SELECT opp_id FROM saved WHERE user_id=?', u).map((r) => r.opp_id),
      profile: p && { ...p, interests: all('SELECT interest FROM user_interests WHERE user_id=?', u).map((r) => r.interest) },
    };
  };
  const me = express.Router();
  me.use(auth());
  const reply = (res: Response) => res.json(state(res.locals.user.id));
  me.get('/state', (_req, res) => { reply(res); });
  me.put('/saved/:id', (req, res) => { run('INSERT OR IGNORE INTO saved(user_id,opp_id) VALUES(?,?)', res.locals.user.id, published(req.params.id)); reply(res); });
  me.delete('/saved/:id', (req, res) => { run('DELETE FROM saved WHERE user_id=? AND opp_id=?', res.locals.user.id, req.params.id); reply(res); });
  // The first decision wins; undo it to change it.
  me.post('/decisions', (req, res) => {
    run('INSERT OR IGNORE INTO decisions(user_id,opp_id,decision) VALUES(?,?,?)', res.locals.user.id, published(req.body.id), oneOf(req.body.decision, ['match', 'pass'], 'decision'));
    reply(res);
  });
  me.delete('/decisions/last', (_req, res) => { run('DELETE FROM decisions WHERE seq=(SELECT MAX(seq) FROM decisions WHERE user_id=?)', res.locals.user.id); reply(res); });
  const putProfile = (u: number, p: any) => {
    const interests = list(p?.interests).map((i) => text(i, 'interest'));
    run('INSERT INTO profiles(user_id,audience,mode) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET audience=excluded.audience, mode=excluded.mode, updated_at=CURRENT_TIMESTAMP',
      u, oneOf(p.audience, ['', 'Students', 'Colleges', 'Professionals', 'Founders'], 'audience'), oneOf(p.mode, ['', 'Online', 'On-Ground', 'Hybrid'], 'format'));
    run('DELETE FROM user_interests WHERE user_id=?', u);
    new Set(interests).forEach((i) => run('INSERT INTO user_interests VALUES(?,?)', u, i));
  };
  me.put('/profile', (req, res) => { tx(db, () => putProfile(res.locals.user.id, req.body)); reply(res); });
  me.post('/import', (req, res) => {
    const u = res.locals.user.id;
    tx(db, () => {
      const known = (x: unknown) => typeof x === 'string' && !!one('SELECT 1 FROM opportunities WHERE id=?', x);
      list(req.body.saved).filter(known).forEach((x) => run('INSERT OR IGNORE INTO saved(user_id,opp_id) VALUES(?,?)', u, x));
      list(req.body.history).filter((h: any) => known(h?.id) && ['match', 'pass'].includes(h.decision))
        .forEach((h: any) => run('INSERT OR IGNORE INTO decisions(user_id,opp_id,decision) VALUES(?,?,?)', u, h.id, h.decision));
      if (req.body.profile && !one('SELECT 1 FROM profiles WHERE user_id=?', u)) putProfile(u, req.body.profile);
    });
    reply(res);
  });
  me.delete('/data', (_req, res) => {
    tx(db, () => ['saved', 'decisions', 'profiles', 'user_interests', 'user_skills', 'applications'].forEach((t) => run(`DELETE FROM ${t} WHERE user_id=?`, res.locals.user.id)));
    reply(res);
  });
  me.get('/applications', (_req, res) => { res.json(all('SELECT opp_id AS id,status,updated_at FROM applications WHERE user_id=?', res.locals.user.id)); });
  me.put('/applications/:id', (req, res) => {
    run('INSERT INTO applications(user_id,opp_id,status) VALUES(?,?,?) ON CONFLICT(user_id,opp_id) DO UPDATE SET status=excluded.status, updated_at=CURRENT_TIMESTAMP',
      res.locals.user.id, published(req.params.id), oneOf(req.body.status, ['interested', 'started', 'applied', 'review', 'selected', 'rejected', 'withdrawn'], 'status'));
    res.json({ ok: true });
  });
  app.use('/api/me', me);

  app.post('/api/uploads', auth('partner', 'admin'), rawImage, async (req, res, next) => {
    try {
      const ext = Buffer.isBuffer(req.body) && imageExt(req.body);
      if (!ext) throw new Fail(415, 'Upload a PNG, JPEG or WebP image up to 2 MB.');
      const bucketParam = String(req.query.bucket ?? 'posters');
      const allowedBuckets: BucketKind[] = ['posters', 'organizations', 'evidence', 'committee'];
      const bucket: BucketKind = allowedBuckets.includes(bucketParam as BucketKind) ? (bucketParam as BucketKind) : 'posters';
      if (supaStorage) {
        const uploaded = await supaStorage.uploadImage(bucket, req.body, res.locals.user.id);
        const ref = `${uploaded.bucket}/${uploaded.path}`;
        run('INSERT INTO uploads VALUES(?,?)', ref, res.locals.user.id);
        res.status(201).json({ url: uploaded.url, bucket: uploaded.bucket, path: uploaded.path, storage: 'supabase' });
        return;
      }
      const name = newName(ext);
      await files.put(name, req.body);
      run('INSERT INTO uploads VALUES(?,?)', name, res.locals.user.id);
      res.status(201).json({ url: `/api/images/${name}`, storage: 'local' });
    } catch (e) { next(e); }
  });
  app.post('/api/storage/signed-url', auth('admin'), async (req, res, next) => {
    try {
      if (!supaStorage) throw new Fail(503, 'Supabase Storage is not configured.');
      const bucket = req.body?.bucket === 'committee' ? 'committee' : 'evidence';
      const objectPath = text(req.body?.path, 'path', 300);
      const signedUrl = await supaStorage.createSignedUrl(bucket, objectPath, 300);
      res.json({ signedUrl, expiresIn: 300 });
    } catch (e) { next(e); }
  });
  // Only images this user uploaded can be attached.
  const ownImage = (v: unknown, userId: number) => {
    if (!v) return '';
    const raw = text(v, 'image', 500);
    if (supaCfg && raw.startsWith(`${supaCfg.url}/storage/v1/object/public/`)) {
      const ref = raw.slice(`${supaCfg.url}/storage/v1/object/public/`.length);
      if (!one('SELECT 1 FROM uploads WHERE name=? AND user_id=?', ref, userId)) throw new Fail(400, 'Unknown image.');
      return raw;
    }
    const name = raw.replace('/api/images/', '');
    if (!one('SELECT 1 FROM uploads WHERE name=? AND user_id=?', name, userId)) throw new Fail(400, 'Unknown image.');
    return `/api/images/${name}`;
  };
  app.get('/api/partner/organization', auth('partner'), (_req, res) => {
    const o = one('SELECT name,profile FROM organizations WHERE user_id=?', res.locals.user.id);
    res.json(o ? { name: o.name, ...JSON.parse(o.profile) } : null);
  });
  app.put('/api/partner/organization', auth('partner'), (req, res) => {
    const b = req.body, u = res.locals.user.id;
    const profile = { description: b.description ? text(b.description, 'description', 2000) : '', website: b.website ? webUrl(b.website) : '',
      contact: b.contact ? text(b.contact, 'contact') : '', logo: ownImage(b.logo, u) };
    run('INSERT INTO organizations(user_id,name,profile) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET name=excluded.name, profile=excluded.profile',
      u, text(b.name, 'name'), JSON.stringify(profile));
    res.json({ ok: true });
  });

  const submission = (b: any, userId: number) => {
    const draft = b.draft === true;
    const field = (v: unknown, name: string, max = 200) => (draft && !v ? '' : text(v, name, max));
    const opt = (v: unknown, name: string) => (v ? text(v, name) : '');
    const deadline = opt(b.deadline, 'deadline');
    if (deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || Number.isNaN(Date.parse(deadline)))) throw new Fail(400, 'Invalid deadline.');
    return [text(b.title, 'title'), field(b.description, 'description', 4000), field(b.category, 'category'), draft && !b.url ? '' : webUrl(b.url),
      JSON.stringify({ organization: field(b.organization, 'organization'), eligibility: field(b.eligibility, 'eligibility', 1000), location: field(b.location, 'location'),
        mode: oneOf(b.mode ?? 'Online', ['Online', 'On-Ground', 'Hybrid'], 'format'), skills: opt(b.skills, 'skills'), deadline, image: ownImage(b.image, userId) }),
      draft ? 'draft' : 'pending'];
  };
  app.get('/api/partner/submissions', auth('partner'), (_req, res) => {
    res.json(all(`SELECT s.*, CASE WHEN o.id IS NULL THEN NULL WHEN o.archived=1 THEN 'archived' WHEN o.deadline<date('now') THEN 'expired' ELSE o.status END AS live
      FROM submissions s LEFT JOIN opportunities o ON o.id=s.opp_id WHERE s.user_id=? ORDER BY s.id DESC`, res.locals.user.id));
  });
  const history = (userId: number, action: string, id: number) => run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', userId, action, `submission ${id}`);
  app.post('/api/partner/submissions', auth('partner'), (req, res) => {
    const u = res.locals.user.id, values = submission(req.body, u);
    const id = Number(run('INSERT INTO submissions(user_id,title,description,category,url,details,status) VALUES(?,?,?,?,?,?,?)', u, ...values).lastInsertRowid);
    history(u, values[5] === 'draft' ? 'draft saved' : 'submitted', id);
    res.status(201).json({ id, status: values[5] });
  });
  app.put('/api/partner/submissions/:id', auth('partner'), (req, res) => {
    const u = res.locals.user.id, id = Number(req.params.id), values = submission(req.body, u);
    const r = run("UPDATE submissions SET title=?,description=?,category=?,url=?,details=?,status=?,reason=NULL WHERE id=? AND user_id=? AND status IN ('draft','changes','rejected')", ...values, id, u);
    if (!r.changes) throw new Fail(404, 'No editable submission.');
    history(u, values[5] === 'draft' ? 'draft saved' : 'resubmitted', id);
    res.json({ status: values[5] });
  });

  const log = (res: Response, action: string, target: string) => run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', res.locals.user.id, action, target);
  app.get('/api/admin/overview', auth('admin'), (_req, res) => {
    res.json({
      submissions: all("SELECT s.*, u.email FROM submissions s JOIN users u ON u.id=s.user_id WHERE s.status<>'draft' ORDER BY s.id DESC"),
      opportunities: all(`SELECT *, (deadline<date('now')) AS expired FROM opportunities ORDER BY created_at DESC`).map((r) => ({
        ...shape(r), state: r.archived ? 'archived' : r.expired ? 'expired' : r.status })),
      audit: all('SELECT a.action,a.target,a.at,u.email FROM audit a JOIN users u ON u.id=a.admin_id ORDER BY a.id DESC LIMIT 30'),
    });
  });
  app.get('/api/admin/submissions', auth('admin'), (_req, res) => { res.json(all("SELECT * FROM submissions WHERE status<>'draft' ORDER BY id DESC")); });
  // Approval creates an unpublished entry; publishing is a separate step.
  app.post('/api/admin/submissions/:id/review', auth('admin'), (req, res) => {
    const decision = oneOf(req.body.decision, ['approved', 'rejected', 'changes'], 'decision');
    const reason = decision !== 'approved' ? text(req.body.reason, 'reason', 1000) : null;
    const oppId = tx(db, () => {
      const s = one("SELECT * FROM submissions WHERE id=? AND status='pending'", Number(req.params.id));
      if (!s) throw new Fail(404, 'No pending submission.');
      run('UPDATE submissions SET status=?,reason=? WHERE id=?', decision, reason, s.id);
      log(res, decision, `submission ${s.id}`);
      if (decision !== 'approved') return null;
      const d = JSON.parse(s.details);
      const newId = `opp-${randomUUID()}`;
      const data = { id: newId, title: s.title, description: s.description, category: s.category, organization: d.organization, skills: d.skills,
        type: 'projects', audience: [], mode: d.mode ?? 'Online', locationLabel: d.location ?? '', status: 'Check Official',
        deadlineLabel: d.deadline ? `Apply by ${d.deadline}` : 'No deadline listed', eligibility: d.eligibility ?? '', actionLabel: 'Apply', actionUrl: s.url, image: d.image || undefined };
      run("INSERT INTO opportunities(id,data,owner_id,source,verification,status,deadline) VALUES(?,?,?,'partner','admin-reviewed','unpublished',?)",
        newId, JSON.stringify(data), s.user_id, d.deadline || null);
      run('UPDATE submissions SET opp_id=? WHERE id=?', newId, s.id);
      return newId;
    });
    res.json({ oppId });
  });
  app.put('/api/admin/opportunities/:id', auth('admin'), (req, res) => {
    const id = String(req.params.id);
    const row = one('SELECT data FROM opportunities WHERE id=? AND archived=0', id);
    if (!row) throw new Fail(404, 'Opportunity not found or archived.');
    const data = JSON.parse(row.data), b = req.body;
    for (const k of ['title', 'description', 'category', 'eligibility', 'locationLabel'] as const) data[k] = text(b[k], k, 4000);
    for (const k of ['organization', 'skills'] as const) data[k] = b[k] ? text(b[k], k) : '';
    data.mode = oneOf(b.mode, ['Online', 'On-Ground', 'Hybrid'], 'format');
    data.actionUrl = data.isInternal && b.actionUrl === data.actionUrl ? data.actionUrl : webUrl(b.actionUrl);
    if (data.actionUrl.startsWith('https://')) data.isInternal = false;
    const deadline = b.deadline ? text(b.deadline, 'deadline') : null;
    if (deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || Number.isNaN(Date.parse(deadline)))) throw new Fail(400, 'Invalid deadline.');
    if (deadline) data.deadlineLabel = `Apply by ${deadline}`;
    else if (/^Apply by /.test(data.deadlineLabel)) data.deadlineLabel = 'No deadline listed';
    tx(db, () => {
      run('UPDATE opportunities SET data=?, deadline=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', JSON.stringify(data), deadline, id);
      log(res, 'edit', id);
    });
    res.json({ ok: true });
  });
  app.patch('/api/admin/opportunities/:id', auth('admin'), (req, res) => {
    const action = oneOf(req.body.action, ['publish', 'unpublish', 'archive'], 'action');
    tx(db, () => {
      const sql = { publish: "status='published', published_at=CURRENT_TIMESTAMP", unpublish: "status='unpublished'", archive: "archived=1, status='unpublished'" }[action];
      const r = run(`UPDATE opportunities SET ${sql}, updated_at=CURRENT_TIMESTAMP WHERE id=? AND archived=0`, String(req.params.id));
      if (!r.changes) throw new Fail(404, 'Opportunity not found or archived.');
      log(res, action, String(req.params.id));
    });
    res.json({ ok: true });
  });

  app.use('/api', committeeRoutes(db, auth));
  app.use('/api', committeeV1Routes(db, auth));
  app.use('/api', arenaRoutes(db, auth));
  app.use('/api', arenaV1Routes(db, auth));
  app.use('/api', speakRoutes(db, auth, speakEvaluator));
  app.use('/api', startupRoutes(db, auth));
  app.use('/api', sectionRoutes(db, auth));
  app.use('/api', eventRoutes(db, auth('admin')));
  app.use('/api', announcementRoutes(db, auth('admin')));
  app.use('/api', (_req, _res, next) => next(new Fail(404, 'Not found.')));
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err instanceof Fail ? err.status : err.status === 400 ? 400 : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong.' : err.message });
  });
  return app;
}
