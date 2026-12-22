import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  validateCsrfOrigin,
  normalizePakistaniPhone,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function GET(req: NextRequest) {
  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`chkphone:${clientIp}`, 20, 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  try {
    const { searchParams } = new URL(req.url);
    const rawPhone = (searchParams.get('phone') || '').trim();
    const rawEmail = (searchParams.get('email') || '').trim();

    if (!rawPhone && !rawEmail) {
      return NextResponse.json(
        { exists: false, error: 'Phone or email parameter is required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (rawPhone) {
      const norm = normalizePakistaniPhone(rawPhone);
      if (!norm.isValid) {
        return jsonError('Invalid phone number format.', 400);
      }
    }

    if (rawEmail && (rawEmail.length > 150 || !EMAIL_REGEX.test(rawEmail))) {
      return jsonError('Invalid email address format.', 400);
    }

    const sql = getNeonSqlClient();
    let phoneExists = false;
    let emailExists = false;

    if (rawPhone) {
      const norm = normalizePakistaniPhone(rawPhone);
      const userRows = await sql`
        SELECT id::text AS id
        FROM users
        WHERE deleted_at IS NULL
          AND (
            phone = ${norm.waStandard}
            OR phone = ${norm.local}
            OR phone = ${norm.plusStandard}
            OR phone = ${norm.clean}
          )
        UNION ALL
        SELECT id::text AS id
        FROM platform_staff
        WHERE is_active = true
          AND (
            phone = ${norm.waStandard}
            OR phone = ${norm.local}
            OR phone = ${norm.plusStandard}
            OR phone = ${norm.clean}
          )
        LIMIT 1;
      `;

      phoneExists = userRows.length > 0;
    }

    if (rawEmail && !phoneExists) {
      const cleanEmail = rawEmail.toLowerCase();
      const emailRows = await sql`
        SELECT id::text AS id
        FROM users
        WHERE deleted_at IS NULL AND email IS NOT NULL AND LOWER(email) = ${cleanEmail}
        UNION ALL
        SELECT id::text AS id
        FROM platform_staff
        WHERE is_active = true AND email IS NOT NULL AND LOWER(email) = ${cleanEmail}
        LIMIT 1;
      `;
      if (emailRows.length > 0) {
        emailExists = true;
      }
    }

    if (phoneExists || emailExists) {
      return NextResponse.json(
        {
          exists: true,
          matchType: phoneExists ? 'phone' : 'email',
          message: phoneExists
            ? 'An account with this phone number is already registered. Please sign in instead.'
            : 'An account with this email address is already registered. Please sign in instead.',
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        exists: false,
        message: 'Phone number and credentials are available for registration.',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Unable to verify phone/email availability.');
  }
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }
    const rawPhone = typeof body.phone === 'string' ? body.phone : '';
    const rawEmail = typeof body.email === 'string' ? body.email : '';

    const url = new URL(req.url);
    url.searchParams.delete('phone');
    url.searchParams.delete('email');
    if (rawPhone) url.searchParams.set('phone', rawPhone);
    if (rawEmail) url.searchParams.set('email', rawEmail);

    return GET(new NextRequest(url.toString(), { headers: req.headers }));
  } catch {
    return jsonError('Invalid payload.', 400);
  }
}
