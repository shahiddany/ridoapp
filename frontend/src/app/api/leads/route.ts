import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parseEnum,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

const VALID_ACTION_TYPES = ['WHATSAPP', 'CALL', 'IN_APP_CHAT', 'QUOTE', 'BOOKING'] as const;
const VALID_LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'CLOSED'] as const;

/**
 * GET /api/leads - Fetch customer inquiry leads for admin or provider
 */
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';

    const rows = isAdmin
      ? await sql`SELECT * FROM leads ORDER BY created_at DESC LIMIT 200;`
      : await sql`
          SELECT * FROM leads
          WHERE provider_id = ${session.id}::uuid OR customer_id = ${session.id}::uuid
          ORDER BY created_at DESC
          LIMIT 100;
        `;

    return NextResponse.json({ success: true, leads: rows, count: rows.length }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch leads.');
  }
}

/**
 * POST /api/leads - Record a Call / WhatsApp / Quote lead in Neon DB
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`leads:${clientIp}`, 30, 15 * 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  try {
    const session = await getSessionFromRequest(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      listingId,
      listingTitle,
      category,
      providerId,
      providerName,
      customerName,
      customerPhone,
      actionType,
      city,
      notes,
    } = body as Record<string, unknown>;

    if (providerId && !isValidUuid(providerId)) {
      return jsonError('Invalid providerId UUID format.', 400);
    }

    const cleanAction = parseEnum(actionType || 'WHATSAPP', VALID_ACTION_TYPES);
    if (!cleanAction) {
      return jsonError('Invalid actionType.', 400);
    }

    const sql = getNeonSqlClient();
    const validSessionUuid = session?.id && isValidUuid(session.id) ? session.id : null;
    const validProviderUuid = providerId && isValidUuid(providerId) ? providerId : null;

    const inserted = await sql`
      INSERT INTO leads (
        listing_id, listing_title, category, provider_id, provider_name,
        customer_id, customer_name, customer_phone, action_type, city, notes, status
      ) VALUES (
        ${listingId ? sanitizePlainText(listingId, 100) : null},
        ${sanitizePlainText(listingTitle, 200) || 'Listing Inquiry'},
        ${sanitizePlainText(category, 50) || 'car'},
        ${validProviderUuid}::uuid,
        ${sanitizePlainText(providerName, 150) || 'Rido Partner'},
        ${validSessionUuid}::uuid,
        ${sanitizePlainText(customerName, 100) || session?.name || 'Guest Visitor'},
        ${customerPhone ? sanitizePlainText(customerPhone, 30) : (session?.phone || null)},
        ${cleanAction},
        ${sanitizePlainText(city, 50) || session?.city || 'Karachi'},
        ${notes ? sanitizePlainText(notes, 1000) : null},
        'NEW'
      )
      RETURNING *;
    `;

    return NextResponse.json({ success: true, lead: inserted[0] }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to save lead.');
  }
}

/**
 * PATCH /api/leads - Update lead status, assignment, or follow-up notes
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { id, status, assignedAgentId, assignedAgentName, notes, followUpNotes } =
      body as Record<string, unknown>;

    if (!isValidUuid(id)) {
      return jsonError('Valid lead UUID is required.', 400);
    }

    let cleanStatus: string | null = null;
    if (status !== undefined) {
      cleanStatus = parseEnum(status, VALID_LEAD_STATUSES);
      if (!cleanStatus) return jsonError('Invalid lead status.', 400);
    }

    if (assignedAgentId && !isValidUuid(assignedAgentId)) {
      return jsonError('Invalid assignedAgentId UUID.', 400);
    }

    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const sql = getNeonSqlClient();

    const updated = await sql`
      UPDATE leads
      SET
        status = COALESCE(${cleanStatus}, status),
        assigned_agent_id = COALESCE(${isAdmin && isValidUuid(assignedAgentId) ? assignedAgentId : null}::uuid, assigned_agent_id),
        assigned_agent_name = COALESCE(${isAdmin && assignedAgentName ? sanitizePlainText(assignedAgentName, 100) : null}, assigned_agent_name),
        notes = COALESCE(${notes !== undefined ? sanitizePlainText(notes, 1000) : null}, notes),
        follow_up_notes = COALESCE(${Array.isArray(followUpNotes) ? JSON.stringify(followUpNotes.slice(0, 50)) : null}::jsonb, follow_up_notes),
        updated_at = NOW()
      WHERE id = ${id}::uuid
        AND (${isAdmin} OR provider_id = ${session.id}::uuid)
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Lead not found or unauthorized.', 404);
    }

    return NextResponse.json({ success: true, lead: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update lead.');
  }
}
