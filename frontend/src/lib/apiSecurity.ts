/**
 * GoRido Centralized API Security, RBAC, CSRF, Validation & Error Sanitization Helpers
 * OWASP ASVS Level 2+ Compliant
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, SessionPayload, SessionRole } from '@/lib/session';

export const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(val: unknown): val is string {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

export const isUuid = isValidUuid;

export function jsonError(
  message: string,
  status: number,
  extra?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: message,
      ...(extra || {}),
    },
    {
      status,
      headers: NO_STORE_HEADERS,
    }
  );
}

/**
 * Maps PostgreSQL error codes to safe 4xx responses and never leaks internal SQL/stack details on 500.
 */
export function safeApiError(
  err: unknown,
  publicMessage: string,
  status = 500
): NextResponse {
  const anyErr = err as { code?: string; message?: string; detail?: string } | null;
  const pgCode = anyErr?.code;
  const msg = String(anyErr?.message || '');

  console.error(`[API Error] ${publicMessage}:`, anyErr?.message || err);

  if (pgCode === '22P02' || msg.includes('invalid input syntax for type uuid')) {
    return jsonError('Invalid identifier or input format.', 400, { code: 'INVALID_INPUT' });
  }
  if (pgCode === '23505' || msg.includes('duplicate key value')) {
    return jsonError('A record with these details already exists.', 409, { code: 'DUPLICATE_RECORD' });
  }
  if (pgCode === '23503' || msg.includes('violates foreign key constraint')) {
    return jsonError('Referenced record does not exist.', 400, { code: 'INVALID_REFERENCE' });
  }
  if (pgCode === '23514' || pgCode === '23502') {
    return jsonError('Submitted values violate required field constraints.', 400, { code: 'CONSTRAINT_VIOLATION' });
  }

  return jsonError(publicMessage, status);
}

/**
 * Requires a valid signed session cookie with a canonical UUID user ID.
 */
export async function requireSession(
  req: NextRequest
): Promise<{ session: SessionPayload; error?: never } | { session?: never; error: NextResponse }> {
  const session = await getSessionFromRequest(req);
  if (!session || !isValidUuid(session.id)) {
    return { error: jsonError('Unauthorized: Please sign in to continue.', 401) };
  }
  return { session };
}

/**
 * Requires an authenticated session AND one of the allowed roles.
 */
export async function requireRoles(
  req: NextRequest,
  allowedRoles: readonly SessionRole[]
): Promise<{ session: SessionPayload; error?: never } | { session?: never; error: NextResponse }> {
  const auth = await requireSession(req);
  if (auth.error) return auth;

  if (!allowedRoles.includes(auth.session.role)) {
    return { error: jsonError('Forbidden: Insufficient permissions for this action.', 403) };
  }

  return { session: auth.session };
}

/**
 * Collects trusted origins for CORS / CSRF checks.
 */
export function getAllowedOrigins(req: NextRequest): Set<string> {
  const allowed = new Set<string>();
  if (req.nextUrl?.origin) {
    allowed.add(req.nextUrl.origin.toLowerCase());
  }
  const host = req.headers.get('host');
  if (host) {
    const proto = req.headers.get('x-forwarded-proto') || (host.includes('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
    allowed.add(`${proto}://${host}`.toLowerCase());
    allowed.add(`https://${host}`.toLowerCase());
    allowed.add(`http://${host}`.toLowerCase());
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    try {
      allowed.add(new URL(process.env.NEXT_PUBLIC_APP_URL).origin.toLowerCase());
    } catch {}
  }
  if (process.env.VERCEL_URL) {
    allowed.add(`https://${process.env.VERCEL_URL}`.toLowerCase());
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const entry of process.env.ALLOWED_ORIGINS.split(',')) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      try {
        allowed.add(new URL(trimmed).origin.toLowerCase());
      } catch {
        allowed.add(trimmed.toLowerCase());
      }
    }
  }
  return allowed;
}

/**
 * Validates Origin / Referer / Sec-Fetch-Site headers against CSRF on state-changing HTTP methods.
 * Returns null if valid, or a 403 NextResponse if cross-site / untrusted.
 */
