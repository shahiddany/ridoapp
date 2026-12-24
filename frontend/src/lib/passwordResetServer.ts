/**
 * Server-only Password Reset Token, 6-Digit OTP, Account Lookup & DB Persistence Helpers
 *
 * Security Properties (OWASP ASVS Level 2+ / NIST SP 800-63B):
 * - Plaintext 6-digit codes and 32-byte URL tokens are NEVER stored in PostgreSQL — only SHA-256 hashes.
 * - Constant-time (`crypto.timingSafeEqual`) hash comparison prevents timing side-channel leaks.
 * - Strict 15-minute expiry (`PASSWORD_RESET_EXPIRY_MINUTES = 15`) and max 5 OTP attempts per token.
 * - Supports both customer/partner accounts (`users`) and admin/staff accounts (`platform_staff`),
 *   plus optional mirror update to `"User"` if present.
 * - Accepts EITHER registered Email OR Phone Number (`0300...` / `+92...` / international digits):
 *   - Phone with registered email -> masks email (`s***@g***.com`) & sends reset email!
 *   - Phone with NO registered email -> returns clear `no_email_linked` status so UI shows helpful guidance.
 */

import crypto from 'crypto';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid, normalizePakistaniPhone } from '@/lib/apiSecurity';
import { hashPasswordV2 } from '@/lib/passwordServer';
import { maskEmailAddress } from '@/lib/mailer';

export const PASSWORD_RESET_EXPIRY_MINUTES = 15;
export const PASSWORD_RESET_MAX_ATTEMPTS = 5;
export const PASSWORD_RESET_RESEND_COOLDOWN_SEC = 45;

export type ResetAccountTable = 'users' | 'platform_staff';

export interface ResolvedResetAccount {
  accountTable: ResetAccountTable;
  accountId: string;
  email: string;
  maskedEmail: string;
  fullName: string;
  phone?: string;
  role: string;
}

export type AccountLookupOutcome =
  | { kind: 'found'; account: ResolvedResetAccount; matchedBy: 'email' | 'phone' }
  | { kind: 'no_email_linked'; accountName: string; maskedPhone: string }
  | { kind: 'blocked' }
  | { kind: 'not_found'; inputType: 'email' | 'phone' };

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

export function constantTimeHashMatches(candidatePlain: string, expectedSha256Hex: string): boolean {
  if (!candidatePlain || !expectedSha256Hex || typeof expectedSha256Hex !== 'string') return false;
  const candidateHex = sha256Hex(candidatePlain.trim());
  const bufA = Buffer.from(candidateHex, 'utf8');
  const bufB = Buffer.from(expectedSha256Hex, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateResetCredentials(): {
  code: string;
  token: string;
  codeHash: string;
  tokenHash: string;
  expiresAtIso: string;
} {
  const codeNum = crypto.randomInt(100000, 1000000);
  const code = String(codeNum);
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAtIso = new Date(
    Date.now() + PASSWORD_RESET_EXPIRY_MINUTES * 60 * 1000
  ).toISOString();

  return {
    code,
    token,
    codeHash: sha256Hex(code),
    tokenHash: sha256Hex(token),
    expiresAtIso,
  };
}

export function isPlausibleEmail(value: string): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 5 || trimmed.length > 160) return false;
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(trimmed);
}

