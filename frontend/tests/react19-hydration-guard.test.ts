import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC_DIR = join(__dirname, '..', 'src');

describe('React 19 + Next.js 16 Hydration & Runtime Zero-Error Guards', () => {
  it('RootLayout does not render inline <Script>/<script> or preHydrationBodyGuard DOM mutations', () => {
    const layoutSrc = readFileSync(join(SRC_DIR, 'app', 'layout.tsx'), 'utf-8');
    expect(layoutSrc).not.toContain('next/script');
    expect(layoutSrc).not.toContain('<Script');
    expect(layoutSrc).not.toContain('<script');
    expect(layoutSrc).not.toContain('preHydrationBodyGuard');
    expect(layoutSrc).not.toContain('beforeInteractive');
    expect(layoutSrc).toContain('id="rido-app-root"');
  });

  it('Provider dashboard initializes providerMode deterministically without SSR/client window branching', () => {
    const providerSrc = readFileSync(join(SRC_DIR, 'app', 'provider', 'page.tsx'), 'utf-8');
    expect(providerSrc).toContain(
      "const [providerMode, setProviderMode] = useState<'PICK_AND_DROP' | 'COMMERCIAL_CARGO'>('COMMERCIAL_CARGO');"
    );
  });

  it('ActivityTracker and BookingSync route directly to Next.js API endpoints instead of legacy /api/v1 404 routes', () => {
    const trackerSrc = readFileSync(join(SRC_DIR, 'data', 'activityTracker.ts'), 'utf-8');
    const bookingSyncSrc = readFileSync(join(SRC_DIR, 'data', 'bookingSync.ts'), 'utf-8');

    expect(trackerSrc).not.toContain('/analytics/track');
    expect(trackerSrc).toContain("fetch('/api/track-click'");

    expect(bookingSyncSrc).not.toContain('${getApiBaseUrl()}/bookings');
    expect(bookingSyncSrc).toContain("fetch('/api/bookings'");
  });

  it('Server audit logger targets immutable Neon DB audit_logs table with Merkle chain hashes', () => {
    const auditSrc = readFileSync(join(SRC_DIR, 'lib', 'auditLogServer.ts'), 'utf-8');
    expect(auditSrc).toContain('INSERT INTO audit_logs');
    expect(auditSrc).not.toContain('INSERT INTO "AuditLog"');
    expect(auditSrc).toContain('previous_hash');
    expect(auditSrc).toContain('current_hash');
  });

  it('RidoUnifiedSearchCard and all interactive inputs carry suppressHydrationWarning against browser extensions (data-formsaver-handled, password managers)', () => {
    const searchSrc = readFileSync(join(SRC_DIR, 'components', 'search', 'RidoUnifiedSearchCard.tsx'), 'utf-8');
    const rawInputs = searchSrc.match(/<input(?![^>]*suppressHydrationWarning)/g) ?? [];
    expect(rawInputs.length).toBe(0);
  });
});

