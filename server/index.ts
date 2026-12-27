import 'dotenv/config';
import express from 'express';
import { resolve } from 'node:path';
import { openDb } from './db';
import { createApp } from './app';
import { createPgPool } from './pg/db';

const db = openDb(process.env.DATABASE_PATH ?? 'data/interactup.db');
const [cmd, email, role] = process.argv.slice(2);
if (cmd === 'role') {
  // The only way to grant partner or admin: run on the server itself.
  if (!['user', 'partner', 'admin'].includes(role)) throw new Error('Usage: npm run role -- <email> <user|partner|admin>');
  const r = db.prepare('UPDATE users SET role=? WHERE email=?').run(role, email.toLowerCase());
  console.log(r.changes ? `${email} is now ${role}` : 'No such user');
} else {
  const production = process.env.NODE_ENV === 'production';
  const pgPool = createPgPool(process.env.DATABASE_URL);
  const app = createApp(db, { secure: production, uploadDir: process.env.UPLOAD_DIR, pgPool });
  if (production) {
    app.use(express.static('dist'));
    app.get('*', (_req, res) => res.sendFile(resolve('dist/index.html')));
  }
  const port = Number(process.env.PORT ?? 3001);
  const server = app.listen(port, () => console.log(`API on http://localhost:${port}`));
  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      try { db.close(); } catch { /* ignore */ }
      try { await pgPool?.end(); } catch { /* ignore */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
