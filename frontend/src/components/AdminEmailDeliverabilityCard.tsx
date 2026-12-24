'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Mail,
  Send,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Save,
  RefreshCw,
  Server,
} from 'lucide-react';

interface EmailServerStatus {
  enabled: boolean;
  source: 'database' | 'environment' | 'unconfigured';
  host: string;
  port: number;
  secure: boolean;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  domain: string;
  appBaseUrl: string;
  hasAuthCredentials: boolean;
  deliverability: {
    spf: string;
    dkimSelector: string;
    dmarc: string;
    reverseDnsPtr: string;
    tlsEncryption: string;
  };
}

export function AdminEmailDeliverabilityCard({
  onNotice,
}: {
  onNotice?: (msg: string) => void;
}) {
  const [status, setStatus] = useState<EmailServerStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [useCustomSmtp, setUseCustomSmtp] = useState(false);
  const [host, setHost] = useState('');
  const [port, setPort] = useState(587);
  const [secure, setSecure] = useState(false);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [hasSavedPassword, setHasSavedPassword] = useState(false);
  const [fromName, setFromName] = useState('GoRido Security');
  const [fromEmail, setFromEmail] = useState('security@gorido.co');
  const [replyTo, setReplyTo] = useState('support@gorido.co');

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/email-test?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setStatus(data.status);
        setFromName(data.override?.fromName || data.status.fromName || 'GoRido Security');
        setFromEmail(data.override?.fromEmail || data.status.fromEmail || 'security@gorido.co');
        setReplyTo(data.override?.replyTo || data.status.replyTo || 'support@gorido.co');
        if (data.override) {
          setUseCustomSmtp(Boolean(data.override.useCustomSmtp));
          setHost(data.override.host || '');
          setPort(Number(data.override.port) || 587);
          setSecure(Boolean(data.override.secure));
          setUser(data.override.user || '');
          setHasSavedPassword(Boolean(data.override.hasSavedPassword));
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) return;
    setSendingTest(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/email-test', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SEND_TEST',
          recipientEmail: testEmail.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        const msg = data.message || `Test email sent to ${testEmail.trim()}!`;
        setFeedback({ ok: true, text: msg });
        onNotice?.(`✅ ${msg}`);
      } else {
        setFeedback({
          ok: false,
          text: data?.error || 'Could not send test email.',
        });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error while sending test email.' });
    } finally {
      setSendingTest(false);
    }
  };

  const handleSaveSenderOrSmtp = async () => {
    setSavingConfig(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/email-test', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_CONFIG',
          useCustomSmtp,
          host,
          port,
          secure,
          user,
          pass,
          fromName,
          fromEmail,
          replyTo,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setPass('');
        setFeedback({ ok: true, text: data.message || 'Email configuration saved.' });
        onNotice?.(`✅ ${data.message || 'Email settings saved!'}`);
        await loadStatus();
      } else {
        setFeedback({ ok: false, text: data?.error || 'Failed to save email settings.' });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error saving email configuration.' });
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="rido-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--line)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-[var(--a)]" />
            <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
              Password Recovery Email &amp; Anti-Spam Deliverability
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                status?.enabled
                  ? 'bg-[var(--mint)] text-[var(--a)]'
                  : 'bg-amber-500/15 text-amber-600'
              }`}
            >
              {loading
                ? 'Checking...'
                : status?.enabled
                ? 'LIVE · DKIM + SPF + DMARC READY'
                : 'NOT CONFIGURED'}
            </span>
          </div>
          <p className="text-xs text-[var(--mut)]">
            Sends 6-digit password reset codes and 1-tap reset buttons directly to customer, partner, and staff Primary Inboxes from your authenticated Hostinger mail server.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus()}
          className="h-9 px-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--a)]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Anti-Spam Authentication Badges */}
      {status && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1">
            <div className="font-extrabold text-[var(--a)] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>2048-bit OpenDKIM</span>
            </div>
            <p className="text-[11px] text-[var(--mut)] break-all">
              {status.deliverability.dkimSelector}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1">
            <div className="font-extrabold text-[var(--a)] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Strict SPF Alignment</span>
            </div>
            <p className="text-[11px] text-[var(--mut)] break-all">{status.deliverability.spf}</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1">
            <div className="font-extrabold text-[var(--a)] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Reverse DNS (PTR) &amp; TLS</span>
            </div>
            <p className="text-[11px] text-[var(--mut)]">
              {status.deliverability.reverseDnsPtr} · {status.deliverability.tlsEncryption}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1">
            <div className="font-extrabold text-[var(--ink)] flex items-center gap-1.5">
              <Server className="w-4 h-4 text-[var(--a)]" />
              <span>Active Mail Relay</span>
            </div>
            <p className="text-[11px] text-[var(--mut)]">
              {status.host}:{status.port} ({status.source})
            </p>
          </div>
        </div>
      )}

      {/* 1-Click Live Inbox Test */}
      <form
        onSubmit={handleSendTest}
        className="p-4 rounded-2xl bg-[var(--mint)]/45 border border-[var(--a)]/25 flex flex-col sm:flex-row sm:items-end gap-3"
      >
        <label className="flex-1 flex flex-col gap-1">
          <span className="text-xs font-extrabold text-[var(--ink)]">
            Send a Live Inbox Deliverability Test Email
          </span>
          <input
            type="email"
            required
            placeholder="Enter your Gmail / Outlook / work email to verify inbox placement..."
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            className="h-11 px-3.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
          />
        </label>
        <button
          type="submit"
          disabled={sendingTest}
          className="h-11 px-5 rounded-xl bg-[var(--a)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-extrabold text-xs inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sendingTest ? 'Sending...' : 'Send Test Email'}</span>
        </button>
      </form>

      {feedback && (
        <div
          className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            feedback.ok
              ? 'bg-[var(--mint)] border-[var(--a)]/30 text-[var(--ink)]'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-600'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--a)] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sender Identity & Optional External SMTP Override */}
      <div className="pt-2 border-t border-[var(--line)] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">Sender Display Name</span>
            <input
              type="text"
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              placeholder="GoRido Security"
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">From Address (@gorido.co)</span>
            <input
              type="email"
              value={fromEmail}
              onChange={(e) => setFromEmail(e.target.value)}
              placeholder="security@gorido.co"
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">Support Reply-To Email</span>
            <input
              type="email"
              value={replyTo}
              onChange={(e) => setReplyTo(e.target.value)}
              placeholder="support@gorido.co"
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
          </label>
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs font-bold text-[var(--ink)] cursor-pointer">
          <input
            type="checkbox"
            checked={useCustomSmtp}
            onChange={(e) => setUseCustomSmtp(e.target.checked)}
            className="w-4 h-4 accent-[#0B6B4F]"
          />
          <span>
            Override built-in Hostinger VPS Mail Server (`mail.gorido.co`) with an external SMTP provider
          </span>
        </label>

        {useCustomSmtp && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-[var(--ink)]">SMTP Host</span>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="mail.gorido.co"
                className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-xs font-semibold text-[var(--ink)]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-[var(--ink)]">Port</span>
              <input
                type="number"
                value={port}
                onChange={(e) => setPort(Number(e.target.value) || 587)}
                className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-xs font-semibold text-[var(--ink)]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-[var(--ink)]">SMTP Username</span>
              <input
                type="text"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                placeholder="goridomail"
                className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-xs font-semibold text-[var(--ink)]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-[var(--ink)]">
                SMTP Password {hasSavedPassword ? '(Saved)' : ''}
              </span>
              <input
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder={hasSavedPassword ? 'Leave blank to keep saved' : '••••••••'}
                className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-xs font-semibold text-[var(--ink)]"
              />
            </label>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={savingConfig}
            onClick={() => void handleSaveSenderOrSmtp()}
            className="h-10 px-5 rounded-2xl bg-[var(--a)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{savingConfig ? 'Saving...' : 'Save Email Settings'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

