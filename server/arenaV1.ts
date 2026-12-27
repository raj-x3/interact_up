import { Router, type RequestHandler } from 'express';
import { randomBytes } from 'node:crypto';
import type { AsyncDB } from './pg/runtime';

export const MIGRATION_13_ARENA_V1 = `
CREATE TABLE arena_seasons(
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','scheduled','active','finalizing','completed','archived')),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  finalized_at TEXT,
  finalized_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_player_tz(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_season_entries(
  season_id INTEGER NOT NULL REFERENCES arena_seasons(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  block_id INTEGER NOT NULL REFERENCES arena_blocks(id),
  selected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(season_id, user_id)
);
CREATE TABLE arena_score_tx(
  id INTEGER PRIMARY KEY,
  season_id INTEGER NOT NULL REFERENCES arena_seasons(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  block_id INTEGER REFERENCES arena_blocks(id),
  activity_type TEXT NOT NULL CHECK(activity_type IN (
    'approved_task','verified_event','speak_booth','mind_nutrients','volunteering',
    'challenge_win','challenge_draw','challenge_loss'
  )),
  points INTEGER NOT NULL,
  source_ref TEXT NOT NULL UNIQUE,
  reason TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  local_date TEXT NOT NULL,
  recorded_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_score_corrections(
  id INTEGER PRIMARY KEY,
  tx_id INTEGER NOT NULL REFERENCES arena_score_tx(id),
  previous_points INTEGER NOT NULL,
  corrected_points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  admin_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_outage_credits(
  id INTEGER PRIMARY KEY,
  season_id INTEGER NOT NULL REFERENCES arena_seasons(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  local_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  admin_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(season_id, user_id, local_date)
);
CREATE TABLE arena_rubrics(
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  criteria_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_v1_challenges(
  id INTEGER PRIMARY KEY,
  season_id INTEGER NOT NULL REFERENCES arena_seasons(id),
  challenger_id INTEGER NOT NULL REFERENCES users(id),
  opponent_id INTEGER NOT NULL REFERENCES users(id),
  rubric_id INTEGER NOT NULL REFERENCES arena_rubrics(id),
  prompt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'invited' CHECK(status IN ('invited','accepted','declined','expired','judged','appealed','resolved')),
  invite_expires_at TEXT NOT NULL,
  accepted_at TEXT,
  submit_due_at TEXT,
  challenger_submission TEXT NOT NULL DEFAULT '',
  opponent_submission TEXT NOT NULL DEFAULT '',
  reviewer_id INTEGER REFERENCES users(id),
  challenger_score INTEGER,
  opponent_score INTEGER,
  winner_id INTEGER REFERENCES users(id),
  decision_reason TEXT NOT NULL DEFAULT '',
  judged_at TEXT,
  appeal_due_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE arena_v1_appeals(
  id INTEGER PRIMARY KEY,
  challenge_id INTEGER NOT NULL REFERENCES arena_v1_challenges(id),
  appellant_id INTEGER NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','upheld','overturned')),
  original_winner_id INTEGER,
  outcome_winner_id INTEGER,
  reviewer_id INTEGER REFERENCES users(id),
  outcome_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TEXT
);
CREATE TABLE arena_season_champions(
  season_id INTEGER NOT NULL REFERENCES arena_seasons(id),
  block_id INTEGER NOT NULL REFERENCES arena_blocks(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  season_points INTEGER NOT NULL,
  active_days INTEGER NOT NULL,
  wins_1v1 INTEGER NOT NULL,
  shared INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(season_id, block_id, user_id)
);
CREATE TABLE arena_v1_certificates(
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  season_id INTEGER NOT NULL REFERENCES arena_seasons(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  category TEXT NOT NULL CHECK(category IN ('Arena Participant','Arena Finisher','Block Champion')),
  block_id INTEGER REFERENCES arena_blocks(id),
  issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked INTEGER NOT NULL DEFAULT 0,
  revoke_reason TEXT NOT NULL DEFAULT '',
  revoked_by INTEGER REFERENCES users(id),
  UNIQUE(season_id, user_id, category)
);
CREATE INDEX arena_score_tx_season_user ON arena_score_tx(season_id, user_id);
CREATE INDEX arena_score_tx_week ON arena_score_tx(user_id, activity_type, occurred_at);
CREATE INDEX arena_v1_challenges_users ON arena_v1_challenges(challenger_id, opponent_id, status);
`;

export const OFFICIAL_SCORING = {
  approved_task: { points: 10, weeklyLimit: 3, streakEligible: true, label: 'Approved task/project' },
  verified_event: { points: 5, weeklyLimit: 2, streakEligible: true, label: 'Verified event attendance' },
  speak_booth: { points: 3, weeklyLimit: 2, streakEligible: true, label: 'Completed Speak Booth session' },
  mind_nutrients: { points: 5, weeklyLimit: 2, streakEligible: true, label: 'Mind Nutrients participation/contribution' },
  volunteering: { points: 10, weeklyLimit: 2, streakEligible: true, label: 'Approved volunteering/campus contribution' },
  challenge_win: { points: 10, weeklyLimit: 2, streakEligible: false, label: '1v1 victory' },
  challenge_draw: { points: 5, weeklyLimit: 2, streakEligible: false, label: '1v1 draw' },
  challenge_loss: { points: 2, weeklyLimit: 2, streakEligible: false, label: '1v1 loss' },
} as const;

