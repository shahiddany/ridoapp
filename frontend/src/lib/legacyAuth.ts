import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid, normalizePakistaniPhone } from '@/lib/apiSecurity';
import { verifyPasswordServer } from '@/lib/passwordServer';
import { SessionRole, VALID_SESSION_ROLES } from '@/lib/session';

type LegacyUser = {
  id: string;
  phone: string;
  email?: string;
  name: string;
  role: SessionRole;
  city?: string;
  businessName?: string;
  providerSubtype?: 'PICK_AND_DROP' | 'COMMERCIAL_CARGO' | 'CITY_TO_CITY';
  countryCode?: string;
  kycStatus?: string;
  phoneVerified?: boolean;
  permissions?: unknown;
  uiPermissions?: unknown;
  isStaff?: boolean;
};

type LegacyAuthResult =
  | { kind: 'not_found' }
  | { kind: 'invalid' }
  | { kind: 'blocked' }
  | { kind: 'success'; user: LegacyUser };

function isSessionRole(value: unknown): value is SessionRole {
  return typeof value === 'string' && (VALID_SESSION_ROLES as readonly string[]).includes(value);
}

async function getLegacyTables() {
  const sql = getNeonSqlClient();
  const rows = await sql`
    SELECT to_regclass('public.users') IS NOT NULL AS has_users,
      to_regclass('public.platform_staff') IS NOT NULL AS has_staff;
  `;
  return { hasUsers: Boolean(rows[0].has_users), hasStaff: Boolean(rows[0].has_staff) };
}

export async function authenticateLegacyAccount(
  identifier: string,
  password: string,
  staffOnly = false
): Promise<LegacyAuthResult> {
  const sql = getNeonSqlClient();
  const cleanIdentifier = identifier.trim().toLowerCase();
  const phone = normalizePakistaniPhone(identifier);
  const hasPhoneDigits = !identifier.includes('@') && phone.clean.length >= 7;
  const tables = await getLegacyTables();

  if (!staffOnly && tables.hasUsers) {
    const rows = await sql`
      SELECT id, phone, email, password_hash, full_name, business_name, role,
        provider_subtype, city, country_code, kyc_status, phone_verified,
        is_blocked, is_deactivated, deleted_at
      FROM users
      WHERE LOWER(email) = ${cleanIdentifier}
        OR (${hasPhoneDigits} AND phone IN (${phone.waStandard}, ${phone.local}, ${phone.plusStandard}, ${phone.clean}))
      LIMIT 1;
    `;
    if (rows.length) {
      const row = rows[0];
      if (row.is_blocked || row.is_deactivated || row.deleted_at) return { kind: 'blocked' };
      if (!isValidUuid(row.id) || !isSessionRole(row.role) || !verifyPasswordServer(password, row.password_hash).valid) {
        return { kind: 'invalid' };
      }
      return {
        kind: 'success',
        user: {
          id: row.id, phone: row.phone, email: row.email || undefined, name: row.full_name,
          role: row.role, businessName: row.business_name || undefined,
          providerSubtype: row.provider_subtype || undefined, city: row.city || undefined,
          countryCode: row.country_code || undefined, kycStatus: row.kyc_status || undefined,
          phoneVerified: Boolean(row.phone_verified),
        },
      };
    }
  }

  if (!tables.hasStaff) return { kind: 'not_found' };
  const rows = await sql`
    SELECT id, phone, email, password_hash, full_name, role, city, permissions, ui_permissions, is_active
    FROM platform_staff
    WHERE LOWER(username) = ${cleanIdentifier}
      OR LOWER(email) = ${cleanIdentifier}
      OR (${hasPhoneDigits} AND phone IN (${phone.waStandard}, ${phone.local}, ${phone.plusStandard}, ${phone.clean}))
    LIMIT 1;
  `;
  if (!rows.length) return { kind: 'not_found' };
  const staff = rows[0];
  if (!staff.is_active) return { kind: 'blocked' };
  if (!isValidUuid(staff.id) || (staff.role !== 'SUPER_ADMIN' && staff.role !== 'AGENT') ||
      !verifyPasswordServer(password, staff.password_hash).valid) return { kind: 'invalid' };
  return {
    kind: 'success',
    user: {
      id: staff.id, phone: staff.phone, email: staff.email || undefined, name: staff.full_name,
      role: staff.role, city: staff.city || undefined, permissions: staff.permissions,
      uiPermissions: staff.ui_permissions, isStaff: true,
    },
  };
}

export async function getLegacySessionUser(id: string, role: SessionRole): Promise<LegacyAuthResult> {
  const sql = getNeonSqlClient();
  const tables = await getLegacyTables();
  if (tables.hasStaff && (role === 'SUPER_ADMIN' || role === 'AGENT')) {
    const staffRows = await sql`
      SELECT id, phone, email, full_name, role, city, desk, employee_id, permissions, ui_permissions, is_active
      FROM platform_staff WHERE id = ${id}::uuid LIMIT 1;
    `;
    if (staffRows.length) {
      const staff = staffRows[0];
      if (!staff.is_active || staff.role !== role) return { kind: 'blocked' };
      return {
        kind: 'success',
        user: {
          id: staff.id, phone: staff.phone, email: staff.email || undefined, name: staff.full_name,
          role, city: staff.city || undefined, permissions: staff.permissions,
          uiPermissions: staff.ui_permissions, isStaff: true,
          ...({ desk: staff.desk || undefined, staffId: staff.employee_id || undefined } as any),
        },
      };
    }
  }
  if (!tables.hasUsers) return { kind: 'not_found' };
  const rows = await sql`
    SELECT id, phone, email, full_name, business_name, role, provider_subtype, city,
      country_code, kyc_status, phone_verified, is_blocked, is_deactivated, deleted_at,
      approved_services, avatar_url, currency, language, default_promo_code, default_promo_expires_at,
      cnic_number, license_number
    FROM users WHERE id = ${id}::uuid LIMIT 1;
  `;
  if (!rows.length) return { kind: 'not_found' };
  const row = rows[0];
  if (row.is_blocked || row.is_deactivated || row.deleted_at || row.role !== role) return { kind: 'blocked' };
  return {
    kind: 'success',
    user: {
      id: row.id, phone: row.phone, email: row.email || undefined, name: row.full_name,
      role, businessName: row.business_name || undefined, providerSubtype: row.provider_subtype || undefined,
      city: row.city || undefined, countryCode: row.country_code || 'PK', kycStatus: row.kyc_status,
      phoneVerified: Boolean(row.phone_verified),
      ...{
        approvedServices: row.approved_services || [], avatarUrl: row.avatar_url || undefined,
        currency: row.currency || 'PKR', language: row.language || 'English',
        defaultPromoCode: row.default_promo_code || undefined,
        defaultPromoExpiresAt: row.default_promo_expires_at || undefined,
        cnicNumber: row.cnic_number || undefined,
        nationalId: row.cnic_number || undefined,
        licenseNumber: row.license_number || undefined,
      },
    },
  };
}
