import { isValidUuid, sanitizePlainText, sanitizeSafeUrl } from '@/lib/apiSecurity';

export function normalizeLedgerCategory(raw: unknown): string {
  const c = sanitizePlainText(raw || 'RENT_A_CAR', 50).toUpperCase();
  if (c === 'CITY_TO_CITY' || c === 'INTERCITY') return 'CITY_TO_CITY';
  if (c === 'PICK_AND_DROP' || c === 'SHUTTLE') return 'PICK_AND_DROP';
  if (c === 'HOME_SHIFTING' || c === 'COMMERCIAL_CARGO' || c === 'MOVERS' || c === 'SHIFTING') {
    return 'HOME_SHIFTING';
  }
  if (c === 'HIRE_A_DRIVER' || c === 'DRIVER') return 'HIRE_A_DRIVER';
  if (c === 'ALL') return 'ALL';
  return 'RENT_A_CAR';
}

export function sanitizeLedgerAttachment(val: unknown): string | null {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (/^data:image\/(png|jpe?g|webp|gif|avif|bmp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 4_200_000 ? trimmed : null;
  }
  return sanitizeSafeUrl(trimmed, 1800);
}

export async function ensureRentalLedgerSchema(sql: any) {
  await sql`
    CREATE TABLE IF NOT EXISTS partner_rental_ledger (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      record_ref TEXT NOT NULL UNIQUE,
      partner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      partner_role TEXT NOT NULL DEFAULT 'LISTER',
      partner_name TEXT,
      partner_business_name TEXT,
      partner_phone TEXT,
      service_category TEXT NOT NULL DEFAULT 'RENT_A_CAR',
      listing_id TEXT,
      listing_title TEXT NOT NULL,
      vehicle_reg_number TEXT,
      booking_source TEXT NOT NULL DEFAULT 'WALK_IN_DIRECT',
      booking_id UUID,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_cnic TEXT,
      customer_license TEXT,
      customer_address TEXT,
      cnic_front_url TEXT,
      cnic_back_url TEXT,
      license_doc_url TEXT,
      extra_photo_url TEXT,
      trip_type TEXT,
      seats_count INTEGER,
      origin_location TEXT,
      destination_location TEXT,
      service_details JSONB NOT NULL DEFAULT '{}'::jsonb,
      handover_at TIMESTAMPTZ NOT NULL,
      return_at TIMESTAMPTZ NOT NULL,
      actual_returned_at TIMESTAMPTZ,
      agreed_amount_pkr NUMERIC(12,2) NOT NULL DEFAULT 0,
      advance_paid_pkr NUMERIC(12,2) NOT NULL DEFAULT 0,
      security_deposit_pkr NUMERIC(12,2) NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'CASH',
      payment_status TEXT NOT NULL DEFAULT 'PAID',
      rental_status TEXT NOT NULL DEFAULT 'ACTIVE',
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `.catch(() => {});

  await sql`
    ALTER TABLE partner_rental_ledger
    ADD COLUMN IF NOT EXISTS booking_id UUID,
    ADD COLUMN IF NOT EXISTS extra_photo_url TEXT,
    ADD COLUMN IF NOT EXISTS trip_type TEXT,
    ADD COLUMN IF NOT EXISTS seats_count INTEGER,
    ADD COLUMN IF NOT EXISTS origin_location TEXT,
    ADD COLUMN IF NOT EXISTS destination_location TEXT,
    ADD COLUMN IF NOT EXISTS service_details JSONB NOT NULL DEFAULT '{}'::jsonb;
  `.catch(() => {});

  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_rental_ledger_booking_partner_uniq
    ON partner_rental_ledger (booking_id, partner_id)
    WHERE booking_id IS NOT NULL;
  `.catch(() => {});
}

function buildBookingStartEndTimestamps(bookingRow: any): {
  handoverIso: string;
  returnIso: string;
  confirmedIso: string;
} {
  const confirmedAt = bookingRow.confirmed_at
    ? new Date(bookingRow.confirmed_at)
    : bookingRow.updated_at
    ? new Date(bookingRow.updated_at)
    : bookingRow.created_at
    ? new Date(bookingRow.created_at)
    : new Date();
  const safeConfirmed = Number.isNaN(confirmedAt.getTime()) ? new Date() : confirmedAt;

  const startRaw = bookingRow.start_date ? new Date(bookingRow.start_date) : safeConfirmed;
  const endRaw = bookingRow.end_date ? new Date(bookingRow.end_date) : startRaw;

  const safeStart = Number.isNaN(startRaw.getTime()) ? safeConfirmed : startRaw;
  // Combine scheduled start date with confirmation/booking time of day if start_date is midnight UTC/date-only
  const handover = new Date(safeStart);
  if (
    bookingRow.start_date &&
    typeof bookingRow.start_date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(bookingRow.start_date.trim())
  ) {
    handover.setUTCHours(
      safeConfirmed.getUTCHours(),
      safeConfirmed.getUTCMinutes(),
      safeConfirmed.getUTCSeconds(),
      0
    );
  }

  let safeEnd = Number.isNaN(endRaw.getTime())
    ? new Date(handover.getTime() + 12 * 3600 * 1000)
    : new Date(endRaw);
  if (safeEnd.getTime() <= handover.getTime()) {
    safeEnd = new Date(handover.getTime() + 12 * 3600 * 1000);
  }

  return {
    handoverIso: handover.toISOString(),
    returnIso: safeEnd.toISOString(),
    confirmedIso: safeConfirmed.toISOString(),
  };
}

/**
 * Permanently syncs a CONFIRMED / ACTIVE / COMPLETED online booking into `partner_rental_ledger`
 * for the owning partner(s) (`lister_id` and, if distinct, `driver_id`).
 * Records are immutable lifetime logs and idempotent via `(booking_id, partner_id)`.
 */
export async function syncConfirmedBookingToPartnerLedger(
  sql: any,
  bookingId: string
): Promise<void> {
  if (!isValidUuid(bookingId)) return;
  await ensureRentalLedgerSchema(sql);

  const bRows = await sql`
    SELECT
      b.*,
      COALESCE(NULLIF(b.customer_name, ''), cu.business_name, cu.full_name, 'Online Customer') AS resolved_customer_name,
      COALESCE(NULLIF(b.customer_phone, ''), cu.phone, 'Online Booking') AS resolved_customer_phone,
      cu.email AS resolved_customer_email,
      cu.city AS resolved_customer_city,
      lu.full_name AS lister_full_name,
      lu.business_name AS lister_business_name,
      lu.phone AS lister_phone,
      lu.role AS lister_role,
      lu.provider_subtype AS lister_subtype,
      du.full_name AS driver_full_name,
      du.business_name AS driver_business_name,
      du.phone AS driver_phone,
      du.role AS driver_role,
      v.title AS veh_title,
      v.registration_number AS veh_reg
    FROM bookings b
    LEFT JOIN users cu ON cu.id = b.customer_id
    LEFT JOIN users lu ON lu.id = b.lister_id
    LEFT JOIN users du ON du.id = b.driver_id
    LEFT JOIN vehicle_listings v ON v.id = b.vehicle_id
    WHERE b.id = ${bookingId}::uuid
    LIMIT 1;
  `.catch(() => []);

  if (!bRows || bRows.length === 0) return;
  const b = bRows[0];
  const bStatus = String(b.booking_status || '').toUpperCase();
  if (!['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(bStatus)) return;

  const targetPartners: {
    partnerId: string;
    role: string;
    name: string | null;
    businessName: string | null;
    phone: string | null;
    category: string;
    refSuffix: string;
  }[] = [];

  const baseCategory = normalizeLedgerCategory(b.service_type || 'RENT_A_CAR');

  if (b.lister_id && isValidUuid(b.lister_id)) {
    targetPartners.push({
      partnerId: String(b.lister_id),
      role: String(b.lister_role || 'LISTER'),
      name: b.lister_full_name || null,
      businessName: b.lister_business_name || b.lister_full_name || null,
      phone: b.lister_phone || null,
      category: baseCategory === 'ALL' ? 'RENT_A_CAR' : baseCategory,
      refSuffix: '',
    });
  }

  if (
    b.driver_id &&
    isValidUuid(b.driver_id) &&
    String(b.driver_id) !== String(b.lister_id || '')
  ) {
    targetPartners.push({
      partnerId: String(b.driver_id),
      role: String(b.driver_role || 'DRIVER'),
      name: b.driver_full_name || null,
      businessName: b.driver_business_name || b.driver_full_name || null,
      phone: b.driver_phone || null,
      category: 'HIRE_A_DRIVER',
      refSuffix: '-DRV',
    });
  }

  if (targetPartners.length === 0) return;

  const { handoverIso, returnIso, confirmedIso } = buildBookingStartEndTimestamps(b);
  const agreed = Math.max(0, Number(b.total_amount_pkr || 0) || 0);
  const rawPayStatus = String(b.payment_status || '').toUpperCase();
  const ledgerPayStatus =
    rawPayStatus === 'PAID' || bStatus === 'COMPLETED' ? 'PAID' : 'UNPAID';
  const ledgerAdvance = ledgerPayStatus === 'PAID' ? agreed : 0;
  const ledgerRentalStatus = bStatus === 'COMPLETED' ? 'RETURNED' : 'ACTIVE';
  const actualReturnedIso = bStatus === 'COMPLETED' ? new Date().toISOString() : null;

  const listingTitle =
    sanitizePlainText(
      b.listing_title ||
        b.veh_title ||
        (b.pickup_location && b.dropoff_location
          ? `${b.pickup_location} → ${b.dropoff_location}`
          : 'Online Marketplace Booking'),
      180
    ) || 'Online Marketplace Booking';

  const regNumber = sanitizePlainText(b.assigned_vehicle_reg || b.veh_reg || '', 40).toUpperCase() || null;
  const meta = b.metadata && typeof b.metadata === 'object' ? b.metadata : {};
  const seatsCount =
    Number(meta.seatsCount || meta.requestedSeats || 0) > 0
      ? Math.round(Number(meta.seatsCount || meta.requestedSeats))
      : null;

  const detailsJson = JSON.stringify({
    onlineBooking: true,
    bookingId: String(b.id),
    bookingReference: String(b.booking_reference || ''),
    bookingStatus: bStatus,
    bookedAt: b.created_at ? new Date(b.created_at).toISOString() : confirmedIso,
    confirmedAt: confirmedIso,
    customerEmail: b.resolved_customer_email || null,
    assignedDriverName: b.assigned_driver_name || null,
    assignedDriverPhone: b.assigned_driver_phone || null,
    driverResponseNote: b.driver_response_note || null,
  });

  const noteParts = [
    `Online Booking ${b.booking_reference || ''}`.trim(),
    `Confirmed at ${new Date(confirmedIso).toLocaleString('en-GB')}`,
    b.special_requests ? String(b.special_requests) : '',
    b.assigned_driver_name ? `Driver: ${b.assigned_driver_name}` : '',
  ].filter(Boolean);
  const combinedNotes = sanitizePlainText(noteParts.join(' · '), 1400) || null;

  for (const tp of targetPartners) {
    const refBase = sanitizePlainText(b.booking_reference || `ONL-${String(b.id).slice(0, 8).toUpperCase()}`, 60);
    const recordRef = `${refBase}${tp.refSuffix}`;

    await sql`
      INSERT INTO partner_rental_ledger (
        record_ref, partner_id, partner_role, partner_name, partner_business_name, partner_phone,
        service_category, listing_id, listing_title, vehicle_reg_number, booking_source, booking_id,
        customer_name, customer_phone, customer_cnic, customer_address,
        trip_type, seats_count, origin_location, destination_location, service_details,
        handover_at, return_at, actual_returned_at,
        agreed_amount_pkr, advance_paid_pkr, security_deposit_pkr,
        payment_method, payment_status, rental_status, notes
      ) VALUES (
        ${recordRef},
        ${tp.partnerId}::uuid,
        ${tp.role},
        ${tp.name},
        ${tp.businessName},
        ${tp.phone},
        ${tp.category},
        ${b.listing_id ? String(b.listing_id) : b.vehicle_id ? String(b.vehicle_id) : null},
        ${listingTitle},
        ${regNumber},
        'MARKETPLACE',
        ${b.id}::uuid,
        ${sanitizePlainText(b.resolved_customer_name, 140) || 'Online Customer'},
        ${sanitizePlainText(b.resolved_customer_phone, 40) || 'Online Booking'},
        ${b.customer_cnic ? sanitizePlainText(b.customer_cnic, 40) : null},
        ${b.resolved_customer_city ? sanitizePlainText(b.resolved_customer_city, 160) : null},
        ${b.duty_type ? sanitizePlainText(b.duty_type, 60) : 'ONLINE_BOOKING'},
        ${seatsCount},
        ${b.pickup_location ? sanitizePlainText(b.pickup_location, 160) : null},
        ${b.dropoff_location ? sanitizePlainText(b.dropoff_location, 160) : null},
        ${detailsJson}::jsonb,
        ${handoverIso}::timestamptz,
        ${returnIso}::timestamptz,
        ${actualReturnedIso}::timestamptz,
        ${agreed},
        ${ledgerAdvance},
        0,
        'ONLINE',
        ${ledgerPayStatus},
        ${ledgerRentalStatus},
        ${combinedNotes}
      )
      ON CONFLICT (booking_id, partner_id) WHERE booking_id IS NOT NULL
      DO UPDATE SET
        rental_status = CASE
          WHEN partner_rental_ledger.rental_status = 'RETURNED' THEN 'RETURNED'
          ELSE EXCLUDED.rental_status
        END,
        payment_status = CASE
          WHEN partner_rental_ledger.payment_status = 'PAID' THEN 'PAID'
          ELSE EXCLUDED.payment_status
        END,
        advance_paid_pkr = CASE
          WHEN partner_rental_ledger.payment_status = 'PAID' THEN partner_rental_ledger.agreed_amount_pkr
          ELSE EXCLUDED.advance_paid_pkr
        END,
        actual_returned_at = COALESCE(partner_rental_ledger.actual_returned_at, EXCLUDED.actual_returned_at),
        vehicle_reg_number = COALESCE(EXCLUDED.vehicle_reg_number, partner_rental_ledger.vehicle_reg_number),
        service_details = EXCLUDED.service_details,
        updated_at = NOW();
    `.catch(() => {});
  }
}

/**
 * Backfills any already-confirmed online bookings in Neon DB into `partner_rental_ledger`
 * so historical confirmed bookings appear automatically in the partner's permanent log.
 */
export async function backfillConfirmedBookingsForPartner(
  sql: any,
  scopedPartnerId: string | null
): Promise<void> {
  await ensureRentalLedgerSchema(sql);
  const missing = scopedPartnerId
    ? await sql`
        SELECT b.id
        FROM bookings b
        WHERE b.booking_status IN ('CONFIRMED', 'ACTIVE', 'COMPLETED')
          AND (b.lister_id = ${scopedPartnerId}::uuid OR b.driver_id = ${scopedPartnerId}::uuid)
          AND NOT EXISTS (
            SELECT 1
            FROM partner_rental_ledger l
            WHERE l.booking_id = b.id
              AND l.partner_id = ${scopedPartnerId}::uuid
          )
        ORDER BY b.created_at DESC
        LIMIT 50;
      `.catch(() => [])
    : await sql`
        SELECT b.id
        FROM bookings b
        WHERE b.booking_status IN ('CONFIRMED', 'ACTIVE', 'COMPLETED')
          AND (b.lister_id IS NOT NULL OR b.driver_id IS NOT NULL)
          AND NOT EXISTS (
            SELECT 1
            FROM partner_rental_ledger l
            WHERE l.booking_id = b.id
          )
        ORDER BY b.created_at DESC
        LIMIT 50;
      `.catch(() => []);

  for (const row of missing) {
    if (row?.id) {
      await syncConfirmedBookingToPartnerLedger(sql, String(row.id));
    }
  }
}

