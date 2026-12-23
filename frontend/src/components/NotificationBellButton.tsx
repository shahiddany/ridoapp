'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  CalendarCheck,
  PauseCircle,
  Check,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RegisteredUser, getActiveUser, getUserDashboardPath } from '@/data/userAuth';
import {
  AppNotification,
  syncDynamicProfileNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  formatNotifRelativeTime,
} from '@/data/notifications';

interface NotificationBellButtonProps {
  activeUser?: RegisteredUser | null;
  darkTrigger?: boolean;
}

const knownNotificationTypes = new Set<string>([
  'MESSAGE',
  'BOOKING_CONFIRMED',
  'BOOKING_ALERT',
  'SUBSCRIPTION_APPROVED',
  'SUBSCRIPTION_EXPIRING',
  'SUBSCRIPTION_UPDATE',
  'SUBSCRIPTION_EXTENDED',
  'AD_STATUS',
  'LISTING_UPDATE',
  'ANALYTICS_ACTIVITY',
  'BOOKING_UPDATE',
  'SYSTEM',
]);

function normalizeDbNotificationType(value: string | null | undefined): AppNotification['type'] {
  const upper = String(value || '').toUpperCase();
  if (
    upper === 'LISTING_UPDATE' ||
    upper === 'MODERATION_QUEUE' ||
    upper === 'LISTING_APPROVED' ||
    upper === 'LISTING_REJECTED'
  ) {
    return 'AD_STATUS';
  }
  if (upper === 'BOOKING_REQUEST') return 'BOOKING_ALERT';
  if (upper === 'SUBSCRIPTION_EXTENDED' || upper === 'PAYMENT_APPROVED') return 'SUBSCRIPTION_APPROVED';
  if (upper === 'PAYMENT_REJECTED') return 'SUBSCRIPTION_UPDATE';
  if (upper === 'LEAD_ASSIGNED') return 'SYSTEM';
  if (knownNotificationTypes.has(upper)) return upper as AppNotification['type'];
  return 'SYSTEM';
}

export type NotificationSoundProfile = 'MESSAGE' | 'ALERT';

