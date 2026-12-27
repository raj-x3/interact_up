import { Router, type RequestHandler } from 'express';
import { randomBytes } from 'node:crypto';
import type { AsyncDB } from './pg/runtime';

export const MIGRATION_9_ARENA = `
CREATE TABLE arena_rules(
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','archived')),
  config_json TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  activated_at TEXT
);
CREATE TABLE arena_players(
  id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_blocks(
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  holder_player_id INTEGER REFERENCES arena_players(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_events(
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'victory' CHECK(event_type IN ('victory','bonus','challenge','adjustment')),
  player_id INTEGER NOT NULL REFERENCES arena_players(id),
  block_id INTEGER REFERENCES arena_blocks(id),
  points INTEGER NOT NULL DEFAULT 0,
  rules_version INTEGER REFERENCES arena_rules(version),
  notes TEXT NOT NULL DEFAULT '',
  recorded_by INTEGER NOT NULL REFERENCES users(id),
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_challenges(
  id INTEGER PRIMARY KEY,
  challenger_id INTEGER NOT NULL REFERENCES arena_players(id),
  opponent_id INTEGER NOT NULL REFERENCES arena_players(id),
  block_id INTEGER REFERENCES arena_blocks(id),
  rules_version INTEGER REFERENCES arena_rules(version),
  status TEXT NOT NULL DEFAULT 'pending_config' CHECK(status IN ('pending_config','open','accepted','declined','completed','cancelled')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_certificates(
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  player_id INTEGER NOT NULL REFERENCES arena_players(id),
  event_id INTEGER REFERENCES arena_events(id) ON DELETE SET NULL,
  rules_version INTEGER REFERENCES arena_rules(version),
  title TEXT NOT NULL,
  issued_by INTEGER NOT NULL REFERENCES users(id),
  issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO arena_rules(version, name, status, config_json, notes)
VALUES(0, 'Awaiting owner configuration', 'active', '{"configured":false,"victory_conditions":null,"scoring":null,"block_ownership":null,"challenge_rules":null,"event_bonuses":null,"streak_calculation":null,"tie_breaking":null,"certificate_eligibility":null}', 'Default unconfigured placeholder. No competitive rules are active until supplied by the owner.');
CREATE INDEX arena_events_player ON arena_events(player_id);
CREATE INDEX arena_events_rules ON arena_events(rules_version);
`;

