/**
 * GoRido High-Deliverability Transactional Mailer Engine (Server-only Node.js)
 *
 * Engineered to land in Gmail, Outlook, Yahoo & iCloud Primary Inbox (NEVER Spam/Junk):
 * 1. Zero Phishing-Heuristic Triggers:
 *    - NO hidden preheader divs (`display:none` / `opacity:0`) which trigger Gmail's ML spam filter on new domains.
 *    - Strict `From` === `Reply-To` alignment (`GoRido <support@gorido.co>`) instead of mismatched `security@` vs `support@`.
 *    - NO bulk daemon headers (`Auto-Submitted` / `Precedence: bulk`) on 1:1 user-requested verification codes.
 *    - Clean, lightweight editorial HTML (high text-to-HTML ratio, zero raw 64-char hex URL text dumps, zero tracking pixels).
 * 2. Multi-Provider Architecture:
 *    - Built-in Hostinger VPS Postfix + 2048-bit OpenDKIM (`mail.gorido.co`, zero cost)
 *    - Built-in 1-Click Free Pre-Warmed APIs: **Resend** (`resend.com`, 3,000/mo free) & **Brevo** (`brevo.com`, 9,000/mo free)
 *    - Custom SMTP Relay override via Super Admin (`system_settings.email_smtp_config`)
 */

import crypto from 'crypto';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { getNeonSqlClient } from '@/lib/db';

export type EmailProviderMode = 'vps_postfix' | 'resend_api' | 'brevo_api' | 'custom_smtp';

export interface SmtpRuntimeConfig {
  enabled: boolean;
  providerMode: EmailProviderMode;
  source: 'database' | 'environment' | 'unconfigured';
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  apiKey?: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  domain: string;
  appBaseUrl: string;
}

export interface StoredEmailSmtpOverride {
  providerMode?: EmailProviderMode;
  useCustomSmtp?: boolean;
  apiKey?: string;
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
  transportSource?: string;
}

interface OutboundMessagePayload {
  fromName: string;
  fromEmail: string;
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
}

