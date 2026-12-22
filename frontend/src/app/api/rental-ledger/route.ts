import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getClientIp, checkRateLimit, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  hasStaffPermission,
  sanitizePlainText,
  parseEnum,
} from '@/lib/apiSecurity';
import {
  backfillConfirmedBookingsForPartner,
  ensureRentalLedgerSchema,
  normalizeLedgerCategory,
  sanitizeLedgerAttachment,
} from '@/lib/partnerLedgerSync';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_SOURCES = [
  'WALK_IN_DIRECT',
  'WHATSAPP_DIRECT',
  'PHONE_CALL',
  'SHOWROOM_LINK',
  'REPEAT_CLIENT',
  'MARKETPLACE',
] as const;
const VALID_PAYMENT_METHODS = [
  'CASH',
  'BANK_TRANSFER',
  'EASYPAISA',
  'JAZZCASH',
  'CARD',
  'ONLINE',
] as const;
const VALID_PAYMENT_STATUSES = ['PAID', 'PARTIAL', 'UNPAID'] as const;
const VALID_RENTAL_STATUSES = ['ACTIVE', 'RETURNED', 'OVERDUE', 'CANCELLED'] as const;

/**
 * GET /api/rental-ledger
 * Query params:
 * - partnerId (optional, Super Admin & permitted Agent)
 * - category (optional service_category filter)
 * - q (search customer name, phone, ID/CNIC, licence, vehicle/route, plate, pickup/drop, record_ref)
 * - incidentAt (ISO timestamp — Customer Finder exact date & time lookup)
 * - vehicleReg (registration plate / vehicle / route filter)
 * - month (YYYY-MM — monthly sales & revenue filter)
 * - status (ACTIVE | RETURNED | OVERDUE | ALL)
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['LISTER', 'DRIVER', 'PROVIDER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    await ensureRentalLedgerSchema(sql);

    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    if (isStaff && session.role === 'AGENT') {
      const allowed = await hasStaffPermission(sql, session, [
        'partner.intelligence',
        'reports.view_dashboard',
        'booking.view',
        'listing.view',
        'customer.view',
        'complaint.view',
      ]);
      if (!allowed) {
        return jsonError('Forbidden: Agent lacks Sales Log & Customer Finder permission.', 403);
      }
    }

    const { searchParams } = new URL(req.url);
    const requestedPartnerId = searchParams.get('partnerId');
    const categoryRaw = normalizeLedgerCategory(searchParams.get('category') || 'ALL');
    const q = sanitizePlainText(searchParams.get('q') || '', 120).trim();
    const vehicleRegFilter = sanitizePlainText(searchParams.get('vehicleReg') || '', 60).trim();
    const incidentAtRaw = (searchParams.get('incidentAt') || '').trim();
    const monthRaw = (searchParams.get('month') || '').trim();
    const statusFilter = sanitizePlainText(searchParams.get('status') || 'ALL', 20).toUpperCase();

    const scopedPartnerId = isStaff
      ? requestedPartnerId && isValidUuid(requestedPartnerId)
        ? requestedPartnerId
        : null
      : session.id;

    // Ensure all confirmed online bookings are permanently mirrored into the ledger
    await backfillConfirmedBookingsForPartner(sql, scopedPartnerId).catch(() => {});

    let incidentIso: string | null = null;
    if (incidentAtRaw) {
      const parsed = new Date(incidentAtRaw);
      if (!Number.isNaN(parsed.getTime())) {
        incidentIso = parsed.toISOString();
      }
    }

    let monthStartIso: string | null = null;
    let monthEndIso: string | null = null;
    if (/^\d{4}-\d{2}$/.test(monthRaw)) {
      const [yr, mo] = monthRaw.split('-').map(Number);
      const start = new Date(Date.UTC(yr, mo - 1, 1, 0, 0, 0));
      const end = new Date(Date.UTC(yr, mo, 1, 0, 0, 0));
      monthStartIso = start.toISOString();
      monthEndIso = end.toISOString();
    }

    const qLike = q ? `%${q.toLowerCase()}%` : null;
    const regLike = vehicleRegFilter ? `%${vehicleRegFilter.toLowerCase()}%` : null;

    const rows = await sql`
      SELECT *
      FROM partner_rental_ledger
      WHERE (${scopedPartnerId === null} OR partner_id = ${scopedPartnerId || '00000000-0000-0000-0000-000000000000'}::uuid)
        AND (
          ${categoryRaw === 'ALL'}
          OR (
            CASE
              WHEN UPPER(COALESCE(service_category, '')) IN ('CITY_TO_CITY', 'INTERCITY') THEN 'CITY_TO_CITY'
              WHEN UPPER(COALESCE(service_category, '')) IN ('PICK_AND_DROP', 'SHUTTLE') THEN 'PICK_AND_DROP'
              WHEN UPPER(COALESCE(service_category, '')) IN ('HOME_SHIFTING', 'COMMERCIAL_CARGO', 'MOVERS', 'SHIFTING') THEN 'HOME_SHIFTING'
              WHEN UPPER(COALESCE(service_category, '')) IN ('HIRE_A_DRIVER', 'DRIVER') THEN 'HIRE_A_DRIVER'
              ELSE 'RENT_A_CAR'
            END
          ) = ${categoryRaw}
        )
        AND (
          ${statusFilter === 'ALL'}
          OR (${statusFilter === 'ONLINE_CONFIRMED'} AND booking_source = 'MARKETPLACE')
          OR (${statusFilter !== 'ONLINE_CONFIRMED'} AND rental_status = ${statusFilter})
        )
        AND (
          ${incidentIso === null}
          OR (
            handover_at <= ${incidentIso || '2099-01-01T00:00:00Z'}::timestamptz
            AND COALESCE(actual_returned_at, return_at) >= ${incidentIso || '1970-01-01T00:00:00Z'}::timestamptz
          )
        )
        AND (
          ${monthStartIso === null}
          OR (
            handover_at >= ${monthStartIso || '1970-01-01T00:00:00Z'}::timestamptz
            AND handover_at < ${monthEndIso || '2099-01-01T00:00:00Z'}::timestamptz
          )
          OR (
            created_at >= ${monthStartIso || '1970-01-01T00:00:00Z'}::timestamptz
            AND created_at < ${monthEndIso || '2099-01-01T00:00:00Z'}::timestamptz
          )
        )
        AND (
          ${regLike === null}
          OR LOWER(COALESCE(vehicle_reg_number, '')) LIKE ${regLike || '%'}
          OR LOWER(COALESCE(listing_title, '')) LIKE ${regLike || '%'}
        )
        AND (
          ${qLike === null}
          OR LOWER(COALESCE(customer_name, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(customer_phone, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(customer_cnic, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(customer_license, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(vehicle_reg_number, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(listing_title, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(origin_location, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(destination_location, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(record_ref, '')) LIKE ${qLike || '%'}
          OR LOWER(COALESCE(partner_business_name, partner_name, '')) LIKE ${qLike || '%'}
        )
      ORDER BY created_at DESC, handover_at DESC
      LIMIT 500;
    `;

    let totalRevenuePkr = 0;
    let totalCollectedPkr = 0;
    let pendingBalancePkr = 0;
    let activeOutCount = 0;

    for (const r of rows) {
      if (r.rental_status === 'CANCELLED') continue;
      const agreed = Number(r.agreed_amount_pkr || 0);
      const paid =
        r.payment_status === 'PAID'
          ? agreed
          : Number(r.advance_paid_pkr || 0);
      totalRevenuePkr += agreed;
      totalCollectedPkr += paid;
      pendingBalancePkr += Math.max(0, agreed - paid);
      if (r.rental_status === 'ACTIVE' || r.rental_status === 'OVERDUE') {
        activeOutCount += 1;
      }
    }

    return NextResponse.json(
      {
        success: true,
        records: rows,
        count: rows.length,
        summary: {
          totalRecords: rows.length,
          activeOutCount,
          totalRevenuePkr,
          totalCollectedPkr,
          pendingBalancePkr,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to load sales log.');
  }
}

/**
 * POST /api/rental-ledger - Add a service-specific direct sale & customer record (with document/photo uploads)
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['LISTER', 'DRIVER', 'PROVIDER', 'SUPER_ADMIN']);
  if (auth.error) return auth.error;
  const { session } = auth;

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`ledger:${clientIp}`, 40, 15 * 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const sql = getNeonSqlClient();
    await ensureRentalLedgerSchema(sql);

    const {
      targetPartnerId,
      serviceCategory = 'RENT_A_CAR',
      listingId,
      listingTitle,
      vehicleRegNumber,
      bookingSource = 'WALK_IN_DIRECT',
      customerName,
      customerPhone,
      customerCnic,
      customerLicense,
      customerAddress,
      cnicFrontUrl,
      cnicBackUrl,
      licenseDocUrl,
      extraPhotoUrl,
      tripType,
      seatsCount,
      originLocation,
      destinationLocation,
      serviceDetails,
      handoverAt,
      returnAt,
      agreedAmountPkr = 0,
      advancePaidPkr = 0,
      securityDepositPkr = 0,
      paymentMethod = 'CASH',
      paymentStatus = 'PAID',
      rentalStatus = 'ACTIVE',
      notes,
    } = body as Record<string, unknown>;

    const cleanListingTitle = sanitizePlainText(listingTitle, 180);
    const cleanCustomerName = sanitizePlainText(customerName, 140);
    const cleanCustomerPhone = sanitizePlainText(customerPhone, 40);

    if (!cleanListingTitle || cleanCustomerName.length < 2 || cleanCustomerPhone.length < 6) {
      return jsonError('Service/Vehicle title, customer full name, and customer phone are required.', 400);
    }

    const handoverDate = new Date(String(handoverAt || ''));
    const returnDate = returnAt
      ? new Date(String(returnAt))
      : new Date(handoverDate.getTime() + 6 * 3600 * 1000);

    if (Number.isNaN(handoverDate.getTime()) || Number.isNaN(returnDate.getTime())) {
      return jsonError('Valid start and end date/time are required.', 400);
    }
    if (returnDate.getTime() < handoverDate.getTime()) {
      return jsonError('End date/time cannot be earlier than start date/time.', 400);
    }

    const cleanSource = parseEnum(bookingSource || 'WALK_IN_DIRECT', VALID_SOURCES) || 'WALK_IN_DIRECT';
    const cleanPayMethod = parseEnum(paymentMethod || 'CASH', VALID_PAYMENT_METHODS) || 'CASH';
    const cleanPayStatus = parseEnum(paymentStatus || 'PAID', VALID_PAYMENT_STATUSES) || 'PAID';
    const cleanRentStatus = parseEnum(rentalStatus || 'ACTIVE', VALID_RENTAL_STATUSES) || 'ACTIVE';

    const safeUrlOrNull = (val: unknown) => sanitizeLedgerAttachment(val);
    const canonicalCategory = normalizeLedgerCategory(serviceCategory);

    const ownerUuid =
      session.role === 'SUPER_ADMIN' && targetPartnerId && isValidUuid(targetPartnerId)
        ? String(targetPartnerId)
        : session.id;

    const userRow = await sql`
      SELECT full_name, business_name, phone, role
      FROM users
      WHERE id = ${ownerUuid}::uuid
      LIMIT 1;
    `.catch(() => []);

    const pInfo = userRow[0] || {};
    const recordRef = `LOG-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const agreed = Math.max(0, Number(agreedAmountPkr || 0) || 0);
    const advance =
      cleanPayStatus === 'PAID'
        ? agreed
        : Math.max(0, Number(advancePaidPkr || 0) || 0);
    const deposit = Math.max(0, Number(securityDepositPkr || 0) || 0);
    const cleanSeats =
      seatsCount !== undefined && seatsCount !== null && String(seatsCount).trim() !== ''
        ? Math.max(1, Math.min(200, Math.round(Number(seatsCount) || 1)))
        : null;

    const cleanDetailsObj =
      serviceDetails && typeof serviceDetails === 'object' && !Array.isArray(serviceDetails)
        ? serviceDetails
        : {};

    const inserted = await sql`
      INSERT INTO partner_rental_ledger (
        record_ref, partner_id, partner_role, partner_name, partner_business_name, partner_phone,
        service_category, listing_id, listing_title, vehicle_reg_number, booking_source,
        customer_name, customer_phone, customer_cnic, customer_license, customer_address,
        cnic_front_url, cnic_back_url, license_doc_url, extra_photo_url,
        trip_type, seats_count, origin_location, destination_location, service_details,
        handover_at, return_at,
        agreed_amount_pkr, advance_paid_pkr, security_deposit_pkr,
        payment_method, payment_status, rental_status, notes
      ) VALUES (
        ${recordRef},
        ${ownerUuid}::uuid,
        ${String(pInfo.role || session.role)},
        ${pInfo.full_name || session.name || null},
        ${pInfo.business_name || pInfo.full_name || session.name || null},
        ${pInfo.phone || session.phone || null},
        ${canonicalCategory === 'ALL' ? 'RENT_A_CAR' : canonicalCategory},
        ${listingId ? sanitizePlainText(listingId, 100) : null},
        ${cleanListingTitle},
        ${vehicleRegNumber ? sanitizePlainText(vehicleRegNumber, 40).toUpperCase() : null},
        ${cleanSource},
        ${cleanCustomerName},
        ${cleanCustomerPhone},
        ${customerCnic ? sanitizePlainText(customerCnic, 40) : null},
        ${customerLicense ? sanitizePlainText(customerLicense, 50) : null},
        ${customerAddress ? sanitizePlainText(customerAddress, 300) : null},
        ${safeUrlOrNull(cnicFrontUrl)},
        ${safeUrlOrNull(cnicBackUrl)},
        ${safeUrlOrNull(licenseDocUrl)},
        ${safeUrlOrNull(extraPhotoUrl)},
        ${tripType ? sanitizePlainText(tripType, 60) : null},
        ${cleanSeats},
        ${originLocation ? sanitizePlainText(originLocation, 160) : null},
        ${destinationLocation ? sanitizePlainText(destinationLocation, 160) : null},
        ${JSON.stringify(cleanDetailsObj)}::jsonb,
        ${handoverDate.toISOString()}::timestamptz,
        ${returnDate.toISOString()}::timestamptz,
        ${agreed},
        ${advance},
        ${deposit},
        ${cleanPayMethod},
        ${cleanPayStatus},
        ${cleanRentStatus},
        ${notes ? sanitizePlainText(notes, 1500) : null}
      )
      RETURNING *;
    `;

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'RENTAL_LEDGER_CREATED',
      targetResource: 'PARTNER_RENTAL_LEDGER',
      resourceId: inserted[0]?.id,
      ipAddress: clientIp,
      stateDelta: {
        recordRef,
        serviceCategory,
        listingTitle: cleanListingTitle,
        agreedAmountPkr: agreed,
      },
    }).catch(() => {});

    return NextResponse.json(
      { success: true, record: inserted[0] },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to save sales log entry.');
  }
}

/**
 * PATCH /api/rental-ledger - Update completion/return status, payment balance, or notes
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['LISTER', 'DRIVER', 'PROVIDER', 'SUPER_ADMIN']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      id,
      listingId,
      listingTitle,
      vehicleRegNumber,
      bookingSource,
      tripType,
      seatsCount,
      originLocation,
      destinationLocation,
      serviceDetails,
      customerName,
      customerPhone,
      customerCnic,
      customerLicense,
      customerAddress,
      cnicFrontUrl,
      cnicBackUrl,
      licenseDocUrl,
      extraPhotoUrl,
      handoverAt,
      returnAt,
      agreedAmountPkr,
      advancePaidPkr,
      securityDepositPkr,
      paymentMethod,
      paymentStatus,
      rentalStatus,
      actualReturnedAt,
      notes,
    } = body as Record<string, unknown>;
    if (!isValidUuid(id)) {
      return jsonError('Valid record UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    await ensureRentalLedgerSchema(sql);
    const existing = await sql`
      SELECT *
      FROM partner_rental_ledger
      WHERE id = ${id}::uuid
      LIMIT 1;
    `;
    if (existing.length === 0) {
      return jsonError('Sales log record not found.', 404);
    }
    if (session.role !== 'SUPER_ADMIN' && String(existing[0].partner_id) !== String(session.id)) {
      return jsonError('Forbidden: You can only update your own sales records.', 403);
    }

    const cur = existing[0];
    const nextRentalStatus = rentalStatus ? parseEnum(rentalStatus, VALID_RENTAL_STATUSES) : null;
    const nextPayStatus = paymentStatus ? parseEnum(paymentStatus, VALID_PAYMENT_STATUSES) : null;
    const nextPayMethod = paymentMethod ? parseEnum(paymentMethod, VALID_PAYMENT_METHODS) : null;
    const nextSource = bookingSource ? parseEnum(bookingSource, VALID_SOURCES) : null;

    const effectiveAgreed =
      agreedAmountPkr !== undefined ? Math.max(0, Number(agreedAmountPkr) || 0) : Number(cur.agreed_amount_pkr || 0);
    const effectivePayStatus = nextPayStatus || String(cur.payment_status || 'PAID');
    const nextPaidAmount =
      effectivePayStatus === 'PAID'
        ? effectiveAgreed
        : advancePaidPkr !== undefined
        ? Math.max(0, Number(advancePaidPkr) || 0)
        : effectivePayStatus === 'UNPAID'
        ? 0
        : Number(cur.advance_paid_pkr || 0);
    const nextDeposit =
      securityDepositPkr !== undefined ? Math.max(0, Number(securityDepositPkr) || 0) : Number(cur.security_deposit_pkr || 0);

    const nextHandoverIso =
      handoverAt && !Number.isNaN(new Date(String(handoverAt)).getTime())
        ? new Date(String(handoverAt)).toISOString()
        : null;
    const nextReturnIso =
      returnAt && !Number.isNaN(new Date(String(returnAt)).getTime())
        ? new Date(String(returnAt)).toISOString()
        : null;
    const nextReturnedIso = actualReturnedAt
      ? new Date(String(actualReturnedAt)).toISOString()
      : nextRentalStatus === 'RETURNED'
      ? new Date().toISOString()
      : null;

    const nextTitle = listingTitle !== undefined ? sanitizePlainText(listingTitle, 180) || cur.listing_title : cur.listing_title;
    const nextCustName = customerName !== undefined ? sanitizePlainText(customerName, 140) || cur.customer_name : cur.customer_name;
    const nextCustPhone = customerPhone !== undefined ? sanitizePlainText(customerPhone, 40) || cur.customer_phone : cur.customer_phone;
    const nextReg =
      vehicleRegNumber !== undefined
        ? vehicleRegNumber
          ? sanitizePlainText(vehicleRegNumber, 40).toUpperCase()
          : null
        : cur.vehicle_reg_number;
    const nextCnic = customerCnic !== undefined ? (customerCnic ? sanitizePlainText(customerCnic, 40) : null) : cur.customer_cnic;
    const nextLic = customerLicense !== undefined ? (customerLicense ? sanitizePlainText(customerLicense, 50) : null) : cur.customer_license;
    const nextAddr = customerAddress !== undefined ? (customerAddress ? sanitizePlainText(customerAddress, 300) : null) : cur.customer_address;

    const nextCnicFront = cnicFrontUrl !== undefined ? sanitizeLedgerAttachment(cnicFrontUrl) : cur.cnic_front_url;
    const nextCnicBack = cnicBackUrl !== undefined ? sanitizeLedgerAttachment(cnicBackUrl) : cur.cnic_back_url;
    const nextLicDoc = licenseDocUrl !== undefined ? sanitizeLedgerAttachment(licenseDocUrl) : cur.license_doc_url;
    const nextExtraDoc = extraPhotoUrl !== undefined ? sanitizeLedgerAttachment(extraPhotoUrl) : cur.extra_photo_url;

    const nextTripType = tripType !== undefined ? (tripType ? sanitizePlainText(tripType, 60) : null) : cur.trip_type;
    const nextSeats =
      seatsCount !== undefined
        ? seatsCount !== null && String(seatsCount).trim() !== ''
          ? Math.max(1, Math.min(200, Math.round(Number(seatsCount) || 1)))
          : null
        : cur.seats_count;
    const nextOrigin = originLocation !== undefined ? (originLocation ? sanitizePlainText(originLocation, 160) : null) : cur.origin_location;
    const nextDest = destinationLocation !== undefined ? (destinationLocation ? sanitizePlainText(destinationLocation, 160) : null) : cur.destination_location;
    const nextDetails =
      serviceDetails && typeof serviceDetails === 'object' && !Array.isArray(serviceDetails)
        ? JSON.stringify(serviceDetails)
        : JSON.stringify(cur.service_details || {});
    const nextNotes = notes !== undefined ? (notes ? sanitizePlainText(notes, 1500) : null) : cur.notes;

    const updated = await sql`
      UPDATE partner_rental_ledger
      SET
        listing_id = COALESCE(${listingId !== undefined ? (listingId ? sanitizePlainText(listingId, 100) : null) : cur.listing_id}, listing_id),
        listing_title = ${nextTitle},
        vehicle_reg_number = ${nextReg},
        booking_source = COALESCE(${nextSource}, booking_source),
        trip_type = ${nextTripType},
        seats_count = ${nextSeats},
        origin_location = ${nextOrigin},
        destination_location = ${nextDest},
        service_details = ${nextDetails}::jsonb,
        customer_name = ${nextCustName},
        customer_phone = ${nextCustPhone},
        customer_cnic = ${nextCnic},
        customer_license = ${nextLic},
        customer_address = ${nextAddr},
        cnic_front_url = ${nextCnicFront},
        cnic_back_url = ${nextCnicBack},
        license_doc_url = ${nextLicDoc},
        extra_photo_url = ${nextExtraDoc},
        handover_at = COALESCE(${nextHandoverIso}::timestamptz, handover_at),
        return_at = COALESCE(${nextReturnIso}::timestamptz, return_at),
        agreed_amount_pkr = ${effectiveAgreed},
        advance_paid_pkr = ${nextPaidAmount},
        security_deposit_pkr = ${nextDeposit},
        payment_method = COALESCE(${nextPayMethod}, payment_method),
        payment_status = COALESCE(${nextPayStatus}, payment_status),
        rental_status = COALESCE(${nextRentalStatus}, rental_status),
        actual_returned_at = COALESCE(${nextReturnedIso}::timestamptz, actual_returned_at),
        notes = ${nextNotes},
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *;
    `;

    return NextResponse.json({ success: true, record: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update sales record.');
  }
}

/**
 * DELETE /api/rental-ledger?id=...
 * Permanent lifetime log guarantee: sales & customer records can NEVER be deleted.
 */
export async function DELETE(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['LISTER', 'DRIVER', 'PROVIDER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;

  return jsonError(
    'Sales & customer log records are permanent lifetime records and cannot be deleted.',
    405
  );
}
