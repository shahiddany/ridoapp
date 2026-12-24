/**
 * Shared Neon DB Booking Notification & Routing Helpers
 * Ensures every booking creation, confirmation, decline, cancellation, or completion
 * across all 5 marketplace categories (Rent-a-Car, Drivers, City-to-City, Pick & Drop, Movers)
 * dispatches crystal-clear, role-accurate notifications with exact deep-link tabs.
 */

export function resolveCustomerBookingTabUrl(serviceType: string | null | undefined): string {
  const s = String(serviceType || 'RENT_A_CAR').toUpperCase();
  if (s === 'CITY_TO_CITY' || s === 'INTERCITY') return '/customer?tab=city_to_city';
  if (s === 'PICK_AND_DROP' || s === 'SHUTTLE') return '/customer?tab=shuttles';
  if (s === 'HIRE_A_DRIVER' || s === 'HIRE_DRIVER' || s === 'CHAUFFEUR' || s === 'DRIVER') {
    return '/customer?tab=drivers';
  }
  if (s === 'HOME_SHIFTING' || s === 'COMMERCIAL_CARGO' || s === 'MOVER' || s === 'MOVERS') {
    return '/customer?tab=shifting';
  }
  return '/customer?tab=bookings';
}

export function resolvePartnerBookingTabUrl(
  partnerRole: string | null | undefined,
  providerSubtype: string | null | undefined,
  serviceType: string | null | undefined
): string {
  const r = String(partnerRole || '').toUpperCase();
  const sub = String(providerSubtype || '').toUpperCase();
  const s = String(serviceType || '').toUpperCase();

  if (r === 'DRIVER' || s === 'HIRE_A_DRIVER' || s === 'HIRE_DRIVER') {
    return '/driver?tab=requests';
  }
  if (sub === 'CITY_TO_CITY' || s === 'CITY_TO_CITY') {
    return '/intercity?tab=inquiries';
  }
  if (sub === 'COMMERCIAL_CARGO' || s === 'HOME_SHIFTING') {
    return '/provider?mode=commercial_cargo&tab=quotes';
  }
  if (sub === 'PICK_AND_DROP' || s === 'PICK_AND_DROP') {
    return '/provider?mode=pick_and_drop&tab=chats';
  }
  if (r === 'PROVIDER') {
    return '/provider?tab=chats';
  }
  return '/lister?tab=requests';
}

export function formatServiceBadgeName(serviceType: string | null | undefined): string {
  const s = String(serviceType || 'RENT_A_CAR').toUpperCase();
  if (s === 'CITY_TO_CITY' || s === 'INTERCITY') return 'City-to-City Trip';
  if (s === 'PICK_AND_DROP' || s === 'SHUTTLE') return 'Pick & Drop Shuttle';
  if (s === 'HIRE_A_DRIVER' || s === 'HIRE_DRIVER' || s === 'CHAUFFEUR') return 'Driver Hire';
  if (s === 'HOME_SHIFTING' || s === 'COMMERCIAL_CARGO' || s === 'MOVER') return 'Home Shifting';
  return 'Car Rental';
}

export function buildBookingStatusNotificationCopy(params: {
  nextStatus: string;
  bookingRef?: string | null;
  listingTitle?: string | null;
  serviceType?: string | null;
  actorName?: string | null;
  cancellationReason?: string | null;
  driverResponseNote?: string | null;
}): {
  notifType: 'BOOKING_CONFIRMED' | 'BOOKING_UPDATE' | 'BOOKING_ALERT';
  title: string;
  message: string;
} {
  const status = String(params.nextStatus || '').toUpperCase();
  const refPart = params.bookingRef ? ` (${params.bookingRef})` : '';
  const serviceLabel = formatServiceBadgeName(params.serviceType);
  const itemLabel = params.listingTitle || serviceLabel;
  const actor = params.actorName ? ` by ${params.actorName}` : '';

  if (status === 'CONFIRMED') {
    const noteExtra = params.driverResponseNote ? ` Note: "${params.driverResponseNote}".` : '';
    return {
      notifType: 'BOOKING_CONFIRMED',
      title: `✅ ${serviceLabel} Confirmed${refPart}`,
      message: `Great news! Your booking for "${itemLabel}"${refPart} has been accepted & confirmed${actor}.${noteExtra}`,
    };
  }

  if (status === 'DECLINED') {
    const reasonExtra = params.cancellationReason ? ` Reason: ${params.cancellationReason}.` : '';
    return {
      notifType: 'BOOKING_UPDATE',
      title: `⚠️ ${serviceLabel} Declined${refPart}`,
      message: `Your request for "${itemLabel}"${refPart} could not be accepted${actor}.${reasonExtra}`,
    };
  }

  if (status === 'CANCELLED') {
    const reasonExtra = params.cancellationReason ? ` Reason: ${params.cancellationReason}.` : '';
    return {
      notifType: 'BOOKING_UPDATE',
      title: `Booking Cancelled${refPart}`,
      message: `Booking for "${itemLabel}"${refPart} was cancelled${actor}.${reasonExtra}`,
    };
  }

  if (status === 'COMPLETED') {
    return {
      notifType: 'BOOKING_UPDATE',
      title: `🎉 ${serviceLabel} Completed${refPart}`,
      message: `Your "${itemLabel}" booking${refPart} has been marked completed. Thank you for choosing GoRido!`,
    };
  }

  if (status === 'ACTIVE') {
    return {
      notifType: 'BOOKING_UPDATE',
      title: `🚗 ${serviceLabel} In Progress${refPart}`,
      message: `Your "${itemLabel}" booking${refPart} is now active.`,
    };
  }

  return {
    notifType: 'BOOKING_UPDATE',
    title: `${serviceLabel} Status: ${status}${refPart}`,
    message: `Booking for "${itemLabel}"${refPart} is now ${status.toLowerCase().replaceAll('_', ' ')}.`,
  };
}

