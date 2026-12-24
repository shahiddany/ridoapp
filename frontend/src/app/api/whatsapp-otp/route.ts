import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import crypto from 'crypto';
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

const globalForOtp = globalThis as unknown as { __safarpkDevOtpSecret?: string };

function getOtpSecret(): string {
  const configured =
    process.env.OTP_SECRET ||
    process.env.KMS_ENCRYPTION_KEY ||
    process.env.SESSION_SECRET;
  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Server configuration error: OTP_SECRET or KMS_ENCRYPTION_KEY must be set in production.');
  }
  if (!globalForOtp.__safarpkDevOtpSecret) {
    globalForOtp.__safarpkDevOtpSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForOtp.__safarpkDevOtpSecret;
}

function hashOtp(phone: string, otp: string): string {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${phone}:${otp}`)
    .digest('hex');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const ipLimit = checkRateLimit(`otp_ip:${clientIp}`, 10, 15 * 60_000);
  if (!ipLimit.allowed) {
    return rateLimitExceededResponse(ipLimit.retryAfterSec, 'Too many OTP requests. Please try again later.');
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const action = body.action ? String(body.action).trim().toLowerCase() : 'request';
    if (action !== 'request' && action !== 'verify') {
      return jsonError('Invalid action. Expected request or verify.', 400);
    }

    const { phone, code, purpose = 'register' } = body as {
      phone?: unknown;
      code?: unknown;
      purpose?: unknown;
    };

    if (!phone || typeof phone !== 'string') {
      return jsonError('Valid phone number is required.', 400);
    }

    const normPhone = normalizePakistaniPhone(phone);
    if (!/^923\d{9}$/.test(normPhone.waStandard)) {
      return jsonError('Please enter a valid Pakistani mobile number (03XXXXXXXXX).', 400);
    }
    const standardWaPhone = normPhone.waStandard;

    const phoneIpLimit = checkRateLimit(`otp_ph:${clientIp}:${standardWaPhone}`, 5, 15 * 60_000);
    if (!phoneIpLimit.allowed) {
      return rateLimitExceededResponse(phoneIpLimit.retryAfterSec, 'Too many OTP attempts for this phone number.');
    }

    const sql = getNeonSqlClient();

    // =========================================================================
    // REGISTRATION PRE-CHECK: NEVER SEND OTP TO ALREADY REGISTERED NUMBERS
    // =========================================================================
    if (action === 'request' && purpose === 'register') {
      const existingUsers = await sql`
        SELECT id
        FROM users
        WHERE phone = ${standardWaPhone}
           OR phone = ${normPhone.local}
           OR phone = ${normPhone.plusStandard}
           OR phone = ${normPhone.clean}
        LIMIT 1;
      `;

      if (existingUsers.length > 0) {
        return NextResponse.json(
          {
            success: false,
            alreadyRegistered: true,
            error: 'An account with this phone number is already registered. Please sign in instead.',
          },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }
    }

    // =========================================================================
    // 1. ACTION: VERIFY
    // =========================================================================
    if (action === 'verify') {
      if (!code || typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
        return jsonError('Please provide a valid 6-digit verification code.', 400);
      }

      const rows = await sql`
        SELECT phone, otp_hash, attempt_count, expires_at
        FROM otp_verifications
        WHERE phone = ${standardWaPhone}
        LIMIT 1;
      `;

      if (rows.length === 0 || rows[0].otp_hash === 'VERIFIED') {
        return jsonError('No active verification code found. Please request a new code.', 400);
      }

      const record = rows[0];
      const now = new Date();

      if (new Date(record.expires_at) < now) {
        await sql`DELETE FROM otp_verifications WHERE phone = ${standardWaPhone};`;
        return jsonError('Verification code has expired. Please request a new code.', 400);
      }

      if (record.attempt_count >= 3) {
        return jsonError(
          'Maximum attempts exceeded. This verification code is locked. Please request a new one.',
          429
        );
      }

      const candidateHash = hashOtp(standardWaPhone, code.trim());
      const isMatch = timingSafeEqualHex(candidateHash, record.otp_hash);

      if (!isMatch) {
        const nextAttempts = record.attempt_count + 1;
        await sql`
          UPDATE otp_verifications
          SET attempt_count = ${nextAttempts}, updated_at = NOW()
          WHERE phone = ${standardWaPhone};
        `;
        const remaining = Math.max(0, 3 - nextAttempts);
        return jsonError(
          remaining > 0
            ? `Incorrect code. ${remaining} attempt(s) remaining.`
            : 'Maximum attempts exceeded. Code is now locked.',
          400,
          { remainingAttempts: remaining }
        );
      }

      await sql`
        UPDATE otp_verifications
        SET otp_hash = 'VERIFIED',
            attempt_count = 0,
            expires_at = NOW() + INTERVAL '30 minutes',
            updated_at = NOW()
        WHERE phone = ${standardWaPhone};
      `;

      return NextResponse.json(
        {
          success: true,
          verified: true,
          phone: standardWaPhone,
          message: 'Phone number verified successfully.',
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // =========================================================================
    // 2. ACTION: REQUEST OTP (strictly server-generated CSPRNG; ignore body.code)
    // =========================================================================
    const existingRows = await sql`
      SELECT phone, attempt_count, cooldown_until, expires_at
      FROM otp_verifications
      WHERE phone = ${standardWaPhone}
      LIMIT 1;
    `;

    const now = new Date();
    if (existingRows.length > 0) {
      const rec = existingRows[0];
      if (new Date(rec.cooldown_until) > now) {
        const secondsRemaining = Math.ceil((new Date(rec.cooldown_until).getTime() - now.getTime()) / 1000);
        return NextResponse.json(
          {
            success: false,
            error: `Please wait ${secondsRemaining}s before requesting another verification code.`,
            cooldownSeconds: secondsRemaining,
          },
          { status: 429, headers: { ...NO_STORE_HEADERS, 'Retry-After': String(Math.max(1, secondsRemaining)) } }
        );
      }
    }

    const otpCode = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashOtp(standardWaPhone, otpCode);

    await sql`
      INSERT INTO otp_verifications (
        phone,
        otp_hash,
        attempt_count,
        cooldown_until,
        expires_at,
        created_at,
        updated_at
      ) VALUES (
        ${standardWaPhone},
        ${otpHash},
        0,
        NOW() + INTERVAL '60 seconds',
        NOW() + INTERVAL '10 minutes',
        NOW(),
        NOW()
      )
      ON CONFLICT (phone) DO UPDATE SET
        otp_hash = EXCLUDED.otp_hash,
        attempt_count = 0,
        cooldown_until = NOW() + INTERVAL '60 seconds',
        expires_at = NOW() + INTERVAL '10 minutes',
        updated_at = NOW();
    `;

    const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const templateName = process.env.WHATSAPP_OTP_TEMPLATE_NAME;

    let dispatchedViaMeta = false;

    if (token && phoneNumberId) {
      try {
        const metaPayload = templateName
          ? {
              messaging_product: 'whatsapp',
              recipient_type: 'individual',
              to: standardWaPhone,
              type: 'template',
              template: {
                name: templateName,
                language: { code: 'en_US' },
                components: [
                  {
                    type: 'body',
                    parameters: [{ type: 'text', text: otpCode }],
                  },
                  {
                    type: 'button',
                    sub_type: 'url',
                    index: '0',
                    parameters: [{ type: 'text', text: otpCode }],
                  },
                ],
              },
            }
          : {
              messaging_product: 'whatsapp',
              recipient_type: 'individual',
              to: standardWaPhone,
              type: 'text',
              text: {
                preview_url: false,
                body: `Your GoRido verification code is: *${otpCode}*\n\nValid for 10 minutes. Do not share this code with anyone.`,
              },
            };

        const metaRes = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(metaPayload),
        });

        const metaData = await metaRes.json().catch(() => ({}));
        if (metaRes.ok && metaData.messages) {
          dispatchedViaMeta = true;
          console.log(`[WhatsApp OTP] Dispatched to ${standardWaPhone}. Message ID: ${metaData.messages[0]?.id}`);
        } else {
          console.warn('[WhatsApp OTP] Meta Cloud API dispatch failed:', metaData?.error?.message || metaRes.status);
        }
      } catch (err) {
        console.warn('[WhatsApp OTP] Meta Cloud API exception:', err);
      }
    }

    const isConfigured = Boolean(token && phoneNumberId);

    return NextResponse.json(
      {
        success: true,
        provider: isConfigured ? 'meta_cloud_api' : 'sandbox_simulation',
        phone: standardWaPhone,
        dispatched: dispatchedViaMeta,
        expiresInSeconds: 600,
        cooldownSeconds: 60,
        ...(isConfigured || process.env.NODE_ENV === 'production'
          ? {}
          : { devCode: otpCode, isDevDemo: true }),
        message: dispatchedViaMeta
          ? 'Verification code sent to your WhatsApp account.'
          : isConfigured
          ? 'WhatsApp dispatch could not be completed. Please try again.'
          : 'Verification code generated.',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to process WhatsApp verification request.');
  }
}