export function arenaRoutes(db: AsyncDB, auth: (...r: ('admin')[]) => RequestHandler) {
  const r = Router();
  const str = (v: unknown, max = 200) => typeof v === 'string' && !!v.trim() && v.length <= max;
  const log = (who: number, action: string, target: string) => db.run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', who, action, target);

  const activeRule = async () => {
    const row = await db.one("SELECT * FROM arena_rules WHERE status='active' ORDER BY version DESC LIMIT 1");
    if (!row) return null;
    return { ...row, config: JSON.parse(row.config_json) };
  };

  r.get('/arena/overview', async (_req, res, next) => {
    try {
      const rule = await activeRule();
      const configured = Boolean(rule?.config?.configured);
      const players = await db.all(`SELECT p.id, p.display_name, p.status,
        COALESCE(SUM(e.points), 0) AS points,
        COUNT(e.id) AS event_count
        FROM arena_players p LEFT JOIN arena_events e ON e.player_id=p.id
        WHERE p.status='active' GROUP BY p.id ORDER BY points DESC, p.display_name ASC`);
      const blocks = await db.all(`SELECT b.id, b.slug, b.name, b.description, b.holder_player_id, b.updated_at, p.display_name AS holder_name
        FROM arena_blocks b LEFT JOIN arena_players p ON p.id=b.holder_player_id ORDER BY b.name ASC`);
      const events = await db.all(`SELECT e.id, e.title, e.event_type, e.points, e.rules_version, e.notes, e.occurred_at,
        p.display_name AS player_name, b.name AS block_name
        FROM arena_events e JOIN arena_players p ON p.id=e.player_id LEFT JOIN arena_blocks b ON b.id=e.block_id
        ORDER BY e.occurred_at DESC, e.id DESC LIMIT 50`);
      const provisional = await db.all("SELECT id, title AS player, summary AS block, detail AS points, created_at FROM entries WHERE kind='arena' AND status='published' ORDER BY id DESC");
      const certCount = Number((await db.one('SELECT COUNT(*) n FROM arena_certificates WHERE revoked=0')).n);
      res.json({
        activeRule: rule,
        configured,
        players,
        blocks,
        events,
        provisional,
        certificateCount: certCount,
        modules: {
          challenges: { enabled: configured && Boolean(rule?.config?.challenge_rules), label: '1v1 Challenges' },
          frontierMap: { enabled: blocks.length > 0, label: 'Frontier Map' },
          certificateVerification: { enabled: true, label: 'Certificate Verification' },
          streakSimulator: { enabled: configured && Boolean(rule?.config?.streak_calculation), label: 'Streak Simulator' },
          linkedinGenerator: { enabled: events.length > 0 || provisional.length > 0, label: 'LinkedIn Post Generator' },
        },
      });
    } catch (e) { next(e); }
  });

  r.get('/arena/certificates/:code', async (req, res, next) => {
    try {
      const code = String(req.params.code ?? '').trim().toUpperCase();
      if (!code || code.length > 64) { res.status(400).json({ error: 'Invalid verification code.' }); return; }
      const cert = await db.one(`SELECT c.code, c.title, c.rules_version, c.issued_at, c.revoked, p.display_name AS player_name, r.name AS rules_name
        FROM arena_certificates c JOIN arena_players p ON p.id=c.player_id LEFT JOIN arena_rules r ON r.version=c.rules_version
        WHERE c.code=?`, code);
      if (!cert) { res.status(404).json({ error: 'No certificate found for that code.' }); return; }
      res.json({ valid: !cert.revoked, ...cert });
    } catch (e) { next(e); }
  });

  r.get('/admin/arena', auth('admin'), async (_req, res, next) => {
    try {
      res.json({
        rules: (await db.all('SELECT * FROM arena_rules ORDER BY version DESC')).map((x) => ({ ...x, config: JSON.parse(x.config_json) })),
        players: await db.all('SELECT * FROM arena_players ORDER BY display_name ASC'),
        blocks: await db.all('SELECT * FROM arena_blocks ORDER BY name ASC'),
        events: await db.all(`SELECT e.*, p.display_name AS player_name, b.name AS block_name
          FROM arena_events e JOIN arena_players p ON p.id=e.player_id LEFT JOIN arena_blocks b ON b.id=e.block_id
          ORDER BY e.id DESC LIMIT 50`),
        certificates: await db.all(`SELECT c.*, p.display_name AS player_name FROM arena_certificates c JOIN arena_players p ON p.id=c.player_id ORDER BY c.id DESC`),
      });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/rules', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      if (!str(b.name, 160)) { res.status(400).json({ error: 'Rule version name is required.' }); return; }
      const nextVersion = Number((await db.one('SELECT COALESCE(MAX(version),0) v FROM arena_rules')).v) + 1;
      const config = {
        configured: Boolean(b.configured),
        victory_conditions: b.victory_conditions || null,
        scoring: b.scoring || null,
        block_ownership: b.block_ownership || null,
        challenge_rules: b.challenge_rules || null,
        event_bonuses: b.event_bonuses || null,
        streak_calculation: b.streak_calculation || null,
        tie_breaking: b.tie_breaking || null,
        certificate_eligibility: b.certificate_eligibility || null,
      };
      await db.run('INSERT INTO arena_rules(version,name,status,config_json,notes,created_by) VALUES(?,?,?,?,?,?)',
        nextVersion, b.name.trim(), 'draft', JSON.stringify(config), String(b.notes ?? '').slice(0, 1000), res.locals.user.id);
      await log(res.locals.user.id, 'arena rule draft created', `v${nextVersion}`);
      res.status(201).json({ version: nextVersion });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/rules/:version/activate', auth('admin'), async (req, res, next) => {
    try {
      const v = Number(req.params.version);
      if (!(await db.one('SELECT version FROM arena_rules WHERE version=?', v))) { res.status(404).json({ error: 'Rule version not found.' }); return; }
      await db.tx(async () => {
        await db.run("UPDATE arena_rules SET status='archived' WHERE status='active'");
        await db.run("UPDATE arena_rules SET status='active', activated_at=CURRENT_TIMESTAMP WHERE version=?", v);
        await log(res.locals.user.id, 'arena rule activated', `v${v}`);
      });
      res.json({ ok: true, version: v });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/players', auth('admin'), async (req, res) => {
    const b = req.body ?? {};
    if (!str(b.display_name, 120)) { res.status(400).json({ error: 'Display name is required.' }); return; }
    const userId = b.email ? (await db.one('SELECT id FROM users WHERE email=?', String(b.email).trim().toLowerCase()))?.id ?? null : null;
    try {
      const id = (await db.run('INSERT INTO arena_players(user_id,display_name) VALUES(?,?)', userId, b.display_name.trim())).lastInsertRowid;
      await log(res.locals.user.id, 'arena player added', b.display_name.trim());
      res.status(201).json({ id });
    } catch {
      res.status(409).json({ error: 'That player name already exists.' });
    }
  });

  r.post('/admin/arena/blocks', auth('admin'), async (req, res) => {
    const b = req.body ?? {};
    if (!str(b.name, 120)) { res.status(400).json({ error: 'Block name is required.' }); return; }
    const slug = String(b.slug || b.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80);
    if (!slug) { res.status(400).json({ error: 'Invalid block slug.' }); return; }
    try {
      const id = (await db.run('INSERT INTO arena_blocks(slug,name,description) VALUES(?,?,?)', slug, b.name.trim(), String(b.description ?? '').slice(0, 1000))).lastInsertRowid;
      await log(res.locals.user.id, 'arena block added', b.name.trim());
      res.status(201).json({ id });
    } catch {
      res.status(409).json({ error: 'That block already exists.' });
    }
  });

  r.post('/admin/arena/events', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      const playerId = Number(b.player_id);
      const blockId = b.block_id ? Number(b.block_id) : null;
      const points = Number(b.points ?? 0);
      const eventType = ['victory', 'bonus', 'challenge', 'adjustment'].includes(b.event_type) ? b.event_type : 'victory';
      const occurredAt = str(b.occurred_at, 40) ? String(b.occurred_at).trim() : new Date().toISOString().slice(0, 10);
      if (!str(b.title, 160) || !(await db.one('SELECT id FROM arena_players WHERE id=?', playerId)) || !Number.isInteger(points) || points < -1000 || points > 10000) {
        res.status(400).json({ error: 'Check event title, player and whole-number points.' }); return;
      }
      if (blockId && !(await db.one('SELECT id FROM arena_blocks WHERE id=?', blockId))) {
        res.status(400).json({ error: 'Selected block does not exist.' }); return;
      }
      const rule = await activeRule();
      const id = await db.tx(async () => {
        const eventId = (await db.run(
          `INSERT INTO arena_events(title,event_type,player_id,block_id,points,rules_version,notes,recorded_by,occurred_at) VALUES(?,?,?,?,?,?,?,?,?)`,
          b.title.trim(), eventType, playerId, blockId, points, rule?.version ?? 0, String(b.notes ?? '').slice(0, 1000), res.locals.user.id, occurredAt,
        )).lastInsertRowid;
        if (blockId && b.transfer_block !== false) {
          await db.run('UPDATE arena_blocks SET holder_player_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', playerId, blockId);
        }
        await log(res.locals.user.id, 'arena event recorded', `${b.title.trim()} (v${rule?.version ?? 0})`);
        return eventId;
      });
      res.status(201).json({ id, rules_version: rule?.version ?? 0 });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/certificates', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      const playerId = Number(b.player_id);
      if (!str(b.title, 180) || !(await db.one('SELECT id FROM arena_players WHERE id=?', playerId))) {
        res.status(400).json({ error: 'Choose a player and certificate title.' }); return;
      }
      const rule = await activeRule();
      const code = `IU-${randomBytes(4).toString('hex').toUpperCase()}`;
      const eventId = b.event_id ? Number(b.event_id) : null;
      await db.run('INSERT INTO arena_certificates(code,player_id,event_id,rules_version,title,issued_by) VALUES(?,?,?,?,?,?)',
        code, playerId, eventId, rule?.version ?? 0, b.title.trim(), res.locals.user.id);
      await log(res.locals.user.id, 'arena certificate issued', code);
      res.status(201).json({ code });
    } catch (e) { next(e); }
  });

  return r;
}
