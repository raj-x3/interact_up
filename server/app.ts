import express, { type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { createSqliteAsyncDb, type AsyncDB } from './pg/runtime';
import { diskStorage, imageExt, newName, rawImage } from './uploads';
import { createSupabaseStorage, getSupabaseConfig, type BucketKind } from './storage';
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

function asAsyncDb(input: AsyncDB | DatabaseSync): AsyncDB {
  if ('all' in input && 'one' in input && 'run' in input && 'tx' in input && 'kind' in input) {
    return input as AsyncDB;
  }
  return createSqliteAsyncDb(input as DatabaseSync);
}

export function createApp(
  rawDb: AsyncDB | DatabaseSync,
  {
    secure = false,
    uploadDir = 'data/uploads',
    emailProvider,
    speakEvaluator,
  }: { secure?: boolean; uploadDir?: string; emailProvider?: EmailProvider; speakEvaluator?: SpeakEvaluator } = {},
) {
  const db = asAsyncDb(rawDb);
  const app = express();
  app.use(express.json({ limit: '50kb' }));

  const files = diskStorage(uploadDir);
  const supaCfg = getSupabaseConfig();
  const supaStorage = supaCfg ? createSupabaseStorage(supaCfg) : null;
  app.use('/api/images', files.serve());

  // Cross-site forms cannot send JSON, which blocks CSRF alongside SameSite.
  app.use('/api', (req, _res, next) =>
    next(
      req.method === 'GET' ||
        req.is('application/json') ||
        (req.path === '/uploads' && req.is('image/*')) ||
        req.headers['content-type'] === 'application/json'
        ? undefined
        : new Fail(415, 'Send JSON.'),
    ),
  );

  const token = (req: Request) => /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1];
  const auth = (...roles: User['role'][]) => async (req: Request, res: Response, next: NextFunction) => {
    try {
      const t = token(req);
      const user = t && (await db.one('SELECT u.id,u.email,u.role,u.email_verified FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=? AND expires_at>?', sha(t), Date.now()));
      if (!user) return next(new Fail(401, 'Please log in.'));
      if (roles.length && !roles.includes(user.role)) return next(new Fail(403, 'You do not have access to this.'));
      res.locals.user = { ...user, id: Number(user.id) };
      next();
    } catch (e) { next(e); }
  };

  const cookie = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/' };
  const startSession = async (res: Response, userId: number) => {
    const t = randomBytes(32).toString('hex');
    await db.run('DELETE FROM sessions WHERE expires_at<?', Date.now());
    await db.run('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)', sha(t), userId, Date.now() + 7 * 864e5);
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
      if (await db.one('SELECT 1 FROM users WHERE email=?', email)) throw new Fail(409, 'That email is already registered.');
      const userId = (await db.run('INSERT INTO users(email,password_hash) VALUES(?,?)', email, hash)).lastInsertRowid;
      await startSession(res, userId);
      res.status(201).json({ id: userId, email, role: 'user' });
    } catch (e) { next(e); }
  });

  app.post('/api/auth/login', limit, async (req, res, next) => {
    try {
      const u = await db.one('SELECT * FROM users WHERE email=?', text(req.body.email, 'email').toLowerCase());
      if (!u || !(await bcrypt.compare(String(req.body.password), u.password_hash))) throw new Fail(401, 'Wrong email or password.');
      const uid = Number(u.id);
      await startSession(res, uid);
      res.json({ id: uid, email: u.email, role: u.role });
    } catch (e) { next(e); }
  });

  app.post('/api/auth/logout', async (req, res, next) => {
    try {
      const t = token(req);
      if (t) await db.run('DELETE FROM sessions WHERE token_hash=?', sha(t));
      res.clearCookie('sid', cookie).json({ ok: true });
    } catch (e) { next(e); }
  });

  app.get('/api/auth/me', auth(), (_req, res) => {
    res.json({ ...res.locals.user, email_verified: Boolean(res.locals.user.email_verified) });
  });

  app.use('/api', securityRoutes(db, auth, limit, (req) => { const t = token(req); return t ? sha(t) : null; }, emailProvider));

  app.get('/api/health', async (_req, res) => {
    try {
      const ok = await db.one('SELECT 1 AS ok');
      if (db.kind === 'postgres') {
        const tables = await db.one("SELECT COUNT(*)::text AS n FROM pg_tables WHERE schemaname = 'public'");
        res.status(ok?.ok === 1 ? 200 : 503).json({
          ok: ok?.ok === 1,
          schemaVersion: 14,
          storage: supaStorage ? 'supabase' : 'local',
          runtimeDatabase: 'postgres',
          postgres: { connected: ok?.ok === 1, tables: Number(tables?.n ?? 0) },
        });
        return;
      }
      const ver = await db.one('PRAGMA user_version');
      res.status(ok?.ok === 1 ? 200 : 503).json({
        ok: ok?.ok === 1,
        schemaVersion: Number(ver?.user_version ?? 0),
        storage: supaStorage ? 'supabase' : 'local',
        runtimeDatabase: 'sqlite',
      });
    } catch {
      res.status(503).json({ ok: false, runtimeDatabase: db.kind, postgres: db.kind === 'postgres' ? { connected: false } : undefined });
    }
  });

  const shape = (r: any) => ({ ...JSON.parse(r.data), verification: r.verification, source: r.source, deadline: r.deadline ?? undefined });
  app.get('/api/opportunities', async (_req, res, next) => {
    try { res.json((await db.all(`SELECT * FROM opportunities WHERE ${LIVE} ORDER BY published_at DESC`)).map(shape)); }
    catch (e) { next(e); }
  });

  const published = async (v: unknown) => {
    const oppId = text(v, 'opportunity id');
    if (!(await db.one(`SELECT 1 FROM opportunities WHERE id=? AND ${LIVE}`, oppId))) throw new Fail(404, 'Opportunity not found.');
    return oppId;
  };
  const state = async (u: number) => {
    const p = await db.one('SELECT audience,mode FROM profiles WHERE user_id=?', u);
    return {
      records: (await db.all('SELECT * FROM opportunities WHERE id IN (SELECT opp_id FROM saved WHERE user_id=? UNION SELECT opp_id FROM decisions WHERE user_id=?)', u, u)).map(shape),
      history: await db.all('SELECT opp_id AS id,decision FROM decisions WHERE user_id=? ORDER BY seq', u),
      saved: (await db.all('SELECT opp_id FROM saved WHERE user_id=?', u)).map((r) => r.opp_id),
      profile: p && { ...p, interests: (await db.all('SELECT interest FROM user_interests WHERE user_id=?', u)).map((r) => r.interest) },
    };
  };

  const me = express.Router();
  me.use(auth());
  const reply = async (res: Response) => res.json(await state(res.locals.user.id));
  me.get('/state', async (_req, res, next) => { try { await reply(res); } catch (e) { next(e); } });
  me.put('/saved/:id', async (req, res, next) => {
    try { await db.run('INSERT OR IGNORE INTO saved(user_id,opp_id) VALUES(?,?)', res.locals.user.id, await published(req.params.id)); await reply(res); }
    catch (e) { next(e); }
  });
  me.delete('/saved/:id', async (req, res, next) => {
    try { await db.run('DELETE FROM saved WHERE user_id=? AND opp_id=?', res.locals.user.id, req.params.id); await reply(res); }
    catch (e) { next(e); }
  });
  me.post('/decisions', async (req, res, next) => {
    try {
      await db.run('INSERT OR IGNORE INTO decisions(user_id,opp_id,decision) VALUES(?,?,?)', res.locals.user.id, await published(req.body.id), oneOf(req.body.decision, ['match', 'pass'], 'decision'));
      await reply(res);
    } catch (e) { next(e); }
  });
  me.delete('/decisions/last', async (_req, res, next) => {
    try {
      await db.run('DELETE FROM decisions WHERE seq=(SELECT MAX(seq) FROM decisions WHERE user_id=?)', res.locals.user.id);
      await reply(res);
    } catch (e) { next(e); }
  });
  const putProfile = async (u: number, p: any) => {
    const interests = list(p?.interests).map((i) => text(i, 'interest'));
    await db.run(
      'INSERT INTO profiles(user_id,audience,mode) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET audience=excluded.audience, mode=excluded.mode, updated_at=CURRENT_TIMESTAMP',
      u, oneOf(p.audience, ['', 'Students', 'Colleges', 'Professionals', 'Founders'], 'audience'), oneOf(p.mode, ['', 'Online', 'On-Ground', 'Hybrid'], 'format'),
    );
    await db.run('DELETE FROM user_interests WHERE user_id=?', u);
    for (const i of new Set(interests)) await db.run('INSERT INTO user_interests(user_id,interest) VALUES(?,?)', u, i);
  };
  me.put('/profile', async (req, res, next) => {
    try { await db.tx(() => putProfile(res.locals.user.id, req.body)); await reply(res); }
    catch (e) { next(e); }
  });
  me.post('/import', async (req, res, next) => {
    try {
      const u = res.locals.user.id;
      await db.tx(async () => {
        for (const x of list(req.body.saved)) {
          if (typeof x === 'string' && (await db.one('SELECT 1 FROM opportunities WHERE id=?', x))) {
            await db.run('INSERT OR IGNORE INTO saved(user_id,opp_id) VALUES(?,?)', u, x);
          }
        }
        for (const h of list(req.body.history)) {
          if (typeof h?.id === 'string' && ['match', 'pass'].includes(h.decision) && (await db.one('SELECT 1 FROM opportunities WHERE id=?', h.id))) {
            await db.run('INSERT OR IGNORE INTO decisions(user_id,opp_id,decision) VALUES(?,?,?)', u, h.id, h.decision);
          }
        }
        if (req.body.profile && !(await db.one('SELECT 1 FROM profiles WHERE user_id=?', u))) await putProfile(u, req.body.profile);
      });
      await reply(res);
    } catch (e) { next(e); }
  });
  me.delete('/data', async (_req, res, next) => {
    try {
      await db.tx(async () => {
        for (const t of ['saved', 'decisions', 'profiles', 'user_interests', 'user_skills', 'applications']) {
          await db.run(`DELETE FROM ${t} WHERE user_id=?`, res.locals.user.id);
        }
      });
      await reply(res);
    } catch (e) { next(e); }
  });
  me.get('/applications', async (_req, res, next) => {
    try { res.json(await db.all('SELECT opp_id AS id,status,updated_at FROM applications WHERE user_id=?', res.locals.user.id)); }
    catch (e) { next(e); }
  });
  me.put('/applications/:id', async (req, res, next) => {
    try {
      await db.run('INSERT INTO applications(user_id,opp_id,status) VALUES(?,?,?) ON CONFLICT(user_id,opp_id) DO UPDATE SET status=excluded.status, updated_at=CURRENT_TIMESTAMP',
        res.locals.user.id, await published(req.params.id), oneOf(req.body.status, ['interested', 'started', 'applied', 'review', 'selected', 'rejected', 'withdrawn'], 'status'));
      res.json({ ok: true });
    } catch (e) { next(e); }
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
        await db.run('INSERT INTO uploads(name,user_id) VALUES(?,?)', ref, res.locals.user.id);
        res.status(201).json({ url: uploaded.url, bucket: uploaded.bucket, path: uploaded.path, storage: 'supabase' });
        return;
      }
      const name = newName(ext);
      await files.put(name, req.body);
      await db.run('INSERT INTO uploads(name,user_id) VALUES(?,?)', name, res.locals.user.id);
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

  const ownImage = async (v: unknown, userId: number) => {
    if (!v) return '';
    const raw = text(v, 'image', 500);
    if (supaCfg && raw.startsWith(`${supaCfg.url}/storage/v1/object/public/`)) {
      const ref = raw.slice(`${supaCfg.url}/storage/v1/object/public/`.length);
      if (!(await db.one('SELECT 1 FROM uploads WHERE name=? AND user_id=?', ref, userId))) throw new Fail(400, 'Unknown image.');
      return raw;
    }
    const name = raw.replace('/api/images/', '');
    if (!(await db.one('SELECT 1 FROM uploads WHERE name=? AND user_id=?', name, userId))) throw new Fail(400, 'Unknown image.');
    return `/api/images/${name}`;
  };

  app.get('/api/partner/organization', auth('partner'), async (_req, res, next) => {
    try {
      const o = await db.one('SELECT name,profile FROM organizations WHERE user_id=?', res.locals.user.id);
      res.json(o ? { name: o.name, ...JSON.parse(o.profile) } : null);
    } catch (e) { next(e); }
  });
  app.put('/api/partner/organization', auth('partner'), async (req, res, next) => {
    try {
      const b = req.body, u = res.locals.user.id;
      const profile = {
        description: b.description ? text(b.description, 'description', 2000) : '',
        website: b.website ? webUrl(b.website) : '',
        contact: b.contact ? text(b.contact, 'contact') : '',
        logo: await ownImage(b.logo, u),
      };
      await db.run('INSERT INTO organizations(user_id,name,profile) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET name=excluded.name, profile=excluded.profile',
        u, text(b.name, 'name'), JSON.stringify(profile));
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  const submission = async (b: any, userId: number) => {
    const draft = b.draft === true;
    const field = (v: unknown, name: string, max = 200) => (draft && !v ? '' : text(v, name, max));
    const opt = (v: unknown, name: string) => (v ? text(v, name) : '');
    const deadline = opt(b.deadline, 'deadline');
    if (deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || Number.isNaN(Date.parse(deadline)))) throw new Fail(400, 'Invalid deadline.');
    return [
      text(b.title, 'title'), field(b.description, 'description', 4000), field(b.category, 'category'), draft && !b.url ? '' : webUrl(b.url),
      JSON.stringify({
        organization: field(b.organization, 'organization'), eligibility: field(b.eligibility, 'eligibility', 1000), location: field(b.location, 'location'),
        mode: oneOf(b.mode ?? 'Online', ['Online', 'On-Ground', 'Hybrid'], 'format'), skills: opt(b.skills, 'skills'), deadline, image: await ownImage(b.image, userId),
      }),
      draft ? 'draft' : 'pending',
    ];
  };

  app.get('/api/partner/submissions', auth('partner'), async (_req, res, next) => {
    try {
      res.json(await db.all(`SELECT s.*, CASE WHEN o.id IS NULL THEN NULL WHEN o.archived=1 THEN 'archived' WHEN o.deadline<date('now') THEN 'expired' ELSE o.status END AS live
        FROM submissions s LEFT JOIN opportunities o ON o.id=s.opp_id WHERE s.user_id=? ORDER BY s.id DESC`, res.locals.user.id));
    } catch (e) { next(e); }
  });
  const historyLog = (userId: number, action: string, id: number) => db.run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', userId, action, `submission ${id}`);

  app.post('/api/partner/submissions', auth('partner'), async (req, res, next) => {
    try {
      const u = res.locals.user.id, values = await submission(req.body, u);
      const id = (await db.run('INSERT INTO submissions(user_id,title,description,category,url,details,status) VALUES(?,?,?,?,?,?,?)', u, ...values)).lastInsertRowid;
      await historyLog(u, values[5] === 'draft' ? 'draft saved' : 'submitted', id);
      res.status(201).json({ id, status: values[5] });
    } catch (e) { next(e); }
  });
  app.put('/api/partner/submissions/:id', auth('partner'), async (req, res, next) => {
    try {
      const u = res.locals.user.id, id = Number(req.params.id), values = await submission(req.body, u);
      const r = await db.run("UPDATE submissions SET title=?,description=?,category=?,url=?,details=?,status=?,reason=NULL WHERE id=? AND user_id=? AND status IN ('draft','changes','rejected')", ...values, id, u);
      if (!r.changes) throw new Fail(404, 'No editable submission.');
      await historyLog(u, values[5] === 'draft' ? 'draft saved' : 'resubmitted', id);
      res.json({ status: values[5] });
    } catch (e) { next(e); }
  });

  const log = (res: Response, action: string, target: string) => db.run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', res.locals.user.id, action, target);
  app.get('/api/admin/overview', auth('admin'), async (_req, res, next) => {
    try {
      res.json({
        submissions: await db.all("SELECT s.*, u.email FROM submissions s JOIN users u ON u.id=s.user_id WHERE s.status<>'draft' ORDER BY s.id DESC"),
        opportunities: (await db.all(`SELECT *, (deadline<date('now')) AS expired FROM opportunities ORDER BY created_at DESC`)).map((r) => ({
          ...shape(r), state: r.archived ? 'archived' : r.expired ? 'expired' : r.status,
        })),
        audit: await db.all('SELECT a.action,a.target,a.at,u.email FROM audit a JOIN users u ON u.id=a.admin_id ORDER BY a.id DESC LIMIT 30'),
      });
    } catch (e) { next(e); }
  });
  app.get('/api/admin/submissions', auth('admin'), async (_req, res, next) => {
    try { res.json(await db.all("SELECT * FROM submissions WHERE status<>'draft' ORDER BY id DESC")); }
    catch (e) { next(e); }
  });
  app.post('/api/admin/submissions/:id/review', auth('admin'), async (req, res, next) => {
    try {
      const decision = oneOf(req.body.decision, ['approved', 'rejected', 'changes'], 'decision');
      const reason = decision !== 'approved' ? text(req.body.reason, 'reason', 1000) : null;
      const oppId = await db.tx(async () => {
        const s = await db.one("SELECT * FROM submissions WHERE id=? AND status='pending'", Number(req.params.id));
        if (!s) throw new Fail(404, 'No pending submission.');
        await db.run('UPDATE submissions SET status=?,reason=? WHERE id=?', decision, reason, s.id);
        await log(res, decision, `submission ${s.id}`);
        if (decision !== 'approved') return null;
        const d = JSON.parse(s.details);
        const newId = `opp-${randomUUID()}`;
        const data = {
          id: newId, title: s.title, description: s.description, category: s.category, organization: d.organization, skills: d.skills,
          type: 'projects', audience: [], mode: d.mode ?? 'Online', locationLabel: d.location ?? '', status: 'Check Official',
          deadlineLabel: d.deadline ? `Apply by ${d.deadline}` : 'No deadline listed', eligibility: d.eligibility ?? '', actionLabel: 'Apply', actionUrl: s.url, image: d.image || undefined,
        };
        await db.run("INSERT INTO opportunities(id,data,owner_id,source,verification,status,deadline) VALUES(?,?,?,'partner','admin-reviewed','unpublished',?)",
          newId, JSON.stringify(data), s.user_id, d.deadline || null);
        await db.run('UPDATE submissions SET opp_id=? WHERE id=?', newId, s.id);
        return newId;
      });
      res.json({ oppId });
    } catch (e) { next(e); }
  });
  app.put('/api/admin/opportunities/:id', auth('admin'), async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const row = await db.one('SELECT data FROM opportunities WHERE id=? AND archived=0', id);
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
      await db.tx(async () => {
        await db.run('UPDATE opportunities SET data=?, deadline=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', JSON.stringify(data), deadline, id);
        await log(res, 'edit', id);
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  app.patch('/api/admin/opportunities/:id', auth('admin'), async (req, res, next) => {
    try {
      const action = oneOf(req.body.action, ['publish', 'unpublish', 'archive'], 'action');
      await db.tx(async () => {
        const sql = { publish: "status='published', published_at=CURRENT_TIMESTAMP", unpublish: "status='unpublished'", archive: "archived=1, status='unpublished'" }[action];
        const r = await db.run(`UPDATE opportunities SET ${sql}, updated_at=CURRENT_TIMESTAMP WHERE id=? AND archived=0`, String(req.params.id));
        if (!r.changes) throw new Fail(404, 'Opportunity not found or archived.');
        await log(res, action, String(req.params.id));
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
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
