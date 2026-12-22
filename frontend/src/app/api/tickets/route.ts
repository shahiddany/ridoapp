import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { logAuditEvent } from '@/lib/auditLogServer';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  isValidUuid,
  hasStaffPermission,
  sanitizePlainText,
  sanitizeSafeUrl,
  parseEnum,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
const VALID_CUSTOMER_STATUSES = ['OPEN', 'INVESTIGATING', 'CONTACTED_CUSTOMER', 'AWAITING_PARTNER', 'ESCALATED', 'RESOLVED', 'CLOSED'] as const;
const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

function resolveUserTicketLink(roleRaw: string | null | undefined, subtypeRaw?: string | null): string {
  const r = String(roleRaw || 'CUSTOMER').toUpperCase();
  const sub = String(subtypeRaw || '').toUpperCase();
  if (r === 'LISTER') return '/lister?tab=settings';
  if (r === 'DRIVER') return '/driver?tab=settings';
  if (r === 'PROVIDER') {
    if (sub === 'CITY_TO_CITY') return '/intercity?tab=settings';
    return '/provider?tab=settings';
  }
  return '/customer?tab=complaints';
}

/**
 * GET /api/tickets - List user's tickets (or all tickets for staff), or fetch single ticket + messages
 */
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const { searchParams } = new URL(req.url);
    const ticketId = searchParams.get('ticketId');
    const sql = getNeonSqlClient();
    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';

    await sql`
      ALTER TABLE support_tickets
      ADD COLUMN IF NOT EXISTS assigned_agent_name TEXT,
      ADD COLUMN IF NOT EXISTS customer_status TEXT,
      ADD COLUMN IF NOT EXISTS close_reason TEXT,
      ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS closed_by_name TEXT;
    `.catch(() => {});

    const inspectUserId = searchParams.get('inspectUserId');
    if (inspectUserId) {
      if (!isStaff) {
        return jsonError('Forbidden: Staff only.', 403);
      }
      if (!isValidUuid(inspectUserId)) {
        return jsonError('Invalid inspectUserId UUID format.', 400);
      }
      const permitted = await hasStaffPermission(sql, session, [
        'booking.view',
        'customer.view',
        'customer.search',
        'reports.view_dashboard',
        'complaint.view',
        'complaint.respond',
        'complaint.resolve',
      ]);
      if (!permitted) {
        return jsonError('Forbidden: Staff account lacks ticket inspection permission.', 403);
      }

      // Silent read-only inspection: zero notifications or alerts sent to the customer/partner
      const userRows = await sql`
        SELECT
          u.id, u.full_name, u.business_name, u.phone, u.phone_verified, u.email,
          u.role, u.provider_subtype, u.city, u.country_code, u.kyc_status,
          u.showroom_address, u.is_blocked, u.is_deactivated,
          u.assigned_agent_id, u.assigned_agent_name, u.created_at,
          s.status AS subscription_status, s.plan_name AS subscription_plan_name,
          s.expires_at AS subscription_expires_at, s.amount_paid_pkr AS subscription_amount_pkr
        FROM users u
        LEFT JOIN LATERAL (
          SELECT
            CASE
              WHEN status = 'ACTIVE' AND expires_at IS NOT NULL AND expires_at <= NOW() THEN 'EXPIRED'
              ELSE status::text
            END AS status,
            plan_name, expires_at, amount_paid_pkr
          FROM user_subscriptions
          WHERE user_id = u.id
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())) DESC, (status = 'ACTIVE') DESC, expires_at DESC NULLS LAST, created_at DESC
          LIMIT 1
        ) s ON true
        WHERE u.id = ${inspectUserId}::uuid
        LIMIT 1;
      `;
      if (userRows.length === 0) {
        return jsonError('User account not found.', 404);
      }
      const targetUser = userRows[0];
      const uPhone = String(targetUser.phone || '');

      const [bookings, leads, chats, pastTickets, listingCounts] = await Promise.all([
        sql`
          SELECT id, booking_reference, service_type, pickup_location, dropoff_location, total_amount_pkr, booking_status, created_at
          FROM bookings
          WHERE customer_id = ${inspectUserId}::uuid OR lister_id = ${inspectUserId}::uuid OR (${uPhone} <> '' AND customer_phone = ${uPhone})
          ORDER BY created_at DESC LIMIT 25;
        `.catch(() => []),
        sql`
          SELECT id, listing_title, category, provider_name, customer_name, customer_phone, action_type, city, status, created_at
          FROM leads
          WHERE customer_id = ${inspectUserId}::uuid OR provider_id = ${inspectUserId}::uuid OR (${uPhone} <> '' AND customer_phone = ${uPhone})
          ORDER BY created_at DESC LIMIT 25;
        `.catch(() => []),
        sql`
          SELECT id, about AS listing_title, booking_ref, booking_status, last_message_text AS last_message, updated_at
          FROM chat_conversations
          WHERE ${inspectUserId} = ANY(participant_ids)
          ORDER BY updated_at DESC LIMIT 15;
        `.catch(() => []),
        sql`
          SELECT id, ticket_ref, subject, category, status, customer_status, close_reason, resolution_notes, created_at
          FROM support_tickets
          WHERE user_id = ${inspectUserId}::uuid OR (${uPhone} <> '' AND reporter_phone = ${uPhone})
          ORDER BY created_at DESC LIMIT 25;
        `.catch(() => []),
        sql`
          SELECT
            (SELECT COUNT(*)::int FROM vehicle_listings WHERE owner_id = ${inspectUserId}::uuid) AS cars,
            (SELECT COUNT(*)::int FROM intercity_trips WHERE provider_id = ${inspectUserId}::uuid) AS intercity,
            (SELECT COUNT(*)::int FROM shuttle_routes WHERE provider_id = ${inspectUserId}::uuid) AS shuttles,
            (SELECT COUNT(*)::int FROM mover_listings WHERE provider_id = ${inspectUserId}::uuid) AS movers,
            (SELECT COUNT(*)::int FROM chauffeur_profiles WHERE user_id = ${inspectUserId}::uuid) AS drivers;
        `.catch(() => []),
      ]);

      return NextResponse.json(
        {
          success: true,
          silent: true,
          user: targetUser,
          counts: listingCounts[0] || { cars: 0, intercity: 0, shuttles: 0, movers: 0, drivers: 0 },
          activity: { bookings, leads, chats, tickets: pastTickets },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (ticketId) {
      if (!isValidUuid(ticketId)) {
        return jsonError('Invalid ticketId UUID format.', 400);
      }

      const ticketRows = isStaff
        ? await sql`
            SELECT
              st.*,
              u.full_name AS user_name,
              u.business_name AS user_business_name,
              u.phone AS user_phone,
              u.phone_verified AS user_phone_verified,
              u.email AS user_email,
              u.city AS user_city,
              u.kyc_status AS user_kyc_status,
              u.created_at AS user_registered_at,
              u.role AS user_role,
              u.provider_subtype AS user_provider_subtype
            FROM support_tickets st
            LEFT JOIN users u ON u.id = st.user_id
            WHERE st.id = ${ticketId}::uuid
            LIMIT 1;
          `
        : await sql`
            SELECT * FROM support_tickets
            WHERE id = ${ticketId}::uuid
            LIMIT 1;
          `;
      if (ticketRows.length === 0) {
        return jsonError('Support ticket not found.', 404);
      }
      const ticket = ticketRows[0];
      if (!isStaff && ticket.user_id !== session.id) {
        return jsonError('Forbidden: You can only view your own support tickets.', 403);
      }

      const messages = isStaff
        ? await sql`
            SELECT * FROM support_ticket_messages
            WHERE ticket_id = ${ticketId}::uuid
            ORDER BY created_at ASC;
          `
        : await sql`
            SELECT id, ticket_id, sender_id, sender_role, sender_name, message, created_at
            FROM support_ticket_messages
            WHERE ticket_id = ${ticketId}::uuid AND is_internal_note = false
            ORDER BY created_at ASC;
          `;

      return NextResponse.json({ success: true, ticket, messages }, { headers: NO_STORE_HEADERS });
    }

    const tickets = isStaff
      ? await sql`
          SELECT
            st.*,
            u.full_name AS user_name,
            u.business_name AS user_business_name,
            u.phone AS user_phone,
            u.phone_verified AS user_phone_verified,
            u.email AS user_email,
            u.city AS user_city,
            u.kyc_status AS user_kyc_status,
            u.created_at AS user_registered_at,
            u.role AS user_role,
            u.provider_subtype AS user_provider_subtype
          FROM support_tickets st
          LEFT JOIN users u ON u.id = st.user_id
          ORDER BY st.created_at DESC
          LIMIT 200;
        `
      : await sql`
          SELECT * FROM support_tickets
          WHERE user_id = ${session.id}::uuid
          ORDER BY created_at DESC
          LIMIT 50;
        `;

    return NextResponse.json({ success: true, tickets, count: tickets.length }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch support tickets.');
  }
}

/**
 * POST /api/tickets - Create a support ticket or booking dispute (/report, /customer, /lister, /driver, /provider, /intercity)
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`tickets:${clientIp}`, 15, 15 * 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec, 'Too many ticket submissions. Please try again later.');
  }

  try {
    const session = await getSessionFromRequest(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      targetUserId,
      reporterName,
      reporterPhone,
      reporterEmail,
      bookingId,
      bookingRef,
      listingId,
      category = 'GENERAL',
      subject,
      description,
      message,
      attachmentUrl,
      contactPreference = 'WHATSAPP',
      priority = 'MEDIUM',
      assignedAgentId,
      assignedAgentName,
      customerStatus = 'OPEN',
    } = body as Record<string, unknown>;

    const cleanSubject = sanitizePlainText(subject, 200);
    const cleanDesc = sanitizePlainText(description ?? message, 4000);
    if (cleanSubject.length < 3 || cleanDesc.length < 5) {
      return jsonError('subject and description are required.', 400);
    }

    if (bookingId && !isValidUuid(bookingId)) {
      return jsonError('Invalid bookingId UUID.', 400);
    }

    const cleanPriority = parseEnum(priority || 'MEDIUM', VALID_PRIORITIES);
    if (!cleanPriority) {
      return jsonError('Invalid priority.', 400);
    }

    const hasAttachment = attachmentUrl !== undefined && attachmentUrl !== null && String(attachmentUrl).trim() !== '';
    let cleanAttachmentUrl: string | null = null;
    if (hasAttachment) {
      cleanAttachmentUrl = sanitizeSafeUrl(attachmentUrl, 1000);
      if (!cleanAttachmentUrl) {
        return jsonError('Invalid attachmentUrl. Only https:// or relative / paths are allowed.', 400);
      }
    }

    const isStaffCreator = session?.role === 'SUPER_ADMIN' || session?.role === 'AGENT';
    const validTargetUuid =
      isStaffCreator && targetUserId && isValidUuid(targetUserId)
        ? String(targetUserId)
        : session?.id && isValidUuid(session.id)
        ? session.id
        : null;
    const validAssignedAgentUuid =
      isStaffCreator && assignedAgentId && isValidUuid(assignedAgentId) ? String(assignedAgentId) : null;
    const cleanAssignedAgentName =
      isStaffCreator && assignedAgentName ? sanitizePlainText(assignedAgentName, 120) : null;
    const cleanCustStatus =
      parseEnum(customerStatus || 'OPEN', VALID_CUSTOMER_STATUSES) || 'OPEN';
    const ticketRef = `TKT-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const sql = getNeonSqlClient();
    await sql`
      ALTER TABLE support_tickets
      ADD COLUMN IF NOT EXISTS assigned_agent_name TEXT,
      ADD COLUMN IF NOT EXISTS customer_status TEXT,
      ADD COLUMN IF NOT EXISTS close_reason TEXT,
      ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS closed_by_name TEXT;
    `.catch(() => {});

    // Always auto-attach registered phone, email, name & role from Neon DB users table when user is authenticated
    let dbUserRow: any = null;
    if (validTargetUuid) {
      const uRows = await sql`
        SELECT full_name, business_name, phone, email, role, provider_subtype
        FROM users
        WHERE id = ${validTargetUuid}::uuid
        LIMIT 1;
      `.catch(() => []);
      dbUserRow = uRows[0] || null;
    }

    const finalReporterName =
      dbUserRow?.business_name ||
      dbUserRow?.full_name ||
      sanitizePlainText(reporterName, 150) ||
      session?.name ||
      'Guest Reporter';
    const finalReporterPhone =
      dbUserRow?.phone || session?.phone || sanitizePlainText(reporterPhone, 30) || null;
    const finalReporterEmail =
      dbUserRow?.email ||
      session?.email ||
      (reporterEmail ? sanitizePlainText(reporterEmail, 150).toLowerCase() : null);

    const inserted = await sql`
      INSERT INTO support_tickets (
        ticket_ref, user_id, reporter_name, reporter_phone, reporter_email,
        booking_id, booking_ref, listing_id, category, subject, description,
        attachment_url, contact_preference, priority, status,
        assigned_agent_id, assigned_agent_name, customer_status
      ) VALUES (
        ${ticketRef},
        ${validTargetUuid}::uuid,
        ${finalReporterName},
        ${finalReporterPhone},
        ${finalReporterEmail},
        ${isValidUuid(bookingId) ? bookingId : null}::uuid,
        ${bookingRef ? sanitizePlainText(bookingRef, 50) : null},
        ${listingId ? sanitizePlainText(listingId, 100) : null},
        ${sanitizePlainText(category, 60) || 'GENERAL'},
        ${cleanSubject},
        ${cleanDesc},
        ${cleanAttachmentUrl},
        ${sanitizePlainText(contactPreference, 40) || 'WHATSAPP'},
        ${cleanPriority},
        'OPEN',
        ${validAssignedAgentUuid}::uuid,
        ${cleanAssignedAgentName},
        ${cleanCustStatus}
      )
      RETURNING *;
    `;

    const ticket = inserted[0];

    await sql`
      INSERT INTO support_ticket_messages (
        ticket_id, sender_id, sender_role, sender_name, message, is_internal_note
      ) VALUES (
        ${ticket.id}::uuid,
        ${(session?.id && isValidUuid(session.id) ? session.id : validTargetUuid)}::uuid,
        ${session?.role || 'CUSTOMER'},
        ${session?.name || finalReporterName || 'Customer'},
        ${cleanDesc},
        false
      );
    `.catch(() => {});

    if (validTargetUuid) {
      const targetTicketLink = resolveUserTicketLink(
        dbUserRow?.role || session?.role,
        dbUserRow?.provider_subtype
      );

      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${validTargetUuid}::uuid,
          'SYSTEM',
          ${`Support Ticket Logged (${ticketRef})`},
          ${`${cleanSubject}: ${cleanDesc}${cleanAssignedAgentName ? ` · Assigned to Agent ${cleanAssignedAgentName}` : ''}`},
          ${targetTicketLink},
          FALSE
        );
      `.catch(() => {});
    }

    // Notify Super Admins AND active Agents permitted to handle complaints
    const staffRecipients = await sql`
      SELECT id, role FROM users
      WHERE deleted_at IS NULL
        AND (
          role = 'SUPER_ADMIN'
          OR role = 'AGENT'
        )
      LIMIT 40;
    `.catch(() => []);

    for (const stRow of staffRecipients) {
      if (stRow?.id && String(stRow.id) !== String(validTargetUuid)) {
        const isAgent = String(stRow.role).toUpperCase() === 'AGENT';
        // If ticket was specifically assigned to one agent on creation, notify Super Admins + that specific Agent
        if (isAgent && validAssignedAgentUuid && String(stRow.id) !== String(validAssignedAgentUuid)) {
          continue;
        }
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${stRow.id}::uuid,
            'SYSTEM',
            ${`New Support Ticket (${ticketRef})`},
            ${`${finalReporterName} (${dbUserRow?.role || 'USER'}): ${cleanSubject}`},
            ${isAgent ? '/agent?tab=complaints' : '/admin?tab=tickets'},
            FALSE
          );
        `.catch(() => {});
      }
    }

    return NextResponse.json({ success: true, ticket }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to create support ticket.');
  }
}

/**
 * PATCH /api/tickets - Add reply message or update ticket status/assignment/resolution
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

    const {
      id,
      status,
      customerStatus,
      priority,
      assignedAgentId,
      assignedAgentName,
      resolutionNotes: rawResolutionNotes,
      resolutionNote,
      closeReason,
      message,
      isInternalNote,
    } = body as Record<string, unknown>;
    const resolutionNotes = rawResolutionNotes ?? resolutionNote;

    if (!isValidUuid(id)) {
      return jsonError('Valid ticket UUID is required.', 400);
    }

    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const sql = getNeonSqlClient();

    const ticketRows = await sql`
      SELECT id, user_id, ticket_ref, subject, reporter_name, status, assigned_agent_id
      FROM support_tickets
      WHERE id = ${id}::uuid
      LIMIT 1;
    `;
    if (ticketRows.length === 0) {
      return jsonError('Support ticket not found.', 404);
    }

    const ticket = ticketRows[0];
    if (!isStaff && ticket.user_id !== session.id) {
      return jsonError('Forbidden: You are not authorized to update this ticket.', 403);
    }

    if (
      (status !== undefined ||
        priority !== undefined ||
        assignedAgentId !== undefined ||
        resolutionNotes !== undefined ||
        closeReason !== undefined) &&
      !isStaff
    ) {
      return jsonError('Forbidden: Only staff can change ticket status or assignment.', 403);
    }

    let cleanStatus: string | null = null;
    if (status !== undefined) {
      cleanStatus = parseEnum(status, VALID_TICKET_STATUSES);
      if (!cleanStatus) return jsonError('Invalid ticket status.', 400);
    }

    let cleanCustomerStatus: string | null = null;
    if (customerStatus !== undefined) {
      cleanCustomerStatus = parseEnum(customerStatus, VALID_CUSTOMER_STATUSES);
      if (!cleanCustomerStatus) return jsonError('Invalid customerStatus.', 400);
      if (!cleanStatus) {
        if (cleanCustomerStatus === 'RESOLVED' || cleanCustomerStatus === 'CLOSED') {
          cleanStatus = cleanCustomerStatus;
        } else if (cleanCustomerStatus === 'OPEN') {
          cleanStatus = 'OPEN';
        } else {
          cleanStatus = 'IN_PROGRESS';
        }
      }
    }

    let cleanPriority: string | null = null;
    if (priority !== undefined) {
      cleanPriority = parseEnum(priority, VALID_PRIORITIES);
      if (!cleanPriority) return jsonError('Invalid ticket priority.', 400);
    }

    if (assignedAgentId && !isValidUuid(assignedAgentId)) {
      return jsonError('Invalid assignedAgentId UUID.', 400);
    }

    let targetUserMeta: any = null;
    if (ticket.user_id) {
      const targetUserRows = await sql`
        SELECT role, provider_subtype FROM users WHERE id = ${ticket.user_id}::uuid LIMIT 1;
      `.catch(() => []);
      targetUserMeta = targetUserRows[0] || null;
    }
    const targetTicketLink = resolveUserTicketLink(
      targetUserMeta?.role,
      targetUserMeta?.provider_subtype
    );

    const isClosingTicket = cleanStatus === 'CLOSED' || cleanCustomerStatus === 'CLOSED';
    const cleanCloseReason =
      closeReason !== undefined && closeReason !== null ? sanitizePlainText(closeReason, 1000) : null;

    if (isClosingTicket) {
      const effectiveCloseReason =
        cleanCloseReason ||
        (resolutionNotes !== undefined ? sanitizePlainText(resolutionNotes, 1000) : '');
      if (!effectiveCloseReason || effectiveCloseReason.length < 3) {
        return jsonError('A close reason is required before closing a ticket.', 400);
      }
    }

    if (
      isStaff &&
      (cleanStatus ||
        cleanCustomerStatus ||
        resolutionNotes !== undefined ||
        closeReason !== undefined ||
        assignedAgentId !== undefined ||
        assignedAgentName !== undefined)
    ) {
      const permitted = await hasStaffPermission(sql, session, [
        'booking.view',
        'customer.view',
        'reports.view_dashboard',
        'complaint.view',
        'complaint.respond',
        'complaint.resolve',
      ]);
      if (!permitted) {
        return jsonError('Forbidden: Staff account lacks ticket moderation permission.', 403);
      }

      await sql`
        ALTER TABLE support_tickets
        ADD COLUMN IF NOT EXISTS assigned_agent_name TEXT,
        ADD COLUMN IF NOT EXISTS customer_status TEXT,
        ADD COLUMN IF NOT EXISTS close_reason TEXT,
        ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS closed_by_name TEXT;
      `.catch(() => {});

      const cleanRemarks = resolutionNotes !== undefined ? sanitizePlainText(resolutionNotes, 2000) : null;
      const cleanAgentName = assignedAgentName !== undefined ? sanitizePlainText(assignedAgentName, 120) : null;
      const persistedCloseReason = isClosingTicket
        ? cleanCloseReason || cleanRemarks
        : cleanCloseReason;

      await sql`
        UPDATE support_tickets
        SET
          status = COALESCE(${cleanStatus}, status),
          customer_status = COALESCE(${cleanCustomerStatus || cleanStatus}, customer_status),
          priority = COALESCE(${cleanPriority}, priority),
          assigned_agent_id = COALESCE(${isValidUuid(assignedAgentId) ? assignedAgentId : null}::uuid, assigned_agent_id),
          assigned_agent_name = COALESCE(${cleanAgentName}, assigned_agent_name),
          resolution_notes = COALESCE(${cleanRemarks}, resolution_notes),
          close_reason = COALESCE(${persistedCloseReason}, close_reason),
          closed_at = CASE WHEN ${isClosingTicket} THEN NOW() ELSE closed_at END,
          closed_by_name = CASE WHEN ${isClosingTicket} THEN ${session.name} ELSE closed_by_name END,
          updated_at = NOW()
        WHERE id = ${id}::uuid;
      `;

      // Notify assigned Agent when Super Admin assigns a ticket to them
      if (isValidUuid(assignedAgentId) && String(assignedAgentId) !== String(session.id)) {
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${assignedAgentId}::uuid,
            'SYSTEM',
            ${`Support Issue Assigned (${ticket.ticket_ref})`},
            ${`Ticket "${ticket.subject || ticket.ticket_ref}" has been assigned to your desk.`},
            '/agent?tab=complaints',
            FALSE
          );
        `.catch(() => {});
      }

      if (ticket.user_id && (cleanStatus || cleanCustomerStatus || cleanRemarks || persistedCloseReason || cleanAgentName)) {
        const displayStatus = (cleanCustomerStatus || cleanStatus || 'IN REVIEW').replace(/_/g, ' ');
        const isSolved = cleanStatus === 'RESOLVED' || cleanCustomerStatus === 'RESOLVED';
        const notifTitle = isClosingTicket
          ? `Ticket Closed (${ticket.ticket_ref})`
          : isSolved
          ? `Issue Resolved (${ticket.ticket_ref})`
          : cleanAgentName && !cleanStatus && !cleanCustomerStatus
          ? `Agent Assigned (${ticket.ticket_ref})`
          : `Support Update (${ticket.ticket_ref}): ${displayStatus}`;
        const notifMsg = isClosingTicket
          ? `Ticket closed by ${session.name} — Close Reason: ${persistedCloseReason}`
          : cleanRemarks
          ? `${isSolved ? 'Resolved' : `Status: ${displayStatus}`} by ${session.name} — Remarks: ${cleanRemarks}`
          : cleanAgentName && !cleanStatus && !cleanCustomerStatus
          ? `Officer ${cleanAgentName} has been assigned to follow up on your support ticket (${ticket.ticket_ref}).`
          : `Your support issue (${ticket.ticket_ref}) status was updated to ${displayStatus} by ${session.name}.`;
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${ticket.user_id}::uuid,
            'SYSTEM',
            ${notifTitle},
            ${notifMsg},
            ${targetTicketLink},
            FALSE
          );
        `.catch(() => {});
      }
    }

    let createdMessage = null;
    if (typeof message === 'string' && message.trim()) {
      const cleanMsg = sanitizePlainText(message, 4000);
      const internalFlag = isStaff && Boolean(isInternalNote);
      const msgRows = await sql`
        INSERT INTO support_ticket_messages (
          ticket_id, sender_id, sender_role, sender_name, message, is_internal_note
        ) VALUES (
          ${id}::uuid,
          ${session.id}::uuid,
          ${session.role},
          ${session.name},
          ${cleanMsg},
          ${internalFlag}
        )
        RETURNING *;
      `;
      createdMessage = msgRows[0];
      await sql`
        UPDATE support_tickets
        SET
          updated_at = NOW(),
          customer_status = CASE
            WHEN ${isStaff && !internalFlag} AND COALESCE(customer_status, 'OPEN') = 'OPEN' THEN 'CONTACTED_CUSTOMER'
            ELSE customer_status
          END,
          status = CASE
            WHEN ${isStaff && !internalFlag} AND status = 'OPEN' THEN 'IN_PROGRESS'
            ELSE status
          END
        WHERE id = ${id}::uuid;
      `.catch(() => {});

      // Notify the user when staff sends a visible thread reply, OR notify Super Admin & assigned Agent when user replies!
      if (isStaff && !internalFlag && ticket.user_id) {
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${ticket.user_id}::uuid,
            'SYSTEM',
            ${`New Support Reply (${ticket.ticket_ref})`},
            ${`${session.name}: ${cleanMsg}`},
            ${targetTicketLink},
            FALSE
          );
        `.catch(() => {});
      } else if (!isStaff) {
        const staffNotifyRows = await sql`
          SELECT id, role FROM users
          WHERE deleted_at IS NULL
            AND (
              role = 'SUPER_ADMIN'
              OR (${ticket.assigned_agent_id !== null} AND id = ${ticket.assigned_agent_id}::uuid)
            )
          LIMIT 25;
        `.catch(() => []);
        for (const st of staffNotifyRows) {
          const isAgent = String(st.role).toUpperCase() === 'AGENT';
          await sql`
            INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
            VALUES (
              ${st.id}::uuid,
              'SYSTEM',
              ${`Ticket Reply (${ticket.ticket_ref})`},
              ${`${session.name}: ${cleanMsg}`},
              ${isAgent ? '/agent?tab=complaints' : '/admin?tab=tickets'},
              FALSE
            );
          `.catch(() => {});
        }
      }
    }

    const updatedTicket = await sql`
      SELECT
        st.*,
        u.full_name AS user_name,
        u.business_name AS user_business_name,
        u.phone AS user_phone,
        u.phone_verified AS user_phone_verified,
        u.email AS user_email,
        u.city AS user_city,
        u.kyc_status AS user_kyc_status,
        u.created_at AS user_registered_at,
        u.role AS user_role,
        u.provider_subtype AS user_provider_subtype
      FROM support_tickets st
      LEFT JOIN users u ON u.id = st.user_id
      WHERE st.id = ${id}::uuid
      LIMIT 1;
    `;

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'SUPPORT_TICKET_UPDATED',
      targetResource: 'SUPPORT_TICKET',
      resourceId: id,
      ipAddress: getClientIp(req),
      stateDelta: { status: cleanStatus, customerStatus: cleanCustomerStatus, hasReply: Boolean(createdMessage) },
    }).catch(() => {});

    return NextResponse.json(
      { success: true, ticket: updatedTicket[0], message: createdMessage },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to update support ticket.');
  }
}
