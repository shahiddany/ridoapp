import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { logAuditEvent } from '@/lib/auditLogServer';
import { syncConfirmedBookingToPartnerLedger } from '@/lib/partnerLedgerSync';
import {
  buildBookingStatusNotificationCopy,
  resolveCustomerBookingTabUrl,
  resolvePartnerBookingTabUrl,
} from '@/lib/bookingNotificationHelper';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parseEnum,
  VALID_BOOKING_STATUSES,
  canTransitionBookingStatus,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function maskBookingPii(row: any, sessionUserId: string, isStaff: boolean) {
  const isProvider = row.lister_id === sessionUserId || row.driver_id === sessionUserId;
  const isUnlocked =
    isStaff ||
    isProvider ||
    ['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(String(row.booking_status || '').toUpperCase());

  if (isUnlocked) return row;

  const cloned = { ...row };
  if (cloned.metadata && typeof cloned.metadata === 'object') {
    const meta = { ...cloned.metadata };
    if (meta.driverCnic) meta.driverCnic = '****-*******-*';
    if (meta.driverLicense) meta.driverLicense = '****';
    cloned.metadata = meta;
  }
  return cloned;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const { id } = await Promise.resolve(context.params);
  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  if (!isValidUuid(id)) {
    return jsonError('Invalid booking UUID format.', 400);
  }

  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT b.*,
             COALESCE(b.customer_name, cu.full_name) as customer_name,
             COALESCE(b.customer_phone, cu.phone) as customer_phone,
             lu.full_name as lister_name, lu.phone as lister_phone
      FROM bookings b
      LEFT JOIN users cu ON cu.id = b.customer_id
      LEFT JOIN users lu ON lu.id = b.lister_id
      WHERE b.id = ${id}::uuid
      LIMIT 1;
    `;

    if (rows.length === 0) {
      return jsonError('Booking not found.', 404);
    }

    const b = rows[0];
    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const isParticipant = b.customer_id === session.id || b.lister_id === session.id || b.driver_id === session.id;
    if (!isStaff && !isParticipant) {
      return jsonError('Forbidden: You are not authorized to view this booking.', 403);
    }

    return NextResponse.json({ success: true, booking: maskBookingPii(b, session.id, isStaff) }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch booking.');
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const { id } = await Promise.resolve(context.params);
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  if (!isValidUuid(id)) {
    return jsonError('Invalid booking UUID format.', 400);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      bookingStatus,
      cancellationReason,
      assignedDriverName,
      assignedDriverPhone,
      assignedVehicleReg,
      driverResponseNote,
      paymentStatus,
    } = body as Record<string, unknown>;

    const nextStatus = bookingStatus ? parseEnum(bookingStatus, VALID_BOOKING_STATUSES) : null;
    if (bookingStatus !== undefined && !nextStatus) {
      return jsonError('Invalid bookingStatus.', 400);
    }

    const sql = getNeonSqlClient();
    const existingRows = await sql`
      SELECT b.id, b.booking_reference, b.listing_title, b.service_type,
             b.customer_id, b.lister_id, b.driver_id, b.booking_status,
             cu.role AS customer_role, cu.provider_subtype AS customer_subtype,
             lu.role AS lister_role, lu.provider_subtype AS lister_subtype
      FROM bookings b
      LEFT JOIN users cu ON cu.id = b.customer_id
      LEFT JOIN users lu ON lu.id = b.lister_id
      WHERE b.id = ${id}::uuid
      LIMIT 1;
    `;

    if (existingRows.length === 0) {
      return jsonError('Booking not found.', 404);
    }

    const b = existingRows[0];
    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const isCustomer = b.customer_id === session.id;
    const isProvider = b.lister_id === session.id || b.driver_id === session.id;

    if (!isStaff && !isCustomer && !isProvider) {
      return jsonError('Forbidden: You are not a participant of this booking.', 403);
    }

    if (
      nextStatus &&
      !canTransitionBookingStatus(session.role, b.booking_status, nextStatus, {
        isCustomer,
        isProvider,
        isStaff,
      })
    ) {
      return jsonError(
        `Forbidden: Role ${session.role} cannot transition booking from ${b.booking_status} to ${nextStatus}.`,
        403
      );
    }

    const canAssign = isStaff || isProvider;
    const updated = await sql`
      UPDATE bookings
      SET
        booking_status = COALESCE(${nextStatus}::booking_status_enum, booking_status),
        confirmed_at = CASE WHEN ${nextStatus} = 'CONFIRMED' AND confirmed_at IS NULL THEN NOW() ELSE confirmed_at END,
        cancellation_reason = COALESCE(${cancellationReason ? sanitizePlainText(cancellationReason, 500) : null}, cancellation_reason),
        assigned_driver_name = COALESCE(${canAssign && assignedDriverName ? sanitizePlainText(assignedDriverName, 100) : null}, assigned_driver_name),
        assigned_driver_phone = COALESCE(${canAssign && assignedDriverPhone ? sanitizePlainText(assignedDriverPhone, 20) : null}, assigned_driver_phone),
        assigned_vehicle_reg = COALESCE(${canAssign && assignedVehicleReg ? sanitizePlainText(assignedVehicleReg, 50) : null}, assigned_vehicle_reg),
        driver_response_note = COALESCE(${canAssign && driverResponseNote ? sanitizePlainText(driverResponseNote, 500) : null}, driver_response_note),
        payment_status = COALESCE(${isStaff && paymentStatus ? sanitizePlainText(paymentStatus, 30) : null}, payment_status),
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *;
    `;

    if (
      nextStatus &&
      ['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(String(nextStatus).toUpperCase())
    ) {
      await syncConfirmedBookingToPartnerLedger(sql, String(id)).catch(() => {});
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'BOOKING_UPDATED',
      targetResource: 'BOOKING',
      resourceId: id,
      stateDelta: { fromStatus: b.booking_status, toStatus: nextStatus },
    }).catch(() => {});

    if (nextStatus && nextStatus !== b.booking_status) {
      const recipients = [b.customer_id, b.lister_id, b.driver_id]
        .filter((userId): userId is string => Boolean(userId) && userId !== session.id);
      const copy = buildBookingStatusNotificationCopy({
        nextStatus,
        bookingRef: b.booking_reference,
        listingTitle: b.listing_title,
        serviceType: b.service_type,
        actorName: session.name,
        cancellationReason: cancellationReason ? sanitizePlainText(cancellationReason, 250) : null,
        driverResponseNote: driverResponseNote ? sanitizePlainText(driverResponseNote, 250) : null,
      });

      for (const userId of Array.from(new Set(recipients))) {
        const linkUrl =
          userId === b.customer_id
            ? String(b.customer_role || 'CUSTOMER').toUpperCase() === 'CUSTOMER'
              ? resolveCustomerBookingTabUrl(b.service_type)
              : resolvePartnerBookingTabUrl(b.customer_role, b.customer_subtype, b.service_type)
            : userId === b.driver_id
              ? '/driver?tab=requests'
              : resolvePartnerBookingTabUrl(b.lister_role, b.lister_subtype, b.service_type);

        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${userId}::uuid,
            ${copy.notifType},
            ${copy.title},
            ${copy.message},
            ${linkUrl},
            FALSE
          );
        `.catch((err: unknown) => {
          console.error('Failed to create booking/[id] status notification:', err);
        });
      }

      if (String(nextStatus).toUpperCase() === 'CONFIRMED' && b.booking_reference) {
        await sql`
          UPDATE chat_conversations
          SET booking_status = 'Confirmed', updated_at = NOW()
          WHERE booking_ref = ${b.booking_reference};
        `.catch(() => {});
      }
    }

    return NextResponse.json({ success: true, booking: maskBookingPii(updated[0], session.id, isStaff) }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update booking.');
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const { id } = await Promise.resolve(context.params);
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  if (!isValidUuid(id)) {
    return jsonError('Invalid booking UUID format.', 400);
  }

  try {
    const sql = getNeonSqlClient();
    const isSuperAdmin = session.role === 'SUPER_ADMIN';

    const existing = await sql`
      SELECT id, booking_reference, listing_title, service_type, customer_id, lister_id, driver_id, booking_status
      FROM bookings
      WHERE id = ${id}::uuid
      LIMIT 1;
    `;
    if (existing.length === 0) {
      return jsonError('Booking not found.', 404);
    }

    const b = existing[0];
    if (isSuperAdmin) {
      await sql`DELETE FROM bookings WHERE id = ${id}::uuid;`;
      return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
    }

    if (b.customer_id !== session.id) {
      return jsonError('Forbidden: Only the booking customer can cancel this booking.', 403);
    }

    if (!['PENDING', 'CONFIRMED'].includes(String(b.booking_status).toUpperCase())) {
      return jsonError('Only PENDING or CONFIRMED bookings can be cancelled.', 400);
    }

    const cancelled = await sql`
      UPDATE bookings
      SET booking_status = 'CANCELLED'::booking_status_enum, updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *;
    `;

    const cancelCopy = buildBookingStatusNotificationCopy({
      nextStatus: 'CANCELLED',
      bookingRef: b.booking_reference,
      listingTitle: b.listing_title,
      serviceType: b.service_type,
      actorName: session.name,
    });
    const partnerTargets = [b.lister_id, b.driver_id].filter(
      (uid): uid is string => Boolean(uid) && uid !== session.id
    );
    for (const uid of Array.from(new Set(partnerTargets))) {
      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${uid}::uuid,
          ${cancelCopy.notifType},
          ${cancelCopy.title},
          ${cancelCopy.message},
          ${uid === b.driver_id ? '/driver?tab=requests' : resolvePartnerBookingTabUrl(null, null, b.service_type)},
          FALSE
        );
      `.catch(() => {});
    }

    return NextResponse.json({ success: true, booking: cancelled[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to cancel or delete booking.');
  }
}
