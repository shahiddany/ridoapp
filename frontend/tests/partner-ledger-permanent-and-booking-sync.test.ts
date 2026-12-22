import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  normalizeLedgerCategory,
  sanitizeLedgerAttachment,
} from '../src/lib/partnerLedgerSync';

const ROOT = path.resolve(__dirname, '..');
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Partner Lifetime Sales Log: Instant Visibility, LocalStorage Photo Staging, Immutable Retention & Confirmed Booking Sync', () => {
  it('defaults Sales Log to All-Time ("") so newly saved records appear immediately regardless of handover date', () => {
    const hubSrc = readSrc('src/components/PartnerRentalLedgerHub.tsx');
    expect(hubSrc).toContain("const [monthFilter, setMonthFilter] = useState('')");
    expect(hubSrc).toContain('return [savedRecord, ...filtered]');
    expect(hubSrc).toContain('View Full Log');
  });

  it('stages selected log photos in localStorage first and uploads to /api/upload only inside handleCreateRecord on Save', () => {
    const hubSrc = readSrc('src/components/PartnerRentalLedgerHub.tsx');
    expect(hubSrc).toContain('rido_ledger_staged_draft_');
    expect(hubSrc).toContain('localStorage.setItem(draftStorageKey');
    expect(hubSrc).toContain('clearStagedDraftFromLocalStorage()');

    // handleUploadDoc must NOT call fetch('/api/upload') immediately
    const uploadDocStart = hubSrc.indexOf('const handleUploadDoc = async');
    const commitStart = hubSrc.indexOf('const commitStagedPhotoOnSave = async');
    expect(uploadDocStart).toBeGreaterThan(0);
    expect(commitStart).toBeGreaterThan(uploadDocStart);

    const uploadDocBody = hubSrc.slice(uploadDocStart, commitStart);
    expect(uploadDocBody).not.toContain("fetch('/api/upload'");

    // commitStagedPhotoOnSave MUST call fetch('/api/upload') and be invoked in handleCreateRecord
    const commitBody = hubSrc.slice(commitStart, hubSrc.indexOf('const computeSuggestedRate'));
    expect(commitBody).toContain("fetch('/api/upload'");
    expect(hubSrc).toContain("commitStagedPhotoOnSave('CNIC_FRONT'");
    expect(hubSrc).toContain("commitStagedPhotoOnSave('EXTRA'");
  });

  it('guarantees lifetime permanent retention: removes delete button in UI and blocks DELETE in /api/rental-ledger', () => {
    const hubSrc = readSrc('src/components/PartnerRentalLedgerHub.tsx');
    expect(hubSrc).not.toContain('handleDeleteRecord');
    expect(hubSrc).not.toContain('method: \'DELETE\'');

    const apiSrc = readSrc('src/app/api/rental-ledger/route.ts');
    expect(apiSrc).not.toContain('DELETE FROM partner_rental_ledger');
    expect(apiSrc).toContain('permanent lifetime records and cannot be deleted');
  });

  it('automatically syncs confirmed online bookings into partner_rental_ledger across all booking confirmation routes', () => {
    expect(readSrc('src/app/api/bookings/route.ts')).toContain('syncConfirmedBookingToPartnerLedger');
    expect(readSrc('src/app/api/bookings/[id]/route.ts')).toContain('syncConfirmedBookingToPartnerLedger');
    expect(readSrc('src/app/api/intercity/book/route.ts')).toContain('syncConfirmedBookingToPartnerLedger');
    expect(readSrc('src/app/api/rental-ledger/route.ts')).toContain('backfillConfirmedBookingsForPartner');
  });

  it('normalizes ledger categories and sanitizes attachments safely', () => {
    expect(normalizeLedgerCategory('INTERCITY')).toBe('CITY_TO_CITY');
    expect(normalizeLedgerCategory('SHUTTLE')).toBe('PICK_AND_DROP');
    expect(normalizeLedgerCategory('MOVERS')).toBe('HOME_SHIFTING');
    expect(normalizeLedgerCategory('DRIVER')).toBe('HIRE_A_DRIVER');
    expect(normalizeLedgerCategory('RENT_A_CAR')).toBe('RENT_A_CAR');

    expect(
      sanitizeLedgerAttachment('https://res.cloudinary.com/demo/image/upload/v1/id.webp')
    ).toBe('https://res.cloudinary.com/demo/image/upload/v1/id.webp');
    expect(sanitizeLedgerAttachment('javascript:alert(1)')).toBeNull();
  });
});

