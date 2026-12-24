/**
 * GoRido Transactional Anti-Spam Mailer Engine (Server-only Node.js)
 *
 * Designed for Primary Inbox Deliverability across Gmail, Outlook, Yahoo, iCloud & Corporate MX:
 * - Strict SPF + 2048-bit OpenDKIM (`s1._domainkey.gorido.co`) + aligned DMARC + Forward-Confirmed PTR (`mail.gorido.co`)
 * - Dual-Transport:
 *   1. Custom Super Admin SMTP override stored in PostgreSQL `system_settings` (`key = 'email_smtp_config'`)
 *   2. Environment SMTP (`127.0.0.1:25` local Postfix on Hostinger VPS, or `mail.gorido.co:587` STARTTLS SASL from local/Vercel)
 * - RFC 5322 compliant headers (`Message-ID`, `Date`, `Auto-Submitted: auto-generated`, `X-Auto-Response-Suppress: All`)
 * - Clean multipart `text/plain` + table-based responsive `text/html` (zero tracking pixels, zero spam trigger words)
 */

import crypto from 'crypto';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { getNeonSqlClient } from '@/lib/db';

export interface SmtpRuntimeConfig {
  enabled: boolean;
  source: 'database' | 'environment' | 'unconfigured';
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  domain: string;
  appBaseUrl: string;
}

export interface StoredEmailSmtpOverride {
  useCustomSmtp?: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
}

export interface SendMailResult {
  success: boolean;
  messageId?: string;
  accepted?: string[];
  error?: string;
  transportSource?: SmtpRuntimeConfig['source'];
}

