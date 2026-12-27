import 'dotenv/config';
import express from 'express';
import { resolve } from 'node:path';
import { createApp } from './app';
import { createPgPool } from './pg/db';
import { createPgAsyncDb, createSqliteAsyncDb, type AsyncDB } from './pg/runtime';

async function initRuntimeDb(production: boolean): Promise<AsyncDB> {
  const pgPool = createPgPool(process.env.DATABASE_URL);
  if (production) {
    if (!pgPool) {
      throw new Error('DATABASE_URL is required in production. SQLite fallback is disabled.');
    }
    await pgPool.query('SELECT 1');
    console.log('Connected to PostgreSQL runtime database.');
    return createPgAsyncDb(pgPool);
  }
  if (pgPool) {
    await pgPool.query('SELECT 1');
    console.log('Connected to PostgreSQL runtime database.');
    return createPgAsyncDb(pgPool);
  }
  const { openDb } = await import('./db');
  console.log('Using local SQLite database (development mode).');
  return createSqliteAsyncDb(openDb(process.env.DATABASE_PATH ?? 'data/interactup.db'));
}

async function main() {
  const production = process.env.NODE_ENV === 'production';
  const [cmd, email, role] = process.argv.slice(2);
  const db = await initRuntimeDb(production);

  if (cmd === 'role') {
    if (!['user', 'partner', 'admin'].includes(role)) {
      await db.close();
      throw new Error('Usage: npm run role -- <email> <user|partner|admin>');
    }
    const r = await db.run('UPDATE users SET role=? WHERE email=?', role, email.toLowerCase());
    console.log(r.changes ? `${email} is now ${role}` : 'No such user');
    await db.close();
    return;
  }

  const app = createApp(db, { secure: production, uploadDir: process.env.UPLOAD_DIR });
  if (production) {
    app.use(express.static('dist'));
    app.get('*', (_req, res) => res.sendFile(resolve('dist/index.html')));
  }
  const port = Number(process.env.PORT ?? 3001);
  const server = app.listen(port, () => console.log(`API on http://localhost:${port} (db=${db.kind})`));
  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      try { await db.close(); } catch { /* ignore */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('Server startup failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