function parseFromHeader(raw: string | undefined): { name: string; email: string } {
  const fallback = { name: 'GoRido', email: 'support@gorido.co' };
  if (!raw || !raw.trim()) return fallback;
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  const match = cleaned.match(/^(.*?)<([^<>@\s]+@[^<>@\s]+)>$/);
  if (match) {
    const rawName = match[1].trim().replace(/^["']|["']$/g, '') || fallback.name;
    // Normalize legacy "GoRido Security" / "security@gorido.co" to clean aligned brand identity
    const normalizedName = rawName === 'GoRido Security' ? 'GoRido' : rawName;
    const rawEmail = match[2].trim().toLowerCase();
    const normalizedEmail = rawEmail === 'security@gorido.co' ? 'support@gorido.co' : rawEmail;
    return { name: normalizedName, email: normalizedEmail };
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
    // system_settings table might not exist in isolated unit tests
  }

  return { override, brandName };
}

export async function resolveSmtpRuntimeConfig(requestOrigin?: string): Promise<SmtpRuntimeConfig> {
  const { override, brandName } = await loadDbSmtpOverride();
  const envFrom = parseFromHeader(process.env.SMTP_FROM);

  const rawOverrideName = override?.fromName?.trim();
  const defaultFromName =
    (rawOverrideName && rawOverrideName !== 'GoRido Security' ? rawOverrideName : '') ||
    envFrom.name ||
    brandName;

  const rawOverrideEmail = override?.fromEmail?.trim().toLowerCase();
  const defaultFromEmail =
    (rawOverrideEmail && rawOverrideEmail !== 'security@gorido.co' ? rawOverrideEmail : '') ||
    envFrom.email ||
    'support@gorido.co';

  // Keep Reply-To strictly aligned with From domain/address unless explicitly customized
  const defaultReplyTo = (
    override?.replyTo?.trim() ||
    defaultFromEmail ||
    'support@gorido.co'
  ).toLowerCase();

  const domain = defaultFromEmail.split('@')[1] || 'gorido.co';
  const appBaseUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (requestOrigin && /^https?:\/\//i.test(requestOrigin) ? requestOrigin.trim() : '') ||
    'https://gorido.co'
  ).replace(/\/+$/, '');

  const mode: EmailProviderMode =
    override?.providerMode ||
    (override?.useCustomSmtp ? 'custom_smtp' : process.env.RESEND_API_KEY ? 'resend_api' : process.env.BREVO_API_KEY ? 'brevo_api' : 'vps_postfix');

  // 1. Pre-warmed Resend REST API (3,000 free/month)
  const resendKey =
    (mode === 'resend_api' ? override?.apiKey?.trim() : '') ||
    process.env.RESEND_API_KEY?.trim() ||
    '';
  if (mode === 'resend_api' && resendKey) {
    return {
      enabled: true,
      providerMode: 'resend_api',
      source: override?.apiKey ? 'database' : 'environment',
      host: 'api.resend.com',
      port: 443,
      secure: true,
      apiKey: resendKey,
      fromName: defaultFromName,
      fromEmail: defaultFromEmail,
      replyTo: defaultReplyTo,
      domain,
      appBaseUrl,
    };
  }

  // 2. Pre-warmed Brevo Transactional REST API (300/day = 9,000 free/month)
  const brevoKey =
    (mode === 'brevo_api' ? override?.apiKey?.trim() : '') ||
    process.env.BREVO_API_KEY?.trim() ||
    '';
  if (mode === 'brevo_api' && brevoKey) {
    return {
      enabled: true,
      providerMode: 'brevo_api',
      source: override?.apiKey ? 'database' : 'environment',
      host: 'api.brevo.com',
      port: 443,
      secure: true,
      apiKey: brevoKey,
      fromName: defaultFromName,
      fromEmail: defaultFromEmail,
      replyTo: defaultReplyTo,
      domain,
      appBaseUrl,
    };
  }

  // 3. Custom External SMTP Relay
  if ((mode === 'custom_smtp' || override?.useCustomSmtp) && override?.host?.trim()) {
    const port = Number(override.port) || 587;
    return {
      enabled: true,
      providerMode: 'custom_smtp',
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

  // 4. Built-in Hostinger VPS Postfix + OpenDKIM
  const envHost = process.env.SMTP_HOST?.trim() || '';
  if (envHost) {
    const port = Number(process.env.SMTP_PORT) || (envHost === '127.0.0.1' ? 25 : 587);
    const secure =
      process.env.SMTP_SECURE === 'true' ||
      (process.env.SMTP_SECURE !== 'false' && port === 465);

    return {
      enabled: true,
      providerMode: 'vps_postfix',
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
    providerMode: 'vps_postfix',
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

async function dispatchOutboundEmail(
  cfg: SmtpRuntimeConfig,
  payload: OutboundMessagePayload
): Promise<SendMailResult> {
  // Provider 1: Resend API (Pre-warmed enterprise IPs)
  if (cfg.providerMode === 'resend_api' && cfg.apiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: payload.from,
        to: [payload.to],
        reply_to: payload.replyTo,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      }),
    });
    const data = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok) {
      throw new Error(data?.message || `Resend API error (${res.status})`);
    }
    return {
      success: true,
      messageId: data?.id || payload.headers['Message-ID'],
      accepted: [payload.to],
      transportSource: 'resend_api',
    };
  }

  // Provider 2: Brevo Transactional API (Pre-warmed enterprise IPs, 300/day free)
  if (cfg.providerMode === 'brevo_api' && cfg.apiKey) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': cfg.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: payload.fromName, email: payload.fromEmail },
        to: [{ email: payload.to }],
        replyTo: { email: payload.replyTo, name: payload.fromName },
        subject: payload.subject,
        textContent: payload.text,
        htmlContent: payload.html,
      }),
    });
    const data = (await res.json().catch(() => null)) as {
      messageId?: string;
      message?: string;
    } | null;
    if (!res.ok) {
      throw new Error(data?.message || `Brevo API error (${res.status})`);
    }
    return {
      success: true,
      messageId: data?.messageId || payload.headers['Message-ID'],
      accepted: [payload.to],
      transportSource: 'brevo_api',
    };
  }

  // Provider 3 & 4: Hostinger VPS Postfix (2048-bit OpenDKIM) or Custom SMTP
  const transporter = createSmtpTransporter(cfg);
  const info = await transporter.sendMail({
    from: payload.from,
    to: payload.to,
    replyTo: payload.replyTo,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
    headers: payload.headers,
  });

  return {
    success: true,
    messageId: info.messageId,
    accepted: Array.isArray(info.accepted) ? info.accepted.map(String) : [payload.to],
    transportSource: cfg.providerMode,
  };
}

