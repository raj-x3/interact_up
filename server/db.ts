import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { MIGRATION_2 } from './market';
import { MIGRATION_3 } from './migration3';
import { MIGRATION_4 } from './announcements';
import { MIGRATION_5 } from './events';
import { MIGRATION_6 } from './sections';
import { backupBeforeMigrate } from './backup';
import { MIGRATION_7, MIGRATION_8_COMMITTEE } from './committee';
import { MIGRATION_9_ARENA } from './arena';
import { MIGRATION_10_SPEAK } from './speak';
import { MIGRATION_11_STARTUP } from './startup';
import { MIGRATION_12_SECURITY } from './security';
import { MIGRATION_13_ARENA_V1 } from './arenaV1';
import { MIGRATION_14_COMMITTEE_V1 } from './committeeV1';
import { OPPORTUNITIES } from '../src/data/opportunities';

const id = 'id INTEGER PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP';
const owner = 'user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE';
const opp = 'opp_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE';
// Append new migrations; never edit a released one.
const MIGRATIONS = [`
CREATE TABLE users(${id}, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','partner','admin')));
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, ${owner}, expires_at INTEGER NOT NULL);
CREATE TABLE profiles(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, audience TEXT, mode TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE user_interests(${owner}, interest TEXT NOT NULL, PRIMARY KEY(user_id,interest));
CREATE TABLE user_skills(${owner}, skill TEXT NOT NULL, PRIMARY KEY(user_id,skill));
CREATE TABLE organizations(${id}, ${owner}, name TEXT NOT NULL, UNIQUE(user_id));
CREATE TABLE opportunities(id TEXT PRIMARY KEY, data TEXT NOT NULL, owner_id INTEGER REFERENCES users(id), source TEXT NOT NULL,
  verification TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('published','unpublished')), deadline TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE saved(${owner}, ${opp}, created_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,opp_id));
CREATE TABLE decisions(seq INTEGER PRIMARY KEY AUTOINCREMENT, ${owner}, ${opp}, decision TEXT NOT NULL CHECK(decision IN ('match','pass')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,opp_id));
CREATE TABLE applications(${owner}, ${opp}, status TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,opp_id));
CREATE TABLE submissions(${id}, ${owner}, title TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL, url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')));
CREATE TABLE announcements(${id}, title TEXT NOT NULL, body TEXT NOT NULL, expires_at TEXT);
CREATE TABLE events(${id}, title TEXT NOT NULL, starts_at TEXT, url TEXT);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX submissions_status ON submissions(status);
`, MIGRATION_2, MIGRATION_3, MIGRATION_4, MIGRATION_5, MIGRATION_6, MIGRATION_7, MIGRATION_8_COMMITTEE, MIGRATION_9_ARENA, MIGRATION_10_SPEAK, MIGRATION_11_STARTUP, MIGRATION_12_SECURITY, MIGRATION_13_ARENA_V1, MIGRATION_14_COMMITTEE_V1];

export type DB = DatabaseSync;
export function tx<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try { const out = fn(); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function openDb(file: string): DB {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL');
  const from = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  if (from > 0 && from < MIGRATIONS.length) backupBeforeMigrate(db, file, from);
  MIGRATIONS.slice(from).forEach((sql, i) => tx(db, () => { db.exec(sql); db.exec(`PRAGMA user_version=${from + i + 1}`); }));
  const seed = db.prepare("INSERT OR IGNORE INTO opportunities(id,data,source,verification,status) VALUES(?,?,'seed','unverified','unpublished')");
  OPPORTUNITIES.forEach((o) => seed.run(o.id, JSON.stringify(o)));
  return db;
}
