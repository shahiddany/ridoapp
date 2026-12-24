import { NextRequest, NextResponse } from 'next/server';
import { BackendApiError, postBackendJson } from '@/lib/backendApi';
import { getSessionRoleForAccount, setSessionCookie } from '@/lib/session';
import { authenticateLegacyAccount } from '@/lib/legacyAuth';
import { setBackendTokenCookie } from '@/lib/backendStaffSession';
import { ensureLegacyUserRow } from '@/lib/legacyUserMirror';
import { logAuditEvent } from '@/lib/auditLogServer';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  validateCsrfOrigin,
  normalizePakistaniPhone,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface BackendProfile {
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
  businessName?: string | null;
  city?: string | null;
  providerSubtype?: 'PICK_AND_DROP' | 'COMMERCIAL_CARGO' | 'CITY_TO_CITY' | null;
}

interface BackendLoginResponse {
  success: boolean;
  data: {
    user: {
      id: string;
      phone: string;
      email?: string | null;
      userType: string;
      accountStatus: string;
      profile?: BackendProfile | null;
    };
    accessToken?: string;
  };
}

export async function GET() {
  return NextResponse.json({ status: 'healthy', route: 'auth/login' }, { headers: NO_STORE_HEADERS });
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const ipLimit = checkRateLimit(`login_ip:${clientIp}`, 25, 15 * 60_000);
  if (!ipLimit.allowed) {
    return rateLimitExceededResponse(ipLimit.retryAfterSec, 'Too many login attempts. Please wait and try again.');
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON request payload.', 400);
    }

    const { identifier, password } = body as { identifier?: unknown; password?: unknown };
    if (typeof identifier !== 'string' || !identifier.trim()) {
      return jsonError('Please enter your phone number or email address.', 400);
    }
    if (typeof password !== 'string' || password.length === 0) {
      return jsonError('Please enter your account password.', 400);
    }

    const trimmed = identifier.trim();
    if (trimmed.length > 150 || password.length > 128) {
      return jsonError('Invalid credential length.', 400);
    }

    const idLimit = checkRateLimit(`login_id:${clientIp}:${trimmed.toLowerCase()}`, 10, 15 * 60_000);
    if (!idLimit.allowed) {
      return rateLimitExceededResponse(idLimit.retryAfterSec, 'Too many failed login attempts for this account. Please try again later.');
    }

    const legacy = await authenticateLegacyAccount(trimmed, password);
    if (legacy.kind === 'blocked') {
      return jsonError('This account has been suspended or deactivated. Please contact GoRido support.', 403);
    }
    if (legacy.kind === 'invalid') {
      return jsonError('Invalid credentials. Please verify your phone/email and password.', 401);
    }
    if (legacy.kind === 'success') {
      const res = NextResponse.json(
        { success: true, user: legacy.user, message: 'Authentication successful.' },
        { headers: NO_STORE_HEADERS }
      );
      await setSessionCookie(res, legacy.user);
      void logAuditEvent({
        actorId: legacy.user.id, actorRole: legacy.user.role, actionType: 'USER_LOGIN_SUCCESS',
        targetResource: 'USER', resourceId: legacy.user.id, ipAddress: clientIp,
        userAgent: req.headers.get('user-agent') || null,
      });
      return res;
    }

    const credentials = trimmed.includes('@')
      ? { email: trimmed.toLowerCase(), password }
      : { phone: normalizePakistaniPhone(trimmed).waStandard, password };

    let result: BackendLoginResponse | null = null;
    try {
      result = await postBackendJson<BackendLoginResponse>('/auth/login', credentials);
    } catch (error) {
      if (error instanceof BackendApiError && error.status >= 400 && error.status < 500) {
        return jsonError(error.message, error.status);
      }
      // Fallback: Authenticate directly against Neon DB when standalone NestJS backend is not running
      const legacy = await authenticateLegacyAccount(String(identifier), String(password));
      if (legacy.kind === 'success') {
        const u = legacy.user;
        const res = NextResponse.json(
          {
            success: true,
            user: {
              id: u.id,
              phone: u.phone,
              email: u.email || undefined,
              name: u.name,
              role: u.role,
              providerSubtype: u.providerSubtype || undefined,
              city: u.city || undefined,
              businessName: u.businessName || undefined,
            },
          },
          { headers: NO_STORE_HEADERS }
        );
        await setSessionCookie(res, {
          id: u.id,
          phone: u.phone,
          email: u.email,
          name: u.name,
          role: u.role,
          providerSubtype: u.providerSubtype,
          city: u.city,
        });
        return res;
      }
      if (legacy.kind === 'blocked') {
        return jsonError('Your account has been blocked or deactivated.', 403);
      }
      return jsonError('Invalid phone/email or password.', 401);
    }

    const backendUser = result.data.user;
    const profile = backendUser.profile || undefined;
    const role = getSessionRoleForAccount(backendUser.userType, profile?.providerSubtype || null);
    if (!role) {
      console.error('Login backend returned an unsupported account role.');
      return jsonError('This account type cannot sign in here.', 403);
    }
    const name =
      profile?.displayName ||
      [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') ||
      profile?.businessName ||
      backendUser.phone;

    const matchedUser = {
      id: backendUser.id,
      phone: backendUser.phone,
      email: backendUser.email || undefined,
      name,
      role,
      providerSubtype: profile?.providerSubtype || undefined,
      city: profile?.city || undefined,
      accountStatus: backendUser.accountStatus,
    };

    logAuditEvent({
      actorId: matchedUser.id,
      actorRole: matchedUser.role,
      actionType: 'USER_LOGIN_SUCCESS',
      targetResource: 'USER',
      resourceId: matchedUser.id,
      ipAddress: clientIp,
      userAgent: req.headers.get('user-agent') || null,
    }).catch(() => {});

    const res = NextResponse.json(
      { success: true, user: matchedUser, message: 'Authentication successful.' },
      { headers: NO_STORE_HEADERS }
    );

    try {
      await setSessionCookie(res, {
        id: matchedUser.id,
        phone: matchedUser.phone,
        email: matchedUser.email,
        name: matchedUser.name,
        role: matchedUser.role,
        providerSubtype: matchedUser.providerSubtype,
        city: matchedUser.city,
      });
    } catch {
      console.error('Login session could not be established.');
      return jsonError('Authentication could not establish a secure session.', 503);
    }

    if (result.data.accessToken) setBackendTokenCookie(res, result.data.accessToken);
    await ensureLegacyUserRow({ id: matchedUser.id, phone: matchedUser.phone, name: matchedUser.name, role: matchedUser.role, providerSubtype: matchedUser.providerSubtype, city: matchedUser.city }).catch(() => {});

    return res;
  } catch {
    console.error('Authentication request failed.');
    return jsonError('Authentication failed. Please try again.', 500);
  }
}
