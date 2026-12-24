import { describe, it, expect } from 'vitest';
import {
  buildAntiSpamResetEmailPayload,
  maskEmailAddress,
  escapeHtmlEmail,
} from '@/lib/mailer';
import {
  constantTimeHashMatches,
  generateResetCredentials,
  isPlausibleEmail,
  sha256Hex,
  PASSWORD_RESET_EXPIRY_MINUTES,
} from '@/lib/passwordResetServer';
import { hashPasswordV2, verifyPasswordServer } from '@/lib/passwordServer';
import { validatePasswordStrength } from '@/lib/apiSecurity';

describe('GoRido Password Reset & Anti-Spam Transactional Email Engine', () => {
  it('generates CSPRNG 6-digit OTP codes & 64-char hex URL tokens storing only SHA-256 hashes', () => {
    const creds = generateResetCredentials();

    expect(creds.code).toMatch(/^\d{6}$/);
    expect(creds.token).toMatch(/^[0-9a-f]{64}$/);
    expect(creds.codeHash).toBe(sha256Hex(creds.code));
    expect(creds.tokenHash).toBe(sha256Hex(creds.token));
    expect(creds.codeHash).not.toBe(creds.code);
    expect(creds.tokenHash).not.toBe(creds.token);

    const expiryDeltaMin = (new Date(creds.expiresAtIso).getTime() - Date.now()) / 60_000;
    expect(expiryDeltaMin).toBeGreaterThan(PASSWORD_RESET_EXPIRY_MINUTES - 1);
    expect(expiryDeltaMin).toBeLessThanOrEqual(PASSWORD_RESET_EXPIRY_MINUTES + 0.2);
  });

  it('verifies OTP and URL hashes in constant time and rejects wrong codes', () => {
    const creds = generateResetCredentials();
    expect(constantTimeHashMatches(creds.code, creds.codeHash)).toBe(true);
    expect(constantTimeHashMatches(` ${creds.code} `, creds.codeHash)).toBe(true);
    expect(constantTimeHashMatches('000000', creds.codeHash)).toBe(
      creds.code === '000000'
    );
    expect(constantTimeHashMatches(creds.token, creds.tokenHash)).toBe(true);
    expect(constantTimeHashMatches('tampered_token', creds.tokenHash)).toBe(false);
  });

  it('masks registered email addresses cleanly when looked up via phone number', () => {
    expect(maskEmailAddress('shahid@gmail.com')).toBe('s****d@g***.com');
    expect(maskEmailAddress('ab@gorido.co')).toBe('a***@g***.co');
    expect(maskEmailAddress('')).toBe('');
  });

  it('validates plausible email formats and rejects malformed inputs', () => {
    expect(isPlausibleEmail('user@gorido.co')).toBe(true);
    expect(isPlausibleEmail('salman@salmanrentals.pk')).toBe(true);
    expect(isPlausibleEmail('03001234567')).toBe(false);
    expect(isPlausibleEmail('bad@domain')).toBe(false);
    expect(isPlausibleEmail('evil<script>@gmail.com')).toBe(false);
  });

  it('builds primary-inbox multipart (text/plain + text/html) reset emails with RFC 5322 anti-spam headers', () => {
    const payload = buildAntiSpamResetEmailPayload({
      recipientEmail: 'Customer@Example.com',
      recipientName: 'Muhammad Shahid',
      code: '482915',
      resetUrl: 'https://gorido.co/reset-password?token=abcdef123456',
      expiresMinutes: 15,
      brandName: 'GoRido',
      fromName: 'GoRido Security',
      fromEmail: 'security@gorido.co',
      replyTo: 'support@gorido.co',
    });

    expect(payload.to).toBe('customer@example.com');
    expect(payload.from).toBe('"GoRido Security" <security@gorido.co>');
    expect(payload.replyTo).toBe('support@gorido.co');
    expect(payload.subject).toContain('482915');
    expect(payload.subject).toContain('GoRido');

    // RFC 5322 & Auto-Submitted transactional headers prevent bulk/junk classification
    expect(payload.headers['Message-ID']).toMatch(/^<[0-9a-f-]+@gorido\.co>$/);
    expect(payload.headers['Auto-Submitted']).toBe('auto-generated');
    expect(payload.headers['X-Auto-Response-Suppress']).toBe('All');

    // Multipart parity: both plain text and HTML contain the 6-digit code and 1-click reset link
    expect(payload.text).toContain('482915');
    expect(payload.text).toContain('https://gorido.co/reset-password?token=abcdef123456');
    expect(payload.html).toContain('482915');
    expect(payload.html).toContain('https://gorido.co/reset-password?token=abcdef123456');
    expect(payload.html).toContain('Hi Muhammad,');

    // Zero tracking pixels or spammy trigger words
    expect(payload.html.toLowerCase()).not.toContain('1x1');
    expect(payload.html.toLowerCase()).not.toContain('act now');
    expect(payload.html.toLowerCase()).not.toContain('winner');
  });

  it('escapes HTML characters in user names to prevent HTML injection in email clients', () => {
    expect(escapeHtmlEmail('<img src=x onerror=alert(1)>')).toBe(
      '&lt;img src=x onerror=alert(1)&gt;'
    );
  });

  it('enforces password strength and hashes reset passwords with 120,000-round PBKDF2-SHA256 v2', () => {
    expect(validatePasswordStrength('short1').valid).toBe(false);
    expect(validatePasswordStrength('onlyletters').valid).toBe(false);
    expect(validatePasswordStrength('123456789').valid).toBe(false);
    expect(validatePasswordStrength('GoRido2027!').valid).toBe(true);

    const hashed = hashPasswordV2('GoRido2027!');
    expect(hashed.startsWith('pbkdf2_sha256_v2$120000$')).toBe(true);
    expect(verifyPasswordServer('GoRido2027!', hashed).valid).toBe(true);
    expect(verifyPasswordServer('WrongPass99', hashed).valid).toBe(false);
  });
});

