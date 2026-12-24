'use client';

import React, { useState, useEffect } from 'react';
import { Sparkles, Check, MessageSquare, Loader2 } from 'lucide-react';
import {
  isListerAutoReplyEnabled,
  setListerAutoReplyEnabled,
  getListerCustomAutoReply,
  setListerCustomAutoReply,
} from '@/data/chatEngine';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';

interface ListerAutoReplyPanelProps {
  listerId?: string;
  compact?: boolean;
  themeTone?: RoleThemeTone;
  onSaved?: () => void;
}

const PRESET_TEMPLATES = [
  'Assalam-o-Alaikum {customer}! Thanks for inquiring about {listing}. Our team is reviewing your dates — call or WhatsApp us at {phone} for instant confirmation.',
  'Hello {customer}! {listing} is available. Please share your pickup time or reach us directly on WhatsApp ({phone}).',
  'We are currently assisting a client. For urgent booking of {listing}, please call or WhatsApp {phone}.',
];

export function ListerAutoReplyPanel({
  listerId,
  compact = false,
  themeTone = 'emerald',
  onSaved,
}: ListerAutoReplyPanelProps) {
  const theme = getRoleTheme(themeTone);
  const [enabled, setEnabled] = useState(true);
  const [message, setMessage] = useState('');
  const [rolePrefs, setRolePrefs] = useState<Record<string, unknown>>({});
  const [loadingDb, setLoadingDb] = useState(true);
  const [savingDb, setSavingDb] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Hydrate live auto-reply config from Neon DB (users.role_preferences) with local mirror sync
  useEffect(() => {
    if (listerId) {
      setEnabled(isListerAutoReplyEnabled(listerId));
      setMessage(getListerCustomAutoReply(listerId));
    }

    fetch('/api/profile', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const prefs =
          data?.success && data?.profile?.role_preferences && typeof data.profile.role_preferences === 'object'
            ? (data.profile.role_preferences as Record<string, unknown>)
            : {};
        setRolePrefs(prefs);

        if (typeof prefs.autoReplyEnabled === 'boolean') {
          setEnabled(prefs.autoReplyEnabled);
          if (listerId) setListerAutoReplyEnabled(listerId, prefs.autoReplyEnabled);
        }
        if (typeof prefs.autoReplyMessage === 'string') {
          setMessage(prefs.autoReplyMessage);
          if (listerId) setListerCustomAutoReply(listerId, prefs.autoReplyMessage);
        }
      })
      .catch(() => { })
      .finally(() => setLoadingDb(false));
  }, [listerId]);

  const persistToDb = async (nextEnabled: boolean, nextMessage: string) => {
    setSavingDb(true);
    try {
      const mergedPrefs = {
        ...rolePrefs,
        autoReplyEnabled: nextEnabled,
        autoReplyMessage: nextMessage.trim(),
      };
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rolePreferences: mergedPrefs }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setRolePrefs(mergedPrefs);
      }
    } catch {
    } finally {
      setSavingDb(false);
    }
  };

  const handleToggle = () => {
    const next = !enabled;
    setEnabled(next);
    if (listerId) setListerAutoReplyEnabled(listerId, next);
    void persistToDb(next, message);
  };

  const handleSave = async () => {
    if (listerId) setListerCustomAutoReply(listerId, message);
    await persistToDb(enabled, message);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2800);
    onSaved?.();
  };

  return (
    <div className={`${compact ? 'p-4' : 'p-4 sm:p-5'} bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-3 text-xs`}>
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBox}`}>
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-heading font-extrabold text-sm text-slate-900">
              Chat Auto-Response
            </h4>
            <p className="text-[11px] text-slate-500">
              Instant greeting sent when a customer messages you in Inbox.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loadingDb || savingDb}
          onClick={handleToggle}
          className={`px-3 py-1.5 rounded-full font-extrabold text-[11px] border transition cursor-pointer shrink-0 ${
            enabled ? theme.badgePill : 'bg-slate-100 border-slate-300 text-slate-600'
          }`}
        >
          {enabled ? 'Auto-Reply: ON' : 'Auto-Reply: OFF'}
        </button>
      </div>

      <div className="space-y-1.5">
        <label className="font-bold text-slate-700 block">
          Custom Greeting Message <span className="text-slate-400 font-normal">(Optional)</span>
        </label>
        <textarea suppressHydrationWarning
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="e.g. Assalam-o-Alaikum {customer}! Thank you for inquiring about {listing}. Call or WhatsApp {phone} for instant confirmation."
          className={`w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white ${theme.ringFocus} outline-none text-xs text-slate-900 leading-relaxed resize-none`}
        />
        <p className="text-[10px] text-slate-500">
          Placeholders: <code className="px-1 py-0.5 bg-slate-100 rounded">{'{customer}'}</code>,{' '}
          <code className="px-1 py-0.5 bg-slate-100 rounded">{'{listing}'}</code>,{' '}
          <code className="px-1 py-0.5 bg-slate-100 rounded">{'{phone}'}</code>
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESET_TEMPLATES.map((tpl, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setMessage(tpl)}
            className={`px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-700 ${theme.hoverSoft} transition cursor-pointer flex items-center gap-1`}
          >
            <MessageSquare className="w-3 h-3" />
            <span>Template {idx + 1}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between pt-1">
        {savedNotice ? (
          <span className={`${theme.btnText} font-bold flex items-center gap-1 text-xs`}>
            <Check className="w-3.5 h-3.5" />
            <span>Saved to database!</span>
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">Synced with your GoRido account</span>
        )}
        <button
          type="button"
          disabled={savingDb}
          onClick={() => void handleSave()}
          className={`h-9 px-4 rounded-xl ${theme.btnBg} disabled:opacity-50 text-white font-extrabold text-xs transition cursor-pointer shadow-2xs inline-flex items-center gap-1.5`}
        >
          {savingDb && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>Save Auto-Reply</span>
        </button>
      </div>
    </div>
  );
}
