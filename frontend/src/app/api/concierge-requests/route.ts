import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  normalizePakistaniPhone,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const VALID_CONCIERGE_TYPES = [
  'WEDDING',
  'AIRPORT_PICKUP',
  'FAMILY_TRIP',
  'CUSTOM',
] as const;

export const VALID_CONCIERGE_STATUSES = [
  'NEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'FULFILLED',
  'CLOSED',
] as const;

export type ConciergeRequestType = (typeof VALID_CONCIERGE_TYPES)[number];
export type ConciergeRequestStatus = (typeof VALID_CONCIERGE_STATUSES)[number];

let schemaEnsured = false;

async function ensureConciergeRequestsSchema(sql: ReturnType<typeof getNeonSqlClient>) {
  if (schemaEnsured) return;
  await sql`
    CREATE TABLE IF NOT EXISTS concierge_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      request_type TEXT NOT NULL DEFAULT 'CUSTOM',
      service_category TEXT NOT NULL DEFAULT 'RENT_CAR',
      customer_user_id UUID NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Karachi',
      event_date TEXT NULL,
      event_time TEXT NULL,
      return_date TEXT NULL,
      vehicle_preference TEXT NULL,
      request_details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'NEW',
      assigned_agent_id UUID NULL,
      assigned_agent_name TEXT NULL,
      admin_notes TEXT NULL,
      agent_notes TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_concierge_requests_status_created
    ON concierge_requests (status, created_at DESC);
  `.catch(() => {});
  await sql`
    CREATE INDEX IF NOT EXISTS idx_concierge_requests_assigned_agent
    ON concierge_requests (assigned_agent_id, created_at DESC);
  `.catch(() => {});
  schemaEnsured = true;
}

function formatTypeLabel(t: string): string {
  switch (t) {
    case 'WEDDING':
      return 'Wedding Car Booking';
    case 'AIRPORT_PICKUP':
      return 'Airport Pickup / Drop';
    case 'FAMILY_TRIP':
      return 'Family Trip / Group Van';
    default:
      return 'Custom Vehicle Request';
  }
}

/**
 * GET /api/concierge-requests
 * - SUPER_ADMIN: all requests + active agents list for 1-click assignment
 * - AGENT: requests assigned to this agent
 * - Authenticated customer: their own submitted requests
 */
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    await ensureConciergeRequestsSchema(sql);

    const { searchParams } = new URL(req.url);
    const typeFilter = searchParams.get('type')?.trim().toUpperCase() || '';
    const statusFilter = searchParams.get('status')?.trim().toUpperCase() || '';

    let rows: any[] = [];
    let agents: any[] = [];

    if (session.role === 'SUPER_ADMIN') {
      const applyType = Boolean(typeFilter && typeFilter !== 'ALL');
      const applyStatus = Boolean(statusFilter && statusFilter !== 'ALL');
      rows = await sql`
        SELECT *
        FROM concierge_requests
        WHERE (${!applyType}::boolean OR request_type = ${typeFilter})
          AND (${!applyStatus}::boolean OR status = ${statusFilter})
        ORDER BY
          CASE status
            WHEN 'NEW' THEN 0
            WHEN 'ASSIGNED' THEN 1
            WHEN 'IN_PROGRESS' THEN 2
            WHEN 'FULFILLED' THEN 3
            ELSE 4
          END ASC,
          created_at DESC
        LIMIT 300;
      `;

      agents = await sql`
        SELECT id, full_name, email, phone, city
        FROM users
        WHERE role = 'AGENT'
          AND COALESCE(is_blocked, false) = false
          AND COALESCE(is_deactivated, false) = false
          AND deleted_at IS NULL
        ORDER BY full_name ASC;
      `.catch(() => []);
    } else if (session.role === 'AGENT') {
      const safeAgentId = isValidUuid(session.id) ? session.id : null;
      const applyType = Boolean(typeFilter && typeFilter !== 'ALL');
      const applyStatus = Boolean(statusFilter && statusFilter !== 'ALL');
      rows = safeAgentId
        ? await sql`
            SELECT *
            FROM concierge_requests
            WHERE assigned_agent_id = ${safeAgentId}::uuid
              AND (${!applyType}::boolean OR request_type = ${typeFilter})
              AND (${!applyStatus}::boolean OR status = ${statusFilter})
            ORDER BY
              CASE status
                WHEN 'ASSIGNED' THEN 0
                WHEN 'IN_PROGRESS' THEN 1
                WHEN 'NEW' THEN 2
                WHEN 'FULFILLED' THEN 3
                ELSE 4
              END ASC,
              updated_at DESC
            LIMIT 200;
          `
        : [];
    } else {
      const safeUserId = isValidUuid(session.id) ? session.id : null;
      rows = safeUserId
        ? await sql`
            SELECT *
            FROM concierge_requests
            WHERE customer_user_id = ${safeUserId}::uuid
            ORDER BY created_at DESC
            LIMIT 50;
          `
        : [];
    }

    const newCount = rows.filter((r) => r.status === 'NEW' || (session.role === 'AGENT' && r.status === 'ASSIGNED')).length;

    return NextResponse.json(
      {
        success: true,
        requests: rows,
        agents,
        newCount,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to load event & custom vehicle requests.');
  }
}

