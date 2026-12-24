/**
 * GoRido Enterprise Database Context Wrapper for Neon PostgreSQL 16
 * 
 * Implements Neon-adapted Row-Level Security (RLS) session context.
 * Sets `app.current_user_id` and `app.current_user_role` locally within an interactive transaction,
 * ensuring all subsequent queries in the callback strictly adhere to RLS policies.
 */

import { Pool, neon, neonConfig, type PoolClient, type NeonQueryFunction } from '@neondatabase/serverless';
import { Pool as PgPool } from 'pg';
import {
  isNeonCloudConnectionString,
  createStandardPgSqlClient,
  getStandardPgPool,
} from './db';

neonConfig.disableWarningInBrowsers = true;

export type DbRole =
  | 'CUSTOMER'
  | 'LISTER'
  | 'DRIVER'
  | 'PROVIDER'
  | 'AGENT'
  | 'SUPER_ADMIN'
  | 'INTERNAL_SYSTEM'
  | 'ANONYMOUS';

let globalPool: Pool | PgPool | null = null;
let cachedPoolUrl: string | null = null;
let cachedDbClient: NeonQueryFunction<false, false> | null = null;
let cachedDbUrl: string | null = null;

export function getDbPool(): Pool {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error('DATABASE_URL is not configured');
  }

  if (!isNeonCloudConnectionString(dbUrl)) {
    return getStandardPgPool(dbUrl) as unknown as Pool;
  }

  if (globalPool && cachedPoolUrl === dbUrl) {
    return globalPool as Pool;
  }

  if (globalPool) {
    const stalePool = globalPool;
    globalPool = null;
    cachedPoolUrl = null;
    stalePool.end().catch((err: unknown) => {
      console.error('Neon Pool cleanup error during DATABASE_URL change:', err);
    });
  }

  globalPool = new Pool({
    connectionString: dbUrl,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 5000,
  });
  cachedPoolUrl = dbUrl;
  (globalPool as Pool).on('error', (err: unknown) => {
    console.error('Neon Pool idle client error:', err);
  });

  return globalPool as Pool;
}

export function getDb(): NeonQueryFunction<false, false> {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error('DATABASE_URL is not configured');
  }
  if (cachedDbClient && cachedDbUrl === dbUrl) {
    return cachedDbClient;
  }
  cachedDbClient = isNeonCloudConnectionString(dbUrl)
    ? neon(dbUrl)
    : createStandardPgSqlClient(dbUrl);
  cachedDbUrl = dbUrl;
  return cachedDbClient;
}

/**
 * Executes an interactive query callback inside a transaction with PostgreSQL session variables
 * set for Row-Level Security enforcement:
 * - `app.current_user_id`
 * - `app.current_user_role`
 */
export async function withUserContext<T>(
  userId: string | null | undefined,
  role: DbRole = 'ANONYMOUS',
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const safeUserId =
      userId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
        ? userId
        : '';
    const safeRole = role || 'ANONYMOUS';

    await client.query("SELECT set_config('app.current_user_id', $1, true)", [safeUserId]);
    await client.query("SELECT set_config('app.current_user_role', $1, true)", [safeRole]);

    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    throw error;
  } finally {
    client.release();
  }
}
