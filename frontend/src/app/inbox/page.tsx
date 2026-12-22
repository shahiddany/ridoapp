'use client';

import React, { useState, useEffect, useRef } from 'react';
import { containsLink } from '@/lib/chatPolicy';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { ListerAutoReplyPanel } from '@/components/ListerAutoReplyPanel';
import { getRoleTheme, resolveRoleThemeFromUser } from '@/lib/roleTheme';
import { getActiveUser, getUserDashboardPath, RegisteredUser } from '@/data/userAuth';
import { BookingsAndHistoryPanel } from '@/components/inbox/BookingsAndHistoryPanel';
import {
  getUserConversations,
  getConversationMessages,
  sendChatMessage,
  markConversationAsRead,
  clearConversationHistory,
  ChatConversation,
  ChatMessage,
  formatMessageTime,
  RETENTION_MS,
  purgeExpiredMessages,
  getWhatsAppTargetUrl,
  getAutoReplyWhatsAppPhone,
  generateCustomerFollowUpWhatsAppText,
  generateOwnerFollowUpWhatsAppText,
  BookingMetadata,
  isListerAutoReplyEnabled,
  setListerAutoReplyEnabled,
  syncConversationsFromServer,
  syncMessagesFromServer,
  recordChatDirectHandoff,
  acceptChatBooking,
} from '@/data/chatEngine';
import { recordClickEvent } from '@/data/activityTracker';
import {
  MessageSquare,
  Search,
  Phone,
  Send,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Trash2,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  X,
  User,
  Check,
  CheckCheck,
  Info,
  Car,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

function InboxScreenSkeleton() {
  return (
    <div className="fixed inset-0 z-[60] bg-white font-sans text-[#101828] flex flex-col md:flex-row antialiased overflow-hidden">
      {/* Left Threads List Skeleton */}
      <aside className="w-full md:w-[360px] lg:w-[400px] md:flex-none border-r border-slate-200 flex flex-col bg-white shrink-0 min-h-0 flex-1 md:flex-initial">
        <div className="px-4 pt-3.5 pb-3 bg-[#F0F2F5] border-b border-slate-200 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-slate-200 animate-pulse" />
              <div className="h-6 w-28 rounded-lg bg-slate-200 animate-pulse" />
            </div>
            <div className="h-5 w-16 rounded-full bg-emerald-100/70 animate-pulse" />
          </div>
          <div className="h-10 w-full rounded-xl bg-slate-200/70 animate-pulse" />
        </div>
        <div className="flex px-2 py-2.5 bg-white border-b border-slate-200 gap-2">
          <div className="flex-1 h-5 rounded bg-slate-100 animate-pulse" />
          <div className="flex-1 h-5 rounded bg-slate-100 animate-pulse" />
        </div>
        <div className="flex-1 p-4 space-y-4 overflow-hidden">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-full bg-slate-200 animate-pulse shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-3.5 w-28 rounded bg-slate-200 animate-pulse" />
                  <div className="h-2.5 w-12 rounded bg-slate-100 animate-pulse" />
                </div>
                <div className="h-3 w-3/4 rounded bg-slate-100 animate-pulse" />
                <div className="h-2.5 w-1/2 rounded bg-slate-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Right Chat Stream Skeleton (Desktop) */}
      <section className="hidden md:flex flex-1 flex-col bg-[#EFEAE2] min-w-0">
        <div className="h-14 bg-[#F0F2F5] border-b border-slate-200 px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-200 animate-pulse" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 rounded bg-slate-200 animate-pulse" />
              <div className="h-2.5 w-16 rounded-full bg-emerald-100/80 animate-pulse" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-20 rounded-xl bg-slate-200 animate-pulse" />
            <div className="h-9 w-24 rounded-xl bg-emerald-200/70 animate-pulse" />
          </div>
        </div>
        <div className="flex-1 p-6 space-y-4">
          <div className="h-16 w-72 rounded-2xl bg-white/80 animate-pulse" />
          <div className="h-14 w-64 rounded-2xl bg-emerald-100/80 animate-pulse ml-auto" />
          <div className="h-20 w-80 rounded-2xl bg-white/80 animate-pulse" />
        </div>
        <div className="h-16 bg-white border-t border-slate-200 px-4 flex items-center gap-3">
          <div className="flex-1 h-11 rounded-full bg-slate-100 animate-pulse" />
          <div className="w-11 h-11 rounded-full bg-slate-200 animate-pulse" />
        </div>
      </section>
    </div>
  );
}

function InboxContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const convParam = searchParams.get('conv');
  const senderParam = searchParams.get('sender');

  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [conversationsLoading, setConversationsLoading] = useState<boolean>(true);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileView, setMobileView] = useState<'LIST' | 'CHAT'>(() => (convParam ? 'CHAT' : 'LIST'));
  const [listTab, setListTab] = useState<'CHATS' | 'BOOKINGS'>('CHATS');
  const [chatPolicy, setChatPolicy] = useState<{ suspendedUntil: string | null; notice: string | null }>({ suspendedUntil: null, notice: null });
  const pushedMobileChatHistoryRef = useRef<boolean>(false);

  const handleExitInbox = () => {
    const fallbackPath = activeUser ? getUserDashboardPath(activeUser) : '/';
    if (typeof window !== 'undefined' && window.history.length > 1) {
      const sameOriginReferrer =
        document.referrer &&
        (() => {
          try {
            const refUrl = new URL(document.referrer);
            return refUrl.origin === window.location.origin && !refUrl.pathname.startsWith('/inbox');
          } catch {
            return false;
          }
        })();
      if (sameOriginReferrer) {
        router.back();
        return;
      }
    }
    router.push(fallbackPath);
  };

  useEffect(() => {
    const onPolicy = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      if (d.code === 'CHAT_SUSPENDED') {
        setChatPolicy({ suspendedUntil: d.until || new Date(Date.now() + 24 * 3600 * 1000).toISOString(), notice: d.error || null });
        return;
      }
      setChatPolicy((prev) => ({ ...prev, notice: d.error || 'Message was not sent.' }));
      setTimeout(() => setChatPolicy((prev) => ({ ...prev, notice: null })), 4000);
    };
    window.addEventListener('safarpk_chat_policy', onPolicy);
    return () => window.removeEventListener('safarpk_chat_policy', onPolicy);
  }, []);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showDetailsDrawer, setShowDetailsDrawer] = useState(false);
  const [purgedNotification, setPurgedNotification] = useState<number | null>(null);
  const [autoReplyState, setAutoReplyState] = useState<boolean>(true);
  const [showAutoReplyModal, setShowAutoReplyModal] = useState<boolean>(false);

  // Intercept mobile hardware/browser Back button when user opened a chat from the Inbox list
  useEffect(() => {
    const handlePopState = () => {
      if (pushedMobileChatHistoryRef.current) {
        pushedMobileChatHistoryRef.current = false;
        setMobileView('LIST');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Initial Load & Auth Sync (Synchronous local hydration first, then Neon DB sync)
  useEffect(() => {
    let cancelled = false;

    const findMatchingConversation = (list: ChatConversation[], u: RegisteredUser): ChatConversation | null => {
      if (convParam) {
        const exact = list.find((c) => c.id === convParam);
        if (exact) return exact;
      }
      if (senderParam) {
        const needle = senderParam.trim().toLowerCase();
        const bySender = list.find((c) => {
          const pId = c.participantIds.find((id) => id !== u.id) || '';
          const pName = (c.participantNames?.[pId] || '').toLowerCase();
          return pName && (pName === needle || pName.includes(needle) || needle.includes(pName));
        });
        if (bySender) return bySender;
      }
      return null;
    };

    const applyUserConversations = (u: RegisteredUser) => {
      setActiveUser(u);
      setAutoReplyState(isListerAutoReplyEnabled(u.id));
      const localConvs = getUserConversations(u);
      setConversations(localConvs);
      const matched = findMatchingConversation(localConvs, u);
      if (matched) {
        setActiveConvId(matched.id);
        setMobileView('CHAT');
        setMessages(getConversationMessages(matched.id));
      } else if (localConvs.length > 0) {
        setActiveConvId((prev) => prev || localConvs[0].id);
      }
    };

    const syncUser = getActiveUser();
    if (syncUser) {
      applyUserConversations(syncUser);
      setAuthChecking(false);
    }

    const hydrateAndSync = async () => {
      let user = getActiveUser();
      if (!user) {
        try {
          const meRes = await fetch('/api/auth/me', { cache: 'no-store', credentials: 'include' });
          const meData = await meRes.json().catch(() => null);
          if (meRes.ok && meData?.authenticated && meData?.user) {
            user = meData.user;
          }
        } catch {}
      }
      if (cancelled) return;

      if (!user) {
        setActiveUser(null);
        setConversations([]);
        setMessages([]);
        setAuthChecking(false);
        setConversationsLoading(false);
        return;
      }

      applyUserConversations(user);
      setAuthChecking(false);

      const purged = purgeExpiredMessages();
      if (purged > 0) {
        setPurgedNotification(purged);
        setTimeout(() => setPurgedNotification(null), 5000);
      }

      const dbConvs = await syncConversationsFromServer(user);
      if (cancelled) return;
      setConversations(dbConvs);
      const matchedDb = findMatchingConversation(dbConvs, user);
      if (matchedDb) {
        setActiveConvId(matchedDb.id);
        setMobileView('CHAT');
      } else if (dbConvs.length > 0) {
        setActiveConvId((prev) => (prev && dbConvs.some((c) => c.id === prev) ? prev : dbConvs[0].id));
        if (convParam) {
          setMobileView('LIST');
        }
      } else if (convParam) {
        setMobileView('LIST');
      }
      setConversationsLoading(false);
    };

    hydrateAndSync();
    window.addEventListener('safarpk_auth_state_changed', hydrateAndSync);
    return () => {
      cancelled = true;
      window.removeEventListener('safarpk_auth_state_changed', hydrateAndSync);
    };
  }, [convParam, senderParam]);

  // Sync auto-reply toggle across tabs/windows
  useEffect(() => {
    const handleAutoReplyToggle = (e: any) => {
      if (e.detail && typeof e.detail.enabled === 'boolean') {
        setAutoReplyState(e.detail.enabled);
      }
    };
    window.addEventListener('safarpk_autoreply_toggle', handleAutoReplyToggle);
    return () => {
      window.removeEventListener('safarpk_autoreply_toggle', handleAutoReplyToggle);
    };
  }, []);

  // 2. Load Messages when Active Conversation changes + Poll Neon DB every 4s for cross-device messages
  useEffect(() => {
    if (!activeConvId || !activeUser) return;

    const loadThread = async () => {
      markConversationAsRead(activeConvId, activeUser.id);
      fetch('/api/chat', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: activeConvId }),
      }).catch(() => {});

      const localMsgs = getConversationMessages(activeConvId);
      setMessages(localMsgs);

      const dbMsgs = await syncMessagesFromServer(activeConvId);
      setMessages(dbMsgs);
      const dbConvs = await syncConversationsFromServer(activeUser);
      setConversations(dbConvs);
    };

    loadThread().then(() => {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    });

    const poll = setInterval(() => {
      syncMessagesFromServer(activeConvId).then(setMessages).catch(() => {});
      syncConversationsFromServer(activeUser).then(setConversations).catch(() => {});
    }, 4000);

    return () => clearInterval(poll);
  }, [activeConvId, activeUser]);

  // 3. Listen for Live Incoming Messages (Real-Time Bidirectional Chat)
  useEffect(() => {
    const handleChatUpdate = (e: any) => {
      if (!activeUser) return;

      const detail = e.detail;
      const convs = getUserConversations(activeUser);
      setConversations(convs);

      if (detail && detail.conversationId === activeConvId) {
        if (detail.cleared) {
          setMessages([]);
        } else {
          setMessages(getConversationMessages(activeConvId));
          markConversationAsRead(activeConvId, activeUser.id);
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 100);
        }
      }
    };

    window.addEventListener('safarpk_chat_updated', handleChatUpdate);
    window.addEventListener('storage', handleChatUpdate);

    return () => {
      window.removeEventListener('safarpk_chat_updated', handleChatUpdate);
      window.removeEventListener('storage', handleChatUpdate);
    };
  }, [activeConvId, activeUser]);

  // Current selected conversation
  const activeConv =
    conversations.find((c) => c.id === activeConvId) || conversations[0] || null;

  // Partner ID and Name in current active conversation
  const partnerId =
    activeConv && activeUser
      ? activeConv.participantIds.find((id) => id !== activeUser.id) || 'usr-demo-lister'
      : 'usr-demo-lister';

  const partnerName =
    activeConv && activeUser
      ? activeConv.participantNames[partnerId] || 'Partner'
      : 'Kashif Motors';

  const partnerRole =
    activeConv && activeUser
      ? activeConv.participantRoles[partnerId] || 'LISTER'
      : 'LISTER';

  const partnerPhone =
    activeConv && activeUser
      ? activeConv.participantPhones[partnerId] || '+92 300 1234567'
      : '+92 300 1234567';

  // Check if viewing user is a Customer vs Lister/Driver/Provider
  const isViewerCustomer = Boolean(
    activeUser &&
      (activeUser.role === 'CUSTOMER' ||
        String(activeUser.role).toUpperCase() === 'CUSTOMER')
  );

  const isListerOrProvider = Boolean(
    activeUser &&
      activeUser.role !== 'CUSTOMER' &&
      String(activeUser.role).toUpperCase() !== 'CUSTOMER'
  );

  // Active Booking Metadata
  const meta: BookingMetadata = activeConv?.bookingMetadata || {
    category:
      partnerRole === 'DRIVER'
        ? 'driver'
        : partnerRole === 'PROVIDER'
        ? 'mover'
        : 'rent_a_car',
    customerName: isViewerCustomer ? activeUser?.name || 'Customer' : partnerName,
    customerPhone: isViewerCustomer
      ? activeUser?.phone || '+92 300 0000000'
      : partnerPhone,
    customerCity: activeUser?.city || 'Lahore',
    providerName: isViewerCustomer
      ? partnerName
      : activeUser?.businessName || activeUser?.name || 'Rido Host',
    providerManager: isViewerCustomer
      ? partnerName
      : activeUser?.name || 'Fleet Manager',
    providerPhone: isViewerCustomer
      ? partnerPhone
      : activeUser?.phone || '+92 300 1234567',
    itemName: activeConv?.about || 'Vehicle / Service Booking Inquiry',
    pickupDate: activeConv?.dates?.split('–')[0]?.trim() || 'Scheduled Date',
    returnDate: activeConv?.dates?.split('–')[1]?.trim() || '',
    duration: activeConv?.dates?.split('·')[1]?.trim() || '',
    totalEstimate: '',
    serviceMode: '',
    bookingRef: activeConv?.bookingRef || 'SF-10001',
  };

  // Cross-contact target details:
  // If Customer viewing -> target is Host/Driver
  // If Owner/Driver viewing -> target is Customer
  const targetName = isViewerCustomer ? meta.providerName : meta.customerName;
  const targetPhone = isViewerCustomer ? meta.providerPhone : meta.customerPhone;
  const targetRole = isViewerCustomer ? partnerRole : 'CUSTOMER';

  // Clean human-readable phone & role badge formatting for booking details drawer
  const formatDisplayPhone = (raw: string | undefined): string => {
    const cleaned = String(raw || '').trim();
    if (!cleaned) return '';
    const digits = cleaned.replace(/[^\d+]/g, '');
    const m92 = digits.match(/^\+?92(\d{3})(\d{7})$/);
    if (m92) return `+92 ${m92[1]} ${m92[2]}`;
    const m03 = digits.match(/^0(\d{3})(\d{7})$/);
    if (m03) return `+92 ${m03[1]} ${m03[2]}`;
    return cleaned.startsWith('+') ? cleaned : /^\d{11,13}$/.test(digits) ? `+${digits}` : cleaned;
  };

  const formatTargetRoleLabel = (roleStr: string): string => {
    const r = String(roleStr || '').toUpperCase();
    if (r === 'CUSTOMER') return 'Customer';
    if (r === 'DRIVER' || meta.category === 'driver') return 'Captain';
    if (meta.category === 'city_to_city') return 'Intercity Host';
    if (meta.category === 'shuttle') return 'Shuttle Partner';
    if (meta.category === 'mover' || r === 'PROVIDER') return 'Logistics Host';
    return 'Fleet Host';
  };

  const formattedTargetPhone = formatDisplayPhone(targetPhone);
  const formattedTargetRole = formatTargetRoleLabel(targetRole);
  const isBookingConfirmed =
    activeConv?.bookingStatus === 'Confirmed' ||
    activeConv?.bookingStatus === 'Completed' ||
    Boolean(activeConv?.lastMessageText && activeConv.lastMessageText.startsWith('✅ Booking Confirmed')) ||
    messages.some((m) => typeof m.text === 'string' && m.text.startsWith('✅ Booking Confirmed'));
  const bookingStatusLabel = isBookingConfirmed
    ? 'Confirmed'
    : activeConv?.bookingStatus || 'Awaiting Host';
  const scheduleSummary = [
    meta.pickupDate && meta.pickupDate !== 'Scheduled Date' ? meta.pickupDate : 'Flexible Schedule',
    meta.returnDate ? `to ${meta.returnDate}` : '',
    meta.duration || '',
    meta.serviceMode || '',
  ]
    .filter(Boolean)
    .join(' · ');

  // Context-aware WhatsApp follow-up link
  const followUpWhatsAppText = isViewerCustomer
    ? generateCustomerFollowUpWhatsAppText(meta)
    : generateOwnerFollowUpWhatsAppText(meta);

  const followUpWhatsAppUrl = getWhatsAppTargetUrl(targetPhone, followUpWhatsAppText);

  // Handle Send Message
  const handleSendMessage = () => {
    if (!inputText.trim() || !activeConv || !activeUser) return;
    if (containsLink(inputText)) {
      setChatPolicy((prev) => ({ ...prev, notice: 'Links are not allowed in chat messages. Please share details as plain text.' }));
      setTimeout(() => setChatPolicy((prev) => ({ ...prev, notice: null })), 4000);
      return;
    }

    sendChatMessage({
      conversationId: activeConv.id,
      senderUser: activeUser,
      receiverId: partnerId,
      receiverName: partnerName,
      text: inputText.trim(),
      ref: activeConv.bookingRef,
      itemDetails: activeConv.about,
    });

    setInputText('');
  };

  // Handle Clear / Delete Conversation
  const handleClearChat = () => {
    if (!activeConv) return;
    clearConversationHistory(activeConv.id);
    fetch(`/api/chat?conversationId=${encodeURIComponent(activeConv.id)}`, {
      method: 'DELETE',
      credentials: 'include',
    }).catch(() => {});
    setMessages([]);
    setShowClearConfirm(false);
  };

  // Record direct WhatsApp/Call handoff in chat thread + Neon DB analytics for Super Admin & Agent audit
  const handleDirectHandoff = (channel: 'WHATSAPP' | 'CALL') => {
    if (!activeConv || !activeUser) return;
    const sysMsg = recordChatDirectHandoff({
      conversationId: activeConv.id,
      channel,
      actorName: activeUser.name,
      actorRole: activeUser.role,
    });
    if (sysMsg) {
      setMessages((prev) => [...prev, sysMsg]);
    }
    recordClickEvent({
      clickType: channel,
      targetId: activeConv.bookingRef || activeConv.id,
      targetTitle: meta.itemName,
      targetCategory: 'CAR_RENTAL',
      targetOwnerName: meta.providerName,
      city: meta.customerCity || 'Pakistan',
    });
    fetch('/api/track-click', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ctaType: channel,
        listingId: activeConv.bookingRef || activeConv.id,
        listingTitle: meta.itemName,
        listerName: meta.providerName,
        listerPhone: meta.providerPhone,
        category: 'CAR_RENTAL',
        city: meta.customerCity || 'Pakistan',
        userId: activeUser.id,
        userRole: activeUser.role,
      }),
    }).catch(() => {});
  };

  // Allow lister to explicitly accept/confirm a pending booking
  const handleAcceptBooking = () => {
    if (!activeConv || !activeUser) return;
    const updated = acceptChatBooking(activeConv.id, activeUser.name);
    if (updated) {
      setConversations(getUserConversations(activeUser));
      setMessages(getConversationMessages(activeConv.id));
    }
  };

  // Filter conversations by search query
  const filteredConversations = conversations.filter((c) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const names = Object.values(c.participantNames).join(' ').toLowerCase();
    const about = (c.about || '').toLowerCase();
    const ref = (c.bookingRef || '').toLowerCase();
    return names.includes(q) || about.includes(q) || ref.includes(q);
  });

  if (authChecking || (activeUser && conversationsLoading && conversations.length === 0)) {
    return <InboxScreenSkeleton />;
  }

  if (!activeUser) {
    return (
      <div className="fixed inset-0 z-[60] bg-[#F7F8FA] font-sans text-[#101828] flex flex-col overflow-y-auto">
        <div className="h-14 shrink-0 bg-white border-b border-slate-200 flex items-center px-3 sm:px-5 gap-2.5">
          <button
            type="button"
            onClick={handleExitInbox}
            aria-label="Back"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
          </button>
          <span className="font-heading font-extrabold text-base sm:text-lg text-slate-900">
            Messages
          </span>
        </div>
        <main className="flex-1 max-w-[560px] w-full mx-auto px-4 py-16 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mb-5 text-[#0B6B4F] shadow-xs">
            <MessageSquare className="w-8 h-8" />
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-[#101828] mb-2">
            Sign In to View Messages
          </h1>
          <p className="text-xs sm:text-sm text-[#667085] mb-6 max-w-sm leading-relaxed">
            Direct chat, booking updates, and partner messages are private to your account. Please log in or create an account to start or continue your conversations.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
            <Link
              href="/login?returnUrl=/inbox"
              className="flex-1 h-11 rounded-xl bg-[#0B6B4F] text-white font-bold text-xs sm:text-sm flex items-center justify-center hover:bg-[#08513C] shadow-xs transition"
            >
              Sign In
            </Link>
            <Link
              href="/register?returnUrl=/inbox"
              className="flex-1 h-11 rounded-xl bg-white border border-[#D0D5DD] text-[#344054] font-bold text-xs sm:text-sm flex items-center justify-center hover:bg-slate-50 transition"
            >
              Create Account
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] bg-slate-100 font-sans text-[#101828] flex flex-col antialiased overflow-hidden">
      {/* Purged Notification Toast if retention cleaned old messages */}
      {purgedNotification !== null && purgedNotification > 0 && (
        <div className="bg-emerald-700 text-white text-xs font-semibold py-2 px-4 text-center flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4" />
          <span>
            90-Day Retention: Cleaned {purgedNotification} expired message(s) to optimize storage.
          </span>
        </div>
      )}

      {/* Main Container — Dedicated 100% Full-Screen Inbox & Chat */}
      <main className="flex-1 w-full flex flex-col md:flex-row min-w-0 min-h-0 overflow-hidden">
        {/* ===================================================================== */}
        {/* 1. THREADS SIDEBAR (List of conversations)                             */}
        {/* ===================================================================== */}
        <aside
          className={`w-full md:w-[360px] lg:w-[400px] md:flex-none border-r border-slate-200 flex flex-col bg-white shrink-0 min-h-0 ${
            mobileView === 'CHAT' ? 'hidden md:flex' : 'flex flex-1'
          }`}
        >
          {/* Dedicated Back + Messages Header */}
          <div className="px-3.5 sm:px-4 pt-3 pb-2.5 bg-[#F0F2F5] border-b border-slate-200 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={handleExitInbox}
                  aria-label="Back"
                  title="Go back"
                  className="w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-200/70 active:scale-95 transition cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
                </button>
                <h1 className="font-heading font-extrabold text-lg sm:text-xl text-slate-900 truncate">
                  Messages
                </h1>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E9F3EE] text-[#0B6B4F] shrink-0">
                {conversations.length} Active
              </span>
            </div>


            {/* Search */}
            <div className="flex items-center gap-2 px-3 h-10 rounded-xl bg-slate-100 border border-slate-200/80">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, vehicle or ref..."
                className="bg-transparent text-xs sm:text-sm text-slate-900 outline-none w-full placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="flex px-2 bg-white border-b border-slate-200">
            {(['CHATS', 'BOOKINGS'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setListTab(t)}
                className={`flex-1 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition ${
                  listTab === t ? 'border-[#0B6B4F] text-[#0B6B4F]' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t === 'CHATS' ? 'Chats' : 'Bookings & history'}
              </button>
            ))}
          </div>

          {listTab === 'BOOKINGS' && activeUser && (
            <BookingsAndHistoryPanel
              user={activeUser}
              conversations={conversations}
              onOpened={(convId) => {
                setConversations(getUserConversations(activeUser));
                setActiveConvId(convId);
                setListTab('CHATS');
                setMobileView('CHAT');
              }}
            />
          )}

          {/* Conversation List */}
          <div className={`${listTab === 'BOOKINGS' ? 'hidden ' : ''}flex-1 overflow-y-auto divide-y divide-slate-100 no-scrollbar`}>
            {filteredConversations.length > 0 ? (
              filteredConversations.map((c) => {
                const selected = c.id === activeConvId;
                const pId = activeUser
                  ? c.participantIds.find((id) => id !== activeUser.id) || ''
                  : '';
                const pName = c.participantNames[pId] || 'Partner';
                const unreadCount = (activeUser && c.unreadCountFor?.[activeUser.id]) || 0;

                const initials = pName
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase();

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveConvId(c.id);
                      setMobileView('CHAT');
                      if (typeof window !== 'undefined' && window.innerWidth < 768 && !pushedMobileChatHistoryRef.current) {
                        pushedMobileChatHistoryRef.current = true;
                        window.history.pushState({ safarpkInboxChat: true, convId: c.id }, '');
                      }
                    }}
                    className={`w-full p-4 text-left flex items-start gap-3 transition cursor-pointer ${
                      selected
                        ? 'bg-emerald-50/70 border-l-4 border-l-[#0B6B4F]'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="relative w-12 h-12 rounded-full bg-[#E9F3EE] text-[#0B6B4F] flex items-center justify-center font-heading font-extrabold text-sm shrink-0">
                      {initials}
                      <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-sm text-slate-900 truncate">
                          {pName}
                        </span>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {formatMessageTime(c.lastMessageTimestamp)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 font-medium truncate mt-0.5">
                        {c.about}
                      </p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {c.lastMessageText}
                      </p>
                    </div>

                    {unreadCount > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#0B6B4F] text-white text-[10px] font-bold flex items-center justify-center shrink-0 shadow-xs">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="p-8 py-14 text-center flex flex-col items-center justify-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0B6B4F] flex items-center justify-center">
                  <MessageSquare className="w-7 h-7" />
                </div>
                <h3 className="font-heading font-extrabold text-sm text-slate-800">No Messages Yet</h3>
                <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                  When you inquire or book a vehicle, captain, or shuttle, your direct chat messages with the host will appear here.
                </p>
                <Link
                  href="/"
                  className="mt-1 px-4 py-2 bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-bold rounded-xl transition shadow-xs"
                >
                  Explore Listings
                </Link>
              </div>
            )}
          </div>
        </aside>

        {/* ===================================================================== */}
        {/* 2. ACTIVE CHAT WORKSPACE (Native Mobile App Look & Full-Screen Feel)    */}
        {/* ===================================================================== */}
        <section
          className={`flex-1 flex flex-col bg-white min-w-0 relative ${
            mobileView === 'LIST' ? 'hidden md:flex' : 'flex h-full'
          }`}
        >
          {activeConv ? (
            <>
              {/* =============================================================== */}
              {/* 2A. NATIVE CHAT TOP APP BAR                                     */}
              {/* =============================================================== */}
              <div className="sticky top-0 z-30 bg-[#F0F2F5] border-b border-slate-200 px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
                {/* Left: Back Arrow (mobile) + Partner Avatar & Info */}
                <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (pushedMobileChatHistoryRef.current) {
                        window.history.back();
                      } else {
                        setMobileView('LIST');
                        if (convParam || senderParam) {
                          router.replace('/inbox', { scroll: false });
                        }
                      }
                    }}
                    className="md:hidden p-2 -ml-1.5 rounded-full text-slate-700 hover:bg-slate-200/70 active:scale-95 transition cursor-pointer"
                    aria-label="Back to messages"
                  >
                    <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
                  </button>

                  <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#0B6B4F] text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-2xs">
                    {partnerName.slice(0, 2).toUpperCase()}
                  </div>

                  <div className="flex flex-col min-w-0 flex-1">
                    <h2 className="font-heading font-extrabold text-sm sm:text-base text-slate-900 truncate leading-tight">
                      {partnerName.trim().split(/\s+/).slice(0, 2).join(' ')}
                    </h2>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E9F3EE] text-[#0B6B4F] shrink-0">
                        {partnerRole === 'CUSTOMER'
                          ? 'Customer'
                          : meta.category === 'driver' || partnerRole === 'DRIVER'
                          ? 'Captain'
                          : meta.category === 'city_to_city'
                          ? 'City Service'
                          : meta.category === 'shuttle'
                          ? 'Pick & Drop'
                          : meta.category === 'mover'
                          ? 'Logistics Mover'
                          : 'Car Rental'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Action Buttons (Auto-Reply, Call right next to WhatsApp, Clear) */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {/* Auto-Response Button (Only for Listers/Providers — click to toggle or customize message) */}
                  {isListerOrProvider && (
                    <button
                      type="button"
                      onClick={() => setShowAutoReplyModal(true)}
                      className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-full sm:rounded-xl border text-[11px] sm:text-xs font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs ${
                        autoReplyState
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                      title="Configure Auto-Response Message & Toggle"
                    >
                      <Sparkles
                        className={`w-3.5 h-3.5 ${
                          autoReplyState ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="hidden sm:inline">Auto-Reply:</span>
                      <span className="font-extrabold">{autoReplyState ? 'ON' : 'OFF'}</span>
                    </button>
                  )}

                  {/* 1-Tap Direct Call (Right next to WhatsApp) */}
                  <a
                    href={`tel:${targetPhone}`}
                    onClick={() => handleDirectHandoff('CALL')}
                    className="h-9 px-2.5 sm:px-3.5 rounded-full sm:rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 shadow-2xs"
                    title={`Call ${targetName} (${targetPhone})`}
                  >
                    <Phone className="w-3.5 h-3.5 text-[#0B6B4F]" />
                    <span className="hidden sm:inline">Call</span>
                  </a>

                  {/* 1-Tap Direct WhatsApp with Pre-filled Listing + Calculation Message */}
                  <a
                    href={followUpWhatsAppUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => handleDirectHandoff('WHATSAPP')}
                    className="h-9 px-3 sm:px-4 rounded-full sm:rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition active:scale-95 shadow-xs"
                    title="Send listing details & calculation on WhatsApp"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                    <span className="hidden sm:inline">WhatsApp</span>
                  </a>

                  {/* Clear Chat Trash */}
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className="w-8 h-8 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition cursor-pointer"
                    title="Clear Conversation"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* =============================================================== */}
              {/* 2B. SLEEK BOOKING CONTEXT STRIP & FUTURISTIC EXPANDABLE CARD    */}
              {/* =============================================================== */}
              {activeConv.bookingRef && (
                <div className="bg-gradient-to-r from-[#EEF7F3] via-[#F4FAF7] to-[#EEF7F3] border-b border-emerald-200/70 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 text-xs shrink-0">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="inline-flex items-center font-mono font-extrabold text-[10px] sm:text-[11px] tracking-tight px-2 py-0.5 rounded-md bg-white text-[#0B6B4F] ring-1 ring-emerald-200/90 shadow-2xs whitespace-nowrap shrink-0">
                      {activeConv.bookingRef}
                    </span>
                    <span className="font-heading font-bold text-slate-900 truncate text-xs sm:text-[13px]">
                      {meta.itemName}
                    </span>
                    {meta.totalEstimate && (
                      <span className="text-[#0B6B4F] font-extrabold text-[11px] px-2 py-0.5 rounded-full bg-emerald-100/70 whitespace-nowrap shrink-0 hidden sm:inline-flex">
                        {meta.totalEstimate}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowDetailsDrawer(!showDetailsDrawer)}
                    aria-expanded={showDetailsDrawer}
                    className={`h-7 px-2.5 sm:px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#0B6B4F]/35 ${
                      showDetailsDrawer
                        ? 'bg-[#0B6B4F] text-white shadow-xs'
                        : 'bg-white/90 hover:bg-white text-[#0B6B4F] ring-1 ring-emerald-200/90 shadow-2xs'
                    }`}
                  >
                    <span>{showDetailsDrawer ? 'Hide Details' : 'Details'}</span>
                    {showDetailsDrawer ? (
                      <ChevronUp className="w-3.5 h-3.5 stroke-[2.4]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 stroke-[2.4]" />
                    )}
                  </button>
                </div>
              )}

              {/* =============================================================== */}
              {/* 2C. FUTURISTIC BOOKING & DIRECT CONTACT PANEL                   */}
              {/* =============================================================== */}
              {showDetailsDrawer && activeConv.bookingRef && (
                <div className="bg-gradient-to-b from-white via-[#F9FBFA] to-[#F3F7F5] border-b border-slate-200/90 px-3 sm:px-5 py-3.5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.18)] animate-in fade-in slide-in-from-top-1 duration-150 shrink-0">
                  <div className="max-w-2xl mx-auto rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-xs overflow-hidden">
                    {/* Top Summary Header */}
                    <div className="px-3.5 sm:px-4 py-3 bg-gradient-to-r from-slate-50/90 via-white to-emerald-50/40 border-b border-slate-100 flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-[#E9F3EE] text-[#0B6B4F] whitespace-nowrap">
                            #{activeConv.bookingRef}
                          </span>
                          {meta.totalEstimate && (
                            <span className="inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-900 text-white whitespace-nowrap">
                              {meta.totalEstimate}
                            </span>
                          )}
                        </div>
                        <h4 className="font-heading font-extrabold text-sm sm:text-[15px] text-slate-900 truncate mt-1.5">
                          {meta.itemName}
                        </h4>
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 mt-0.5">
                          <Calendar className="w-3.5 h-3.5 text-[#0B6B4F] shrink-0" />
                          <span className="truncate">{scheduleSummary}</span>
                        </div>
                      </div>

                      {/* Sleek Live Status Pill (Never wraps awkwardly) */}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 ring-1 ${
                          isBookingConfirmed
                            ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                            : 'bg-amber-50/90 text-amber-800 ring-amber-200/90'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isBookingConfirmed ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                          }`}
                        />
                        <span>{bookingStatusLabel}</span>
                      </span>
                    </div>

                    {/* Contact & Instant Actions Body */}
                    <div className="p-3 sm:p-3.5 flex flex-col gap-2.5 bg-white">
                      <div className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl bg-slate-50/90 ring-1 ring-slate-200/70">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B6B4F] to-[#0E8A66] text-white font-heading font-extrabold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                            {(targetName || 'P').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-heading font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                                {targetName}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wide bg-emerald-50 text-[#0B6B4F] ring-1 ring-emerald-200/80 whitespace-nowrap shrink-0">
                                {formattedTargetRole}
                              </span>
                            </div>
                            <p className="font-mono text-[11px] font-semibold text-slate-500 truncate mt-0.5">
                              {formattedTargetPhone}
                            </p>
                          </div>
                        </div>

                        <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Direct Contact</span>
                        </span>
                      </div>

                      {!isViewerCustomer && !isBookingConfirmed && (
                        <button
                          type="button"
                          onClick={handleAcceptBooking}
                          className="w-full h-9 rounded-xl bg-gradient-to-r from-[#0B6B4F] to-[#0E8562] hover:from-[#08513C] hover:to-[#0B6B4F] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer active:scale-[0.99]"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Accept & Confirm Booking</span>
                        </button>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={`tel:${targetPhone}`}
                          onClick={() => handleDirectHandoff('CALL')}
                          className="h-9 sm:h-10 px-3 rounded-xl bg-white hover:bg-slate-50 ring-1 ring-slate-200/90 hover:ring-slate-300 text-xs font-extrabold text-slate-800 flex items-center justify-center gap-1.5 transition shadow-2xs active:scale-[0.98] whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#0B6B4F] shrink-0" />
                          <span>Call {isViewerCustomer ? 'Host' : 'Customer'}</span>
                        </a>

                        <a
                          href={followUpWhatsAppUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => handleDirectHandoff('WHATSAPP')}
                          className="h-9 sm:h-10 px-3 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] hover:from-[#16A34A] hover:to-[#15803D] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition shadow-xs active:scale-[0.98] whitespace-nowrap"
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5 text-white shrink-0" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Clear Confirmation Prompt */}
              {showClearConfirm && (
                <div className="p-3 bg-rose-50 border-b border-rose-200 flex items-center justify-between text-xs text-rose-900 animate-in fade-in shrink-0">
                  <span>Delete all messages in this conversation?</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleClearChat}
                      className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700 transition"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(false)}
                      className="px-3 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-50 transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* =============================================================== */}
              {/* 2D. CHAT MESSAGE STREAM (V2 Lightweight WhatsApp-Style UI)      */}
              {/* =============================================================== */}
              <div className="flex-1 overflow-y-auto p-3 sm:p-5 flex flex-col gap-3 bg-[#EFEAE2]">
                {/* Date Header Pill */}
                <div className="flex justify-center my-0.5">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-white/95 text-slate-600 shadow-2xs border border-slate-200/50">
                    Today
                  </span>
                </div>

                {/* Direct Handover Safety Banner */}
                <div className="mx-auto max-w-md px-3.5 py-2 rounded-2xl bg-[#FFF8DB] border border-[#F3E2A9] text-[11px] font-semibold text-[#6E5314] text-center shadow-2xs">
                  🔒 Direct chat with the host. No online payment — pay at handover.
                </div>

                {messages.map((m) => {
                  if (m.senderId === 'system') {
                    return (
                      <div key={m.id} className="mx-auto max-w-md px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900 text-center shadow-2xs my-1">
                        <p>{m.text}</p>
                        <span className="text-[10px] text-amber-700/80 block mt-0.5">{m.timeStr}</span>
                      </div>
                    );
                  }
                  const isMe = activeUser
                    ? m.senderId === activeUser.id
                    : m.senderRole === 'CUSTOMER';
                  const autoReplyPhone = getAutoReplyWhatsAppPhone(m.autoReplyWhatsAppPhone);

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[70%] p-3 sm:p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-2xs ${
                          isMe
                            ? 'bg-[#D9FDD3] border border-emerald-200/80 text-[#101828] rounded-br-xs'
                            : 'bg-white border border-slate-200/80 text-slate-900 rounded-bl-xs'
                        }`}
                      >
                        {m.id.startsWith('msg-reply-') && (
                          <span className="mb-1 block text-[10px] font-semibold text-slate-500">Automatic reply</span>
                        )}
                        <p className="whitespace-pre-wrap">{m.text}</p>
                        {isViewerCustomer && !isMe && m.id.startsWith('msg-reply-') && autoReplyPhone && (
                            <a
                              href={getWhatsAppTargetUrl(autoReplyPhone, followUpWhatsAppText)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => handleDirectHandoff('WHATSAPP')}
                              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#0B6B4F] px-3 py-2 font-bold text-white hover:bg-[#08543e]"
                            >
                              <WhatsAppIcon className="h-4 w-4" />
                              WhatsApp {autoReplyPhone}
                            </a>
                          )}
                        <div className="flex items-center justify-end gap-1 text-[10px] text-slate-500 mt-1">
                          <span>{m.timeStr}</span>
                          {isMe && (
                            <CheckCheck
                              className={`w-3.5 h-3.5 ${
                                m.read ? 'text-sky-600' : 'text-slate-400'
                              }`}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick-Reply Suggestion Chips (Role-Aware: Customer vs Lister/Provider) */}
              <div className="bg-[#F6F4F0] border-t border-slate-200/80 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {(isViewerCustomer
                  ? [
                      'Pick-up time?',
                      'Send location',
                      'Delivery possible?',
                      'Final price?',
                    ]
                  : [
                      'Do you have National ID card?',
                      'Do you have valid Driving Licence?',
                      'Yes, available for your dates!',
                      'Please share pickup location & time.',
                      'Self-drive or with captain?',
                    ]
                ).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setInputText(chip)}
                    className="px-3 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-[#101828] hover:border-[#0B6B4F] hover:text-[#0B6B4F] transition whitespace-nowrap cursor-pointer shrink-0 shadow-2xs"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* =============================================================== */}
              {/* 2E. STICKY BOTTOM INPUT BAR (Lightweight Text-Only, Zero DB Files) */}
              {/* =============================================================== */}
              {chatPolicy.notice && (
                <div className="px-3 py-2 bg-amber-50 border-t border-amber-200 text-[11px] font-semibold text-amber-900">{chatPolicy.notice}</div>
              )}
              {chatPolicy.suspendedUntil && new Date(chatPolicy.suspendedUntil).getTime() > Date.now() ? (
                <div className="p-3 bg-red-50 border-t border-red-200 text-xs font-semibold text-red-800 text-center shrink-0">
                  Messaging is suspended until {new Date(chatPolicy.suspendedUntil).toLocaleString()} because of a policy violation.
                </div>
              ) : (
              <div className="p-2.5 sm:p-3 bg-white border-t border-slate-200 flex items-center gap-2 pb-safe shrink-0 shadow-lg">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={`Message ${partnerName}...`}
                  className="flex-1 h-11 px-4 border border-slate-200 rounded-full font-sans text-xs sm:text-sm text-slate-900 outline-none focus:border-[#0B6B4F] focus:ring-1 focus:ring-[#0B6B4F] bg-slate-50 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={handleSendMessage}
                  disabled={!inputText.trim()}
                  className="w-11 h-11 rounded-full bg-[#0B6B4F] text-white flex items-center justify-center hover:bg-[#08513C] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 shadow-md shrink-0"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4 ml-0.5" />
                </button>
              </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-3 relative">
              <button
                type="button"
                onClick={() => setMobileView('LIST')}
                aria-label="Back to messages"
                className="md:hidden absolute top-3 left-3 w-9 h-9 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
              </button>
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0B6B4F] flex items-center justify-center">
                <MessageSquare className="w-7 h-7" />
              </div>
              <h3 className="font-heading font-extrabold text-base text-slate-800">
                {conversations.length === 0 ? 'Your Inbox is Clean' : 'No Conversation Selected'}
              </h3>
              <p className="text-xs max-w-sm text-slate-500 leading-relaxed">
                {conversations.length === 0
                  ? 'You have no active message threads yet. Connect with verified vehicle hosts, drivers, and shuttle operators across Pakistan.'
                  : 'Choose a conversation from the left to read messages and chat directly with verified hosts, drivers, or clients.'}
              </p>
              {conversations.length === 0 && (
                <Link
                  href="/"
                  className="mt-1 px-4 py-2 bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-bold rounded-xl transition shadow-xs"
                >
                  Browse Vehicles
                </Link>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Lister Auto-Response Configuration Modal */}
      {showAutoReplyModal && isListerOrProvider && activeUser && (() => {
        const userTone = resolveRoleThemeFromUser(activeUser);
        const userTheme = getRoleTheme(userTone);
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className={`rido-app-sheet w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 max-h-[90dvh] overflow-y-auto ${userTheme.scrollClass} shadow-2xl space-y-2`}>
              <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mb-1 sm:hidden" />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAutoReplyModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                  aria-label="Close Auto-Response settings"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ListerAutoReplyPanel
                listerId={activeUser.id}
                themeTone={userTone}
                onSaved={() => {
                  setAutoReplyState(isListerAutoReplyEnabled(activeUser.id));
                  setShowAutoReplyModal(false);
                }}
              />
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export default function InboxPage() {
  return (
    <React.Suspense fallback={<InboxScreenSkeleton />}>
      <InboxContent />
    </React.Suspense>
  );
}
