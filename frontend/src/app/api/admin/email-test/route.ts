import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import {
  NO_STORE_HEADERS,
  jsonError,
  requireRoles,
  safeApiError,
  sanitizePlainText,
  validateCsrfOrigin,
} from '@/lib/apiSecurity';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from '@/lib/rateLimit';
import { logAuditEvent } from '@/lib/auditLogServer';
import {
  StoredEmailSmtpOverride,
  resolveSmtpRuntimeConfig,
  sendAdminDiagnosticTestEmail,
} from '@/lib/mailer';
import { isPlausibleEmail } from '@/lib/passwordResetServer';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;

  try {
    const sql = getNeonSqlClient();
    const runtimeCfg = await resolveSmtpRuntimeConfig(req.nextUrl?.origin);
    const rows = await sql`
      SELECT value, updated_at
      FROM system_settings
      WHERE key = 'email_smtp_config'
      LIMIT 1;
    `.catch(() => []);

    const savedOverride = (rows[0]?.value as StoredEmailSmtpOverride | undefined) || null;

    return NextResponse.json(
      {
        success: true,
        status: {
          enabled: runtimeCfg.enabled,
          source: runtimeCfg.source,
          host: runtimeCfg.host || 'mail.gorido.co',
          port: runtimeCfg.port,
          secure: runtimeCfg.secure,
          fromName: runtimeCfg.fromName,
          fromEmail: runtimeCfg.fromEmail,
          replyTo: runtimeCfg.replyTo,
          domain: runtimeCfg.domain,
          appBaseUrl: runtimeCfg.appBaseUrl,
          hasAuthCredentials: Boolean(runtimeCfg.user && runtimeCfg.pass),
          deliverability: {
            spf: 'v=spf1 ip4:201.58.243.124 a:mail.gorido.co mx -all',
            dkimSelector: 's1._domainkey.gorido.co (2048-bit RSA)',
            dmarc: 'v=DMARC1; p=quarantine; adkim=r; aspf=r',
            reverseDnsPtr: 'mail.gorido.co -> 201.58.243.124',
            tlsEncryption: "Let's Encrypt STARTTLS",
          },
        },
        override: savedOverride
          ? {
              useCustomSmtp: Boolean(savedOverride.useCustomSmtp),
              host: savedOverride.host || '',
              port: savedOverride.port || 587,
              secure: Boolean(savedOverride.secure),
              user: savedOverride.user || '',
              hasSavedPassword: Boolean(savedOverride.pass),
              fromName: savedOverride.fromName || runtimeCfg.fromName,
              fromEmail: savedOverride.fromEmail || runtimeCfg.fromEmail,
              replyTo: savedOverride.replyTo || runtimeCfg.replyTo,
              updatedAt: rows[0]?.updated_at || null,
            }
          : null,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Could not load email server status.');
  }
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;

  const clientIp = getClientIp(req);
  const limit = checkRateLimit(`admin_email_test:${auth.session.id}`, 12, 10 * 60_000);
  if (!limit.allowed) {
    return rateLimitExceededResponse(limit.retryAfterSec);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { action } = body as { action?: unknown };

    if (action === 'SAVE_CONFIG') {
      const {
        useCustomSmtp,
        host,
        port,
        secure,
        user,
        pass,
        fromName,
        fromEmail,
        replyTo,
      } = body as Record<string, unknown>;

      const sql = getNeonSqlClient();
      const existingRows = await sql`
        SELECT value FROM system_settings WHERE key = 'email_smtp_config' LIMIT 1;
      `.catch(() => []);
      const existing = (existingRows[0]?.value as StoredEmailSmtpOverride | undefined) || {};

      const cleanFromEmail =
        typeof fromEmail === 'string' && isPlausibleEmail(fromEmail)
          ? fromEmail.trim().toLowerCase()
          : existing.fromEmail || 'security@gorido.co';
      const cleanReplyTo =
        typeof replyTo === 'string' && isPlausibleEmail(replyTo)
          ? replyTo.trim().toLowerCase()
          : existing.replyTo || 'support@gorido.co';

      const nextConfig: StoredEmailSmtpOverride = {
        useCustomSmtp: Boolean(useCustomSmtp),
        host: sanitizePlainText(host, 140),
        port: Math.min(65535, Math.max(1, Number(port) || 587)),
        secure: Boolean(secure),
        user: sanitizePlainText(user, 160),
        pass:
          typeof pass === 'string' && pass.trim().length > 0
            ? pass.trim()
            : existing.pass || '',
        fromName: sanitizePlainText(fromName, 80) || 'GoRido Security',
        fromEmail: cleanFromEmail,
        replyTo: cleanReplyTo,
      };

      const jsonVal = JSON.stringify(nextConfig);
      await sql`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ('email_smtp_config', ${jsonVal}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value,
            updated_at = NOW();
      `;

      void logAuditEvent({
        actorId: auth.session.id,
        actorRole: auth.session.role,
        actionType: 'ADMIN_EMAIL_SMTP_UPDATED',
        targetResource: 'SYSTEM_SETTINGS',
        resourceId: 'email_smtp_config',
        ipAddress: clientIp,
        userAgent: req.headers.get('user-agent') || null,
        stateDelta: {
          useCustomSmtp: nextConfig.useCustomSmtp,
          host: nextConfig.host || 'hostinger_vps_postfix',
          fromEmail: nextConfig.fromEmail,
        },
      });

      return NextResponse.json(
        {
          success: true,
          message: nextConfig.useCustomSmtp
            ? 'Custom SMTP configuration saved.'
            : 'Sender identity saved (using Hostinger VPS DKIM Mail Server).',
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Default action: SEND_TEST
    const recipientEmail =
      typeof (body as { recipientEmail?: unknown }).recipientEmail === 'string'
        ? (body as { recipientEmail: string }).recipientEmail.trim().toLowerCase()
        : '';

    if (!isPlausibleEmail(recipientEmail)) {
      return jsonError('Please enter a valid recipient email address for the test.', 400);
    }

    const result = await sendAdminDiagnosticTestEmail({
      recipientEmail,
      triggeredByName: auth.session.name || 'Super Admin',
      requestOrigin: req.nextUrl?.origin || undefined,
    });

    if (!result.success) {
      return jsonError(result.error || 'Failed to send test email.', 502);
    }

    return NextResponse.json(
      {
        success: true,
        messageId: result.messageId,
        transportSource: result.transportSource,
        message: `Test email sent to ${recipientEmail}! Check your Primary Inbox.`,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Could not complete email diagnostic action.');
  }
}