export type ActivityType = keyof typeof OFFICIAL_SCORING;

export const CHALLENGE_TYPES: ActivityType[] = ['challenge_win', 'challenge_draw', 'challenge_loss'];
export const STREAK_TYPES: ActivityType[] = (Object.keys(OFFICIAL_SCORING) as ActivityType[]).filter(
  (k) => OFFICIAL_SCORING[k].streakEligible,
);

export const SEASON_DURATION_MS = 28 * 864e5;
export const INVITE_TTL_MS = 48 * 3600e3;
export const SUBMIT_TTL_MS = 72 * 3600e3;
export const APPEAL_TTL_MS = 48 * 3600e3;
export const TZ_COOLDOWN_MS = 30 * 864e5;

export function isValidTimeZone(tz: string): boolean {
  try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return true; } catch { return false; }
}

export function toLocalDate(isoUtc: string, timeZone: string): string {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const d = new Date(isoUtc);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: safeTz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function isoWeekStartUtc(isoUtc: string): string {
  const d = new Date(isoUtc);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diff)).toISOString();
}

export function computeStreaks(dates: string[], todayLocalDate: string): { current: number; longest: number; activeDays: number } {
  const unique = Array.from(new Set(dates)).sort();
  if (!unique.length) return { current: 0, longest: 0, activeDays: 0 };
  const dayNum = (ymd: string) => Math.floor(Date.parse(`${ymd}T00:00:00Z`) / 864e5);
  let longest = 1;
  let runLen = 1;
  for (let i = 1; i < unique.length; i++) {
    if (dayNum(unique[i]) - dayNum(unique[i - 1]) === 1) { runLen++; if (runLen > longest) longest = runLen; }
    else runLen = 1;
  }
  const last = unique[unique.length - 1];
  const gap = dayNum(todayLocalDate) - dayNum(last);
  let current = 0;
  if (gap <= 1) {
    current = 1;
    for (let i = unique.length - 2; i >= 0; i--) {
      if (dayNum(unique[i + 1]) - dayNum(unique[i]) === 1) current++; else break;
    }
  }
  return { current, longest, activeDays: unique.length };
}

export function rankStandings(
  rows: { user_id: number; points: number; active_days: number; wins_1v1: number; block_id: number | null; email?: string }[],
) {
  return [...rows].sort(
    (a, b) => b.points - a.points || b.active_days - a.active_days || b.wins_1v1 - a.wins_1v1 || a.user_id - b.user_id,
  );
}

export function computeBlockHolders(
  rows: { user_id: number; points: number; active_days: number; wins_1v1: number; block_id: number | null }[],
) {
  const byBlock = new Map<number, typeof rows>();
  for (const r of rows) {
    if (r.block_id === null || r.points <= 0) continue;
    const arr = byBlock.get(r.block_id) ?? [];
    arr.push(r);
    byBlock.set(r.block_id, arr);
  }
  const holders = new Map<number, { winners: typeof rows; shared: boolean }>();
  for (const [blockId, list] of byBlock) {
    const sorted = rankStandings(list);
    const top = sorted[0];
    const winners = sorted.filter((x) => x.points === top.points && x.active_days === top.active_days && x.wins_1v1 === top.wins_1v1);
    holders.set(blockId, { winners, shared: winners.length > 1 });
  }
  return holders;
}