export function validateCsrfOrigin(req: NextRequest): NextResponse | null {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return null;
  }

  const secFetchSite = req.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite.toLowerCase() === 'cross-site') {
    return jsonError('Forbidden: Cross-site request blocked by CSRF policy.', 403, { code: 'CSRF_BLOCKED' });
  }

  const allowed = getAllowedOrigins(req);
  const origin = req.headers.get('origin');
  if (origin) {
    try {
      const parsedOrigin = new URL(origin).origin.toLowerCase();
      if (!allowed.has(parsedOrigin)) {
        return jsonError('Forbidden: Untrusted request origin.', 403, { code: 'CSRF_INVALID_ORIGIN' });
      }
      return null;
    } catch {
      return jsonError('Forbidden: Malformed request origin.', 403, { code: 'CSRF_INVALID_ORIGIN' });
    }
  }

  const referer = req.headers.get('referer');
  if (referer) {
    try {
      const parsedRefOrigin = new URL(referer).origin.toLowerCase();
      if (!allowed.has(parsedRefOrigin)) {
        return jsonError('Forbidden: Untrusted request referer.', 403, { code: 'CSRF_INVALID_REFERER' });
      }
      return null;
    } catch {
      return jsonError('Forbidden: Malformed request referer.', 403, { code: 'CSRF_INVALID_REFERER' });
    }
  }

  return null;
}

export const verifyCsrfOrigin = validateCsrfOrigin;

/**
 * Sanitizes plain text: removes ASCII control chars, strips HTML angle brackets, trims to maxLen.
 */
export function sanitizePlainText(val: unknown, maxLen = 200): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export const sanitizeText = sanitizePlainText;

/**
 * Validates password strength: 8–128 chars, requires at least one letter and one digit.
 */
export function validatePasswordStrength(pw: unknown): { valid: boolean; error?: string } {
  if (typeof pw !== 'string') {
    return { valid: false, error: 'Password is required.' };
  }
  if (pw.length < 8 || pw.length > 128) {
    return { valid: false, error: 'Password must be between 8 and 128 characters.' };
  }
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    return { valid: false, error: 'Password must include at least one letter and one number.' };
  }
  return { valid: true };
}

/**
 * Validates an internal relative link URL (prevents open redirects and javascript: URIs).
 */
export function validateRelativeUrl(url: unknown): { valid: boolean; value: string; error?: string } {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: true, value: '/' };
  }
  const trimmed = url.trim();
  if (
    trimmed.length > 500 ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\x00-\x1F\x7F]/.test(trimmed)
  ) {
    return { valid: false, value: '/', error: 'linkUrl must be a safe relative path starting with /.' };
  }
  return { valid: true, value: trimmed };
}

/**
 * Validates and sanitizes an asset/attachment/avatar URL.
 * Allows ONLY:
 * - https:// URLs
 * - http://localhost or http://127.0.0.1 in non-production environments
 * - Safe single-slash relative paths starting with / (not // or /\)
 * Rejects javascript:, vbscript:, data:, protocol-relative //, and control characters.
 */
export function sanitizeSafeUrl(val: unknown, maxLen = 1000): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > maxLen || /[\x00-\x1F\x7F]/.test(trimmed)) {
    return null;
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.includes('\\')) {
      return null;
    }
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'https:') {
      return trimmed;
    }
    if (
      protocol === 'http:' &&
      process.env.NODE_ENV !== 'production' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Recursively sanitizes string values inside arbitrary JSON metadata objects.
 */
export function sanitizeJsonMetadata(val: unknown, depth = 0): unknown {
  if (depth > 5 || val === null || val === undefined) return null;
  if (typeof val === 'string') return sanitizePlainText(val, 1000);
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'boolean') return val;
  if (Array.isArray(val)) {
    return val.slice(0, 50).map((item) => sanitizeJsonMetadata(item, depth + 1));
  }
  if (typeof val === 'object') {
    const cleanObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>).slice(0, 50)) {
      const cleanKey = sanitizePlainText(k, 80);
      if (!cleanKey || cleanKey === '__proto__' || cleanKey === 'constructor' || cleanKey === 'prototype') {
        continue;
      }
      cleanObj[cleanKey] = sanitizeJsonMetadata(v, depth + 1);
    }
    return cleanObj;
  }
  return null;
}