/**
 * POST /api/concierge-requests
 * Public & authenticated submission for Wedding, Airport pickup, Family trip, and Custom Request
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(req);
  const rl = checkRateLimit(`concierge_req:${ip}`, 15, 10 * 60_000);
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid request payload.', 400);
    }

    const session = await getSessionFromRequest(req);
    const rawType = String((body as any).requestType || 'CUSTOM').trim().toUpperCase();
    const requestType: ConciergeRequestType = (VALID_CONCIERGE_TYPES as readonly string[]).includes(rawType)
      ? (rawType as ConciergeRequestType)
      : 'CUSTOM';

    const serviceCategory =
      sanitizePlainText((body as any).serviceCategory, 40) || 'RENT_CAR';
    const customerName =
      sanitizePlainText((body as any).customerName, 100) ||
      (session?.name ? sanitizePlainText(session.name, 100) : '') ||
      'GoRido Customer';

    const rawPhone =
      sanitizePlainText((body as any).customerPhone, 30) ||
      (session?.phone ? sanitizePlainText(session.phone, 30) : '');
    const parsedPhone = normalizePakistaniPhone(rawPhone);
    const normalizedPhone = parsedPhone.isValid
      ? parsedPhone.local
      : rawPhone.replace(/[^\d+]/g, '');

    if (!normalizedPhone || normalizedPhone.replace(/\D/g, '').length < 9) {
      return jsonError('Please enter a valid mobile or WhatsApp number so our team can reach you.', 400);
    }

    const city = sanitizePlainText((body as any).city, 60) || 'Karachi';
    const eventDate = sanitizePlainText((body as any).eventDate, 40) || null;
    const eventTime = sanitizePlainText((body as any).eventTime, 30) || null;
    const returnDate = sanitizePlainText((body as any).returnDate, 40) || null;
    const vehiclePreference = sanitizePlainText((body as any).vehiclePreference, 140) || null;
    const requestDetails =
      sanitizePlainText((body as any).requestDetails, 1000) ||
      `${formatTypeLabel(requestType)} in ${city}${eventDate ? ` on ${eventDate}` : ''}${eventTime ? ` at ${eventTime}` : ''}`;

    const customerUserId = session?.id && isValidUuid(session.id) ? session.id : null;

    const sql = getNeonSqlClient();
    await ensureConciergeRequestsSchema(sql);

    const inserted = await sql`
      INSERT INTO concierge_requests (
        request_type,
        service_category,
        customer_user_id,
        customer_name,
        customer_phone,
        city,
        event_date,
        event_time,
        return_date,
        vehicle_preference,
        request_details,
        status
      ) VALUES (
        ${requestType},
        ${serviceCategory},
        ${customerUserId}::uuid,
        ${customerName},
        ${normalizedPhone},
        ${city},
        ${eventDate},
        ${eventTime},
        ${returnDate},
        ${vehiclePreference},
        ${requestDetails},
        'NEW'
      )
      RETURNING *;
    `;

    // Notify all active Super Admins immediately
    try {
      const admins = await sql`
        SELECT id FROM users
        WHERE role = 'SUPER_ADMIN'
          AND COALESCE(is_blocked, false) = false
        LIMIT 10;
      `;
      const title = `New ${formatTypeLabel(requestType)} (${city})`;
      const whenLabel = [eventDate, eventTime].filter(Boolean).join(' at ');
      const msg = `${customerName} (${normalizedPhone}) requested ${formatTypeLabel(requestType)} in ${city}${whenLabel ? ` for ${whenLabel}` : ''}.`;
      for (const adm of admins) {
        if (adm?.id) {
          await sql`
            INSERT INTO notifications (user_id, type, title, message, link_url)
            VALUES (
              ${adm.id}::uuid,
              'BOOKING',
              ${title},
              ${msg},
              '/admin?tab=event_requests'
            );
          `.catch(() => {});
        }
      }
    } catch {}

    return NextResponse.json(
      {
        success: true,
        request: inserted[0],
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to submit booking request.');
  }
}

/**
 * PATCH /api/concierge-requests
 * - SUPER_ADMIN: assign/unassign agent, update status, add adminNotes
 * - AGENT: update status & agentNotes on requests assigned to them
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  if (session.role !== 'SUPER_ADMIN' && session.role !== 'AGENT') {
    return jsonError('Forbidden.', 403);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid payload.', 400);
    }

    const id = String((body as any).id || '').trim();
    if (!isValidUuid(id)) {
      return jsonError('Valid request ID is required.', 400);
    }

    const sql = getNeonSqlClient();
    await ensureConciergeRequestsSchema(sql);

    const existingRows = await sql`
      SELECT * FROM concierge_requests WHERE id = ${id}::uuid LIMIT 1;
    `;
    if (existingRows.length === 0) {
      return jsonError('Request not found.', 404);
    }
    const existing = existingRows[0];

    if (session.role === 'AGENT' && existing.assigned_agent_id !== session.id) {
      return jsonError('You can only update event bookings assigned to your desk.', 403);
    }

    const rawStatus = (body as any).status ? String((body as any).status).trim().toUpperCase() : '';
    let nextStatus: ConciergeRequestStatus = (VALID_CONCIERGE_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as ConciergeRequestStatus)
      : (existing.status as ConciergeRequestStatus);

    let nextAgentId: string | null = existing.assigned_agent_id;
    let nextAgentName: string | null = existing.assigned_agent_name;
    let agentJustAssigned = false;

    if (session.role === 'SUPER_ADMIN' && 'assignedAgentId' in (body as any)) {
      const incomingAgentId = (body as any).assignedAgentId;
      if (!incomingAgentId) {
        nextAgentId = null;
        nextAgentName = null;
        if (nextStatus === 'ASSIGNED') nextStatus = 'NEW';
      } else if (isValidUuid(incomingAgentId)) {
        const agentRows = await sql`
          SELECT id, full_name, email FROM users
          WHERE id = ${incomingAgentId}::uuid AND role = 'AGENT'
          LIMIT 1;
        `;
        if (agentRows.length === 0) {
          return jsonError('Selected staff agent was not found.', 404);
        }
        nextAgentId = String(agentRows[0].id);
        nextAgentName = String(agentRows[0].full_name || agentRows[0].email || 'Assigned Agent');
        agentJustAssigned = nextAgentId !== existing.assigned_agent_id;
        if (nextStatus === 'NEW') {
          nextStatus = 'ASSIGNED';
        }
      }
    }

    const nextAdminNotes =
      session.role === 'SUPER_ADMIN' && (body as any).adminNotes !== undefined
        ? sanitizePlainText((body as any).adminNotes, 1000)
        : existing.admin_notes;

    const nextAgentNotes =
      (body as any).agentNotes !== undefined
        ? sanitizePlainText((body as any).agentNotes, 1000)
        : existing.agent_notes;

    const updated = await sql`
      UPDATE concierge_requests
      SET
        status = ${nextStatus},
        assigned_agent_id = ${nextAgentId}::uuid,
        assigned_agent_name = ${nextAgentName},
        admin_notes = ${nextAdminNotes},
        agent_notes = ${nextAgentNotes},
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *;
    `;

    // Notify assigned agent
    if (agentJustAssigned && nextAgentId) {
      const whenLabel = [existing.event_date, existing.event_time].filter(Boolean).join(' at ');
      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url)
        VALUES (
          ${nextAgentId}::uuid,
          'BOOKING',
          ${`Assigned: ${formatTypeLabel(existing.request_type)} in ${existing.city}`},
          ${`Super Admin assigned ${existing.customer_name} (${existing.customer_phone})${whenLabel ? ` for ${whenLabel}` : ''} to your desk.`},
          '/agent?tab=event_requests'
        );
      `.catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        request: updated[0],
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to update event request.');
  }
}

