import { NextRequest, NextResponse } from 'next/server';
import { withUserContext } from '@/lib/dbWithContext';
import { getNeonSqlClient } from '@/lib/db';
import { logAuditEvent } from '@/lib/auditLogServer';
import { syncConfirmedBookingToPartnerLedger } from '@/lib/partnerLedgerSync';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  isValidUuid,
  parseIntInRange,
  sanitizePlainText,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

class BookingHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * POST /api/intercity/book - Atomic seat reservation & booking creation
 */
export async function POST(req: NextRequest) {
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

    const { tripId, seatsCount = 1, pickupLocation, dropoffLocation } = body as Record<string, unknown>;

    if (!isValidUuid(tripId)) {
      return jsonError('Valid tripId UUID is required.', 400);
    }

    const requestedSeats = parseIntInRange(seatsCount, 1, 20);
    if (requestedSeats === null) {
      return jsonError('seatsCount must be an integer between 1 and 20.', 400);
    }

    const bookingResult = await withUserContext(session.id, session.role, async (client) => {
      const tripRes = await client.query(
        `SELECT id, provider_id, origin_city, destination_city, departure_time, vehicle_type, available_seats, per_seat_fare_pkr, status, COALESCE(is_paused, false) as is_paused
         FROM intercity_trips
         WHERE id = $1
         FOR UPDATE`,
        [tripId]
      );

      if (tripRes.rows.length === 0) {
        throw new BookingHttpError('Intercity trip not found.', 404);
      }

      const trip = tripRes.rows[0];

      if (trip.is_paused || trip.status !== 'SCHEDULED') {
        throw new BookingHttpError('This trip is no longer accepting seat bookings.', 409);
      }

      if (trip.available_seats < requestedSeats) {
        throw new BookingHttpError(
          `Not enough seats available. Requested: ${requestedSeats}, Available: ${trip.available_seats}.`,
          409
        );
      }

      const updatedAvailable = trip.available_seats - requestedSeats;
      await client.query(
        `UPDATE intercity_trips
         SET available_seats = $1,
             status = CASE WHEN $1 = 0 THEN 'BOARDING' ELSE status END
         WHERE id = $2`,
        [updatedAvailable, tripId]
      );

      const totalAmount = parseFloat(trip.per_seat_fare_pkr) * requestedSeats;
      const bookingRef = `GORIDO-IC-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
      const departureDate = new Date(trip.departure_time).toISOString().split('T')[0];

      const cleanPickup = sanitizePlainText(pickupLocation, 200) || `${trip.origin_city} Terminal`;
      const cleanDropoff = sanitizePlainText(dropoffLocation, 200) || `${trip.destination_city} Terminal`;

      const bookingRes = await client.query(
        `INSERT INTO bookings (
           booking_reference, customer_id, lister_id, service_type,
           start_date, end_date, pickup_location, dropoff_location,
           total_amount_pkr, payment_status, booking_status,
           listing_id, listing_title, customer_name, customer_phone
         ) VALUES ($1, $2, $3, $4, $5, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         RETURNING id, booking_reference`,
        [
          bookingRef,
          session.id,
          trip.provider_id,
          'CITY_TO_CITY',
          departureDate,
          cleanPickup,
          cleanDropoff,
          totalAmount,
          'PAY_ON_PICKUP',
          'CONFIRMED',
          tripId,
          `${trip.origin_city} to ${trip.destination_city}`,
          session.name,
          session.phone,
        ]
      );

      const bookingId = bookingRes.rows[0].id;

      await client.query(
        `INSERT INTO notifications (user_id, type, title, message, link_url)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          session.id,
          'BOOKING_CONFIRMED',
          'Intercity Seat Booking Confirmed',
          `Your reservation for ${requestedSeats} seat(s) on ${trip.origin_city} ➔ ${trip.destination_city} (${bookingRef}) is confirmed! Pay Rs ${totalAmount.toLocaleString()} at departure.`,
          `/customer?tab=city_to_city`,
        ]
      );

      await client.query(
        `INSERT INTO notifications (user_id, type, title, message, link_url)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          trip.provider_id,
          'BOOKING_CONFIRMED',
          'New Seat Reserved on Intercity Route',
          `${session.name} reserved ${requestedSeats} seat(s) on ${trip.origin_city} ➔ ${trip.destination_city}. Remaining seats: ${updatedAvailable}.`,
          `/intercity?tab=inquiries`,
        ]
      );

      return {
        bookingId,
        bookingReference: bookingRef,
        totalAmount,
        requestedSeats,
        remainingSeats: updatedAvailable,
        origin: trip.origin_city,
        destination: trip.destination_city,
      };
    });

    if (bookingResult?.bookingId) {
      const sql = getNeonSqlClient();
      await syncConfirmedBookingToPartnerLedger(sql, String(bookingResult.bookingId)).catch(() => {});
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'INTERCITY_SEATS_BOOKED',
      targetResource: 'BOOKING',
      resourceId: bookingResult.bookingId,
      stateDelta: { tripId, requestedSeats, bookingRef: bookingResult.bookingReference },
    }).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        data: bookingResult,
        message: 'Seats successfully booked in atomic transaction.',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    if (error instanceof BookingHttpError) {
      return jsonError(error.message, error.status);
    }
    return safeApiError(error, 'Failed to complete atomic seat reservation.');
  }
}