export function parsePositiveNumber(val: unknown, max = 100_000_000): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0 || num > max) return null;
  return num;
}

export function parseNonNegativeNumber(val: unknown, max = 100_000_000): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > max) return null;
  return num;
}

export function parseIntInRange(val: unknown, min: number, max: number): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

export function parseIsoDate(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(trimmed)) return null;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return trimmed;
}

export function parseEnum<T extends string>(val: unknown, allowed: readonly T[]): T | null {
  if (typeof val !== 'string') return null;
  const upper = val.trim().toUpperCase();
  const matched = allowed.find((item) => item.toUpperCase() === upper);
  return matched ?? null;
}

export function normalizePakistaniPhone(raw: unknown): {
  clean: string;
  waStandard: string;
  local: string;
  plusStandard: string;
  isValid: boolean;
} {
  const digits = String(raw || '').replace(/\D/g, '');
  let waStandard = digits;
  if (digits.startsWith('0092')) {
    waStandard = digits.slice(2);
  } else if (digits.startsWith('0')) {
    waStandard = '92' + digits.slice(1);
  } else if (digits.startsWith('92')) {
    waStandard = digits;
  } else if (digits.length === 10 && digits.startsWith('3')) {
    waStandard = '92' + digits;
  }
  const local = waStandard.startsWith('92') ? '0' + waStandard.slice(2) : waStandard;
  const plusStandard = waStandard ? '+' + waStandard : '';
  const isValid = /^923\d{9}$/.test(waStandard) || (digits.length >= 10 && digits.length <= 15);
  return { clean: digits, waStandard, local, plusStandard, isValid };
}

const STAFF_PERMISSION_SYNONYMS: Record<string, string[]> = {
  'subscription.approve': ['payment.approve', 'approve', 'verify', 'billing.manage'],
  'subscription.reject': ['payment.reject', 'approve', 'verify', 'billing.manage'],
  'billing.manage': ['payment.approve', 'payment.reject', 'payment.view', 'approve'],
  'payment.approve': ['subscription.approve', 'approve', 'verify', 'billing.manage'],
  'payment.reject': ['subscription.reject', 'approve', 'verify', 'billing.manage'],
  'payment.view': ['payment.view_proof', 'payment.history', 'view', 'billing.manage'],
  'promo.manage': ['platform.promos', 'promo', 'website.promos.edit'],
  'platform.promos': ['promo.manage', 'promo', 'website.promos.edit'],
  'website.promos.view': ['website.promos.edit', 'promo.manage', 'platform.promos'],
  'website.promos.edit': ['promo.manage', 'platform.promos'],
  'website.branding.view': ['website.branding.edit'],
  'website.header.view': ['website.header.edit'],
  'website.footer.view': ['website.footer.edit'],
  'website.announcement.view': ['website.announcement.edit'],
  'website.pages.view': ['website.pages.edit'],
  'website.help.view': ['website.help.edit'],
  'website.regions.view': ['website.regions.edit'],
  'website.seo.view': ['website.seo.edit'],
  'platform.featured': ['listing.approve', 'edit'],
  'customer.verify_kyc': ['driver.verify_docs', 'driver.approve', 'verify'],
  'driver.verify_docs': ['customer.verify_kyc', 'driver.approve', 'verify'],
  'customer.view': ['customer.search', 'customer.view_details', 'view'],
  'customer.edit': ['edit'],
  'customer.suspend': ['pause'],
  'listing.view': ['listing.search', 'view'],
  'listing.approve': ['approve'],
  'listing.reject': ['approve'],
  'listing.suspend': ['pause'],
  'listing.activate': ['pause', 'approve'],
  'listing.edit': ['edit'],
  'listing.create': ['edit'],
  'booking.view': ['booking.search', 'booking.view_details', 'view'],
  'booking.update_status': ['approve', 'edit'],
  'complaint.view': ['view', 'contact'],
  'complaint.respond': ['contact'],
  'complaint.resolve': ['contact', 'approve'],
  'complaint.assign': ['contact'],
  'partner.intelligence': ['reports.view_dashboard', 'reports.view_lister', 'analytics'],
  'reports.view_dashboard': ['analytics'],
  'reports.export': ['export'],
};

