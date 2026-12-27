import { AsyncLocalStorage } from 'node:async_hooks';
import type { Pool, PoolClient } from 'pg';
import type { DatabaseSync } from 'node:sqlite';

export interface RunResult {
  changes: number;
  lastInsertRowid: number;
}

export interface AsyncDB {
  kind: 'postgres' | 'sqlite';
  all(sql: string, ...params: unknown[]): Promise<any[]>;
  one(sql: string, ...params: unknown[]): Promise<any>;
  run(sql: string, ...params: unknown[]): Promise<RunResult>;
  tx<T>(fn: () => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Translates shared parameterized SQL (SQLite style) to strict PostgreSQL syntax.
 * - Leaves single-quoted string literals untouched.
 * - Replaces `?` placeholders with `$1, $2, ...`.
 * - Converts `INSERT OR IGNORE INTO ...` -> `INSERT INTO ... ON CONFLICT DO NOTHING`.
 * - Converts `date('now')` -> `CURRENT_DATE::text`.
 * - Converts `instr(` -> `strpos(`.
 */
export function translateToPg(sql: string, returningId = false): string {
  let out = '';
  let paramIndex = 0;
  let inSingle = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      out += ch;
      if (inSingle && sql[i + 1] === "'") {
        out += "'";
        i++;
      } else {
        inSingle = !inSingle;
      }
      continue;
    }
    if (!inSingle && ch === '?') {
      paramIndex++;
      out += `$${paramIndex}`;
      continue;
    }
    out += ch;
  }

  let hasIgnore = false;
  if (/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i.test(out)) {
    hasIgnore = true;
    out = out.replace(/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i, 'INSERT INTO ');
  }

  out = out.replace(/date\('now'\)/gi, 'CURRENT_DATE::text');
  out = out.replace(/\binstr\(/gi, 'strpos(');

  out = out.trim().replace(/;$/, '');
  if (hasIgnore && !/\bON\s+CONFLICT\b/i.test(out)) {
    out += ' ON CONFLICT DO NOTHING';
  }
  if (returningId && /^\s*INSERT\s+INTO\s+/i.test(out) && !/\bRETURNING\b/i.test(out)) {
    out += ' RETURNING id';
  }
  return out;
}

const PG_SERIAL_TABLES = new Set([
  'users', 'organizations', 'submissions', 'audit', 'announcements', 'events',
  'entries', 'requests', 'tasks', 'task_history', 'appreciation', 'records',
  'committee_teams', 'committee_appreciation_v1', 'committee_task_reviews_v1',
  'committee_accountability_v1', 'committee_concern_reports',
  'committee_sensitive_audit', 'arena_blocks', 'arena_seasons',
  'arena_score_tx', 'arena_score_corrections', 'arena_outage_credits',
  'arena_rubrics', 'arena_v1_challenges', 'arena_v1_appeals',
  'arena_v1_certificates', 'arena_players', 'arena_events',
  'arena_certificates', 'speak_sessions', 'startup_milestones',
  'startup_checkins', 'startup_notifications',
]);

function shouldReturnId(sql: string): boolean {
  const m = /^\s*INSERT\s+(?:OR\s+IGNORE\s+)?INTO\s+([a-z_0-9]+)/i.exec(sql);
  if (!m) return false;
  if (/^\s*INSERT\s+OR\s+IGNORE\s+/i.test(sql)) return false;
  return PG_SERIAL_TABLES.has(m[1].toLowerCase());
}

function normalizeParams(params: unknown[]): unknown[] {
  return params.map((p) => (p === undefined ? null : p));
}

export function createPgAsyncDb(pool: Pool): AsyncDB {
  const storage = new AsyncLocalStorage<PoolClient>();
  const query = (sql: string, params: unknown[]) => {
    const client = storage.getStore();
    return client ? client.query(sql, params) : pool.query(sql, params);
  };

  return {
    kind: 'postgres',
    async all(sql, ...params) {
      const pgSql = translateToPg(sql, false);
      const res = await query(pgSql, normalizeParams(params));
      return res.rows;
    },
    async one(sql, ...params) {
      const pgSql = translateToPg(sql, false);
      const res = await query(pgSql, normalizeParams(params));
      return res.rows[0] ?? undefined;
    },
    async run(sql, ...params) {
      const wantId = shouldReturnId(sql);
      const pgSql = translateToPg(sql, wantId);
      const res = await query(pgSql, normalizeParams(params));
      const lastId = wantId && res.rows[0]?.id !== undefined ? Number(res.rows[0].id) : 0;
      return { changes: res.rowCount ?? 0, lastInsertRowid: lastId };
    },
    async tx(fn) {
      if (storage.getStore()) {
        // Already inside a transaction on this async context.
        return fn();
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await storage.run(client, fn);
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}

export function createSqliteAsyncDb(sqlite: DatabaseSync): AsyncDB {
  let txDepth = 0;
  return {
    kind: 'sqlite',
    async all(sql, ...params) {
      return sqlite.prepare(sql).all(...(normalizeParams(params) as any[])) as any[];
    },
    async one(sql, ...params) {
      return sqlite.prepare(sql).get(...(normalizeParams(params) as any[])) as any;
    },
    async run(sql, ...params) {
      const r = sqlite.prepare(sql).run(...(normalizeParams(params) as any[]));
      return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
    },
    async tx(fn) {
      if (txDepth > 0) return fn();
      txDepth++;
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const out = await fn();
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      } finally {
        txDepth--;
      }
    },
    async close() {
      sqlite.close();
    },
  };
}
