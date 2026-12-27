import { Pool, type PoolClient } from 'pg';

export interface PgHealth {
  configured: boolean;
  connected: boolean;
  tableCount?: number;
}

/**
 * Creates a pooled PostgreSQL client configured for Supabase Free Pooler.
 * Never logs or exposes the connection string.
 */
export function createPgPool(connectionString = process.env.DATABASE_URL): Pool | null {
  if (!connectionString || connectionString.includes('YOUR-DATABASE-PASSWORD') || connectionString.includes('PROJECT_REF')) {
    return null;
  }
  return new Pool({
    connectionString,
    max: 5, // Keep pool small for Supabase Free tier limits
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
    ssl: { rejectUnauthorized: false },
  });
}

/** Executes a callback inside a PostgreSQL transaction with automatic rollback. */
export async function pgTx<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Lightweight connectivity check; never leaks SQL errors, hosts, or credentials. */
export async function checkPgHealth(pool: Pool | null): Promise<PgHealth> {
  if (!pool) return { configured: false, connected: false };
  try {
    const ping = await pool.query<{ ok: number }>('SELECT 1 AS ok');
    const tables = await pool.query<{ n: string }>(
      "SELECT COUNT(*)::text AS n FROM pg_tables WHERE schemaname = 'public'",
    );
    return {
      configured: true,
      connected: ping.rows[0]?.ok === 1,
      tableCount: Number(tables.rows[0]?.n ?? 0),
    };
  } catch {
    return { configured: true, connected: false };
  }
}
