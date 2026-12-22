import { NextRequest, NextResponse } from 'next/server';
import { BackendApiError, postBackendJson } from '@/lib/backendApi';
import { setSessionCookie, SessionRole } from '@/lib/session';
import { setBackendTokenCookie } from '@/lib/backendStaffSession';
import { ensureLegacyUserRow } from '@/lib/legacyUserMirror';
import { getNeonSqlClient } from '@/lib/db';
import { hashPasswordV2 } from '@/lib/passwordServer';
import { logAuditEvent } from '@/lib/auditLogServer';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  validateCsrfOrigin,
  sanitizePlainText,
  validatePasswordStrength,
  normalizePakistaniPhone,
  parseEnum,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED_REGISTER_ROLES = ['CUSTOMER', 'LISTER', 'DRIVER', 'PROVIDER'] as const;
const PRIVILEGED_ROLES = ['SUPER_ADMIN', 'AGENT', 'ADMIN'] as const;
const ALLOWED_PROVIDER_SUBTYPES = ['PICK_AND_DROP', 'COMMERCIAL_CARGO', 'CITY_TO_CITY'] as const;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function GET() {
  return NextResponse.json({ status: 'healthy', route: 'auth/register' }, { headers: NO_STORE_HEADERS });
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`reg:${clientIp}`, 10, 15 * 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec, 'Too many registration attempts. Please try again later.');
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON request payload.', 400);
    }

    const {
      name,
      fullName,
      phone,
      email,
      password,
      role,
      city,
      businessName,
      providerSubtype,
    } = body as Record<string, unknown>;

    const cleanName = sanitizePlainText(name ?? fullName, 100);
    if (cleanName.length < 2) {
      return jsonError('Full name (at least 2 characters) and phone number are required.', 400);
    }

    const normPhone = normalizePakistaniPhone(phone);
    if (!phone || !normPhone.isValid) {
      return jsonError('Please provide a valid phone number (e.g. 03001234567).', 400);
    }

    let cleanEmail: string | null = null;
    if (email !== undefined && email !== null && String(email).trim() !== '') {
      const candidateEmail = String(email).trim().toLowerCase();
      if (candidateEmail.length > 150 || !EMAIL_REGEX.test(candidateEmail)) {
        return jsonError('Please provide a valid email address.', 400);
      }
      cleanEmail = candidateEmail;
    }

    // Strict role allowlist — prevent privilege escalation
    const requestedRole = role ? String(role).trim().toUpperCase() : 'CUSTOMER';
    if ((PRIVILEGED_ROLES as readonly string[]).includes(requestedRole)) {
      return jsonError('Forbidden: Privileged roles cannot be self-registered.', 403);
    }
    const cleanRole = parseEnum(requestedRole, ALLOWED_REGISTER_ROLES);
    if (!cleanRole) {
      return jsonError('Invalid account role selected.', 400);
    }

    // Require strong password (never fall back to default password)
    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) {
      return jsonError(pwCheck.error || 'A strong password (min 8 chars with letter & number) is required.', 400);
    }

    let cleanSubtype: (typeof ALLOWED_PROVIDER_SUBTYPES)[number] | null = null;
    if (cleanRole === 'PROVIDER') {
      cleanSubtype = parseEnum(providerSubtype || 'PICK_AND_DROP', ALLOWED_PROVIDER_SUBTYPES);
      if (!cleanSubtype) {
        return jsonError('Invalid providerSubtype.', 400);
      }
    }

    const cleanCity = sanitizePlainText(city, 50) || 'Karachi';
    const cleanBusiness = businessName ? sanitizePlainText(businessName, 150) : null;
    const sql = getNeonSqlClient();

    // Check if WhatsApp OTP verification is required by system_settings (`whatsapp_verification`) or already verified in otp_verifications
    let waOtpRequired = false;
    try {
      const settingRows = await sql`
        SELECT key, value
        FROM system_settings
        WHERE key IN ('whatsapp_verification', 'whatsapp_verification_enabled', 'general_settings')
        LIMIT 5;
      `;
      for (const sr of settingRows) {
        if (
          sr.value === true ||
          sr.value?.enabled === true ||
          sr.value?.whatsappVerificationEnabled === true
        ) {
          waOtpRequired = true;
        }
      }
    } catch {}

    let isOtpVerifiedInDb = false;
    try {
      const otpRows = await sql`
        SELECT id FROM otp_verifications
        WHERE (phone = ${normPhone.waStandard} OR phone = ${normPhone.local} OR phone = ${normPhone.plusStandard})
          AND status = 'VERIFIED'
        ORDER BY updated_at DESC NULLS LAST, created_at DESC
        LIMIT 1;
      `;
      isOtpVerifiedInDb = otpRows.length > 0;
    } catch {}

    if (waOtpRequired && !isOtpVerifiedInDb) {
      return jsonError('WhatsApp OTP verification is required before registering.', 400);
    }

    const existing = await sql`
      SELECT id FROM users
      WHERE (
        phone IN (${normPhone.waStandard}, ${normPhone.local}, ${normPhone.plusStandard}, ${normPhone.clean})
        OR (${cleanEmail}::text IS NOT NULL AND LOWER(email::text) = LOWER(${cleanEmail}))
      )
        AND deleted_at IS NULL
      UNION ALL
      SELECT id FROM platform_staff
      WHERE (
        phone IN (${normPhone.waStandard}, ${normPhone.local}, ${normPhone.plusStandard}, ${normPhone.clean})
        OR (${cleanEmail}::text IS NOT NULL AND LOWER(email::text) = LOWER(${cleanEmail}))
      )
      LIMIT 1;
    `;
    if (existing.length > 0) {
      return jsonError('An account with this phone number or email already exists.', 409);
    }

    const passwordHash = hashPasswordV2(String(password));
    const inserted = await sql`
      INSERT INTO users (
        phone, email, password_hash, full_name, business_name,
        role, provider_subtype, city, country_code, kyc_status,
        phone_verified, created_at, updated_at
      )
      VALUES (
        ${normPhone.waStandard},
        ${cleanEmail},
        ${passwordHash},
        ${cleanName},
        ${cleanBusiness},
        ${cleanRole}::user_role_enum,
        ${cleanSubtype}::provider_subtype_enum,
        ${cleanCity},
        'PK',
        'UNVERIFIED'::kyc_status_enum,
        ${isOtpVerifiedInDb},
        NOW(),
        NOW()
      )
      RETURNING id, phone, email, phone_verified;
    `;

    const backendResponse = {
      success: true,
      data: {
        user: {
          id: String(inserted[0].id),
          phone: String(inserted[0].phone),
          email: inserted[0].email ? String(inserted[0].email) : null,
        },
        accessToken: undefined as string | undefined,
      },
    };

    const userId = backendResponse.data.user.id;

    logAuditEvent({
      actorId: userId,
      actorRole: cleanRole,
      actionType: 'USER_REGISTERED',
      targetResource: 'USER',
      resourceId: userId,
      ipAddress: clientIp,
      userAgent: req.headers.get('user-agent') || null,
      stateDelta: { role: cleanRole, city: cleanCity },
    }).catch((e) => console.warn('Audit log error:', e));

    const userPayload = {
      id: userId,
      phone: backendResponse.data.user.phone,
      email: backendResponse.data.user.email || undefined,
      name: cleanName,
      role: cleanRole as SessionRole,
      providerSubtype: cleanSubtype || undefined,
      city: cleanCity,
    };

    const res = NextResponse.json(
      {
        success: true,
        userId,
        user: {
          ...userPayload,
          businessName: cleanBusiness || undefined,
          kycStatus: 'UNVERIFIED',
        },
        message: 'Account successfully registered. Phone verification may be required before account actions are enabled.',
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );

    try {
      await setSessionCookie(res, userPayload);
    } catch {
      console.error('Registration session could not be established.');
      return jsonError('Registration could not establish a secure session.', 503);
    }
    if (backendResponse.data.accessToken) setBackendTokenCookie(res, backendResponse.data.accessToken);
    await ensureLegacyUserRow({ id: userId, phone: userPayload.phone, name: cleanName, role: cleanRole, providerSubtype: cleanSubtype, city: cleanCity }).catch(() => {});
    return res;
  } catch (error) {
    return safeApiError(error, 'Registration failed. Please try again.');
  }
}
