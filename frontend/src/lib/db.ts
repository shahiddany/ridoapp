/**
 * GoRido Serverless Database Connection Utility
 * Configured for Neon PostgreSQL 16 on Vercel Fluid Compute
 * 
 * Best Practices:
 * - Uses `@neondatabase/serverless` for HTTP one-shot queries and connectionless pooling.
 * - Supports pooled connection string (with pgbouncer=true) for serverless route handlers.
 * - Provides connection health test and diagnostics.
 */

import { neon, neonConfig, type NeonQueryFunction } from '@neondatabase/serverless';
import { Pool as PgPool } from 'pg';

// Suppress browser direct-query warning in Next.js Server Components / Route Handlers
neonConfig.disableWarningInBrowsers = true;

export function isNeonCloudConnectionString(connectionString: string): boolean {
  try {
    const url = new URL(connectionString.replace(/^postgres(?:ql)?:\/\//, 'http://'));
    return url.hostname.endsWith('.neon.tech') || url.hostname.includes('neon.tech');
  } catch {
    return connectionString.includes('neon.tech');
  }
}

let cachedTcpPool: PgPool | null = null;
let cachedTcpPoolUrl: string | null = null;

export function getStandardPgPool(connectionString: string): PgPool {
  if (cachedTcpPool && cachedTcpPoolUrl === connectionString) {
    return cachedTcpPool;
  }
  if (cachedTcpPool) {
    cachedTcpPool.end().catch(() => {});
    cachedTcpPool = null;
    cachedTcpPoolUrl = null;
  }
  const needsSsl =
    connectionString.includes('sslmode=require') &&
    !connectionString.includes('127.0.0.1') &&
    !connectionString.includes('localhost');
  cachedTcpPool = new PgPool({
    connectionString,
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
  cachedTcpPoolUrl = connectionString;
  cachedTcpPool.on('error', (err) => {
    console.error('[PgPool] Idle client error:', err);
  });
  return cachedTcpPool;
}

/**
 * Builds a drop-in `NeonQueryFunction<false, false>` backed by standard TCP `pg.Pool`
 * so self-hosted VPS PostgreSQL 16 runs every `sql\`...\`` and `sql.query(...)` route natively.
 */
export function createStandardPgSqlClient(connectionString: string): NeonQueryFunction<false, false> {
  const pool = getStandardPgPool(connectionString);

  const runQuery = async (text: string, values: unknown[] = []) => {
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (v && typeof (v as { then?: unknown }).then === 'function') {
        throw new Error(
          `[PgPool] Nested SQL fragment/Promise passed at parameter $${i + 1}. Pass scalar/array/JSON values directly.`
        );
      }
    }
    const res = await pool.query(text, values);
    return res.rows;
  };

  const tagFn = ((stringsOrText: TemplateStringsArray | string, ...values: unknown[]) => {
    if (typeof stringsOrText === 'string') {
      const paramArray = Array.isArray(values[0]) ? (values[0] as unknown[]) : [];
      return runQuery(stringsOrText, paramArray);
    }
    let queryText = stringsOrText[0] ?? '';
    for (let i = 0; i < values.length; i++) {
      queryText += `$${i + 1}${stringsOrText[i + 1] ?? ''}`;
    }
    return runQuery(queryText, values);
  }) as unknown as NeonQueryFunction<false, false>;

  (tagFn as unknown as { query: (t: string, v?: unknown[]) => Promise<unknown[]> }).query = (
    text: string,
    vals?: unknown[]
  ) => runQuery(text, vals ?? []);

  (tagFn as unknown as {
    transaction: (queries: Promise<unknown>[] | ((tx: NeonQueryFunction<false, false>) => Promise<unknown>[])) => Promise<unknown[]>;
  }).transaction = async (queries) => {
    const list = typeof queries === 'function' ? queries(tagFn) : queries;
    return Promise.all(list);
  };

  return tagFn;
}

export interface DatabaseConnectionInfo {
  isConfigured: boolean;
  isPooled: boolean;
  sslModeRequired: boolean;
  host?: string;
  database?: string;
}

/**
 * Validates Neon PostgreSQL 16 connection string configuration
 */
export function getDatabaseConnectionInfo(): DatabaseConnectionInfo {
  const dbUrl = process.env.DATABASE_URL;

  if (!dbUrl) {
    return {
      isConfigured: false,
      isPooled: false,
      sslModeRequired: false,
    };
  }

  const isPooled = dbUrl.includes('pgbouncer=true') || dbUrl.includes('-pooler.');
  const sslModeRequired = dbUrl.includes('sslmode=require');

  try {
    const url = new URL(dbUrl.replace(/^postgresql:\/\//, 'http://'));
    return {
      isConfigured: true,
      isPooled,
      sslModeRequired,
      host: url.hostname,
      database: url.pathname.replace(/^\//, ''),
    };
  } catch {
    return {
      isConfigured: true,
      isPooled,
      sslModeRequired,
    };
  }
}

export type NeonSqlClient = NeonQueryFunction<false, false>;

let cachedSqlClient: NeonSqlClient | null = null;
let cachedConnectionString: string | null = null;

/**
 * Returns a cached SQL query client:
 * - On Neon Cloud (`*.neon.tech`): uses `@neondatabase/serverless` HTTP client
 * - On Self-Hosted VPS / Standard PostgreSQL 16: uses native TCP `pg.Pool`
 */
export function getNeonSqlClient(): NeonSqlClient {
  const connectionString = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set in environment.');
  }
  if (cachedSqlClient && cachedConnectionString === connectionString) {
    return cachedSqlClient;
  }
  cachedSqlClient = isNeonCloudConnectionString(connectionString)
    ? neon(connectionString)
    : createStandardPgSqlClient(connectionString);
  cachedConnectionString = connectionString;
  return cachedSqlClient;
}

/**
 * Health check to test live connection to Neon PostgreSQL
 */
export async function testNeonDatabaseConnection(): Promise<{
  connected: boolean;
  version?: string;
  tablesCount?: number;
  error?: string;
}> {
  try {
    const sql = getNeonSqlClient();
    const versionResult = await sql`SELECT version() as pg_version`;
    const tablesResult = await sql`
      SELECT count(*)::int as count 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `;

    return {
      connected: true,
      version: versionResult[0]?.pg_version,
      tablesCount: tablesResult[0]?.count,
    };
  } catch (err: any) {
    return {
      connected: false,
      error: err?.message || 'Failed to query Neon PostgreSQL database',
    };
  }
}

/**
 * Returns connection options optimized for Vercel Fluid Compute
 */
export function getFluidComputePoolConfig() {
  return {
    maxConnections: 1, // Fluid compute serverless lambdas scale horizontally; keep pool at 1 per instance
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
  };
}