function maskPhoneShort(phone: string): string {
  const clean = String(phone || '').trim();
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 4)}****${clean.slice(-3)}`;
}

let resetTableEnsured = false;

export async function ensurePasswordResetTokensTable(): Promise<void> {
  if (resetTableEnsured) return;
  const sql = getNeonSqlClient();
  await sql`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id UUID PRIMARY KEY,
      account_table TEXT NOT NULL CHECK (account_table IN ('users', 'platform_staff')),
      account_id UUID NOT NULL,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      attempts INT NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      requested_ip TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_pwd_reset_token_hash
    ON password_reset_tokens (token_hash);
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_pwd_reset_account_lookup
    ON password_reset_tokens (account_id, created_at DESC);
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_pwd_reset_email_lookup
    ON password_reset_tokens (LOWER(email), created_at DESC);
  `;
  resetTableEnsured = true;
}

export async function lookupAccountForPasswordReset(rawIdentifier: string): Promise<AccountLookupOutcome> {
  const sql = getNeonSqlClient();
  const trimmed = rawIdentifier.trim();
  const lower = trimmed.toLowerCase();
  const isEmailInput = trimmed.includes('@');
  const phoneNorm = normalizePakistaniPhone(trimmed);
  const hasPhoneDigits = !isEmailInput && phoneNorm.clean.length >= 7;

  const tableFlags = await sql`
    SELECT
      to_regclass('public.users') IS NOT NULL AS has_users,
      to_regclass('public.platform_staff') IS NOT NULL AS has_staff;
  `;
  const hasUsers = Boolean(tableFlags[0]?.has_users);
  const hasStaff = Boolean(tableFlags[0]?.has_staff);

  if (hasUsers) {
    const userRows = isEmailInput
      ? await sql`
          SELECT id, email, phone, full_name, role, is_blocked, is_deactivated, deleted_at
          FROM users
          WHERE LOWER(TRIM(email)) = ${lower}
          ORDER BY deleted_at NULLS FIRST, created_at DESC NULLS LAST
          LIMIT 1;
        `
      : hasPhoneDigits
      ? await sql`
          SELECT id, email, phone, full_name, role, is_blocked, is_deactivated, deleted_at
          FROM users
          WHERE phone IN (${phoneNorm.waStandard}, ${phoneNorm.local}, ${phoneNorm.plusStandard}, ${phoneNorm.clean})
          ORDER BY deleted_at NULLS FIRST, created_at DESC NULLS LAST
          LIMIT 1;
        `
      : [];

    if (userRows.length > 0) {
      const u = userRows[0];
      if (u.is_blocked || u.is_deactivated || u.deleted_at) {
        return { kind: 'blocked' };
      }
      if (isValidUuid(u.id)) {
        const cleanEmail = typeof u.email === 'string' ? u.email.trim().toLowerCase() : '';
        if (!isPlausibleEmail(cleanEmail)) {
          return {
            kind: 'no_email_linked',
            accountName: String(u.full_name || 'GoRido Member'),
            maskedPhone: maskPhoneShort(u.phone || trimmed),
          };
        }
        return {
          kind: 'found',
          matchedBy: isEmailInput ? 'email' : 'phone',
          account: {
            accountTable: 'users',
            accountId: u.id,
            email: cleanEmail,
            maskedEmail: maskEmailAddress(cleanEmail),
            fullName: String(u.full_name || 'GoRido User'),
            phone: u.phone || undefined,
            role: String(u.role || 'CUSTOMER'),
          },
        };
      }
    }
  }

  if (hasStaff) {
    const staffRows = isEmailInput
      ? await sql`
          SELECT id, email, phone, username, full_name, role, is_active
          FROM platform_staff
          WHERE LOWER(TRIM(email)) = ${lower}
          LIMIT 1;
        `
      : hasPhoneDigits
      ? await sql`
          SELECT id, email, phone, username, full_name, role, is_active
          FROM platform_staff
          WHERE phone IN (${phoneNorm.waStandard}, ${phoneNorm.local}, ${phoneNorm.plusStandard}, ${phoneNorm.clean})
          LIMIT 1;
        `
      : await sql`
          SELECT id, email, phone, username, full_name, role, is_active
          FROM platform_staff
          WHERE LOWER(TRIM(username)) = ${lower}
          LIMIT 1;
        `;

    if (staffRows.length > 0) {
      const st = staffRows[0];
      if (!st.is_active) {
        return { kind: 'blocked' };
      }
      if (isValidUuid(st.id)) {
        const cleanEmail = typeof st.email === 'string' ? st.email.trim().toLowerCase() : '';
        if (!isPlausibleEmail(cleanEmail)) {
          return {
            kind: 'no_email_linked',
            accountName: String(st.full_name || 'Staff Member'),
            maskedPhone: maskPhoneShort(st.phone || trimmed),
          };
        }
        return {
          kind: 'found',
          matchedBy: isEmailInput ? 'email' : 'phone',
          account: {
            accountTable: 'platform_staff',
            accountId: st.id,
            email: cleanEmail,
            maskedEmail: maskEmailAddress(cleanEmail),
            fullName: String(st.full_name || 'GoRido Staff'),
            phone: st.phone || undefined,
            role: String(st.role || 'AGENT'),
          },
        };
      }
    }
  }

  return {
    kind: 'not_found',
    inputType: isEmailInput ? 'email' : 'phone',
  };
}

export async function createPasswordResetRecord(params: {
  account: ResolvedResetAccount;
  clientIp: string;
}): Promise<
  | { kind: 'cooldown'; waitSeconds: number }
  | { kind: 'created'; id: string; code: string; token: string; expiresAtIso: string }
> {
  await ensurePasswordResetTokensTable();
  const sql = getNeonSqlClient();

  const recentRows = await sql`
    SELECT created_at
    FROM password_reset_tokens
    WHERE account_id = ${params.account.accountId}::uuid
      AND used_at IS NULL
      AND created_at > NOW() - INTERVAL '45 seconds'
    ORDER BY created_at DESC
    LIMIT 1;
  `;

  if (recentRows.length > 0) {
    const createdMs = new Date(recentRows[0].created_at).getTime();
    const elapsedSec = Math.floor((Date.now() - createdMs) / 1000);
    const waitSeconds = Math.max(5, PASSWORD_RESET_RESEND_COOLDOWN_SEC - elapsedSec);
    return { kind: 'cooldown', waitSeconds };
  }

  // Expire any older unused reset tokens for this account so only the newest code/link works
  await sql`
    UPDATE password_reset_tokens
    SET used_at = NOW()
    WHERE account_id = ${params.account.accountId}::uuid
      AND used_at IS NULL;
  `;

  const creds = generateResetCredentials();
  const recordId = crypto.randomUUID();

  await sql`
    INSERT INTO password_reset_tokens (
      id,
      account_table,
      account_id,
      email,
      code_hash,
      token_hash,
      attempts,
      expires_at,
      requested_ip
    ) VALUES (
      ${recordId}::uuid,
      ${params.account.accountTable},
      ${params.account.accountId}::uuid,
      ${params.account.email},
      ${creds.codeHash},
      ${creds.tokenHash},
      0,
      ${creds.expiresAtIso}::timestamptz,
      ${params.clientIp.slice(0, 64)}
    );
  `;

  return {
    kind: 'created',
    id: recordId,
    code: creds.code,
    token: creds.token,
    expiresAtIso: creds.expiresAtIso,
  };
}

export async function inspectResetUrlToken(rawToken: string): Promise<{
  valid: boolean;
  maskedEmail?: string;
  expiresAt?: string;
  error?: string;
}> {
  if (!rawToken || typeof rawToken !== 'string' || !/^[0-9a-f]{40,128}$/i.test(rawToken.trim())) {
    return { valid: false, error: 'Invalid password reset link.' };
  }

  await ensurePasswordResetTokensTable();
  const sql = getNeonSqlClient();
  const tokenHash = sha256Hex(rawToken.trim());

  const rows = await sql`
    SELECT id, email, expires_at, used_at, attempts
    FROM password_reset_tokens
    WHERE token_hash = ${tokenHash}
    LIMIT 1;
  `;

  if (rows.length === 0) {
    return { valid: false, error: 'This password reset link is invalid or has been replaced by a newer request.' };
  }

  const row = rows[0];
  if (row.used_at) {
    return { valid: false, error: 'This password reset link has already been used. Please sign in or request a new code.' };
  }
  if (Number(row.attempts) >= PASSWORD_RESET_MAX_ATTEMPTS) {
    return { valid: false, error: 'This reset session was locked after too many incorrect attempts. Please request a fresh reset email.' };
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { valid: false, error: 'This password reset link has expired (valid for 15 minutes). Please request a new reset email.' };
  }

  return {
    valid: true,
    maskedEmail: maskEmailAddress(row.email),
    expiresAt: new Date(row.expires_at).toISOString(),
  };
}

export async function applyNewAccountPassword(params: {
  accountTable: ResetAccountTable;
  accountId: string;
  email: string;
  phone?: string;
  newPasswordPlain: string;
}): Promise<void> {
  const sql = getNeonSqlClient();
  const nextHash = hashPasswordV2(params.newPasswordPlain);

  if (params.accountTable === 'platform_staff') {
    await sql`
      UPDATE platform_staff
      SET password_hash = ${nextHash},
          updated_at = NOW()
      WHERE id = ${params.accountId}::uuid;
    `;
  } else {
    await sql`
      UPDATE users
      SET password_hash = ${nextHash},
          updated_at = NOW()
      WHERE id = ${params.accountId}::uuid;
    `;

    // Also keep Prisma "User" table in sync if that optional table exists in the database
    try {
      const reg = await sql`SELECT to_regclass('public."User"') IS NOT NULL AS has_prisma_user;`;
      if (reg[0]?.has_prisma_user) {
        await sql`
          UPDATE "User"
          SET "passwordHash" = ${nextHash},
              "updatedAt" = NOW()
          WHERE id = ${params.accountId}
             OR LOWER(email) = ${params.email.toLowerCase()};
        `.catch(() => {});
      }
    } catch {
      // Optional table not present
    }
  }
}