/**
 * Checks whether an authenticated staff member holds at least one of the required permissions.
 * SUPER_ADMIN always passes; AGENT checks platform_staff.is_active + permissions / ui_permissions
 * (with fallback to users table role = 'AGENT' and full permission synonym support).
 */
export async function hasStaffPermission(
  sql: any,
  session: SessionPayload,
  requiredKeys: string[]
): Promise<boolean> {
  if (session.role === 'SUPER_ADMIN') return true;
  if (session.role !== 'AGENT') return false;

  try {
    const rows = await sql`
      SELECT is_active, permissions, ui_permissions
      FROM platform_staff
      WHERE id::text = ${session.id}
      LIMIT 1;
    `;

    let perms: any = null;
    let uiPerms: any = null;

    if (rows.length > 0) {
      if (!rows[0].is_active) return false;
      perms = rows[0].permissions;
      uiPerms = rows[0].ui_permissions;
    } else {
      // Fallback for legacy AGENT accounts stored in users table
      const userRows = await sql`
        SELECT role, is_blocked, is_deactivated, deleted_at, role_preferences
        FROM users
        WHERE id::text = ${session.id}
        LIMIT 1;
      `.catch(() => []);
      if (
        userRows.length === 0 ||
        userRows[0].role !== 'AGENT' ||
        userRows[0].is_blocked ||
        userRows[0].is_deactivated ||
        userRows[0].deleted_at
      ) {
        return false;
      }
      perms = userRows[0].role_preferences?.permissions || [
        'customer.view',
        'customer.search',
        'listing.view',
        'booking.view',
        'complaint.view',
        'complaint.respond',
      ];
      uiPerms = userRows[0].role_preferences?.uiPermissions || {};
    }

    if (perms && !Array.isArray(perms) && (perms.all === true || perms['*'] === true)) return true;

    const permList: string[] = Array.isArray(perms)
      ? perms.map(String)
      : perms && typeof perms === 'object'
      ? Object.keys(perms).filter((k) => Boolean(perms[k]))
      : [];

    const uiList: string[] = Array.isArray(uiPerms)
      ? uiPerms.map(String)
      : uiPerms && typeof uiPerms === 'object'
      ? Object.keys(uiPerms).filter((k) => Boolean(uiPerms[k]))
      : [];

    const combined = new Set([...permList, ...uiList]);
    if (combined.has('all') || combined.has('*') || combined.has('super_admin')) return true;

    for (const reqKey of requiredKeys) {
      if (combined.has(reqKey)) return true;
      const synonyms = STAFF_PERMISSION_SYNONYMS[reqKey] || [];
      if (synonyms.some((syn) => combined.has(syn))) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Masks sensitive Pakistani IDs (CNIC/license) for public listings.
 */
export function maskSensitiveDocNumber(val: unknown): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const s = val.trim();
  if (s.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, s.length - 4))}${s.slice(-4)}`;
}

export const VALID_BOOKING_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'DISPUTED',
  'DECLINED',
] as const;

export type BookingStatus = (typeof VALID_BOOKING_STATUSES)[number];

export function canTransitionBookingStatus(
  role: string,
  currentStatus: string,
  nextStatus: BookingStatus,
  relations: { isCustomer: boolean; isProvider: boolean; isStaff: boolean }
): boolean {
  if (relations.isStaff || role === 'SUPER_ADMIN' || role === 'AGENT') {
    return true;
  }
  const cur = String(currentStatus || 'PENDING').toUpperCase();
  if (cur === nextStatus) return true;

  if (relations.isProvider && !relations.isCustomer) {
    if (cur === 'PENDING') return nextStatus === 'CONFIRMED' || nextStatus === 'DECLINED' || nextStatus === 'CANCELLED';
    if (cur === 'CONFIRMED') return nextStatus === 'ACTIVE' || nextStatus === 'COMPLETED' || nextStatus === 'CANCELLED';
    if (cur === 'ACTIVE') return nextStatus === 'COMPLETED' || nextStatus === 'DISPUTED';
    return false;
  }

  if (relations.isCustomer) {
    if (cur === 'PENDING' || cur === 'CONFIRMED') return nextStatus === 'CANCELLED';
    if (cur === 'ACTIVE' || cur === 'COMPLETED') return nextStatus === 'DISPUTED';
    return false;
  }

  return false;
}
