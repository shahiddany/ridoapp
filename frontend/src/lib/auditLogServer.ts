/**
 * GoRido Tamper-Evident Chained Cryptographic Audit Logging Engine
 * OWASP ASVS Level 2+ / NIST SP 800-63B Compliant
 *
 * Chains every audit log entry to the previous block via SHA-256 Merkle link:
 * current_hash = SHA-256(previous_hash || actor_id || action_type || created_at)
 *
 * Target table: `audit_logs` (immutable via `trg_prevent_audit_log_mutation` trigger).
 */

import { getNeonSqlClient } from './db';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';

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
 * Inserts a tamper-evident chained audit event into the Neon DB `audit_logs` table.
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

    const sql = getNeonSqlClient();
    const actorUuid =
      params.actorId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.actorId)
        ? params.actorId
        : null;
    const rawIp = params.ipAddress ? params.ipAddress.split(',')[0].trim() : '';
    const validIp = rawIp && isIP(rawIp) !== 0 ? rawIp : null;
    const actorRole = String(params.actorRole || 'ANONYMOUS').slice(0, 50);
    const actionType = String(params.actionType || 'UNKNOWN').slice(0, 100);
    const targetResource = String(params.targetResource || 'SYSTEM').slice(0, 100);
    const resourceId = params.resourceId ? String(params.resourceId).slice(0, 150) : null;
    const userAgent = params.userAgent ? params.userAgent.slice(0, 500) : null;
    const stateDeltaJson = params.stateDelta ? JSON.stringify(params.stateDelta) : null;

    const prevRows = await sql`
      SELECT current_hash
      FROM audit_logs
      ORDER BY id DESC
      LIMIT 1;
    `;
    const previousHash = String(prevRows[0]?.current_hash || 'GENESIS_BLOCK_00000000000000000000000000000000');
    const createdAtIso = new Date().toISOString();
    const currentHash = createHash('sha256')
      .update(`${previousHash}|${actorUuid || 'ANON'}|${actorRole}|${actionType}|${targetResource}|${resourceId || ''}|${createdAtIso}`)
      .digest('hex');

    const inserted = await sql`
      INSERT INTO audit_logs (
        actor_id,
        actor_role,
        action_type,
        target_resource,
        resource_id,
        ip_address,
        user_agent,
        state_delta,
        previous_hash,
        current_hash,
        created_at
      ) VALUES (
        (SELECT id FROM users WHERE id = ${actorUuid}::uuid LIMIT 1),
        ${actorRole},
        ${actionType},
        ${targetResource},
        ${resourceId},
        ${validIp}::inet,
        ${userAgent},
        ${stateDeltaJson}::jsonb,
        ${previousHash},
        ${currentHash},
        ${createdAtIso}::timestamptz
      )
      RETURNING current_hash;
    `;

    return { success: true, hash: String(inserted[0]?.current_hash || currentHash) };
  } catch (error) {
    console.error(
      'AuditLog insertion failure:',
      error instanceof Error ? error.message : 'unknown error'
    );
    return { success: false, error: 'Failed to insert audit log' };
  }
}

