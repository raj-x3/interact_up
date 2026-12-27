import { Router, type RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import type { AsyncDB } from './pg/runtime';

export const MIGRATION_12_SECURITY = `
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN password_changed_at TEXT;
CREATE TABLE auth_tokens(
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('verify_email','reset_password')),
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX auth_tokens_user ON auth_tokens(user_id, kind);
`;

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  token?: string;
}

export interface EmailProvider {
  configured: boolean;
  send(msg: EmailMessage): Promise<{ delivered: boolean }>;
}

/**
 * Email provider abstraction.
 * Never claims an email was sent when no real provider is configured.
 * Supports RESEND_API_KEY (+ EMAIL_FROM) when present.
 */
export function defaultEmailProvider(): EmailProvider {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? 'InteractUp <no-reply@interactup.in>';
  if (!apiKey) {
    return {
      configured: false,
      async send() { return { delivered: false }; },
    };
  }
  return {
    configured: true,
    async send(msg) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, text: msg.text }),
      });
      return { delivered: res.ok };
    },
  };
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function securityRoutes(
  db: AsyncDB,
  auth: (...r: ('admin')[]) => RequestHandler,
  limit: RequestHandler,
  getSessionTokenHash: (req: any) => string | null,
  emailProvider: EmailProvider = defaultEmailProvider(),
) {
  const r = Router();

  const issueToken = async (userId: number, kind: 'verify_email' | 'reset_password', ttlMs: number) => {
    const raw = randomBytes(32).toString('hex');
    await db.run('DELETE FROM auth_tokens WHERE user_id=? AND kind=? AND used_at IS NULL', userId, kind);
    await db.run('INSERT INTO auth_tokens(token_hash,user_id,kind,expires_at) VALUES(?,?,?,?)', sha(raw), userId, kind, Date.now() + ttlMs);
    return raw;
  };

  r.get('/auth/config', (_req, res) => {
    res.json({ emailConfigured: emailProvider.configured });
  });

  r.post('/auth/request-verification', auth(), limit, async (_req, res, next) => {
    try {
      const u = await db.one('SELECT id, email, email_verified FROM users WHERE id=?', res.locals.user.id);
      if (!u) { res.status(404).json({ error: 'User not found.' }); return; }
      if (u.email_verified) { res.json({ alreadyVerified: true, sent: false, emailConfigured: emailProvider.configured }); return; }
      if (!emailProvider.configured) {
        res.status(503).json({
          error: 'Email delivery is not configured on this server (set RESEND_API_KEY and EMAIL_FROM). No verification email was sent.',
          sent: false,
          emailConfigured: false,
        });
        return;
      }
      const raw = await issueToken(u.id, 'verify_email', 24 * 3600e3);
      const appUrl = process.env.APP_URL?.replace(/\/$/, '') || 'http://localhost:3000';
      const result = await emailProvider.send({
        to: u.email,
        subject: 'Verify your InteractUp email',
        text: `Verify your email address by opening: ${appUrl}/account?verify=${raw}`,
        token: raw,
      });
      res.json({ sent: result.delivered, emailConfigured: true });
    } catch (e) { next(e); }
  });

  r.post('/auth/verify-email', limit, async (req, res, next) => {
    try {
      const raw = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
      if (!/^[a-f0-9]{64}$/.test(raw)) { res.status(400).json({ error: 'Invalid verification token.' }); return; }
      const hash = sha(raw);
      const ok = await db.tx(async () => {
        const row = await db.one("SELECT user_id FROM auth_tokens WHERE token_hash=? AND kind='verify_email' AND used_at IS NULL AND expires_at>?", hash, Date.now());
        if (!row) return false;
        await db.run('UPDATE auth_tokens SET used_at=? WHERE token_hash=?', Date.now(), hash);
        await db.run('UPDATE users SET email_verified=1 WHERE id=?', row.user_id);
        return true;
      });
      if (!ok) { res.status(400).json({ error: 'Verification link is invalid or expired.' }); return; }
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/auth/forgot-password', limit, async (req, res, next) => {
    try {
      if (!emailProvider.configured) {
        res.status(503).json({
          error: 'Email delivery is not configured on this server (set RESEND_API_KEY and EMAIL_FROM). No reset email was sent.',
          sent: false,
          emailConfigured: false,
        });
        return;
      }
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (!/^\S+@\S+\.\S+$/.test(email)) { res.status(400).json({ error: 'Enter a valid email address.' }); return; }
      const u = await db.one('SELECT id, email FROM users WHERE email=?', email);
      if (u) {
        const raw = await issueToken(u.id, 'reset_password', 3600e3);
        const appUrl = process.env.APP_URL?.replace(/\/$/, '') || 'http://localhost:3000';
        await emailProvider.send({
          to: u.email,
          subject: 'Reset your InteractUp password',
          text: `Reset your password by opening: ${appUrl}/account?reset=${raw}\nThis link expires in 1 hour.`,
          token: raw,
        });
      }
      res.json({ ok: true, message: 'If an account matches that email, a reset link has been sent.' });
    } catch (e) { next(e); }
  });

  r.post('/auth/reset-password', limit, async (req, res, next) => {
    try {
      const raw = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
      const pw = req.body?.password;
      if (!/^[a-f0-9]{64}$/.test(raw)) { res.status(400).json({ error: 'Invalid reset token.' }); return; }
      if (typeof pw !== 'string' || pw.length < 10 || Buffer.byteLength(pw) > 72) {
        res.status(400).json({ error: 'Password must be 10 to 72 characters.' });
        return;
      }
      const hash = sha(raw);
      const pwHash = await bcrypt.hash(pw, 12);
      const ok = await db.tx(async () => {
        const row = await db.one("SELECT user_id FROM auth_tokens WHERE token_hash=? AND kind='reset_password' AND used_at IS NULL AND expires_at>?", hash, Date.now());
        if (!row) return false;
        await db.run('UPDATE auth_tokens SET used_at=? WHERE token_hash=?', Date.now(), hash);
        await db.run('UPDATE users SET password_hash=?, password_changed_at=CURRENT_TIMESTAMP WHERE id=?', pwHash, row.user_id);
        await db.run('DELETE FROM sessions WHERE user_id=?', row.user_id);
        return true;
      });
      if (!ok) { res.status(400).json({ error: 'Reset link is invalid or expired.' }); return; }
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/auth/change-password', auth(), limit, async (req, res, next) => {
    try {
      const cur = String(req.body?.currentPassword ?? '');
      const nextPw = req.body?.newPassword;
      if (typeof nextPw !== 'string' || nextPw.length < 10 || Buffer.byteLength(nextPw) > 72) {
        res.status(400).json({ error: 'New password must be 10 to 72 characters.' });
        return;
      }
      const u = await db.one('SELECT id, password_hash FROM users WHERE id=?', res.locals.user.id);
      if (!u || !(await bcrypt.compare(cur, u.password_hash))) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      const pwHash = await bcrypt.hash(nextPw, 12);
      const keepHash = getSessionTokenHash(req);
      await db.tx(async () => {
        await db.run('UPDATE users SET password_hash=?, password_changed_at=CURRENT_TIMESTAMP WHERE id=?', pwHash, u.id);
        if (keepHash) await db.run('DELETE FROM sessions WHERE user_id=? AND token_hash<>?', u.id, keepHash);
        else await db.run('DELETE FROM sessions WHERE user_id=?', u.id);
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}
