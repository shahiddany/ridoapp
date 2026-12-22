import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getClientIp } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const { id } = await Promise.resolve(context.params);
  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  if (!isValidUuid(id)) {
    return jsonError('Invalid agent UUID format.', 400);
  }

  if (session.role === 'AGENT' && session.id !== id) {
    return jsonError('Forbidden: Agents can only view their own permissions.', 403);
  }

  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT id, username, full_name, role, permissions, ui_permissions, is_active
      FROM platform_staff
      WHERE id = ${id}::uuid
      LIMIT 1;
    `;
    if (rows.length === 0) {
      return jsonError('Agent not found.', 404);
    }

    return NextResponse.json({ success: true, agent: rows[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch agent permissions.');
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const { id } = await Promise.resolve(context.params);
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;
  const { session } = auth;

  if (!isValidUuid(id)) {
    return jsonError('Invalid agent UUID format.', 400);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { permissions, uiPermissions, isActive } = body as Record<string, unknown>;
    const sql = getNeonSqlClient();

    const updated = await sql`
      UPDATE platform_staff
      SET
        permissions = COALESCE(${permissions !== undefined ? JSON.stringify(permissions) : null}::jsonb, permissions),
        ui_permissions = COALESCE(${uiPermissions !== undefined ? JSON.stringify(uiPermissions) : null}::jsonb, ui_permissions),
        is_active = COALESCE(${typeof isActive === 'boolean' ? isActive : null}, is_active),
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING id, username, full_name, role, permissions, ui_permissions, is_active, updated_at;
    `;

    if (updated.length === 0) {
      return jsonError('Agent not found.', 404);
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'AGENT_PERMISSIONS_UPDATED',
      targetResource: 'PLATFORM_STAFF',
      resourceId: id,
      ipAddress: getClientIp(req),
      stateDelta: { permissions: updated[0].permissions, uiPermissions: updated[0].ui_permissions },
    }).catch(() => {});

    return NextResponse.json({ success: true, agent: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update agent permissions.');
  }
}