export function arenaV1Routes(db: AsyncDB, auth: (...r: ('admin')[]) => RequestHandler) {
  const r = Router();
  const log = (who: number, action: string, target: string) => db.run('INSERT INTO audit(admin_id,action,target) VALUES(?,?,?)', who, action, target);
  const str = (v: unknown, max = 200) => typeof v === 'string' && !!v.trim() && v.length <= max;

  const getEffectiveTx = (seasonId: number) =>
    db.all(`SELECT t.id, t.season_id, t.user_id, t.block_id, t.activity_type, t.source_ref, t.reason, t.occurred_at, t.local_date,
      COALESCE((SELECT c.corrected_points FROM arena_score_corrections c WHERE c.tx_id=t.id ORDER BY c.id DESC LIMIT 1), t.points) AS effective_points,
      t.points AS original_points
      FROM arena_score_tx t WHERE t.season_id=?`, seasonId);

  const getSeasonStandings = async (seasonId: number) => {
    const txs = await getEffectiveTx(seasonId);
    const outages = await db.all('SELECT user_id, local_date FROM arena_outage_credits WHERE season_id=?', seasonId);
    const entries = await db.all('SELECT user_id, block_id FROM arena_season_entries WHERE season_id=?', seasonId);
    const blockByUser = new Map<number, number>(entries.map((e) => [Number(e.user_id), Number(e.block_id)]));
    const users = new Set<number>([
      ...txs.map((t) => Number(t.user_id)),
      ...outages.map((o) => Number(o.user_id)),
      ...entries.map((e) => Number(e.user_id)),
    ]);
    const out: { user_id: number; block_id: number | null; points: number; active_days: number; wins_1v1: number; display: string }[] = [];
    for (const uid of users) {
      const myTx = txs.filter((t) => Number(t.user_id) === uid);
      const pts = myTx.reduce((sum, t) => sum + Number(t.effective_points), 0);
      const wins = myTx.filter((t) => t.activity_type === 'challenge_win').length;
      const dates = new Set<string>([
        ...myTx.filter((t) => STREAK_TYPES.includes(t.activity_type as ActivityType)).map((t) => t.local_date),
        ...outages.filter((o) => Number(o.user_id) === uid).map((o) => o.local_date),
      ]);
      const u = await db.one('SELECT email FROM users WHERE id=?', uid);
      out.push({ user_id: uid, block_id: blockByUser.get(uid) ?? null, points: pts, active_days: dates.size, wins_1v1: wins, display: u ? String(u.email).split('@')[0] : `Player #${uid}` });
    }
    return rankStandings(out);
  };

  const getUserTimezone = (userId: number) => db.one('SELECT timezone, changed_at FROM arena_player_tz WHERE user_id=?', userId);

  const awardPoints = async (
    seasonId: number, userId: number, activityType: ActivityType, sourceRef: string, reason: string, occurredAtUtc: string, recordedBy: number,
  ): Promise<{ ok: true; id: number; points: number } | { ok: false; status: number; error: string }> => {
    const season = await db.one('SELECT * FROM arena_seasons WHERE id=?', seasonId);
    if (!season || season.status !== 'active') return { ok: false, status: 400, error: 'Season is not active.' };
    if (await db.one('SELECT 1 FROM arena_score_tx WHERE source_ref=?', sourceRef)) {
      return { ok: false, status: 409, error: 'Duplicate activity: points already recorded for this source.' };
    }
    const rule = OFFICIAL_SCORING[activityType];
    const weekStart = isoWeekStartUtc(occurredAtUtc);
    const weekEnd = new Date(Date.parse(weekStart) + 7 * 864e5).toISOString();
    if (CHALLENGE_TYPES.includes(activityType)) {
      const count = Number((await db.one(
        `SELECT COUNT(*) n FROM arena_score_tx WHERE user_id=? AND activity_type IN ('challenge_win','challenge_draw','challenge_loss') AND occurred_at>=? AND occurred_at<?`,
        userId, weekStart, weekEnd,
      )).n);
      if (count >= 2) return { ok: false, status: 429, error: 'Weekly 1v1 scored match limit reached (max 2 per week).' };
    } else {
      const count = Number((await db.one(
        'SELECT COUNT(*) n FROM arena_score_tx WHERE user_id=? AND activity_type=? AND occurred_at>=? AND occurred_at<?',
        userId, activityType, weekStart, weekEnd,
      )).n);
      if (count >= rule.weeklyLimit) return { ok: false, status: 429, error: `Weekly limit reached for ${rule.label} (max ${rule.weeklyLimit} per week).` };
    }
    const tzRow = await getUserTimezone(userId);
    const localDate = toLocalDate(occurredAtUtc, tzRow?.timezone ?? 'UTC');
    const entry = await db.one('SELECT block_id FROM arena_season_entries WHERE season_id=? AND user_id=?', seasonId, userId);
    const id = (await db.run(
      `INSERT INTO arena_score_tx(season_id,user_id,block_id,activity_type,points,source_ref,reason,occurred_at,local_date,recorded_by) VALUES(?,?,?,?,?,?,?,?,?,?)`,
      seasonId, userId, entry?.block_id ?? null, activityType, rule.points, sourceRef, reason, occurredAtUtc, localDate, recordedBy,
    )).lastInsertRowid;
    return { ok: true, id, points: rule.points };
  };

  r.get('/arena/v1/rubrics', async (_req, res, next) => {
    try {
      const rows = await db.all("SELECT id, name, version, criteria_json, status FROM arena_rubrics WHERE status='published' ORDER BY id DESC");
      res.json(rows.map((x) => ({ ...x, criteria: JSON.parse(x.criteria_json) })));
    } catch (e) { next(e); }
  });

  r.get('/arena/v1/opponents', auth(), async (_req, res, next) => {
    try {
      res.json(await db.all(`SELECT id, substr(email, 1, instr(email, '@') - 1) AS handle FROM users WHERE id<>? ORDER BY id ASC LIMIT 100`, res.locals.user.id));
    } catch (e) { next(e); }
  });

  r.get('/arena/v1/overview', async (_req, res, next) => {
    try {
      const active = await db.one("SELECT * FROM arena_seasons WHERE status='active' ORDER BY id DESC LIMIT 1");
      const seasons = await db.all('SELECT id,name,status,starts_at,ends_at,finalized_at FROM arena_seasons ORDER BY id DESC LIMIT 20');
      const blocks = await db.all('SELECT id,slug,name,description FROM arena_blocks ORDER BY name ASC');
      const standings = active ? await getSeasonStandings(Number(active.id)) : [];
      const holdersMap = computeBlockHolders(standings);
      const blockHolders = blocks.map((b) => {
        const h = holdersMap.get(Number(b.id));
        return { ...b, shared: Boolean(h?.shared), holders: h ? h.winners.map((w) => ({ user_id: w.user_id, points: w.points, active_days: w.active_days, wins_1v1: w.wins_1v1 })) : [] };
      });
      const champions = await db.all(`SELECT sc.*, s.name AS season_name, b.name AS block_name
        FROM arena_season_champions sc JOIN arena_seasons s ON s.id=sc.season_id JOIN arena_blocks b ON b.id=sc.block_id
        ORDER BY sc.season_id DESC, b.name ASC LIMIT 40`);
      res.json({ scoring: OFFICIAL_SCORING, activeSeason: active ?? null, seasons, blocks, standings, blockHolders, champions });
    } catch (e) { next(e); }
  });

  r.get('/arena/v1/seasons/:id/standings', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const season = await db.one('SELECT id,name,status,starts_at,ends_at,finalized_at FROM arena_seasons WHERE id=?', id);
      if (!season) { res.status(404).json({ error: 'Season not found.' }); return; }
      res.json({ season, standings: await getSeasonStandings(id) });
    } catch (e) { next(e); }
  });

  r.get('/arena/v1/certificates/:code', async (req, res, next) => {
    try {
      const code = String(req.params.code ?? '').trim().toUpperCase();
      if (!code || code.length > 64) { res.status(400).json({ error: 'Invalid code.' }); return; }
      const cert = await db.one(`SELECT c.code, c.category, c.issued_at, c.revoked, s.name AS season_name, b.name AS block_name,
        substr(u.email, 1, instr(u.email, '@') - 1) AS player_handle
        FROM arena_v1_certificates c JOIN arena_seasons s ON s.id=c.season_id JOIN users u ON u.id=c.user_id
        LEFT JOIN arena_blocks b ON b.id=c.block_id WHERE c.code=?`, code);
      if (!cert) { res.status(404).json({ error: 'Certificate not found.' }); return; }
      res.json({ valid: !cert.revoked, ...cert });
    } catch (e) { next(e); }
  });

  r.get('/arena/v1/me', auth(), async (_req, res, next) => {
    try {
      const uid = Number(res.locals.user.id);
      const active = await db.one("SELECT * FROM arena_seasons WHERE status='active' ORDER BY id DESC LIMIT 1");
      const tzRow = (await getUserTimezone(uid)) ?? { timezone: 'UTC', changed_at: null };
      const todayLocal = toLocalDate(new Date().toISOString(), tzRow.timezone);
      const allDates = [
        ...(await db.all(`SELECT local_date FROM arena_score_tx WHERE user_id=? AND activity_type IN ('approved_task','verified_event','speak_booth','mind_nutrients','volunteering')`, uid)).map((x) => x.local_date),
        ...(await db.all('SELECT local_date FROM arena_outage_credits WHERE user_id=?', uid)).map((x) => x.local_date),
      ];
      const streaks = computeStreaks(allDates, todayLocal);
      let seasonEntry = null, seasonPoints = 0, blockLocked = false, seasonActiveDays = 0;
      if (active) {
        seasonEntry = await db.one('SELECT * FROM arena_season_entries WHERE season_id=? AND user_id=?', active.id, uid);
        const standing = (await getSeasonStandings(Number(active.id))).find((s) => s.user_id === uid);
        seasonPoints = standing?.points ?? 0;
        seasonActiveDays = standing?.active_days ?? 0;
        blockLocked = Boolean(await db.one('SELECT 1 FROM arena_score_tx WHERE season_id=? AND user_id=?', active.id, uid));
      }
      const history = await db.all(`SELECT t.id, t.season_id, t.activity_type, t.points AS original_points,
        COALESCE((SELECT c.corrected_points FROM arena_score_corrections c WHERE c.tx_id=t.id ORDER BY c.id DESC LIMIT 1), t.points) AS effective_points,
        t.reason, t.occurred_at, t.local_date FROM arena_score_tx t WHERE t.user_id=? ORDER BY t.id DESC LIMIT 50`, uid);
      const certificates = await db.all(`SELECT c.code, c.category, c.issued_at, c.revoked, s.name AS season_name
        FROM arena_v1_certificates c JOIN arena_seasons s ON s.id=c.season_id WHERE c.user_id=? ORDER BY c.id DESC`, uid);
      const challenges = await db.all(`SELECT ch.*, s.name AS season_name
        FROM arena_v1_challenges ch JOIN arena_seasons s ON s.id=ch.season_id
        WHERE ch.challenger_id=? OR ch.opponent_id=? ORDER BY ch.id DESC LIMIT 20`, uid, uid);
      res.json({ timezone: tzRow.timezone, timezoneChangedAt: tzRow.changed_at, activeSeason: active ?? null, seasonEntry, seasonPoints, seasonActiveDays, blockLocked, streaks, history, certificates, challenges });
    } catch (e) { next(e); }
  });

  r.put('/arena/v1/me/timezone', auth(), async (req, res, next) => {
    try {
      const uid = res.locals.user.id;
      const tz = String(req.body?.timezone ?? '').trim();
      if (!tz || !isValidTimeZone(tz)) { res.status(400).json({ error: 'Invalid IANA timezone.' }); return; }
      const cur = await getUserTimezone(uid);
      if (cur && Date.now() - Date.parse(cur.changed_at) < TZ_COOLDOWN_MS) {
        res.status(429).json({ error: 'Timezone can only be changed once every 30 days.' }); return;
      }
      await db.run(`INSERT INTO arena_player_tz(user_id,timezone,changed_at) VALUES(?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET timezone=excluded.timezone, changed_at=excluded.changed_at`,
        uid, tz, new Date().toISOString());
      res.json({ ok: true, timezone: tz });
    } catch (e) { next(e); }
  });

  r.put('/arena/v1/seasons/:id/block', auth(), async (req, res, next) => {
    try {
      const seasonId = Number(req.params.id), uid = res.locals.user.id, blockId = Number(req.body?.block_id);
      if (!(await db.one("SELECT * FROM arena_seasons WHERE id=? AND status IN ('scheduled','active')", seasonId))) {
        res.status(400).json({ error: 'Season is not open for block selection.' }); return;
      }
      if (!(await db.one('SELECT 1 FROM arena_blocks WHERE id=?', blockId))) { res.status(404).json({ error: 'Block not found.' }); return; }
      if (await db.one('SELECT 1 FROM arena_score_tx WHERE season_id=? AND user_id=?', seasonId, uid)) {
        res.status(409).json({ error: 'Block selection is locked after earning your first points this season.' }); return;
      }
      await db.run(`INSERT INTO arena_season_entries(season_id,user_id,block_id,selected_at) VALUES(?,?,?,?)
        ON CONFLICT(season_id,user_id) DO UPDATE SET block_id=excluded.block_id, selected_at=excluded.selected_at`,
        seasonId, uid, blockId, new Date().toISOString());
      res.json({ ok: true, block_id: blockId });
    } catch (e) { next(e); }
  });

  const expireStale = () => db.run("UPDATE arena_v1_challenges SET status='expired' WHERE status='invited' AND invite_expires_at<?", new Date().toISOString());

  r.post('/arena/v1/challenges', auth(), async (req, res, next) => {
    try {
      await expireStale();
      const me = res.locals.user.id, b = req.body ?? {};
      const seasonId = Number(b.season_id), opponentId = Number(b.opponent_id), rubricId = Number(b.rubric_id);
      if (!(await db.one("SELECT 1 FROM arena_seasons WHERE id=? AND status='active'", seasonId))) { res.status(400).json({ error: 'Active season required.' }); return; }
      if (opponentId === me || !(await db.one('SELECT 1 FROM users WHERE id=?', opponentId))) { res.status(400).json({ error: 'Choose another valid player.' }); return; }
      if (!(await db.one("SELECT 1 FROM arena_rubrics WHERE id=? AND status='published'", rubricId))) { res.status(400).json({ error: 'Choose a published 100-point rubric.' }); return; }
      if (!str(b.prompt, 1000)) { res.status(400).json({ error: 'Challenge prompt is required.' }); return; }
      const busy = await db.one(
        `SELECT 1 FROM arena_v1_challenges WHERE status IN ('invited','accepted') AND (challenger_id=? OR opponent_id=? OR challenger_id=? OR opponent_id=?)`,
        me, me, opponentId, opponentId,
      );
      if (busy) { res.status(409).json({ error: 'One of the players already has a pending or active challenge.' }); return; }
      const inviteExpires = new Date(Date.now() + INVITE_TTL_MS).toISOString();
      const id = (await db.run(
        'INSERT INTO arena_v1_challenges(season_id,challenger_id,opponent_id,rubric_id,prompt,status,invite_expires_at) VALUES(?,?,?,?,?,?,?)',
        seasonId, me, opponentId, rubricId, b.prompt.trim(), 'invited', inviteExpires,
      )).lastInsertRowid;
      res.status(201).json({ id, invite_expires_at: inviteExpires });
    } catch (e) { next(e); }
  });

  r.post('/arena/v1/challenges/:id/respond', auth(), async (req, res, next) => {
    try {
      await expireStale();
      const id = Number(req.params.id), me = res.locals.user.id, action = req.body?.action;
      const ch = await db.one('SELECT * FROM arena_v1_challenges WHERE id=?', id);
      if (!ch || Number(ch.opponent_id) !== Number(me)) { res.status(404).json({ error: 'Challenge invitation not found.' }); return; }
      if (ch.status !== 'invited') { res.status(409).json({ error: `Challenge is already ${ch.status}.` }); return; }
      if (action === 'decline') { await db.run("UPDATE arena_v1_challenges SET status='declined' WHERE id=?", id); res.json({ ok: true, status: 'declined' }); return; }
      if (action !== 'accept') { res.status(400).json({ error: 'Action must be accept or decline.' }); return; }
      const acceptedAt = new Date().toISOString();
      const dueAt = new Date(Date.now() + SUBMIT_TTL_MS).toISOString();
      await db.run("UPDATE arena_v1_challenges SET status='accepted', accepted_at=?, submit_due_at=? WHERE id=?", acceptedAt, dueAt, id);
      res.json({ ok: true, status: 'accepted', submit_due_at: dueAt });
    } catch (e) { next(e); }
  });

  r.post('/arena/v1/challenges/:id/submit', auth(), async (req, res, next) => {
    try {
      const id = Number(req.params.id), me = Number(res.locals.user.id), content = req.body?.submission;
      if (!str(content, 4000)) { res.status(400).json({ error: 'Submission text is required.' }); return; }
      const ch = await db.one('SELECT * FROM arena_v1_challenges WHERE id=?', id);
      if (!ch || ch.status !== 'accepted') { res.status(400).json({ error: 'Challenge is not accepting submissions.' }); return; }
      if (Date.now() > Date.parse(ch.submit_due_at)) { res.status(400).json({ error: 'Submission deadline has passed.' }); return; }
      if (me === Number(ch.challenger_id)) await db.run('UPDATE arena_v1_challenges SET challenger_submission=? WHERE id=?', content.trim(), id);
      else if (me === Number(ch.opponent_id)) await db.run('UPDATE arena_v1_challenges SET opponent_submission=? WHERE id=?', content.trim(), id);
      else { res.status(403).json({ error: 'You are not a participant in this challenge.' }); return; }
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/arena/v1/challenges/:id/appeal', auth(), async (req, res, next) => {
    try {
      const id = Number(req.params.id), me = Number(res.locals.user.id), reason = req.body?.reason;
      if (!str(reason, 1500)) { res.status(400).json({ error: 'Appeal reason is required.' }); return; }
      const ch = await db.one('SELECT * FROM arena_v1_challenges WHERE id=?', id);
      if (!ch || (Number(ch.challenger_id) !== me && Number(ch.opponent_id) !== me)) { res.status(403).json({ error: 'Only participants can appeal.' }); return; }
      if (ch.status !== 'judged' || !ch.appeal_due_at || Date.now() > Date.parse(ch.appeal_due_at)) {
        res.status(400).json({ error: 'Appeal window has closed.' }); return;
      }
      const appealId = await db.tx(async () => {
        await db.run("UPDATE arena_v1_challenges SET status='appealed' WHERE id=?", id);
        return (await db.run(
          'INSERT INTO arena_v1_appeals(challenge_id,appellant_id,reason,original_winner_id) VALUES(?,?,?,?)',
          id, me, reason.trim(), ch.winner_id ?? null,
        )).lastInsertRowid;
      });
      res.status(201).json({ id: appealId });
    } catch (e) { next(e); }
  });

  r.get('/admin/arena/v1/dashboard', auth('admin'), async (_req, res, next) => {
    try {
      res.json({
        seasons: await db.all('SELECT * FROM arena_seasons ORDER BY id DESC'),
        blocks: await db.all('SELECT * FROM arena_blocks ORDER BY name ASC'),
        rubrics: (await db.all('SELECT * FROM arena_rubrics ORDER BY id DESC')).map((x) => ({ ...x, criteria: JSON.parse(x.criteria_json) })),
        players: await db.all("SELECT id, email, substr(email, 1, instr(email, '@') - 1) AS handle FROM users ORDER BY id ASC LIMIT 200"),
        transactions: await db.all(`SELECT t.*, substr(u.email, 1, instr(u.email, '@') - 1) AS handle,
          COALESCE((SELECT c.corrected_points FROM arena_score_corrections c WHERE c.tx_id=t.id ORDER BY c.id DESC LIMIT 1), t.points) AS effective_points
          FROM arena_score_tx t JOIN users u ON u.id=t.user_id ORDER BY t.id DESC LIMIT 80`),
        challenges: await db.all(`SELECT ch.*, substr(u1.email, 1, instr(u1.email, '@') - 1) AS challenger_handle,
          substr(u2.email, 1, instr(u2.email, '@') - 1) AS opponent_handle
          FROM arena_v1_challenges ch JOIN users u1 ON u1.id=ch.challenger_id JOIN users u2 ON u2.id=ch.opponent_id ORDER BY ch.id DESC LIMIT 50`),
        appeals: await db.all(`SELECT a.*, substr(u.email, 1, instr(u.email, '@') - 1) AS appellant_handle
          FROM arena_v1_appeals a JOIN users u ON u.id=a.appellant_id ORDER BY a.id DESC LIMIT 50`),
        certificates: await db.all(`SELECT c.*, s.name AS season_name, substr(u.email, 1, instr(u.email, '@') - 1) AS player_handle
          FROM arena_v1_certificates c JOIN arena_seasons s ON s.id=c.season_id JOIN users u ON u.id=c.user_id ORDER BY c.id DESC LIMIT 100`),
      });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/seasons', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      if (!str(b.name, 160) || !str(b.starts_at, 40)) { res.status(400).json({ error: 'Season name and UTC starts_at required.' }); return; }
      const startMs = Date.parse(b.starts_at);
      if (Number.isNaN(startMs)) { res.status(400).json({ error: 'Invalid starts_at date.' }); return; }
      const startsAt = new Date(startMs).toISOString();
      const endsAt = new Date(startMs + SEASON_DURATION_MS).toISOString();
      const id = (await db.run(
        "INSERT INTO arena_seasons(name,status,starts_at,ends_at,created_by) VALUES(?,?,?,?,?)",
        b.name.trim(), 'draft', startsAt, endsAt, res.locals.user.id,
      )).lastInsertRowid;
      await log(res.locals.user.id, 'arena season created', `season ${id}`);
      res.status(201).json({ id, starts_at: startsAt, ends_at: endsAt });
    } catch (e) { next(e); }
  });

  r.patch('/admin/arena/v1/seasons/:id/status', auth('admin'), async (req, res, next) => {
    try {
      const id = Number(req.params.id), nextStatus = String(req.body?.status ?? '');
      const season = await db.one('SELECT * FROM arena_seasons WHERE id=?', id);
      if (!season) { res.status(404).json({ error: 'Season not found.' }); return; }
      const allowed: Record<string, string[]> = { draft: ['scheduled', 'active'], scheduled: ['active', 'draft'], active: ['finalizing'], finalizing: ['completed'], completed: ['archived'], archived: [] };
      if (!allowed[season.status]?.includes(nextStatus)) { res.status(409).json({ error: `Cannot transition season from ${season.status} to ${nextStatus}.` }); return; }
      await db.run('UPDATE arena_seasons SET status=? WHERE id=?', nextStatus, id);
      await log(res.locals.user.id, `arena season ${nextStatus}`, `season ${id}`);
      res.json({ ok: true, status: nextStatus });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/seasons/:id/finalize', auth('admin'), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const season = await db.one('SELECT * FROM arena_seasons WHERE id=?', id);
      if (!season) { res.status(404).json({ error: 'Season not found.' }); return; }
      if (!['active', 'finalizing'].includes(season.status)) { res.status(409).json({ error: 'Only active or finalizing seasons can be finalized.' }); return; }
      const result = await db.tx(async () => {
        const standings = await getSeasonStandings(id);
        const holders = computeBlockHolders(standings);
        let certsIssued = 0;
        for (const [blockId, { winners, shared }] of holders) {
          for (const w of winners) {
            await db.run(`INSERT OR IGNORE INTO arena_season_champions(season_id,block_id,user_id,season_points,active_days,wins_1v1,shared) VALUES(?,?,?,?,?,?,?)`,
              id, blockId, w.user_id, w.points, w.active_days, w.wins_1v1, shared ? 1 : 0);
            const c = await db.run(`INSERT OR IGNORE INTO arena_v1_certificates(code,season_id,user_id,category,block_id) VALUES(?,?,?,?,?)`,
              `IU-BC-${randomBytes(4).toString('hex').toUpperCase()}`, id, w.user_id, 'Block Champion', blockId);
            if (c.changes) certsIssued++;
          }
        }
        for (const s of standings) {
          if (s.active_days >= 5 && s.points >= 40) {
            const c = await db.run(`INSERT OR IGNORE INTO arena_v1_certificates(code,season_id,user_id,category) VALUES(?,?,?,?)`,
              `IU-AP-${randomBytes(4).toString('hex').toUpperCase()}`, id, s.user_id, 'Arena Participant');
            if (c.changes) certsIssued++;
          }
          if (s.active_days >= 12 && s.points >= 80) {
            const c = await db.run(`INSERT OR IGNORE INTO arena_v1_certificates(code,season_id,user_id,category) VALUES(?,?,?,?)`,
              `IU-AF-${randomBytes(4).toString('hex').toUpperCase()}`, id, s.user_id, 'Arena Finisher');
            if (c.changes) certsIssued++;
          }
        }
        await db.run("UPDATE arena_seasons SET status='completed', finalized_at=?, finalized_by=? WHERE id=?", new Date().toISOString(), res.locals.user.id, id);
        await log(res.locals.user.id, 'arena season finalized', `season ${id}`);
        return { standingsCount: standings.length, certsIssued };
      });
      res.json({ ok: true, ...result });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/scores', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      const seasonId = Number(b.season_id), userId = Number(b.user_id);
      const activityType = String(b.activity_type) as ActivityType;
      if (!OFFICIAL_SCORING[activityType]) { res.status(400).json({ error: 'Invalid activity_type.' }); return; }
      if (!str(b.source_ref, 200) || !str(b.reason, 400)) { res.status(400).json({ error: 'source_ref and reason are required.' }); return; }
      const occurredAt = str(b.occurred_at, 40) ? new Date(b.occurred_at).toISOString() : new Date().toISOString();
      const out = await awardPoints(seasonId, userId, activityType, b.source_ref.trim(), b.reason.trim(), occurredAt, res.locals.user.id);
      if (!out.ok) { res.status(out.status).json({ error: out.error }); return; }
      await log(res.locals.user.id, 'arena score awarded', `${activityType} user ${userId}`);
      res.status(201).json(out);
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/scores/:txId/correct', auth('admin'), async (req, res, next) => {
    try {
      const txId = Number(req.params.txId), b = req.body ?? {};
      const newPoints = Number(b.corrected_points);
      if (!Number.isInteger(newPoints) || !str(b.reason, 500)) { res.status(400).json({ error: 'Provide an integer corrected_points and reason.' }); return; }
      const row = await db.one('SELECT * FROM arena_score_tx WHERE id=?', txId);
      if (!row) { res.status(404).json({ error: 'Transaction not found.' }); return; }
      const season = await db.one('SELECT status FROM arena_seasons WHERE id=?', row.season_id);
      if (season?.status === 'completed' || season?.status === 'archived') { res.status(409).json({ error: 'Completed seasons cannot be modified.' }); return; }
      const prev = (await db.one('SELECT corrected_points FROM arena_score_corrections WHERE tx_id=? ORDER BY id DESC LIMIT 1', txId))?.corrected_points ?? row.points;
      await db.run('INSERT INTO arena_score_corrections(tx_id,previous_points,corrected_points,reason,admin_id) VALUES(?,?,?,?,?)',
        txId, prev, newPoints, b.reason.trim(), res.locals.user.id);
      await log(res.locals.user.id, 'arena score corrected', `tx ${txId}: ${prev} -> ${newPoints}`);
      res.status(201).json({ ok: true, previous_points: prev, corrected_points: newPoints });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/outage-credit', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      if (!str(b.local_date, 20) || !str(b.reason, 500)) { res.status(400).json({ error: 'local_date and reason required.' }); return; }
      await db.run('INSERT OR IGNORE INTO arena_outage_credits(season_id,user_id,local_date,reason,admin_id) VALUES(?,?,?,?,?)',
        Number(b.season_id), Number(b.user_id), b.local_date.trim(), b.reason.trim(), res.locals.user.id);
      await log(res.locals.user.id, 'arena outage credit', `user ${b.user_id} ${b.local_date}`);
      res.status(201).json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/rubrics', auth('admin'), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      const criteria = b.criteria;
      if (!str(b.name, 160) || !Array.isArray(criteria) || !criteria.length) { res.status(400).json({ error: 'Rubric name and criteria array are required.' }); return; }
      const total = criteria.reduce((sum: number, c: any) => sum + Number(c.max_points ?? 0), 0);
      if (total !== 100) { res.status(400).json({ error: `Rubric criteria must total exactly 100 points (got ${total}).` }); return; }
      const id = (await db.run("INSERT INTO arena_rubrics(name,version,criteria_json,status,created_by) VALUES(?,?,?,?,?)",
        b.name.trim(), Number(b.version || 1), JSON.stringify(criteria), b.publish ? 'published' : 'draft', res.locals.user.id)).lastInsertRowid;
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/challenges/:id/judge', auth('admin'), async (req, res, next) => {
    try {
      const id = Number(req.params.id), reviewerId = Number(res.locals.user.id), b = req.body ?? {};
      const ch = await db.one('SELECT * FROM arena_v1_challenges WHERE id=?', id);
      if (!ch || ch.status !== 'accepted') { res.status(404).json({ error: 'Accepted challenge not found.' }); return; }
      if (Number(ch.challenger_id) === reviewerId || Number(ch.opponent_id) === reviewerId) { res.status(403).json({ error: 'A player cannot judge their own challenge.' }); return; }
      const cs = Number(b.challenger_score), os = Number(b.opponent_score);
      if (!Number.isInteger(cs) || !Number.isInteger(os) || cs < 0 || cs > 100 || os < 0 || os > 100 || !str(b.reason, 1000)) {
        res.status(400).json({ error: 'Scores (0-100) and decision reason are required.' }); return;
      }
      const winnerId = cs > os ? Number(ch.challenger_id) : os > cs ? Number(ch.opponent_id) : null;
      const appealDue = new Date(Date.now() + APPEAL_TTL_MS).toISOString();
      const now = new Date().toISOString();
      await db.tx(async () => {
        await db.run(`UPDATE arena_v1_challenges SET status='judged', reviewer_id=?, challenger_score=?, opponent_score=?, winner_id=?, decision_reason=?, judged_at=?, appeal_due_at=? WHERE id=?`,
          reviewerId, cs, os, winnerId, b.reason.trim(), now, appealDue, id);
        if (winnerId === null) {
          await awardPoints(Number(ch.season_id), Number(ch.challenger_id), 'challenge_draw', `ch-${id}-u${ch.challenger_id}`, '1v1 draw', now, reviewerId);
          await awardPoints(Number(ch.season_id), Number(ch.opponent_id), 'challenge_draw', `ch-${id}-u${ch.opponent_id}`, '1v1 draw', now, reviewerId);
        } else {
          const loserId = winnerId === Number(ch.challenger_id) ? Number(ch.opponent_id) : Number(ch.challenger_id);
          await awardPoints(Number(ch.season_id), winnerId, 'challenge_win', `ch-${id}-u${winnerId}`, '1v1 victory', now, reviewerId);
          await awardPoints(Number(ch.season_id), loserId, 'challenge_loss', `ch-${id}-u${loserId}`, '1v1 loss', now, reviewerId);
        }
        await log(reviewerId, 'arena challenge judged', `challenge ${id}`);
      });
      res.json({ ok: true, winner_id: winnerId, appeal_due_at: appealDue });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/appeals/:id/resolve', auth('admin'), async (req, res, next) => {
    try {
      const id = Number(req.params.id), reviewerId = res.locals.user.id, b = req.body ?? {};
      const appeal = await db.one("SELECT * FROM arena_v1_appeals WHERE id=? AND status='pending'", id);
      if (!appeal) { res.status(404).json({ error: 'Pending appeal not found.' }); return; }
      const status = b.status === 'overturned' ? 'overturned' : b.status === 'upheld' ? 'upheld' : null;
      if (!status || !str(b.outcome_note, 1000)) { res.status(400).json({ error: 'Provide status (upheld/overturned) and outcome_note.' }); return; }
      const outcomeWinner = b.outcome_winner_id ? Number(b.outcome_winner_id) : appeal.original_winner_id;
      await db.tx(async () => {
        await db.run('UPDATE arena_v1_appeals SET status=?, outcome_winner_id=?, reviewer_id=?, outcome_note=?, resolved_at=? WHERE id=?',
          status, outcomeWinner, reviewerId, b.outcome_note.trim(), new Date().toISOString(), id);
        await db.run("UPDATE arena_v1_challenges SET status='resolved' WHERE id=?", appeal.challenge_id);
        await log(reviewerId, `arena appeal ${status}`, `appeal ${id}`);
      });
      res.json({ ok: true, status });
    } catch (e) { next(e); }
  });

  r.post('/admin/arena/v1/certificates/:id/revoke', auth('admin'), async (req, res, next) => {
    try {
      const id = Number(req.params.id), reason = req.body?.reason;
      if (!str(reason, 400)) { res.status(400).json({ error: 'A revocation reason is required.' }); return; }
      const done = await db.run('UPDATE arena_v1_certificates SET revoked=1, revoke_reason=?, revoked_by=? WHERE id=? AND revoked=0', reason.trim(), res.locals.user.id, id);
      if (!done.changes) { res.status(404).json({ error: 'Active certificate not found.' }); return; }
      await log(res.locals.user.id, 'arena certificate revoked', `cert ${id}`);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}
