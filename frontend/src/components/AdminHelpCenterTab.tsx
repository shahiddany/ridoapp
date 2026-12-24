'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  HelpCircle,
  PlusCircle,
  Trash2,
  Save,
  ExternalLink,
  CheckCircle2,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  Phone,
  MessageSquare,
} from 'lucide-react';
import {
  DEFAULT_HELP_CENTER_CONFIG,
  HelpCenterConfig,
  HelpCenterFaq,
  HelpCenterTopic,
  normalizeHelpCenterConfig,
} from '@/data/helpCenterConfig';

export function AdminHelpCenterTab({ readOnly = false }: { readOnly?: boolean } = {}) {
  const [config, setConfig] = useState<HelpCenterConfig>(DEFAULT_HELP_CENTER_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTopicFilter, setActiveTopicFilter] = useState<string>('ALL');

  // New Topic inputs
  const [newTopicLabel, setNewTopicLabel] = useState('');
  const [newTopicIcon, setNewTopicIcon] = useState<HelpCenterTopic['iconKey']>('help');

  // New FAQ inputs
  const [newFaqTopic, setNewFaqTopic] = useState<string>('booking');
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/settings?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (data?.settings?.helpCenterConfig) {
        const norm = normalizeHelpCenterConfig(data.settings.helpCenterConfig);
        setConfig(norm);
        if (norm.topics[0]?.id) setNewFaqTopic(norm.topics[0].id);
      }
    } catch {
      // keep default
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4500);
  };

  const persistConfig = async (nextCfg: HelpCenterConfig, customMessage?: string) => {
    if (readOnly) {
      flashNotice('🔒 View-Only Access: You cannot modify Help Centre content.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ helpCenterConfig: nextCfg }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setConfig(nextCfg);
        flashNotice(customMessage || '✅ Help Centre, FAQs & Support Contacts saved to Neon DB and published live on /help!');
      } else {
        flashNotice(`⚠️ ${data?.error || 'Could not save Help Centre data to Neon DB.'}`);
      }
    } catch {
      flashNotice('⚠️ Network error while saving Help Centre settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTopic = () => {
    const label = newTopicLabel.trim();
    if (!label) return;
    const slug =
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || `topic_${Date.now()}`;
    const uniqueId = config.topics.some((t) => t.id === slug) ? `${slug}_${Date.now().toString().slice(-3)}` : slug;
    const nextTopics: HelpCenterTopic[] = [
      ...config.topics,
      {
        id: uniqueId,
        label,
        iconKey: newTopicIcon,
        sortOrder: config.topics.length + 1,
      },
    ];
    const nextCfg = { ...config, topics: nextTopics };
    setConfig(nextCfg);
    setNewTopicLabel('');
    setNewFaqTopic(uniqueId);
    persistConfig(nextCfg, `✅ Added new Help category "${label}" to Neon DB!`);
  };

  const handleDeleteTopic = (topicId: string) => {
    if (config.topics.length <= 1) {
      flashNotice('⚠️ At least one Help category is required.');
      return;
    }
    const target = config.topics.find((t) => t.id === topicId);
    if (!confirm(`Delete category "${target?.label || topicId}"? Any FAQs inside will move to the first remaining category.`)) {
      return;
    }
    const remainingTopics = config.topics.filter((t) => t.id !== topicId);
    const fallbackId = remainingTopics[0].id;
    const remappedFaqs = config.faqs.map((f) => (f.topic === topicId ? { ...f, topic: fallbackId } : f));
    const nextCfg = { ...config, topics: remainingTopics, faqs: remappedFaqs };
    setConfig(nextCfg);
    if (activeTopicFilter === topicId) setActiveTopicFilter('ALL');
    persistConfig(nextCfg, `✅ Category removed and FAQs reassigned.`);
  };

  const handleMoveTopic = (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= config.topics.length) return;
    const nextTopics = [...config.topics];
    const [moved] = nextTopics.splice(index, 1);
    nextTopics.splice(targetIdx, 0, moved);
    setConfig({ ...config, topics: nextTopics });
  };

  const handleAddFaq = (e: React.FormEvent) => {
    e.preventDefault();
    const q = newFaqQuestion.trim();
    const a = newFaqAnswer.trim();
    if (!q || !a) return;
    const newItem: HelpCenterFaq = {
      id: `faq-${Date.now()}`,
      topic: newFaqTopic || config.topics[0]?.id || 'booking',
      q,
      a,
    };
    const nextCfg = { ...config, faqs: [newItem, ...config.faqs] };
    setConfig(nextCfg);
    setNewFaqQuestion('');
    setNewFaqAnswer('');
    persistConfig(nextCfg, '✅ New FAQ question & answer published live on /help!');
  };

  const handleUpdateFaqField = (faqId: string, field: 'topic' | 'q' | 'a', value: string) => {
    setConfig((prev) => ({
      ...prev,
      faqs: prev.faqs.map((f) => (f.id === faqId ? { ...f, [field]: value } : f)),
    }));
  };

  const handleDeleteFaq = (faqId: string) => {
    const nextCfg = { ...config, faqs: config.faqs.filter((f) => f.id !== faqId) };
    setConfig(nextCfg);
    persistConfig(nextCfg, '✅ FAQ entry deleted from Neon DB.');
  };

  const handleMoveFaq = (faqId: string, dir: -1 | 1) => {
    const idx = config.faqs.findIndex((f) => f.id === faqId);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= config.faqs.length) return;
    const nextFaqs = [...config.faqs];
    const [moved] = nextFaqs.splice(idx, 1);
    nextFaqs.splice(targetIdx, 0, moved);
    setConfig({ ...config, faqs: nextFaqs });
  };

  const visibleFaqs =
    activeTopicFilter === 'ALL'
      ? config.faqs
      : config.faqs.filter((f) => f.topic === activeTopicFilter);

  return (
    <div className="space-y-6 text-xs">
      {/* Top Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold mb-2">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Dynamic Help Centre &amp; Support CMS (Neon DB)</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
            Help Page (/help), FAQs, Helpline Contacts &amp; Footer Copy Editor
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Add, edit, reorder, or remove every FAQ category, Q&amp;A item, WhatsApp/Phone helpline number, and footer description shown on <code className="text-emerald-300">/help</code>.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/help"
            target="_blank"
            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold flex items-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview /help</span>
          </Link>
          {!readOnly ? (
            <button
              type="button"
              disabled={saving || loading}
              onClick={() => persistConfig(config)}
              className="px-4 py-2.5 rounded-xl bg-[#0B6B4F] hover:bg-emerald-700 text-white font-extrabold flex items-center gap-1.5 cursor-pointer shadow-sm transition disabled:opacity-50"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving...' : 'Save All Changes'}</span>
            </button>
          ) : (
            <span className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold text-xs">
              🔒 View Only
            </span>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 1. Page Heading, Support Contact Cards & Footer Copy */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-extrabold text-white">
          1. Page Header, Helpline Numbers &amp; Footer Summary
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-slate-400">Page Title</span>
            <input suppressHydrationWarning
              type="text"
              value={config.pageTitle}
              onChange={(e) => setConfig({ ...config, pageTitle: e.target.value })}
              className="h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold outline-none focus:border-emerald-500"
            />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[11px] font-bold text-slate-400">Page Subtitle</span>
            <input suppressHydrationWarning
              type="text"
              value={config.pageSubtitle}
              onChange={(e) => setConfig({ ...config, pageSubtitle: e.target.value })}
              className="h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-emerald-500"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800">
          {/* Card 1: Report Problem */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-[11px] font-extrabold text-emerald-400 block">Support Ticket Card</span>
            <input suppressHydrationWarning
              type="text"
              value={config.reportCardTitle}
              onChange={(e) => setConfig({ ...config, reportCardTitle: e.target.value })}
              placeholder="Report a problem"
              className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold"
            />
            <input suppressHydrationWarning
              type="text"
              value={config.reportCardSubtitle}
              onChange={(e) => setConfig({ ...config, reportCardSubtitle: e.target.value })}
              placeholder="Submit a support ticket..."
              className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300"
            />
          </div>

          {/* Card 2: WhatsApp Helpline */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-[11px] font-extrabold text-emerald-400 flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Helpline Card
            </span>
            <input suppressHydrationWarning
              type="text"
              value={config.whatsappNumber}
              onChange={(e) => setConfig({ ...config, whatsappNumber: e.target.value })}
              placeholder="+92 300 0723 275"
              className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-emerald-300 font-mono font-bold"
            />
            <input suppressHydrationWarning
              type="text"
              value={config.whatsappSubtitle}
              onChange={(e) => setConfig({ ...config, whatsappSubtitle: e.target.value })}
              placeholder="Active 9:00 AM – 9:00 PM PKT"
              className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300"
            />
          </div>

          {/* Card 3: Direct Phone Call */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-[11px] font-extrabold text-emerald-400 flex items-center gap-1">
              <Phone className="w-3.5 h-3.5" /> Direct Phone Helpline Card
            </span>
            <input suppressHydrationWarning
              type="text"
              value={config.phoneCardTitle}
              onChange={(e) => setConfig({ ...config, phoneCardTitle: e.target.value })}
              placeholder="Direct Phone Call"
              className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold"
            />
            <input suppressHydrationWarning
              type="text"
              value={config.phoneNumber}
              onChange={(e) => setConfig({ ...config, phoneNumber: e.target.value })}
              placeholder="+92 42 111 723 275"
              className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-amber-300 font-mono font-bold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-slate-400">Footer About GoRido Description</span>
            <textarea suppressHydrationWarning
              rows={2}
              value={config.footerDescription}
              onChange={(e) => setConfig({ ...config, footerDescription: e.target.value })}
              className="p-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 outline-none focus:border-emerald-500"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-slate-400">Footer Direct Connector Box Copy</span>
            <textarea suppressHydrationWarning
              rows={2}
              value={config.footerModelText}
              onChange={(e) => setConfig({ ...config, footerModelText: e.target.value })}
              className="p-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 outline-none focus:border-emerald-500"
            />
          </label>
        </div>
      </div>

      {/* 2. Help Topic Categories Manager */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">2. Help Topic Categories ({config.topics.length})</h3>
            <p className="text-[11px] text-slate-400">Sidebar / tab categories displayed on the Help page.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input suppressHydrationWarning
              type="text"
              value={newTopicLabel}
              onChange={(e) => setNewTopicLabel(e.target.value)}
              placeholder="New category name (e.g. City to City Rides)"
              className="h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-white font-semibold w-56"
            />
            <select suppressHydrationWarning
              value={newTopicIcon}
              onChange={(e) => setNewTopicIcon(e.target.value as HelpCenterTopic['iconKey'])}
              className="h-9 px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
            >
              <option value="calendar">Calendar Icon</option>
              <option value="car">Car Icon</option>
              <option value="credit-card">Billing / Card Icon</option>
              <option value="shield">Shield / KYC Icon</option>
              <option value="navigation">Route / Highway Icon</option>
              <option value="truck">Movers / Truck Icon</option>
              <option value="help">Help Icon</option>
            </select>
            <button
              type="button"
              onClick={handleAddTopic}
              className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add Category</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {config.topics.map((topic, idx) => (
            <div
              key={topic.id}
              className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
            >
              <input suppressHydrationWarning
                type="text"
                value={topic.label}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    topics: prev.topics.map((t) => (t.id === topic.id ? { ...t, label: e.target.value } : t)),
                  }))
                }
                className="flex-1 min-w-0 bg-transparent text-white font-bold outline-none border-b border-transparent focus:border-emerald-500"
              />
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleMoveTopic(idx, -1)}
                  disabled={idx === 0}
                  className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Move earlier"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMoveTopic(idx, 1)}
                  disabled={idx === config.topics.length - 1}
                  className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Move later"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTopic(topic.id)}
                  className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                  title="Delete category"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Add New FAQ Form + Live FAQs Editor */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="text-sm font-extrabold text-white">
            3. Add &amp; Edit FAQ Questions &amp; Answers ({config.faqs.length} Total)
          </h3>
          <p className="text-[11px] text-slate-400">
            Post new answers or edit any existing question below, then click Save All Changes.
          </p>
        </div>

        {/* Add New FAQ Box */}
        <form suppressHydrationWarning onSubmit={handleAddFaq} className="p-4 rounded-2xl bg-slate-950 border border-emerald-800/60 space-y-3">
          <span className="text-[11px] font-extrabold text-emerald-400 uppercase tracking-wider block">
            + Publish New FAQ Question
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-400">Category</span>
              <select suppressHydrationWarning
                value={newFaqTopic}
                onChange={(e) => setNewFaqTopic(e.target.value)}
                className="h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
              >
                {config.topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[11px] font-bold text-slate-400">Question *</span>
              <input suppressHydrationWarning
                type="text"
                required
                value={newFaqQuestion}
                onChange={(e) => setNewFaqQuestion(e.target.value)}
                placeholder="e.g. How can a rental partner hire a GoRido driver?"
                className="h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold outline-none focus:border-emerald-500"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-slate-400">Detailed Answer *</span>
            <textarea suppressHydrationWarning
              rows={2}
              required
              value={newFaqAnswer}
              onChange={(e) => setNewFaqAnswer(e.target.value)}
              placeholder="Write a clear, helpful answer for customers or partners..."
              className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 outline-none focus:border-emerald-500"
            />
          </label>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add &amp; Publish FAQ</span>
            </button>
          </div>
        </form>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTopicFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition ${
              activeTopicFilter === 'ALL'
                ? 'bg-[#0B6B4F] text-white'
                : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            All Categories ({config.faqs.length})
          </button>
          {config.topics.map((t) => {
            const cnt = config.faqs.filter((f) => f.topic === t.id).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTopicFilter(t.id)}
                className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition ${
                  activeTopicFilter === t.id
                    ? 'bg-[#0B6B4F] text-white'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {t.label} ({cnt})
              </button>
            );
          })}
        </div>

        {/* Editable FAQ Cards */}
        <div className="space-y-3">
          {visibleFaqs.map((faq) => (
            <div
              key={faq.id}
              className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1">
                  <select suppressHydrationWarning
                    value={faq.topic}
                    onChange={(e) => handleUpdateFaqField(faq.id, 'topic', e.target.value)}
                    className="h-9 px-2.5 rounded-xl bg-slate-900 border border-slate-700 text-emerald-300 font-bold shrink-0"
                  >
                    {config.topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input suppressHydrationWarning
                    type="text"
                    value={faq.q}
                    onChange={(e) => handleUpdateFaqField(faq.id, 'q', e.target.value)}
                    className="flex-1 h-9 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveFaq(faq.id, -1)}
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveFaq(faq.id, 1)}
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFaq(faq.id)}
                    className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/60 cursor-pointer"
                    title="Delete FAQ"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <textarea suppressHydrationWarning
                rows={2}
                value={faq.a}
                onChange={(e) => handleUpdateFaqField(faq.id, 'a', e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 leading-relaxed outline-none focus:border-emerald-500"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => persistConfig(config)}
            className="px-5 py-2.5 rounded-xl bg-[#0B6B4F] hover:bg-emerald-700 text-white font-extrabold flex items-center gap-2 cursor-pointer shadow-md"
          >
            <Save className="w-4 h-4" />
            <span>Save All Help Centre &amp; FAQ Edits to Neon DB</span>
          </button>
        </div>
      </div>
    </div>
  );
}

