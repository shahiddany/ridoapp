import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  validateCsrfOrigin,
  validatePasswordStrength,
} from '@/lib/apiSecurity';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from '@/lib/rateLimit';
import { logAuditEvent } from '@/lib/auditLogServer';
import { sendPasswordChangedConfirmationEmail } from '@/lib/mailer';
import {
  PASSWORD_RESET_MAX_ATTEMPTS,
  ResetAccountTable,
  applyNewAccountPassword,
  constantTimeHashMatches,
  ensurePasswordResetTokensTable,
  inspectResetUrlToken,
  lookupAccountForPasswordReset,
  sha256Hex,
} from '@/lib/passwordResetServer';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const clientIp = getClientIp(req);
  const limit = checkRateLimit(`pwd_inspect_ip:${clientIp}`, 30, 15 * 60_000);
  if (!limit.allowed) {
    return rateLimitExceededResponse(limit.retryAfterSec);
  }

  try {
    const token = req.nextUrl.searchParams.get('token') || '';
    const status = await inspectResetUrlToken(token);
    if (!status.valid) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: status.error || 'Invalid or expired reset link.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        valid: true,
        maskedEmail: status.maskedEmail,
        expiresAt: status.expiresAt,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Could not verify password reset link.');
  }
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const ipLimit = checkRateLimit(`pwd_reset_submit_ip:${clientIp}`, 15, 15 * 60_000);
  if (!ipLimit.allowed) {
    return rateLimitExceededResponse(
      ipLimit.retryAfterSec,
      'Too many password reset verification attempts. Please wait and try again.'
    );
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON request payload.', 400);
    }

    const { token, identifier, code, newPassword } = body as {
      token?: unknown;
      identifier?: unknown;
      code?: unknown;
      newPassword?: unknown;
    };

    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      return jsonError(strength.error || 'Please choose a stronger password.', 400, {
        code: 'WEAK_PASSWORD',
      });
    }
    const cleanNewPassword = String(newPassword);

    await ensurePasswordResetTokensTable();
    const sql = getNeonSqlClient();

    let verifiedRow: {
      id: string;
      account_table: ResetAccountTable;
      account_id: string;
      email: string;
    } | null = null;
    let resolvedFullName = 'GoRido Member';
    let resolvedRole = 'CUSTOMER';

    // Mode A: Direct 1-click URL token from email (`/reset-password?token=...`)
    if (typeof token === 'string' && token.trim().length > 0) {
      const cleanToken = token.trim();
      if (!/^[0-9a-f]{40,128}$/i.test(cleanToken)) {
        return jsonError('Invalid password reset link.', 400, { code: 'INVALID_TOKEN' });
      }
      const tokenHash = sha256Hex(cleanToken);
      const rows = await sql`
        SELECT id, account_table, account_id, email, token_hash, attempts, expires_at, used_at
        FROM password_reset_tokens
        WHERE token_hash = ${tokenHash}
        LIMIT 1;
      `;

      if (rows.length === 0) {
        return jsonError(
          'This reset link is invalid or has been replaced by a newer reset request.',
          400,
          { code: 'INVALID_TOKEN' }
        );
      }

      const row = rows[0];
      if (row.used_at) {
        return jsonError(
          'This password reset link has already been used. Please sign in with your new password.',
          400,
          { code: 'TOKEN_ALREADY_USED' }
        );
      }
      if (Number(row.attempts) >= PASSWORD_RESET_MAX_ATTEMPTS) {
        return jsonError(
          'This reset session is locked due to too many failed attempts. Please request a new reset email.',
          429,
          { code: 'TOKEN_LOCKED' }
        );
      }
      if (new Date(row.expires_at).getTime() <= Date.now()) {
        return jsonError(
          'This password reset link has expired. Please request a new reset email.',
          400,
          { code: 'TOKEN_EXPIRED' }
        );
      }
      if (!constantTimeHashMatches(cleanToken, row.token_hash)) {
        return jsonError('Invalid password reset link.', 400, { code: 'INVALID_TOKEN' });
      }

      verifiedRow = {
        id: row.id,
        account_table: row.account_table as ResetAccountTable,
        account_id: row.account_id,
        email: row.email,
      };
    } else {
      // Mode B: 6-Digit One-Time Verification Code entered directly on `/forgot-password`
      const cleanIdentifier = typeof identifier === 'string' ? identifier.trim() : '';
      const cleanCode = typeof code === 'string' ? code.replace(/\s+/g, '').trim() : '';

      if (!cleanIdentifier) {
        return jsonError('Account email or phone number is required.', 400);
      }
      if (!/^\d{6}$/.test(cleanCode)) {
        return jsonError('Please enter the 6-digit verification code from your email.', 400, {
          code: 'INVALID_CODE_FORMAT',
        });
      }

      const lookup = await lookupAccountForPasswordReset(cleanIdentifier);
      if (lookup.kind !== 'found') {
        return jsonError('Invalid or expired verification code. Please check your email and try again.', 400, {
          code: 'INVALID_CODE',
        });
      }

      resolvedFullName = lookup.account.fullName;
      resolvedRole = lookup.account.role;

      const rows = await sql`
        SELECT id, account_table, account_id, email, code_hash, attempts, expires_at, used_at
        FROM password_reset_tokens
        WHERE account_id = ${lookup.account.accountId}::uuid
          AND used_at IS NULL
        ORDER BY created_at DESC
        LIMIT 1;
      `;

      if (rows.length === 0) {
        return jsonError(
          'No active reset code found for this account. Please tap Resend Code to get a fresh email.',
          400,
          { code: 'NO_ACTIVE_CODE' }
        );
      }

      const row = rows[0];
      if (Number(row.attempts) >= PASSWORD_RESET_MAX_ATTEMPTS) {
        return jsonError(
          'Too many incorrect code attempts. Please request a fresh 6-digit code.',
          429,
          { code: 'TOKEN_LOCKED' }
        );
      }
      if (new Date(row.expires_at).getTime() <= Date.now()) {
        return jsonError(
          'Your 6-digit code has expired (valid for 15 minutes). Please request a new code.',
          400,
          { code: 'CODE_EXPIRED' }
        );
      }

      if (!constantTimeHashMatches(cleanCode, row.code_hash)) {
        const nextAttempts = Number(row.attempts) + 1;
        await sql`
          UPDATE password_reset_tokens
          SET attempts = ${nextAttempts}
          WHERE id = ${row.id}::uuid;
        `;
        const remaining = Math.max(0, PASSWORD_RESET_MAX_ATTEMPTS - nextAttempts);
        return jsonError(
          remaining > 0
            ? `Incorrect 6-digit code. You have ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many incorrect attempts. Please request a fresh reset code.',
          400,
          { code: 'INCORRECT_CODE', remainingAttempts: remaining }
        );
      }

      verifiedRow = {
        id: row.id,
        account_table: row.account_table as ResetAccountTable,
        account_id: row.account_id,
        email: row.email,
      };
    }

    if (!verifiedRow) {
      return jsonError('Could not verify reset token.', 400);
    }

    // Atomically claim the reset token so replay requests cannot reuse it
    const claimed = await sql`
      UPDATE password_reset_tokens
      SET used_at = NOW()
      WHERE id = ${verifiedRow.id}::uuid
        AND used_at IS NULL
      RETURNING id;
    `;
    if (claimed.length === 0) {
      return jsonError('This reset code has already been used.', 400, {
        code: 'TOKEN_ALREADY_USED',
      });
    }

    // Invalidate any other unused tokens for the same account
    await sql`
      UPDATE password_reset_tokens
      SET used_at = NOW()
      WHERE account_id = ${verifiedRow.account_id}::uuid
        AND used_at IS NULL;
    `;

    // Update password hash using PBKDF2-SHA256 v2 (120,000 iterations)
    await applyNewAccountPassword({
      accountTable: verifiedRow.account_table,
      accountId: verifiedRow.account_id,
      email: verifiedRow.email,
      newPasswordPlain: cleanNewPassword,
    });

    void logAuditEvent({
      actorId: verifiedRow.account_id,
      actorRole: resolvedRole,
      actionType: 'USER_PASSWORD_RESET_COMPLETED',
      targetResource: 'USER',
      resourceId: verifiedRow.account_id,
      ipAddress: clientIp,
      userAgent: req.headers.get('user-agent') || null,
      stateDelta: {
        accountTable: verifiedRow.account_table,
        method: typeof token === 'string' && token.trim() ? 'EMAIL_LINK' : 'EMAIL_6DIGIT_CODE',
      },
    });

    // Fire-and-forget security confirmation email
    void sendPasswordChangedConfirmationEmail({
      recipientEmail: verifiedRow.email,
      recipientName: resolvedFullName,
      requestOrigin: req.nextUrl?.origin || undefined,
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Your password has been updated. You can now sign in with your new password.',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Could not reset password right now. Please try again.');
  }
}

