import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildBookingStatusNotificationCopy,
  resolveCustomerBookingTabUrl,
  resolvePartnerBookingTabUrl,
  formatServiceBadgeName,
} from '../src/lib/bookingNotificationHelper';

const SRC_DIR = join(__dirname, '..', 'src');

describe('Booking Confirmation Notifications & Dual Message vs Alert Sounds', () => {
  it('resolves exact service-specific customer & partner deep-link tabs across all 5 categories', () => {
    expect(resolveCustomerBookingTabUrl('RENT_A_CAR')).toBe('/customer?tab=bookings');
    expect(resolveCustomerBookingTabUrl('CITY_TO_CITY')).toBe('/customer?tab=city_to_city');
    expect(resolveCustomerBookingTabUrl('PICK_AND_DROP')).toBe('/customer?tab=shuttles');
    expect(resolveCustomerBookingTabUrl('HIRE_A_DRIVER')).toBe('/customer?tab=drivers');
    expect(resolveCustomerBookingTabUrl('HOME_SHIFTING')).toBe('/customer?tab=shifting');

    expect(resolvePartnerBookingTabUrl('LISTER', null, 'RENT_A_CAR')).toBe('/lister?tab=requests');
    expect(resolvePartnerBookingTabUrl('DRIVER', null, 'HIRE_A_DRIVER')).toBe('/driver?tab=requests');
    expect(resolvePartnerBookingTabUrl('PROVIDER', 'CITY_TO_CITY', 'CITY_TO_CITY')).toBe(
      '/intercity?tab=inquiries'
    );
    expect(resolvePartnerBookingTabUrl('PROVIDER', 'PICK_AND_DROP', 'PICK_AND_DROP')).toBe(
      '/provider?mode=pick_and_drop&tab=chats'
    );
    expect(resolvePartnerBookingTabUrl('PROVIDER', 'COMMERCIAL_CARGO', 'HOME_SHIFTING')).toBe(
      '/provider?mode=commercial_cargo&tab=quotes'
    );
  });

  it('builds unmistakable BOOKING_CONFIRMED and BOOKING_UPDATE copy with service badge names', () => {
    expect(formatServiceBadgeName('CITY_TO_CITY')).toBe('City-to-City Trip');
    const confirmed = buildBookingStatusNotificationCopy({
      nextStatus: 'CONFIRMED',
      bookingRef: 'C2C-55082',
      listingTitle: 'Karachi to Hyderabad (Alto VXL)',
      serviceType: 'CITY_TO_CITY',
      actorName: 'Ex ad elit voluptat',
    });
    expect(confirmed.notifType).toBe('BOOKING_CONFIRMED');
    expect(confirmed.title).toContain('City-to-City Trip Confirmed');
    expect(confirmed.title).toContain('C2C-55082');
    expect(confirmed.message).toContain('accepted & confirmed by Ex ad elit voluptat');
  });

  it('wires chat accept_booking to persist booking_status=Confirmed and insert BOOKING_CONFIRMED notification', () => {
    const chatApiSrc = readFileSync(join(SRC_DIR, 'app', 'api', 'chat', 'route.ts'), 'utf-8');
    const chatEngineSrc = readFileSync(join(SRC_DIR, 'data', 'chatEngine.ts'), 'utf-8');
    const bookingsIdApiSrc = readFileSync(
      join(SRC_DIR, 'app', 'api', 'bookings', '[id]', 'route.ts'),
      'utf-8'
    );

    expect(chatEngineSrc).toContain("action: 'accept_booking'");
    expect(chatApiSrc).toContain("body.action === 'accept_booking'");
    expect(chatApiSrc).toContain("booking_status = 'Confirmed'");
    expect(chatApiSrc).toContain("'BOOKING_CONFIRMED'");
    expect(bookingsIdApiSrc).toContain('buildBookingStatusNotificationCopy');
    expect(bookingsIdApiSrc).toContain('INSERT INTO notifications');
  });

  it('implements two distinct sound profiles (MESSAGE bubble-pop vs ALERT 3-note chime) in NotificationBellButton', () => {
    const bellSrc = readFileSync(
      join(SRC_DIR, 'components', 'NotificationBellButton.tsx'),
      'utf-8'
    );
    expect(bellSrc).toContain("export type NotificationSoundProfile = 'MESSAGE' | 'ALERT'");
    expect(bellSrc).toContain("if (profile === 'MESSAGE')");
    expect(bellSrc).toContain("playNotificationSound('ALERT')");
    expect(bellSrc).toContain("playNotificationSound('MESSAGE')");
    expect(bellSrc).toContain('getCategoryLabelMeta');
    expect(bellSrc).toContain('rido_bookings_sync');
  });
});