function parseFromHeader(raw: string | undefined): { name: string; email: string } {
  const fallback = { name: 'GoRido Security', email: 'security@gorido.co' };
  if (!raw || !raw.trim()) return fallback;
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  const match = cleaned.match(/^(.*?)<([^<>@\s]+@[^<>@\s]+)>$/);
  if (match) {
    const parsedName = match[1].trim().replace(/^["']|["']$/g, '') || fallback.name;
    return { name: parsedName, email: match[2].trim().toLowerCase() };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return { name: fallback.name, email: cleaned.toLowerCase() };
  }
  return fallback;
}

export function maskEmailAddress(email: string | null | undefined): string {
  if (!email || typeof email !== 'string' || !email.includes('@')) return '';
  const [local, domain] = email.trim().toLowerCase().split('@');
  if (!local || !domain) return '';
  const domainParts = domain.split('.');
  const domainName = domainParts[0] || domain;
  const domainTld = domainParts.slice(1).join('.') || 'com';

  const maskedLocal =
    local.length <= 2
      ? `${local[0] || '*'}***`
      : `${local[0]}${'*'.repeat(Math.min(4, Math.max(2, local.length - 2)))}${local[local.length - 1]}`;
  const maskedDomain =
    domainName.length <= 2
      ? domainName
      : `${domainName[0]}${'*'.repeat(Math.min(3, domainName.length - 1))}`;

  return `${maskedLocal}@${maskedDomain}.${domainTld}`;
}

export function escapeHtmlEmail(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function loadDbSmtpOverride(): Promise<{
  override: StoredEmailSmtpOverride | null;
  brandName: string;
}> {
  let override: StoredEmailSmtpOverride | null = null;
  let brandName = 'GoRido';

  if (!process.env.DATABASE_URL) {
    return { override, brandName };
  }

  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT key, value
      FROM system_settings
      WHERE key IN ('email_smtp_config', 'website_cms_config')
    `;
    for (const row of rows) {
      if (row.key === 'email_smtp_config' && row.value && typeof row.value === 'object') {
        override = row.value as StoredEmailSmtpOverride;
      }
      if (row.key === 'website_cms_config' && row.value && typeof row.value === 'object') {
        const cms = row.value as { brandName?: string };
        if (typeof cms.brandName === 'string' && cms.brandName.trim()) {
          brandName = cms.brandName.trim();
        }
      }
    }
  } catch {
    // system_settings table might not be initialized yet during unit tests
  }

  return { override, brandName };
}

export async function resolveSmtpRuntimeConfig(requestOrigin?: string): Promise<SmtpRuntimeConfig> {
  const { override, brandName } = await loadDbSmtpOverride();
  const envFrom = parseFromHeader(process.env.SMTP_FROM);
  const defaultFromName = override?.fromName?.trim() || envFrom.name || `${brandName} Security`;
  const defaultFromEmail = (override?.fromEmail?.trim() || envFrom.email || 'security@gorido.co').toLowerCase();
  const defaultReplyTo = (
    override?.replyTo?.trim() ||
    process.env.SMTP_REPLY_TO?.trim().replace(/^["']|["']$/g, '') ||
    'support@gorido.co'
  ).toLowerCase();
  const domain = defaultFromEmail.split('@')[1] || 'gorido.co';

  const appBaseUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (requestOrigin && /^https?:\/\//i.test(requestOrigin) ? requestOrigin.trim() : '') ||
    'https://gorido.co'
  ).replace(/\/+$/, '');

  if (override?.useCustomSmtp && override.host?.trim()) {
    const port = Number(override.port) || 587;
    return {
      enabled: true,
      source: 'database',
      host: override.host.trim(),
      port,
      secure: typeof override.secure === 'boolean' ? override.secure : port === 465,
      user: override.user?.trim() || undefined,
      pass: override.pass || undefined,
      fromName: defaultFromName,
      fromEmail: defaultFromEmail,
      replyTo: defaultReplyTo,
      domain,
      appBaseUrl,
    };
  }

  const envHost = process.env.SMTP_HOST?.trim() || '';
  if (envHost) {
    const port = Number(process.env.SMTP_PORT) || (envHost === '127.0.0.1' ? 25 : 587);
    const secure =
      process.env.SMTP_SECURE === 'true' ||
      (process.env.SMTP_SECURE !== 'false' && port === 465);

    return {
      enabled: true,
      source: 'environment',
      host: envHost,
      port,
      secure,
      user: process.env.SMTP_USER?.trim() || undefined,
      pass: process.env.SMTP_PASS || undefined,
      fromName: defaultFromName,
      fromEmail: defaultFromEmail,
      replyTo: defaultReplyTo,
      domain,
      appBaseUrl,
    };
  }

  return {
    enabled: false,
    source: 'unconfigured',
    host: '',
    port: 587,
    secure: false,
    fromName: defaultFromName,
    fromEmail: defaultFromEmail,
    replyTo: defaultReplyTo,
    domain,
    appBaseUrl,
  };
}

function createSmtpTransporter(cfg: SmtpRuntimeConfig): Transporter {
  const isLocalRelay = cfg.host === '127.0.0.1' || cfg.host === 'localhost';
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    name: `mail.${cfg.domain}`,
    ...(cfg.user && cfg.pass
      ? {
          auth: {
            user: cfg.user,
            pass: cfg.pass,
          },
        }
      : {}),
    tls: isLocalRelay
      ? { rejectUnauthorized: false }
      : {
          servername: cfg.host,
          minVersion: 'TLSv1.2',
        },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

export function buildAntiSpamResetEmailPayload(params: {
  recipientEmail: string;
  recipientName?: string | null;
  code: string;
  resetUrl: string;
  expiresMinutes?: number;
  brandName?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
}) {
  const brand = (params.brandName || 'GoRido').trim();
  const expiresMinutes = params.expiresMinutes ?? 15;
  const fromName = (params.fromName || `${brand} Security`).trim().replace(/["<>]/g, '');
  const fromEmail = (params.fromEmail || 'security@gorido.co').trim().toLowerCase();
  const replyTo = (params.replyTo || 'support@gorido.co').trim().toLowerCase();
  const domain = fromEmail.split('@')[1] || 'gorido.co';
  const greetingName = params.recipientName?.trim()
    ? escapeHtmlEmail(params.recipientName.trim().split(/\s+/)[0])
    : 'there';
  const plainGreeting = params.recipientName?.trim()
    ? params.recipientName.trim().split(/\s+/)[0]
    : 'there';

  const safeCode = escapeHtmlEmail(params.code);
  const safeUrl = escapeHtmlEmail(params.resetUrl);
  const messageId = `<${crypto.randomUUID()}@${domain}>`;
  const subject = `${params.code} is your ${brand} password reset code`;

  const text = [
    `Hi ${plainGreeting},`,
    '',
    `We received a request to reset the password for your ${brand} account.`,
    '',
    `Your 6-digit verification code: ${params.code}`,
    '',
    `Or reset directly in one tap using this secure link:`,
    params.resetUrl,
    '',
    `This code and link expire in ${expiresMinutes} minutes and can only be used once.`,
    '',
    `If you did not request a password reset, you can safely ignore this email. Your account password will remain unchanged.`,
    '',
    `— ${brand} Account Security`,
    `Support: ${replyTo}`,
  ].join('\r\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <title>${escapeHtmlEmail(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#10221B;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Your ${escapeHtmlEmail(brand)} password reset code is ${safeCode} (valid for ${expiresMinutes} minutes).
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F7F5;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #DCE7E2;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="background-color:#0B6B4F;padding:22px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="color:#FFFFFF;font-size:20px;font-weight:800;letter-spacing:-0.3px;">
                    ${escapeHtmlEmail(brand)}
                  </td>
                  <td align="right" style="color:#D8F3E8;font-size:12px;font-weight:600;">
                    Account Security
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#10221B;">
                Hi ${greetingName},
              </p>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#42584F;">
                We received a request to reset the password for your <strong>${escapeHtmlEmail(brand)}</strong> account. Enter this 6-digit verification code on the password reset screen:
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px 0;">
                <tr>
                  <td align="center" style="background-color:#EFF8F4;border:1.5px solid #B7DEC9;border-radius:16px;padding:18px 16px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#0B6B4F;margin-bottom:6px;">
                      One-Time Verification Code
                    </div>
                    <div style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#083B2C;">
                      ${safeCode}
                    </div>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#42584F;text-align:center;">
                Or tap the button below to open the new password screen directly:
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px 0;">
                <tr>
                  <td align="center">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#0B6B4F;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:14px 28px;border-radius:14px;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 16px 0;font-size:12px;line-height:1.6;color:#63786F;">
                This code and link expire in <strong>${expiresMinutes} minutes</strong> and can only be used once. If you did not request this reset, no action is needed and your password remains safe.
              </p>

              <div style="border-top:1px solid #E6EFEA;padding-top:14px;margin-top:18px;font-size:11px;line-height:1.5;color:#788C84;word-break:break-all;">
                Button not working? Copy and paste this link into your browser:<br />
                <a href="${safeUrl}" style="color:#0B6B4F;text-decoration:underline;">${safeUrl}</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F7FAF8;border-top:1px solid #E6EFEA;padding:16px 28px;font-size:12px;color:#63786F;text-align:center;">
              ${escapeHtmlEmail(brand)} Security &middot; Need help? Reply to <a href="mailto:${escapeHtmlEmail(replyTo)}" style="color:#0B6B4F;text-decoration:none;font-weight:600;">${escapeHtmlEmail(replyTo)}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    from: `"${fromName}" <${fromEmail}>`,
    to: params.recipientEmail.trim().toLowerCase(),
    replyTo,
    subject,
    text,
    html,
    headers: {
      'Message-ID': messageId,
      'Auto-Submitted': 'auto-generated',
      'X-Auto-Response-Suppress': 'All',
      'X-Entity-Ref-ID': crypto.randomUUID(),
    },
  };
}

export async function sendPasswordResetEmail(params: {
  recipientEmail: string;
  recipientName?: string | null;
  code: string;
  token: string;
  requestOrigin?: string;
}): Promise<SendMailResult> {
  const cfg = await resolveSmtpRuntimeConfig(params.requestOrigin);
  if (!cfg.enabled) {
    return {
      success: false,
      error: 'Email delivery server is not configured yet.',
      transportSource: cfg.source,
    };
  }

  const brandName = cfg.fromName.replace(/\s+Security$/i, '').trim() || 'GoRido';
  const resetUrl = `${cfg.appBaseUrl}/reset-password?token=${encodeURIComponent(params.token)}`;
  const mailOptions = buildAntiSpamResetEmailPayload({
    recipientEmail: params.recipientEmail,
    recipientName: params.recipientName,
    code: params.code,
    resetUrl,
    expiresMinutes: 15,
    brandName,
    fromName: cfg.fromName,
    fromEmail: cfg.fromEmail,
    replyTo: cfg.replyTo,
  });

  try {
    const transporter = createSmtpTransporter(cfg);
    const info = await transporter.sendMail(mailOptions);
    return {
      success: true,
      messageId: info.messageId,
      accepted: Array.isArray(info.accepted) ? info.accepted.map(String) : [],
      transportSource: cfg.source,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP delivery failed';
    console.error('[Mailer] Password reset email send failed:', msg);
    return {
      success: false,
      error: 'Could not send reset email right now. Please try again shortly.',
      transportSource: cfg.source,
    };
  }
}

export async function sendPasswordChangedConfirmationEmail(params: {
  recipientEmail: string;
  recipientName?: string | null;
  requestOrigin?: string;
}): Promise<SendMailResult> {
  const cfg = await resolveSmtpRuntimeConfig(params.requestOrigin);
  if (!cfg.enabled) {
    return { success: false, error: 'SMTP not configured', transportSource: cfg.source };
  }

  const brand = cfg.fromName.replace(/\s+Security$/i, '').trim() || 'GoRido';
  const fromName = cfg.fromName.replace(/["<>]/g, '');
  const greeting = params.recipientName?.trim()
    ? params.recipientName.trim().split(/\s+/)[0]
    : 'there';
  const loginUrl = `${cfg.appBaseUrl}/login`;
  const supportUrl = `${cfg.appBaseUrl}/report?issue=account_security`;

  const subject = `Your ${brand} password was updated`;
  const text = [
    `Hi ${greeting},`,
    '',
    `This is a confirmation that the password for your ${brand} account was just changed.`,
    '',
    `If you made this change, no further action is needed. You can sign in at: ${loginUrl}`,
    '',
    `If you did not change your password, please contact our security team immediately at ${cfg.replyTo} or ${supportUrl}.`,
    '',
    `— ${brand} Account Security`,
  ].join('\r\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#F4F7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#10221B;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F7F5;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #DCE7E2;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="background-color:#0B6B4F;padding:20px 28px;color:#FFFFFF;font-size:19px;font-weight:800;">
              ${escapeHtmlEmail(brand)} &middot; Password Updated
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <p style="margin:0 0 12px 0;font-size:15px;font-weight:700;color:#10221B;">Hi ${escapeHtmlEmail(greeting)},</p>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#42584F;">
                The password for your <strong>${escapeHtmlEmail(brand)}</strong> account was successfully updated.
              </p>
              <p style="margin:0 0 18px 0;font-size:13px;line-height:1.6;color:#63786F;">
                If you made this change, you are all set. If you did not authorize this update, reply to <a href="mailto:${escapeHtmlEmail(cfg.replyTo)}" style="color:#0B6B4F;font-weight:700;">${escapeHtmlEmail(cfg.replyTo)}</a> right away so our team can secure your account.
              </p>
              <a href="${escapeHtmlEmail(loginUrl)}" style="display:inline-block;background-color:#0B6B4F;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:12px 22px;border-radius:12px;">
                Sign in to ${escapeHtmlEmail(brand)}
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    const transporter = createSmtpTransporter(cfg);
    const info = await transporter.sendMail({
      from: `"${fromName}" <${cfg.fromEmail}>`,
      to: params.recipientEmail.trim().toLowerCase(),
      replyTo: cfg.replyTo,
      subject,
      text,
      html,
      headers: {
        'Message-ID': `<${crypto.randomUUID()}@${cfg.domain}>`,
        'Auto-Submitted': 'auto-generated',
        'X-Auto-Response-Suppress': 'All',
      },
    });
    return {
      success: true,
      messageId: info.messageId,
      transportSource: cfg.source,
    };
  } catch (err) {
    console.warn('[Mailer] Confirmation email warning:', err instanceof Error ? err.message : err);
    return { success: false, error: 'Failed to send confirmation email', transportSource: cfg.source };
  }
}

export async function sendAdminDiagnosticTestEmail(params: {
  recipientEmail: string;
  triggeredByName?: string;
  requestOrigin?: string;
}): Promise<SendMailResult> {
  const cfg = await resolveSmtpRuntimeConfig(params.requestOrigin);
  if (!cfg.enabled) {
    return {
      success: false,
      error: 'SMTP server is not configured. Configure SMTP settings or check VPS Postfix.',
      transportSource: cfg.source,
    };
  }

  const brand = cfg.fromName.replace(/\s+Security$/i, '').trim() || 'GoRido';
  const fromName = cfg.fromName.replace(/["<>]/g, '');
  const nowStr = new Date().toUTCString();
  const subject = `${brand} Email Deliverability Verification (${cfg.domain})`;

  const text = [
    `Hello,`,
    '',
    `This is an authenticated transactional test email from ${brand} (${cfg.appBaseUrl}).`,
    '',
    `Sender: ${fromName} <${cfg.fromEmail}>`,
    `Reply-To: ${cfg.replyTo}`,
    `Transport: ${cfg.host}:${cfg.port} (${cfg.source})`,
    `Sent At: ${nowStr}`,
    params.triggeredByName ? `Triggered By: ${params.triggeredByName}` : '',
    '',
    `If this message arrived in your Primary Inbox, SPF, 2048-bit DKIM, DMARC, and Reverse DNS (PTR) are working properly.`,
  ]
    .filter(Boolean)
    .join('\r\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#F4F7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#10221B;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F7F5;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #DCE7E2;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="background-color:#0B6B4F;padding:20px 28px;color:#FFFFFF;font-size:18px;font-weight:800;">
              ${escapeHtmlEmail(brand)} &middot; Inbox Deliverability Verified
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#42584F;">
                Your <strong>${escapeHtmlEmail(brand)}</strong> transactional mail server is live and signing outbound messages for password recovery and security alerts.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#EFF8F4;border:1px solid #C5E5D5;border-radius:14px;padding:14px 16px;font-size:13px;color:#10221B;">
                <tr><td style="padding:3px 0;"><strong>From:</strong> ${escapeHtmlEmail(fromName)} &lt;${escapeHtmlEmail(cfg.fromEmail)}&gt;</td></tr>
                <tr><td style="padding:3px 0;"><strong>Reply-To:</strong> ${escapeHtmlEmail(cfg.replyTo)}</td></tr>
                <tr><td style="padding:3px 0;"><strong>Transport:</strong> ${escapeHtmlEmail(cfg.host)}:${cfg.port} (${escapeHtmlEmail(cfg.source)})</td></tr>
                <tr><td style="padding:3px 0;"><strong>Timestamp:</strong> ${escapeHtmlEmail(nowStr)}</td></tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    const transporter = createSmtpTransporter(cfg);
    const info = await transporter.sendMail({
      from: `"${fromName}" <${cfg.fromEmail}>`,
      to: params.recipientEmail.trim().toLowerCase(),
      replyTo: cfg.replyTo,
      subject,
      text,
      html,
      headers: {
        'Message-ID': `<${crypto.randomUUID()}@${cfg.domain}>`,
        'Auto-Submitted': 'auto-generated',
        'X-Auto-Response-Suppress': 'All',
      },
    });
    return {
      success: true,
      messageId: info.messageId,
      accepted: Array.isArray(info.accepted) ? info.accepted.map(String) : [],
      transportSource: cfg.source,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP test failed';
    return {
      success: false,
      error: msg,
      transportSource: cfg.source,
    };
  }
}