function getCategoryLabelMeta(n: AppNotification): {
  label: string;
  badgeClass: string;
} {
  const lowerTitle = (n.title || '').toLowerCase();
  switch (n.type) {
    case 'MESSAGE':
      return {
        label: 'Chat Message',
        badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
      };
    case 'BOOKING_CONFIRMED':
      return {
        label: 'Booking Confirmed',
        badgeClass: 'bg-emerald-100 text-[#0B6B4F] border-emerald-200',
      };
    case 'BOOKING_ALERT':
      return {
        label: 'Booking Request',
        badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      };
    case 'BOOKING_UPDATE':
      return {
        label: lowerTitle.includes('declined') || lowerTitle.includes('cancelled')
          ? 'Booking Cancelled'
          : 'Booking Update',
        badgeClass:
          lowerTitle.includes('declined') || lowerTitle.includes('cancelled')
            ? 'bg-rose-100 text-rose-800 border-rose-200'
            : 'bg-indigo-100 text-indigo-800 border-indigo-200',
      };
    case 'AD_STATUS':
      return {
        label: lowerTitle.includes('approved') || lowerTitle.includes('live')
          ? 'Ad Approved & Live'
          : lowerTitle.includes('revision') || lowerTitle.includes('rejected')
            ? 'Ad Needs Revision'
            : 'Listing Status',
        badgeClass:
          lowerTitle.includes('approved') || lowerTitle.includes('live')
            ? 'bg-emerald-100 text-[#0B6B4F] border-emerald-200'
            : lowerTitle.includes('revision') || lowerTitle.includes('rejected')
              ? 'bg-amber-100 text-amber-900 border-amber-200'
              : 'bg-slate-100 text-slate-700 border-slate-200',
      };
    case 'SUBSCRIPTION_APPROVED':
      return {
        label: 'Subscription Active',
        badgeClass: 'bg-emerald-100 text-[#0B6B4F] border-emerald-200',
      };
    case 'SUBSCRIPTION_EXPIRING':
    case 'SUBSCRIPTION_UPDATE':
      return {
        label: 'Billing & Plan',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
      };
    case 'ANALYTICS_ACTIVITY':
      return {
        label: 'Lead Activity',
        badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
      };
    default:
      if (lowerTitle.includes('ticket') || lowerTitle.includes('support') || lowerTitle.includes('issue')) {
        return {
          label: 'Support Desk',
          badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
        };
      }
      return {
        label: 'System Alert',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

// Module-level cache & shared audio context so opening the bell on any page is 0ms instant (no empty flash)
const NOTIF_CACHE = new Map<string, AppNotification[]>();
const PROMPTED_USERS = new Set<string>();
let sharedAudioCtx: AudioContext | null = null;

function getUnlockedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function resolveNotificationTargetUrl(n: AppNotification, user: RegisteredUser | null): string {
  const raw = (n.linkUrl || '').trim();
  const role = (user?.role || 'CUSTOMER').toUpperCase();
  const subtype = String(user?.providerSubtype || '').toUpperCase();
  const dash = getUserDashboardPath(user);
  const dashBase = dash.split('?')[0];
  const appendDashTab = (tabName: string) =>
    dash.includes('?') ? `${dash}&tab=${tabName}` : `${dash}?tab=${tabName}`;

  const buildMessageInboxUrl = (): string => {
    const titleStr = (n.title || '').trim();
    const match = titleStr.match(/^New message from\s+(.+)$/i);
    if (match && match[1]) {
      return `/inbox?sender=${encodeURIComponent(match[1].trim())}`;
    }
    return '/inbox';
  };

  if (raw && raw !== '/') {
    if (raw === '/inbox' && n.type === 'MESSAGE') {
      return buildMessageInboxUrl();
    }
    // Route customer BOOKING_CONFIRMED / BOOKING_UPDATE notifications directly to their exact category booking tab!
    if (
      role === 'CUSTOMER' &&
      (n.type === 'BOOKING_CONFIRMED' || n.type === 'BOOKING_UPDATE') &&
      raw.startsWith('/inbox')
    ) {
      const hay = `${n.title || ''} ${n.message || ''}`.toUpperCase();
      if (hay.includes('C2C-') || hay.includes('SAFAR-IC-') || hay.includes('CITY TO CITY') || hay.includes('CITY-TO-CITY') || hay.includes('INTERCITY')) {
        return '/customer?tab=city_to_city';
      }
      if (hay.includes('SHT-') || hay.includes('PICK & DROP') || hay.includes('SHUTTLE')) {
        return '/customer?tab=shuttles';
      }
      if (hay.includes('DRV-') || hay.includes('DRIVER') || hay.includes('CAPTAIN')) {
        return '/customer?tab=drivers';
      }
      if (hay.includes('MOV-') || hay.includes('SHIFTING') || hay.includes('MOVER')) {
        return '/customer?tab=shifting';
      }
      return '/customer?tab=bookings';
    }
    // Never send a City-to-City operator into /provider from legacy notifications
    if (subtype === 'CITY_TO_CITY' && raw.startsWith('/provider')) {
      return raw.includes('subscription') ? '/intercity?tab=billing' : '/intercity';
    }
    return raw;
  }

  switch (n.type) {
    case 'MESSAGE':
      return buildMessageInboxUrl();
    case 'BOOKING_CONFIRMED':
    case 'BOOKING_UPDATE':
      return role === 'CUSTOMER'
        ? '/customer?tab=bookings'
        : subtype === 'CITY_TO_CITY'
        ? '/intercity?tab=inquiries'
        : appendDashTab('requests');
    case 'BOOKING_ALERT':
      return role === 'SUPER_ADMIN'
        ? '/admin?tab=bookings'
        : role === 'AGENT'
        ? '/agent?tab=assigned_leads'
        : role === 'PROVIDER'
        ? subtype === 'CITY_TO_CITY'
          ? '/intercity?tab=inquiries'
          : appendDashTab('chats')
        : appendDashTab('requests');
    case 'SUBSCRIPTION_APPROVED':
    case 'SUBSCRIPTION_EXPIRING':
    case 'SUBSCRIPTION_UPDATE':
      return role === 'SUPER_ADMIN'
        ? '/admin?tab=approvals&subtab=subscriptions'
        : role === 'AGENT'
        ? '/agent?tab=payments'
        : '/subscription';
    case 'AD_STATUS':
      return role === 'SUPER_ADMIN'
        ? '/admin?tab=approvals&subtab=listings'
        : role === 'AGENT'
        ? '/agent?tab=listings'
        : role === 'DRIVER'
        ? '/driver?tab=overview'
        : role === 'PROVIDER'
        ? subtype === 'CITY_TO_CITY'
          ? '/intercity?tab=routes'
          : subtype === 'COMMERCIAL_CARGO'
          ? '/provider?mode=commercial_cargo&tab=fleet'
          : '/provider?mode=pick_and_drop&tab=routes'
        : '/lister?tab=fleet';
    case 'ANALYTICS_ACTIVITY':
      return `${dashBase}?tab=analytics`;
    default: {
      const lowerTitle = (n.title || '').toLowerCase();
      if (lowerTitle.includes('message') || lowerTitle.includes('chat')) return buildMessageInboxUrl();
      if (lowerTitle.includes('complaint') || lowerTitle.includes('ticket') || lowerTitle.includes('issue')) {
        return role === 'CUSTOMER'
          ? '/customer?tab=complaints'
          : role === 'SUPER_ADMIN'
          ? '/admin?tab=tickets'
          : role === 'AGENT'
          ? '/agent?tab=complaints'
          : dash;
      }
      if (lowerTitle.includes('booking')) {
        return role === 'CUSTOMER'
          ? '/customer?tab=bookings'
          : subtype === 'CITY_TO_CITY'
          ? '/intercity?tab=inquiries'
          : appendDashTab('requests');
      }
      if (lowerTitle.includes('subscription') || lowerTitle.includes('plan')) {
        return role === 'CUSTOMER' ? '/customer' : '/subscription';
      }
      return dash || '/';
    }
  }
}

export function NotificationBellButton({ activeUser: propUser, darkTrigger = false }: NotificationBellButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [resolvedUser, setResolvedUser] = useState<RegisteredUser | null>(propUser ?? null);
  const activeUser = propUser ?? resolvedUser;
  const activeUserId = activeUser?.id || '';

  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    activeUserId ? NOTIF_CACHE.get(activeUserId) || [] : []
  );
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(() =>
    Boolean(activeUserId && !NOTIF_CACHE.has(activeUserId))
  );
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const knownServerIdsRef = useRef<Set<string> | null>(null);
  const permissionRef = useRef<NotificationPermission>('default');
  const soundEnabledRef = useRef(true);

  permissionRef.current = notificationPermission;
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    const syncUser = () => setResolvedUser(propUser ?? getActiveUser());
    syncUser();
    window.addEventListener('safarpk_auth_state_changed', syncUser);
    return () => window.removeEventListener('safarpk_auth_state_changed', syncUser);
  }, [propUser]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setNotificationPermission('Notification' in window ? Notification.permission : 'denied');
    const stored = activeUserId
      ? localStorage.getItem(`safarpk_notification_sound_${activeUserId}`)
      : null;
    setSoundEnabled(stored !== 'false');
    knownServerIdsRef.current = null;

    if (activeUserId) {
      const cached = NOTIF_CACHE.get(activeUserId);
      if (cached) {
        setNotifications(cached);
        setIsInitialLoading(false);
      } else {
        setIsInitialLoading(true);
      }
    }
  }, [activeUserId]);

  /**
   * Two clearly distinct audio profiles so users immediately recognize what arrived:
   * 1) `MESSAGE` (Direct Chat Message): Quick, soft double-pop bubble tone (WhatsApp/iMessage style: pitch slides 540->780Hz, followed by crisp 1046Hz pop).
   * 2) `ALERT` (Booking Confirmed, Booking Request, Listing Approved/Rejected, Subscription, Support):
   *    Rich, unmistakable 3-note ascending marimba/bell fanfare (C5 523.25Hz -> E5 659.25Hz -> G5 783.99Hz + warm C6 overtone).
   */
  const playNotificationSound = useCallback((profile: NotificationSoundProfile = 'ALERT') => {
    if (!soundEnabledRef.current || typeof window === 'undefined') return;
    try {
      const ctx = getUnlockedAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (profile === 'MESSAGE') {
        // Soft bubble-pop + crisp water-drop reply ping (distinct chat message sound)
        const pop1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        pop1.type = 'sine';
        pop1.frequency.setValueAtTime(520, now);
        pop1.frequency.exponentialRampToValueAtTime(830, now + 0.065);
        gain1.gain.setValueAtTime(0.18, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        pop1.connect(gain1);
        gain1.connect(ctx.destination);
        pop1.start(now);
        pop1.stop(now + 0.095);

        const pop2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        pop2.type = 'triangle';
        pop2.frequency.setValueAtTime(1046.5, now + 0.085);
        pop2.frequency.exponentialRampToValueAtTime(1318.5, now + 0.15);
        gain2.gain.setValueAtTime(0.15, now + 0.085);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        pop2.connect(gain2);
        gain2.connect(ctx.destination);
        pop2.start(now + 0.085);
        pop2.stop(now + 0.2);
        return;
      }

      // General Notification Chime (Bookings, Approvals, Subscriptions, Tickets) — 3-note ascending bell chord
      const notes = [587.33, 739.99, 880, 1174.66]; // D5 -> F#5 -> A5 -> D6 major arpeggio
      notes.forEach((freq, idx) => {
        const startAt = now + idx * 0.095;
        const duration = idx === notes.length - 1 ? 0.38 : 0.22;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(idx === notes.length - 1 ? 0.18 : 0.14, startAt);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + duration + 0.02);
      });
    } catch {
      // Ignore autoplay restriction before first user gesture
    }
  }, []);

  // Automatically unlock WebAudio & request browser notification permission on the user's very first interaction
  useEffect(() => {
    if (typeof window === 'undefined' || !activeUserId) return;

    const unlockAndPromptFirstTime = () => {
      getUnlockedAudioContext();
      if (!('Notification' in window)) return;
      setNotificationPermission(Notification.permission);
      const askedKey = `rido_notif_perm_prompted_${activeUserId}`;
      if (
        Notification.permission === 'default' &&
        !PROMPTED_USERS.has(activeUserId) &&
        !localStorage.getItem(askedKey)
      ) {
        PROMPTED_USERS.add(activeUserId);
        localStorage.setItem(askedKey, '1');
        Notification.requestPermission()
          .then((perm) => {
            setNotificationPermission(perm);
          })
          .catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlockAndPromptFirstTime, { once: true, passive: true });
    window.addEventListener('keydown', unlockAndPromptFirstTime, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAndPromptFirstTime);
      window.removeEventListener('keydown', unlockAndPromptFirstTime);
    };
  }, [activeUserId]);

  const announceNotification = useCallback(async (item: AppNotification) => {
    if (permissionRef.current !== 'granted' || typeof window === 'undefined') return;
    try {
      if ('serviceWorker' in navigator) {
        const registration =
          (await navigator.serviceWorker.getRegistration()) ||
          (await navigator.serviceWorker.register('/sw.js'));
        await registration.showNotification(item.title, {
          body: item.message,
          icon: '/icon-192.png',
          tag: item.id,
          data: { url: item.linkUrl },
        });
        return;
      }
      new Notification(item.title, { body: item.message });
    } catch {
      try {
        new Notification(item.title, { body: item.message });
      } catch {}
    }
  }, []);

  const refreshNotifications = useCallback(() => {
    if (!activeUser) {
      setNotifications([]);
      setIsInitialLoading(false);
      return;
    }

    const localSynced = syncDynamicProfileNotifications(activeUser);
    const hasCache = NOTIF_CACHE.has(activeUser.id);
    if (!hasCache && localSynced.length === 0) {
      setIsInitialLoading(true);
    } else if (!hasCache && localSynced.length > 0) {
      setNotifications(localSynced);
    }

    fetch('/api/notifications', { cache: 'no-store', credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.notifications)) {
          const dbItems: AppNotification[] = data.notifications.map((n: {
            id: string | number;
            type?: string | null;
            title: string;
            message: string;
            link_url?: string | null;
            is_read?: boolean;
            created_at?: string | null;
          }) => ({
            id: String(n.id),
            userId: activeUser.id,
            type: normalizeDbNotificationType(n.type),
            title: n.title,
            message: n.message,
            linkUrl: n.link_url || '/',
            isRead: Boolean(n.is_read),
            createdAt: n.created_at || new Date().toISOString(),
          }));

          const currentIds = new Set(dbItems.map((item) => item.id));
          if (knownServerIdsRef.current) {
            const incoming = dbItems.filter(
              (item) => !knownServerIdsRef.current?.has(item.id) && !item.isRead
            );
            if (incoming.length > 0) {
              const hasNonMessageAlert = incoming.some((item) => item.type !== 'MESSAGE');
              const hasMessageAlert = incoming.some((item) => item.type === 'MESSAGE');
              if (hasNonMessageAlert) {
                playNotificationSound('ALERT');
              } else if (hasMessageAlert) {
                playNotificationSound('MESSAGE');
              }
              incoming.forEach((item) => void announceNotification(item));

              if (typeof window !== 'undefined') {
                // Immediately sync open partner dashboards when an ad/subscription status changes
                if (
                  incoming.some(
                    (item) =>
                      item.type === 'AD_STATUS' ||
                      item.type === 'SUBSCRIPTION_APPROVED' ||
                      item.type === 'SUBSCRIPTION_UPDATE' ||
                      item.type === 'SUBSCRIPTION_EXPIRING'
                  )
                ) {
                  window.dispatchEvent(new CustomEvent('rido_partner_listings_sync'));
                }
                // Immediately sync open customer/partner booking views & chat threads when a booking is confirmed or updated!
                if (
                  incoming.some(
                    (item) =>
                      item.type === 'BOOKING_CONFIRMED' ||
                      item.type === 'BOOKING_ALERT' ||
                      item.type === 'BOOKING_UPDATE'
                  )
                ) {
                  window.dispatchEvent(new CustomEvent('rido_bookings_sync'));
                  window.dispatchEvent(new CustomEvent('safarpk_chat_updated', { detail: {} }));
                }
              }
            }
          }
          knownServerIdsRef.current = currentIds;

          // Server DB items take priority for accurate read/unread state
          const merged: AppNotification[] = [...dbItems];
          const seenKeys = new Set(dbItems.map((m) => `${m.title}::${m.linkUrl}`));
          for (const item of localSynced) {
            const k = `${item.title}::${item.linkUrl}`;
            if (!seenKeys.has(k)) {
              merged.push(item);
              seenKeys.add(k);
            }
          }
          merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          NOTIF_CACHE.set(activeUser.id, merged);
          setNotifications(merged);
        } else if (!NOTIF_CACHE.has(activeUser.id)) {
          NOTIF_CACHE.set(activeUser.id, localSynced);
          setNotifications(localSynced);
        }
      })
      .catch(() => {
        if (!NOTIF_CACHE.has(activeUser.id)) {
          NOTIF_CACHE.set(activeUser.id, localSynced);
          setNotifications(localSynced);
        }
      })
      .finally(() => {
        setIsInitialLoading(false);
      });
  }, [activeUser, announceNotification, playNotificationSound]);

  useEffect(() => {
    refreshNotifications();
    const handler = () => refreshNotifications();
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshNotifications();
      }
    };
    const poll = window.setInterval(refreshNotifications, 5_000);
    window.addEventListener('safarpk_notifications_updated', handler);
    window.addEventListener('safarpk_chat_updated', handler);
    window.addEventListener('safarpk_auth_state_changed', handler);
    window.addEventListener('focus', handler);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('safarpk_notifications_updated', handler);
      window.removeEventListener('safarpk_chat_updated', handler);
      window.removeEventListener('safarpk_auth_state_changed', handler);
      window.removeEventListener('focus', handler);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(poll);
    };
  }, [refreshNotifications]);

  const requestNotificationPermission = async () => {
    getUnlockedAudioContext();
    if (!('Notification' in window)) {
      setNotificationPermission('denied');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === 'granted') {
        playNotificationSound();
      }
    } catch {}
  };

  const toggleSound = () => {
    const nextEnabled = !soundEnabled;
    setSoundEnabled(nextEnabled);
    soundEnabledRef.current = nextEnabled;
    if (activeUser) {
      localStorage.setItem(`safarpk_notification_sound_${activeUser.id}`, String(nextEnabled));
    }
    if (nextEnabled) {
      getUnlockedAudioContext();
      playNotificationSound();
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAll = () => {
    if (!activeUser) return;
    markAllNotificationsRead(activeUser.id);
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, isRead: true }));
      NOTIF_CACHE.set(activeUser.id, updated);
      return updated;
    });
    fetch('/api/notifications', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => {});
  };

  const handleToggle = () => {
    getUnlockedAudioContext();
    if (!activeUser) {
      router.push('/login');
      return;
    }
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      refreshNotifications();
    }
  };

  const handleItemClick = (n: AppNotification) => {
    if (activeUser && !n.isRead) {
      markNotificationRead(activeUser.id, n.id);
      setNotifications((prev) => {
        const updated = prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item));
        NOTIF_CACHE.set(activeUser.id, updated);
        return updated;
      });
      if (/^[0-9a-f-]{36}$/i.test(String(n.id))) {
        fetch('/api/notifications', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: n.id }),
        }).catch(() => {});
      }
    }
    setOpen(false);
    const targetUrl = resolveNotificationTargetUrl(n, activeUser);
    router.push(targetUrl);
  };

  const browserAlertsSupported = typeof window !== 'undefined' && 'Notification' in window;

  const getIcon = (type: AppNotification['type'], isRead: boolean) => {
    const cls = isRead ? 'opacity-70' : '';
    switch (type) {
      case 'MESSAGE':
        return <MessageSquare className={`w-4 h-4 text-blue-600 ${cls}`} />;
      case 'BOOKING_CONFIRMED':
        return <CheckCircle2 className={`w-4 h-4 text-emerald-600 ${cls}`} />;
      case 'BOOKING_ALERT':
        return <CalendarCheck className={`w-4 h-4 text-indigo-600 ${cls}`} />;
      case 'SUBSCRIPTION_APPROVED':
        return <Sparkles className={`w-4 h-4 text-emerald-600 ${cls}`} />;
      case 'SUBSCRIPTION_EXPIRING':
      case 'SUBSCRIPTION_UPDATE':
        return <AlertTriangle className={`w-4 h-4 text-amber-600 ${cls}`} />;
      case 'ANALYTICS_ACTIVITY':
        return <Sparkles className={`w-4 h-4 text-violet-600 ${cls}`} />;
      case 'BOOKING_UPDATE':
        return <CalendarCheck className={`w-4 h-4 text-indigo-600 ${cls}`} />;
      case 'AD_STATUS':
        return <PauseCircle className={`w-4 h-4 text-slate-600 ${cls}`} />;
      default:
        return <Bell className={`w-4 h-4 text-slate-600 ${cls}`} />;
    }
  };

  return (
    <div className="relative" ref={containerRef} style={{ zIndex: 1150 }}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        className={`relative w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
          darkTrigger
            ? 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
            : 'bg-[#F2F4F7] text-[#101828] hover:bg-slate-200'
        }`}
      >
        <Bell className={`w-4.5 h-4.5 stroke-[2] ${darkTrigger ? 'text-slate-100' : 'text-slate-700'}`} />
        {activeUser && unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D92D20] text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && activeUser && (
        <div
          style={{ zIndex: 1200 }}
          className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-2 sm:w-[400px] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150 text-left"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-heading font-extrabold text-sm text-slate-900">
                    Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#0B6B4F] text-[10px] font-extrabold">
                      {unreadCount} unread
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Notifications are automatically cleared after 90 days
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="text-[11px] font-bold text-[#0B6B4F] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={requestNotificationPermission}
                disabled={notificationPermission === 'granted' || notificationPermission === 'denied'}
                className="text-[11px] font-semibold text-[#0B6B4F] hover:underline disabled:no-underline disabled:text-slate-400 cursor-pointer disabled:cursor-default"
              >
                {notificationPermission === 'granted'
                  ? '✓ Instant alerts active'
                  : notificationPermission === 'denied'
                    ? browserAlertsSupported
                      ? 'Browser alerts muted in browser settings'
                      : 'Browser alerts unavailable'
                    : 'Enable instant browser alerts'}
              </button>

              <div className="flex items-center gap-1">
                {soundEnabled && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        getUnlockedAudioContext();
                        playNotificationSound('MESSAGE');
                      }}
                      title="Preview Chat Message Tone"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition cursor-pointer"
                    >
                      <MessageSquare className="w-2.5 h-2.5" />
                      <span>Msg Tone</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        getUnlockedAudioContext();
                        playNotificationSound('ALERT');
                      }}
                      title="Preview Booking & System Alert Chime"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-[#0B6B4F] border border-emerald-200 hover:bg-emerald-100 transition cursor-pointer"
                    >
                      <Bell className="w-2.5 h-2.5" />
                      <span>Alert Tone</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={toggleSound}
                  aria-pressed={soundEnabled}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    soundEnabled
                      ? 'bg-emerald-50 text-[#0B6B4F] border-emerald-200 hover:bg-emerald-100'
                      : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                  <span>Sound {soundEnabled ? 'on' : 'off'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Notification List / Skeleton / Empty State */}
          <div className="max-h-[72vh] sm:max-h-[420px] overflow-y-auto divide-y divide-slate-100">
            {isInitialLoading && notifications.length === 0 ? (
              <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading notifications">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="px-4 py-3.5 flex items-start gap-3 animate-pulse">
                    <div className="w-9 h-9 rounded-xl bg-slate-200/80 shrink-0" />
                    <div className="flex-1 space-y-2 py-0.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="h-3.5 w-36 bg-slate-200 rounded-md" />
                        <div className="h-2.5 w-10 bg-slate-100 rounded" />
                      </div>
                      <div className="h-2.5 w-full bg-slate-100 rounded" />
                      <div className="h-2.5 w-3/4 bg-slate-100 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length > 0 ? (
              notifications.map((n) => {
                const unread = !n.isRead;
                const catMeta = getCategoryLabelMeta(n);
                const isMsg = n.type === 'MESSAGE';
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleItemClick(n)}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition cursor-pointer relative ${
                      unread
                        ? isMsg
                          ? 'bg-sky-50/75 hover:bg-sky-50 border-l-4 border-l-sky-600'
                          : 'bg-emerald-50/75 hover:bg-emerald-50 border-l-4 border-l-[#0B6B4F]'
                        : 'bg-white hover:bg-slate-50 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        unread
                          ? isMsg
                            ? 'bg-white shadow-2xs ring-1 ring-sky-200'
                            : 'bg-white shadow-2xs ring-1 ring-emerald-200'
                          : 'bg-slate-100'
                      }`}
                    >
                      {getIcon(n.type, !unread)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide border ${catMeta.badgeClass}`}
                        >
                          {catMeta.label}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {unread ? (
                            <span
                              className={`px-1.5 py-0.2 rounded text-white text-[9px] font-black uppercase tracking-wider ${
                                isMsg ? 'bg-sky-600' : 'bg-[#0B6B4F]'
                              }`}
                            >
                              New
                            </span>
                          ) : (
                            <span className="text-[9px] font-semibold text-slate-400">
                              Read
                            </span>
                          )}
                          <span
                            className={`text-[10px] ${
                              unread ? (isMsg ? 'font-bold text-sky-700' : 'font-bold text-[#0B6B4F]') : 'text-slate-400'
                            }`}
                          >
                            {formatNotifRelativeTime(n.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`text-xs truncate ${
                          unread ? 'font-extrabold text-slate-950' : 'font-semibold text-slate-600'
                        }`}
                      >
                        {n.title}
                      </div>

                      <p
                        className={`text-[11px] mt-0.5 leading-relaxed line-clamp-2 ${
                          unread ? 'text-slate-800 font-medium' : 'text-slate-500'
                        }`}
                      >
                        {n.message}
                      </p>
                    </div>

                    {unread && (
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 mt-2 shadow-2xs ${
                          isMsg ? 'bg-sky-600' : 'bg-[#0B6B4F]'
                        }`}
                        aria-label="Unread notification"
                      />
                    )}
                  </button>
                );
              })
            ) : (
              <div className="py-10 px-5 text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
                  <Bell className="w-5 h-5 text-slate-400" />
                </div>
                <p className="text-xs font-extrabold text-slate-800">All Caught Up</p>
                <p className="text-[11px] text-slate-500 leading-relaxed max-w-[260px] mx-auto">
                  New messages, booking updates, and account alerts will appear here. Notifications are automatically cleared after 90 days.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