/**
 * Clean, lightweight, zero-spam-trigger verification email (modeled after GitHub / Linear / Stripe 1:1 auth emails).
 * - Zero hidden `display:none` / `opacity:0` elements
 * - Matching `From` and `Reply-To` (`support@gorido.co`)
 * - No bulk `Auto-Submitted` header
 * - Clean anchor label (never dumps raw 90-char hex URL text into visible HTML body)
 */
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
}): OutboundMessagePayload {
  const brand = (params.brandName || 'GoRido').trim();
  const expiresMinutes = params.expiresMinutes ?? 15;
  const fromName = (params.fromName || brand).trim().replace(/["<>]/g, '');
  const fromEmail = (params.fromEmail || 'support@gorido.co').trim().toLowerCase();
  const replyTo = (params.replyTo || fromEmail).trim().toLowerCase();
  const domain = fromEmail.split('@')[1] || 'gorido.co';

  const firstName = params.recipientName?.trim()
    ? params.recipientName.trim().split(/\s+/)[0]
    : '';
  const plainGreeting = firstName ? `Hi ${firstName},` : 'Hello,';
  const htmlGreeting = firstName ? `Hi ${escapeHtmlEmail(firstName)},` : 'Hello,';

  const safeCode = escapeHtmlEmail(params.code);
  const safeUrl = escapeHtmlEmail(params.resetUrl);
  const messageId = `<${crypto.randomUUID()}@${domain}>`;
  const subject = `${brand} verification code: ${params.code}`;

  const text = [
    plainGreeting,
    '',
    `Here is the 6-digit verification code you requested to set a new password on ${brand}:`,
    '',
    params.code,
    '',
    `You can enter this code directly on the ${brand} screen, or open the password reset page here:`,
    params.resetUrl,
    '',
    `This verification code is valid for ${expiresMinutes} minutes. If you did not request this, you can safely ignore this message.`,
    '',
    `Thanks,`,
    `The ${brand} Team`,
    `https://${domain}`,
  ].join('\r\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlEmail(subject)}</title>
</head>
<body style="margin:0;padding:24px 16px;background-color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;line-height:1.6;">
  <div style="max-width:480px;margin:0 auto;border:1px solid #E5E7EB;border-radius:16px;padding:28px 26px;">
    <div style="font-size:18px;font-weight:800;color:#0B6B4F;margin-bottom:18px;">
      ${escapeHtmlEmail(brand)}
    </div>

    <p style="margin:0 0 14px 0;font-size:15px;color:#111827;">
      ${htmlGreeting}
    </p>

    <p style="margin:0 0 18px 0;font-size:14px;color:#374151;">
      Here is the 6-digit verification code you requested to update your <strong>${escapeHtmlEmail(brand)}</strong> password:
    </p>

    <div style="background-color:#F3FAF7;border:1px solid #C6E6D8;border-radius:12px;padding:16px;text-align:center;margin:0 0 20px 0;">
      <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:30px;font-weight:800;letter-spacing:6px;color:#083B2C;">
        ${safeCode}
      </span>
    </div>

    <p style="margin:0 0 18px 0;font-size:14px;color:#374151;">
      Enter this code on the verification screen, or <a href="${safeUrl}" style="color:#0B6B4F;font-weight:700;text-decoration:underline;">set your new password directly here</a>.
    </p>

    <p style="margin:0 0 20px 0;font-size:13px;color:#6B7280;">
      This code is valid for ${expiresMinutes} minutes. If you did not request a password change, no action is needed.
    </p>

    <div style="border-top:1px solid #F3F4F6;padding-top:14px;font-size:12px;color:#6B7280;">
      The ${escapeHtmlEmail(brand)} Team &middot; <a href="https://${escapeHtmlEmail(domain)}" style="color:#0B6B4F;text-decoration:none;">${escapeHtmlEmail(domain)}</a>
    </div>
  </div>
</body>
</html>`;

  return {
    fromName,
    fromEmail,
    from: `"${fromName}" <${fromEmail}>`,
    to: params.recipientEmail.trim().toLowerCase(),
    replyTo,
    subject,
    text,
    html,
    headers: {
      'Message-ID': messageId,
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
  const payload = buildAntiSpamResetEmailPayload({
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
    return await dispatchOutboundEmail(cfg, payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Email delivery failed';
    console.error('[Mailer] Password reset email send failed:', msg);
    return {
      success: false,
      error: 'Could not send reset email right now. Please try again shortly.',
      transportSource: cfg.providerMode,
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
  const fromName = cfg.fromName.replace(/["<>]/g, '') || brand;
  const firstName = params.recipientName?.trim()
    ? params.recipientName.trim().split(/\s+/)[0]
    : '';
  const greeting = firstName ? `Hi ${firstName},` : 'Hello,';
  const loginUrl = `${cfg.appBaseUrl}/login`;

  const subject = `Your ${brand} password has been updated`;
  const text = [
    greeting,
    '',
    `This is a confirmation that the password for your ${brand} account was just updated.`,
    '',
    `If you made this change, you can sign in anytime at ${loginUrl}`,
    '',
    `If you did not make this change, reply directly to ${cfg.replyTo} so our team can assist you immediately.`,
    '',
    `Thanks,`,
    `The ${brand} Team`,
  ].join('\r\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:24px 16px;background-color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;line-height:1.6;">
  <div style="max-width:480px;margin:0 auto;border:1px solid #E5E7EB;border-radius:16px;padding:28px 26px;">
    <div style="font-size:18px;font-weight:800;color:#0B6B4F;margin-bottom:16px;">${escapeHtmlEmail(brand)}</div>
    <p style="margin:0 0 12px 0;font-size:15px;">${escapeHtmlEmail(greeting)}</p>
    <p style="margin:0 0 16px 0;font-size:14px;color:#374151;">
      The password for your <strong>${escapeHtmlEmail(brand)}</strong> account was successfully updated.
    </p>
    <p style="margin:0 0 18px 0;font-size:13px;color:#6B7280;">
      If you made this change, no further action is needed. If you did not authorize this change, please reply to <a href="mailto:${escapeHtmlEmail(cfg.replyTo)}" style="color:#0B6B4F;font-weight:700;">${escapeHtmlEmail(cfg.replyTo)}</a>.
    </p>
    <a href="${escapeHtmlEmail(loginUrl)}" style="color:#0B6B4F;font-size:14px;font-weight:700;text-decoration:underline;">Sign in to ${escapeHtmlEmail(brand)}</a>
  </div>
</body>
</html>`;

  try {
    return await dispatchOutboundEmail(cfg, {
      fromName,
      fromEmail: cfg.fromEmail,
      from: `"${fromName}" <${cfg.fromEmail}>`,
      to: params.recipientEmail.trim().toLowerCase(),
      replyTo: cfg.replyTo,
      subject,
      text,
      html,
      headers: {
        'Message-ID': `<${crypto.randomUUID()}@${cfg.domain}>`,
      },
    });
  } catch (err) {
    console.warn('[Mailer] Confirmation email warning:', err instanceof Error ? err.message : err);
    return { success: false, error: 'Failed to send confirmation email', transportSource: cfg.providerMode };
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
      error: 'Email delivery server is not configured.',
      transportSource: cfg.source,
    };
  }

  const brand = cfg.fromName.replace(/\s+Security$/i, '').trim() || 'GoRido';
  const fromName = cfg.fromName.replace(/["<>]/g, '') || brand;
  const nowStr = new Date().toUTCString();
  const subject = `Welcome & inbox check from ${brand}`;

  const text = [
    `Hello,`,
    '',
    `This is a live inbox verification message from ${brand} (${cfg.appBaseUrl}).`,
    '',
    `From: ${fromName} <${cfg.fromEmail}>`,
    `Delivery Mode: ${cfg.providerMode} (${cfg.host})`,
    `Sent: ${nowStr}`,
    '',
    `Thanks,`,
    `The ${brand} Team`,
  ].join('\r\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:24px 16px;background-color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;line-height:1.6;">
  <div style="max-width:480px;margin:0 auto;border:1px solid #E5E7EB;border-radius:16px;padding:28px 26px;">
    <div style="font-size:18px;font-weight:800;color:#0B6B4F;margin-bottom:14px;">${escapeHtmlEmail(brand)}</div>
    <p style="margin:0 0 14px 0;font-size:14px;color:#374151;">
      Your <strong>${escapeHtmlEmail(brand)}</strong> transactional email setup is active and delivering messages.
    </p>
    <div style="background-color:#F3FAF7;border:1px solid #C6E6D8;border-radius:12px;padding:12px 14px;font-size:13px;color:#111827;">
      <div><strong>From:</strong> ${escapeHtmlEmail(fromName)} &lt;${escapeHtmlEmail(cfg.fromEmail)}&gt;</div>
      <div><strong>Provider:</strong> ${escapeHtmlEmail(cfg.providerMode)} (${escapeHtmlEmail(cfg.host)})</div>
      <div><strong>Time:</strong> ${escapeHtmlEmail(nowStr)}</div>
    </div>
  </div>
</body>
</html>`;

  try {
    return await dispatchOutboundEmail(cfg, {
      fromName,
      fromEmail: cfg.fromEmail,
      from: `"${fromName}" <${cfg.fromEmail}>`,
      to: params.recipientEmail.trim().toLowerCase(),
      replyTo: cfg.replyTo,
      subject,
      text,
      html,
      headers: {
        'Message-ID': `<${crypto.randomUUID()}@${cfg.domain}>`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Email test failed';
    return {
      success: false,
      error: msg,
      transportSource: cfg.providerMode,
    };
  }
}
