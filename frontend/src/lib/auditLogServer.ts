/**
 * Rido Tamper-Evident Chained Cryptographic Audit Logging Engine
 * OWASP ASVS Level 2+ / NIST SP 800-63B Compliant
 * 
 * Chains every audit log entry to the previous block via SHA-256 Merkle link:
 * current_hash = SHA-256(previous_hash || actor_id || action_type || created_at)
 * 
 * Target table: `"AuditLog"`; the database migration serializes and protects writes.
 */

import { neon } from '@neondatabase/serverless';
import { randomUUID } from 'node:crypto';

export interface AuditEventParams {
  actorId?: string | null;
  actorRole: string;
  actionType: string;
  targetResource: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  stateDelta?: Record<string, unknown> | null;
}

/**
 * Inserts a tamper-evident chained audit event into the Prisma AuditLog table.
 */
export async function logAuditEvent(
  params: AuditEventParams
): Promise<{ success: boolean; hash?: string; error?: string }> {
  try {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
      console.warn('AuditLog: DATABASE_URL not set; skipping database log');
      return { success: false, error: 'DATABASE_URL not set' };
    }

    const sql = neon(dbUrl);
    const actorIdParam = params.actorId && /^[0-9a-f-]{36}$/i.test(params.actorId) ? params.actorId : null;
    const details = JSON.stringify({ stateDelta: params.stateDelta || null });
    const inserted = await sql`
      INSERT INTO "AuditLog" (
        id,
        "userId",
        action,
        "resourceType",
        "resourceId",
        details,
        "ipAddress",
        "userAgent",
        "actorRole"
      ) VALUES (
        ${randomUUID()},
        (SELECT id FROM "User" WHERE id = ${actorIdParam} LIMIT 1),
        ${params.actionType},
        ${params.targetResource},
        ${params.resourceId || null},
        ${details},
        ${params.ipAddress && /^[0-9a-f.:]+$/i.test(params.ipAddress) ? params.ipAddress : null},
        ${params.userAgent?.slice(0, 500) || null},
        ${params.actorRole || 'ANONYMOUS'}
      )
      RETURNING "currentHash";
    `;

    return { success: true, hash: inserted[0]?.currentHash || undefined };
  } catch (error) {
    console.error(
      'AuditLog insertion failure:',
      error instanceof Error ? error.name : 'unknown error'
    );
    return { success: false, error: 'Failed to insert audit log' };
  }
}

