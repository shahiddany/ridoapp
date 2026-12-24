import { NextRequest, NextResponse } from 'next/server';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  validateCsrfOrigin,
} from '@/lib/apiSecurity';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from '@/lib/rateLimit';
import { logAuditEvent } from '@/lib/auditLogServer';
import { sendPasswordResetEmail } from '@/lib/mailer';
import {
  PASSWORD_RESET_EXPIRY_MINUTES,
  createPasswordResetRecord,
  lookupAccountForPasswordReset,
} from '@/lib/passwordResetServer';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const ipLimit = checkRateLimit(`pwd_forgot_ip:${clientIp}`, 10, 15 * 60_000);
  if (!ipLimit.allowed) {
    return rateLimitExceededResponse(
      ipLimit.retryAfterSec,
      'Too many password reset requests from your network. Please wait a few minutes and try again.'
    );
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON request payload.', 400);
    }

    const rawIdentifier = typeof (body as { identifier?: unknown }).identifier === 'string'
      ? (body as { identifier: string }).identifier.trim()
      : '';

    if (!rawIdentifier || rawIdentifier.length < 4 || rawIdentifier.length > 160) {
      return jsonError('Please enter your registered email address or phone number.', 400);
    }

    const targetLimit = checkRateLimit(
      `pwd_forgot_id:${rawIdentifier.toLowerCase()}`,
      4,
      10 * 60_000
    );
    if (!targetLimit.allowed) {
      return rateLimitExceededResponse(
        targetLimit.retryAfterSec,
        'A reset email was recently requested for this account. Please check your inbox or wait a moment before resending.'
      );
    }

    const lookup = await lookupAccountForPasswordReset(rawIdentifier);

    if (lookup.kind === 'blocked') {
      return jsonError(
        'This account is currently suspended or deactivated. Please contact GoRido support for assistance.',
        403,
        { code: 'ACCOUNT_SUSPENDED' }
      );
    }

    if (lookup.kind === 'no_email_linked') {
      return jsonError(
        'No email address is linked to this phone number yet. Please contact GoRido Support to verify your identity and reset your password.',
        400,
        {
          code: 'NO_EMAIL_ON_ACCOUNT',
          maskedPhone: lookup.maskedPhone,
          supportHref: '/report?issue=password_recovery',
        }
      );
    }

    if (lookup.kind === 'not_found') {
      if (lookup.inputType === 'phone') {
        return jsonError(
          'We could not find an active GoRido account with that phone number. Please check the number or enter your registered email address.',
          404,
          { code: 'PHONE_NOT_FOUND' }
        );
      }

      // Uniform response for unknown email addresses to prevent email enumeration
      return NextResponse.json(
        {
          success: true,
          deliveryChannel: 'EMAIL',
          maskedEmail: rawIdentifier.toLowerCase(),
          expiresInMinutes: PASSWORD_RESET_EXPIRY_MINUTES,
          resendCooldownSeconds: 45,
          message:
            'If an account matches that email address, we have sent a 6-digit reset code and one-tap reset link to your inbox.',
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const { account } = lookup;
    const tokenRecord = await createPasswordResetRecord({
      account,
      clientIp,
    });

    if (tokenRecord.kind === 'cooldown') {
      return NextResponse.json(
        {
          success: true,
          deliveryChannel: 'EMAIL',
          maskedEmail: account.maskedEmail,
          expiresInMinutes: PASSWORD_RESET_EXPIRY_MINUTES,
          resendCooldownSeconds: tokenRecord.waitSeconds,
          alreadySentRecently: true,
          message: `A reset code was just sent to ${account.maskedEmail}. Please check your inbox or wait ${tokenRecord.waitSeconds}s to resend.`,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const requestOrigin = req.nextUrl?.origin || undefined;
    const mailResult = await sendPasswordResetEmail({
      recipientEmail: account.email,
      recipientName: account.fullName,
      code: tokenRecord.code,
      token: tokenRecord.token,
      requestOrigin,
    });

    if (!mailResult.success) {
      return jsonError(
        mailResult.error || 'Email service is temporarily unavailable. Please try again shortly.',
        503,
        { code: 'EMAIL_SEND_FAILED' }
      );
    }

    void logAuditEvent({
      actorId: account.accountId,
      actorRole: account.role,
      actionType: 'USER_PASSWORD_RESET_REQUESTED',
      targetResource: 'USER',
      resourceId: account.accountId,
      ipAddress: clientIp,
      userAgent: req.headers.get('user-agent') || null,
      stateDelta: {
        matchedBy: lookup.matchedBy,
        maskedEmail: account.maskedEmail,
        transportSource: mailResult.transportSource || 'environment',
      },
    });

    return NextResponse.json(
      {
        success: true,
        deliveryChannel: 'EMAIL',
        matchedBy: lookup.matchedBy,
        maskedEmail: account.maskedEmail,
        expiresInMinutes: PASSWORD_RESET_EXPIRY_MINUTES,
        resendCooldownSeconds: 45,
        message:
          lookup.matchedBy === 'phone'
            ? `We sent a 6-digit verification code and reset link to your registered email (${account.maskedEmail}).`
            : `We sent a 6-digit verification code and reset link to ${account.maskedEmail}.`,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Could not process password reset request right now.');
  }
}

