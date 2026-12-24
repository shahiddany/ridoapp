'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { InAppUserGuide, DashboardTabScrollAnchor } from '@/components/InAppUserGuide';
import { NotificationBellButton } from '@/components/NotificationBellButton';
import { DashboardPageSkeleton } from '@/components/DashboardPageSkeleton';
import { RidoBrandLogo } from '@/components/RidoBrandLogo';
import { PortalQuickControls } from '@/components/ui/PortalQuickControls';
import { RidoWorkShell, WorkNavSection, MobileTabSpec } from '@/components/v4/RidoWorkShell';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { MobileDashboardNavHub, MobileDashboardGroup } from '@/components/MobileDashboardNavHub';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  CreditCard,
  User,
  Car,
  Clock,
  ArrowRight,
  MessageCircle,
  Search,
  ExternalLink,
  PlusCircle,
  Upload,
  Receipt,
  Check,
  X,
  FileCheck,
  Users,
  Target,
  PhoneCall,
  Activity,
  Send,
  Eye,
  MousePointerClick,
  Sparkles,
  Lock,
  BarChart2,
  BookOpen,
  Calendar,
  Globe,
} from 'lucide-react';
import { WebsiteManagementStudio } from '@/components/WebsiteManagementStudio';
import { resolveStaffAccess } from '@/data/staffPermissionsMatrix';
import { AnalyticsReportHub } from '@/components/AnalyticsReportHub';
import { PartnerIntelligenceHub } from '@/components/PartnerIntelligenceHub';
import { StaffTicketThreadDrawer } from '@/components/StaffTicketThreadDrawer';
import { SubscriptionFollowUpDesk } from '@/components/SubscriptionFollowUpDesk';
import { SlipVerifyModal } from '@/components/SlipVerifyModal';
import {
  ConciergePartnerManagerModal,
  ConciergeTabMode,
} from '@/components/ConciergePartnerManagerModal';
import { AdminMultiCategoryListingsPanel } from '@/components/AdminMultiCategoryListingsPanel';
import { ConciergeEventRequestsDesk } from '@/components/ConciergeEventRequestsDesk';
import { ListingInspectionApprovalModal } from '@/components/ListingInspectionApprovalModal';
import {
  TID_PENDING_MARKER,
  formatTransactionRefDisplay,
  isPendingTransactionRef,
} from '@/lib/paymentSlipOcr';
import {
  isSubscriptionFollowUpEnabled,
  setSubscriptionFollowUpEnabled,
} from '@/data/subscriptionLeads';
import { getAgentAnalyticsPermission } from '@/data/analyticsEngine';
import { API_BASE, formatPKR, maskCnic, maskPhone } from '@/lib/api';
import {
  RegisteredUser,
  setActiveUser,
  logoutActiveUser,
  SubscriptionPaymentRecord,
} from '@/data/userAuth';
import { hasAgentPermission } from '@/data/agentPermissions';
import {
  MarketplaceLead,
} from '@/data/activityTracker';
import {
  getFeaturedAdIds,
  toggleFeaturedAd,
  getAgentFeaturedPermission,
} from '@/data/featuredAds';

const AGENT_PERM_SYNONYMS: Record<string, string[]> = {
  'subscription.approve': ['payment.approve', 'approve', 'verify', 'billing.manage'],
  'subscription.reject': ['payment.reject', 'approve', 'verify', 'billing.manage'],
  'billing.manage': ['payment.approve', 'payment.reject', 'payment.view', 'approve'],
  'payment.approve': ['subscription.approve', 'approve', 'verify', 'billing.manage'],
  'payment.reject': ['subscription.reject', 'approve', 'verify', 'billing.manage'],
  'payment.view': ['payment.view_proof', 'payment.history', 'view', 'billing.manage'],
  'platform.featured': ['listing.approve', 'edit'],
  'customer.verify_kyc': ['driver.verify_docs', 'driver.approve', 'verify'],
  'driver.verify_docs': ['customer.verify_kyc', 'driver.approve', 'verify'],
  'customer.view': ['customer.search', 'customer.view_details', 'view'],
  'customer.edit': ['edit'],
  'customer.suspend': ['pause'],
  'listing.view': ['listing.search', 'view'],
  'listing.approve': ['approve'],
  'listing.reject': ['approve'],
  'listing.suspend': ['pause'],
  'listing.activate': ['pause', 'approve'],
  'listing.edit': ['edit'],
  'listing.create': ['edit'],
  'booking.view': ['booking.search', 'booking.view_details', 'view'],
  'complaint.view': ['view', 'contact'],
  'complaint.respond': ['contact'],
  'complaint.resolve': ['contact', 'approve'],
  'complaint.assign': ['contact'],
  'partner.intelligence': ['reports.view_dashboard', 'reports.view_lister', 'analytics'],
  'reports.view_dashboard': ['analytics'],
  'reports.export': ['export'],
};

export default function AgentDashboardPage() {
  const [currentUser, setCurrentUser] = useState<RegisteredUser | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthLoaded, setIsAuthLoaded] = useState(false);
  const [subscriptionFollowupEnabled, setSubscriptionFollowupEnabledState] = useState<boolean>(() =>
    isSubscriptionFollowUpEnabled()
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/settings', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([authData, settingsData]) => {
      if (cancelled) return;
      if (settingsData?.settings && typeof settingsData.settings.subscriptionFollowupEnabled === 'boolean') {
        setSubscriptionFollowupEnabledState(settingsData.settings.subscriptionFollowupEnabled);
        setSubscriptionFollowUpEnabled(settingsData.settings.subscriptionFollowupEnabled);
      }
      if (
        authData?.authenticated &&
        authData?.user &&
        (authData.user.role === 'AGENT' || authData.user.role === 'SUPER_ADMIN')
      ) {
        setActiveUser(authData.user);
        setCurrentUser(authData.user);
      } else {
        logoutActiveUser();
        setCurrentUser(null);
      }
      setIsAuthLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAgentLogin = async () => {
    setAuthError('');
    const loginIdentifier = authEmail.trim();
    const loginPassword = authPassword;
    if (!loginIdentifier || !loginPassword) {
      setAuthError('Please enter your staff email/phone and password.');
      return;
    }
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: loginIdentifier, password: loginPassword }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.user) {
        if (data.user.role !== 'AGENT' && data.user.role !== 'SUPER_ADMIN') {
          logoutActiveUser();
          setCurrentUser(null);
          setAuthError('This account does not have GoRido Staff Agent access.');
          return;
        }
        const [meData, settingsData] = await Promise.all([
          fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          fetch('/api/settings', { credentials: 'include', cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);
        if (settingsData?.settings && typeof settingsData.settings.subscriptionFollowupEnabled === 'boolean') {
          setSubscriptionFollowupEnabledState(settingsData.settings.subscriptionFollowupEnabled);
          setSubscriptionFollowUpEnabled(settingsData.settings.subscriptionFollowupEnabled);
        }
        const verifiedUser = meData?.authenticated && meData?.user ? meData.user : data.user;
        setActiveUser(verifiedUser);
        setCurrentUser(verifiedUser);
        setAuthPassword('');
        return;
      }
      setAuthError(data?.error || 'Invalid staff agent credentials.');
    } catch {
      setAuthError('Network error while authenticating with Neon DB.');
    }
  };

  const handleAgentLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    logoutActiveUser();
    setCurrentUser(null);
  };

  const [activeTab, setActiveTab] = useState<
    | 'website_management'
    | 'event_requests'
    | 'assigned_leads'
    | 'subscription_leads'
    | 'listings'
    | 'payments'
    | 'lookup'
    | 'manual_lister'
    | 'drivers'
    | 'complaints'
    | 'featured_ads'
    | 'partner_intel'
    | 'analytics'
    | 'profile'
  >('assigned_leads');
  const [assignedEventCount, setAssignedEventCount] = useState(0);

  useEffect(() => {
    fetch(`/api/concierge-requests?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success) setAssignedEventCount(Number(d.newCount || 0));
      })
      .catch(() => {});
  }, [activeTab]);

  const hasSyncedAgentTabRef = React.useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hasSyncedAgentTabRef.current) {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t) setActiveTab(t as any);
      hasSyncedAgentTabRef.current = true;
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('tab', String(activeTab));
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  }, [activeTab]);

  useEffect(() => {
    const onSwitchTab = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.tab;
      if (next) setActiveTab(next);
    };
    window.addEventListener('safarpk_agent_switch_tab', onSwitchTab);
    return () => window.removeEventListener('safarpk_agent_switch_tab', onSwitchTab);
  }, []);

  const currentAgent: RegisteredUser = currentUser || {
    id: '',
    name: 'GoRido Staff',
    phone: '',
    city: 'Pakistan',
    countryCode: 'PK',
    role: 'AGENT',
    employeeId: 'RIDO-STAFF',
    desk: 'Regional Desk',
    permissions: [],
    registeredAt: '',
    metrics: { viewCount: 0, leadsCount: 0, clickCount: 0, lastActive: '' },
    activities: [],
    subscription: { status: 'ACTIVE', quota: 0, usedQuota: 0 },
  };
  const agentName = `${currentAgent.name} (${currentAgent.desk || 'Regional Desk'})`;
  const agentStaffId = currentAgent.employeeId || (currentAgent.id ? `STF-${currentAgent.id.slice(0, 6).toUpperCase()}` : 'RIDO-STAFF');
  const agentRole = 'Verification & Operations Staff';

  // Dynamic Registered Users & Leads System
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUser[]>([]);
  const [marketplaceLeads, setMarketplaceLeads] = useState<MarketplaceLead[]>([]);
  const [leadStatusFilter, setLeadStatusFilter] = useState<'ALL' | 'NEW' | 'CONTACTED' | 'CONVERTED' | 'LOST'>('ALL');
  const [leadScopeFilter, setLeadScopeFilter] = useState<'MY_DESK' | 'ALL_MARKETPLACE'>('MY_DESK');
  const [agentNotice, setAgentNotice] = useState<string | null>(null);
  const [leadNoteInputs, setLeadNoteInputs] = useState<{ [leadId: string]: string }>({});
  const [userNoteInputs, setUserNoteInputs] = useState<{ [userId: string]: string }>({});

  // Live Neon DB Customer Complaints & Assigned Issues
  const [dbCustomerTickets, setDbCustomerTickets] = useState<any[]>([]);
  const [loadingAgentTickets, setLoadingAgentTickets] = useState(false);
  const [ticketRemarkInputs, setTicketRemarkInputs] = useState<{ [ticketId: string]: string }>({});
  const [ticketStatusInputs, setTicketStatusInputs] = useState<{ [ticketId: string]: string }>({});
  const [ticketBusyId, setTicketBusyId] = useState<string | null>(null);

  const loadAgentTickets = async () => {
    setLoadingAgentTickets(true);
    try {
      const res = await fetch(`/api/tickets?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.tickets)) {
        setDbCustomerTickets(data.tickets);
      }
    } catch { }
    setLoadingAgentTickets(false);
  };

  const handleAgentUpdateCustomerIssue = async (ticket: any, nextStatus: string, remarksText?: string) => {
    const trimmedRemarks = (remarksText || '').trim();
    if (nextStatus === 'CLOSED' && trimmedRemarks.length < 3) {
      setAgentNotice('⚠️ Please enter a Close Reason in the remarks box (or use Close Ticket With Reason) before closing.');
      setTimeout(() => setAgentNotice(null), 4000);
      return;
    }
    setTicketBusyId(ticket.id);
    try {
      const res = await fetch('/api/tickets', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: ticket.id,
          customerStatus: nextStatus,
          ...(nextStatus === 'CLOSED' ? { status: 'CLOSED', closeReason: trimmedRemarks } : {}),
          ...(trimmedRemarks ? { resolutionNotes: trimmedRemarks } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        await loadAgentTickets();
        setAgentNotice(`✅ Customer issue ${ticket.ticket_ref || ''} updated to ${nextStatus.replace(/_/g, ' ')}. Customer notified!`);
        setTimeout(() => setAgentNotice(null), 4000);
      } else {
        setAgentNotice(`⚠️ ${data?.error || 'Could not update customer issue.'}`);
        setTimeout(() => setAgentNotice(null), 4000);
      }
    } catch {
      setAgentNotice('⚠️ Network error while updating customer issue.');
      setTimeout(() => setAgentNotice(null), 4000);
    }
    setTicketBusyId(null);
  };

  // Moderation & Live Neon DB Listings State
  const [dbAllMarketplaceListings, setDbAllMarketplaceListings] = useState<any[]>([]);
  const [moderationBusyId, setModerationBusyId] = useState<string | null>(null);
  const [moderationSearch, setModerationSearch] = useState('');
  const [moderationStatusFilter, setModerationStatusFilter] = useState<'ALL' | 'LIVE' | 'PAUSED'>('ALL');

  const handleToggleListingPause = async (listing: any) => {
    const nextOp = listing.isPaused ? 'RESUME' : 'PAUSE';
    setModerationBusyId(String(listing.id));
    try {
      const res = await fetch('/api/admin/concierge', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'LISTING_STATUS',
          partnerId: listing.partnerId || undefined,
          listingId: listing.id,
          serviceCategory: listing.serviceCategory || 'CAR_RENTAL',
          operation: nextOp,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setDbAllMarketplaceListings((prev) =>
          prev.map((item) =>
            String(item.id) === String(listing.id) ? { ...item, is_paused: nextOp === 'PAUSE' } : item
          )
        );
        setAgentNotice(
          nextOp === 'PAUSE'
            ? `⏸️ "${listing.title}" paused on GoRido marketplace.`
            : `▶️ "${listing.title}" resumed and LIVE on GoRido marketplace.`
        );
        setActionNotice(
          nextOp === 'PAUSE'
            ? `⏸️ "${listing.title}" paused in Neon DB.`
            : `▶️ "${listing.title}" resumed and published LIVE in Neon DB.`
        );
      } else {
        const errMsg = `⚠️ ${data?.error || `Could not ${nextOp.toLowerCase()} listing.`}`;
        setAgentNotice(errMsg);
        setActionNotice(errMsg);
      }
    } catch {
      setActionNotice('⚠️ Network error while updating listing pause status.');
    }
    setModerationBusyId(null);
    setTimeout(() => setAgentNotice(null), 3500);
    setTimeout(() => setActionNotice(null), 4000);
  };

  // Staff Agents list from live Neon DB
  const allStaffAgents = useMemo(() => {
    return registeredUsers.filter((u) => u.role === 'AGENT');
  }, [registeredUsers]);

  // Featured Ads State for Agent
  const [featuredIds, setFeaturedIds] = useState<string[]>([]);
  const [featuredFilter, setFeaturedFilter] = useState<string>('ALL');
  const [featuredSearch, setFeaturedSearch] = useState<string>('');
  const [hasFeaturedPerm, setHasFeaturedPerm] = useState<boolean>(false);
  const [hasAnalyticsPerm, setHasAnalyticsPerm] = useState<boolean>(true);

  // Staff Account Self-Service State (Private to agent)
  const [staffCurrentPassword, setStaffCurrentPassword] = useState('');
  const [staffNewPassword, setStaffNewPassword] = useState('');
  const [staffConfirmPassword, setStaffConfirmPassword] = useState('');

  const handleUpdateStaffPassword = async () => {
    if (!staffCurrentPassword.trim()) {
      alert('Please enter your current password to confirm this change.');
      return;
    }
    if (
      !staffNewPassword ||
      staffNewPassword.length < 8 ||
      !/[A-Za-z]/.test(staffNewPassword) ||
      !/\d/.test(staffNewPassword)
    ) {
      alert('New password must be minimum 8 characters with at least 1 letter & 1 number.');
      return;
    }
    if (staffNewPassword !== staffConfirmPassword) {
      alert('Passwords do not match. Please re-enter.');
      return;
    }
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: staffCurrentPassword, newPassword: staffNewPassword }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        alert(data?.error || 'Failed to update staff password in Neon DB.');
        return;
      }
      setStaffCurrentPassword('');
      setStaffNewPassword('');
      setStaffConfirmPassword('');
      setActionNotice('✓ Your staff account password has been updated securely in Neon DB.');
      setTimeout(() => setActionNotice(null), 4000);
    } catch {
      alert('Network error while updating staff password.');
    }
  };

  useEffect(() => {
    loadAgentTickets();
    setFeaturedIds(getFeaturedAdIds());
    setHasFeaturedPerm(getAgentFeaturedPermission(currentAgent.id));
    setHasAnalyticsPerm(getAgentAnalyticsPermission(currentAgent.id));

    const handleFeaturedUpdate = () => {
      setFeaturedIds(getFeaturedAdIds());
    };
    const handlePermsUpdate = () => {
      setHasFeaturedPerm(getAgentFeaturedPermission(currentAgent.id));
      setHasAnalyticsPerm(getAgentAnalyticsPermission(currentAgent.id));
    };

    window.addEventListener('safarpk_featured_updated', handleFeaturedUpdate);
    window.addEventListener('safarpk_agent_perms_updated', handlePermsUpdate);
    return () => {
      window.removeEventListener('safarpk_featured_updated', handleFeaturedUpdate);
      window.removeEventListener('safarpk_agent_perms_updated', handlePermsUpdate);
    };
  }, [currentAgent.id]);

  const handleToggleFeaturedAgent = (id: string, title: string) => {
    if (!hasFeaturedPerm) {
      setAgentNotice(`⚠️ Authority Required: You do not have Super Admin permission to feature ads.`);
      setTimeout(() => setAgentNotice(null), 4000);
      return;
    }
    const res = toggleFeaturedAd(id);
    if (!res.success && res.error) {
      setAgentNotice(`⚠️ ${res.error}`);
      setTimeout(() => setAgentNotice(null), 4500);
      return;
    }
    setFeaturedIds(getFeaturedAdIds());
    setAgentNotice(
      res.isFeatured
        ? `★ "${title}" promoted to Top Slot #1 (${res.remainingSlots} slots remaining)`
        : `✓ "${title}" removed from Featured slots (${res.remainingSlots} slots available)`
    );
    setTimeout(() => setAgentNotice(null), 3500);
  };

  const allMarketplaceListings = useMemo(() => {
    const labelMap: Record<string, string> = {
      CAR_RENTAL: 'Rent a car',
      DRIVER: 'Hire a driver',
      CITY_TO_CITY: 'City to city',
      PICK_AND_DROP: 'Pick & drop',
      SHIFTING: 'Home shifting',
    };
    return dbAllMarketplaceListings
      .filter((item: any) => item.moderation_status !== 'REJECTED')
      .map((item: any) => {
        const svcCat = String(item.service_category || 'CAR_RENTAL').toUpperCase();
        const rateNum = Number(item.rate_pkr ?? item.daily_rate_pkr ?? 0);
        const rateUnit = item.rate_unit || '/day';
        const firstImg =
          Array.isArray(item.image_gallery) && item.image_gallery.length > 0 ? item.image_gallery[0] : undefined;
        return {
          id: String(item.id),
          partnerId: item.partner_id ? String(item.partner_id) : '',
          title: String(item.title || 'Marketplace Listing'),
          service: (svcCat === 'SHIFTING' ? 'MOVERS' : svcCat) as
            | 'CAR_RENTAL'
            | 'DRIVER'
            | 'CITY_TO_CITY'
            | 'PICK_AND_DROP'
            | 'MOVERS',
          serviceCategory: svcCat,
          serviceLabel: labelMap[svcCat] || 'Marketplace',
          category: String(item.sub_type || svcCat),
          city: String(item.city || 'Pakistan'),
          owner: String(item.partner_name || item.owner_name || 'GoRido Partner'),
          price: `PKR ${formatPKR(rateNum)} ${rateUnit}`,
          image: firstImg as string | undefined,
          isPaused: Boolean(item.is_paused),
          moderationStatus: String(item.moderation_status || 'APPROVED'),
        };
      });
  }, [dbAllMarketplaceListings]);

  const filteredAgentFeaturedListings = useMemo(() => {
    return allMarketplaceListings
      .filter((item) => {
        if (featuredFilter === 'FEATURED_ONLY' && !featuredIds.includes(item.id)) {
          return false;
        }
        if (featuredFilter !== 'ALL' && featuredFilter !== 'FEATURED_ONLY') {
          if (item.service !== featuredFilter) return false;
        }
        if (featuredSearch.trim()) {
          const q = featuredSearch.toLowerCase().trim();
          const matchTitle = item.title.toLowerCase().includes(q);
          const matchCity = item.city.toLowerCase().includes(q);
          const matchOwner = item.owner.toLowerCase().includes(q);
          const matchId = item.id.toLowerCase().includes(q);
          if (!matchTitle && !matchCity && !matchOwner && !matchId) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const idxA = featuredIds.indexOf(a.id);
        const idxB = featuredIds.indexOf(b.id);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return 0;
      });
  }, [allMarketplaceListings, featuredFilter, featuredSearch, featuredIds]);

  const loadAgentDbUsersAndLeads = async () => {
    try {
      const [usersRes, leadsRes] = await Promise.all([
        fetch(`/api/admin/users?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/leads?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      ]);
      if (usersRes?.success && Array.isArray(usersRes.users)) {
        setRegisteredUsers(
          usersRes.users.map((u: any) => ({
            id: String(u.id),
            name: u.full_name || u.business_name || 'User',
            businessName: u.business_name || undefined,
            phone: u.phone || '',
            phoneVerified: Boolean(u.phone_verified),
            email: u.email || undefined,
            city: u.city || 'Pakistan',
            countryCode: u.country_code || 'PK',
            role: u.role,
            providerSubtype: u.provider_subtype || undefined,
            kycStatus: u.kyc_status || 'UNVERIFIED',
            isDeactivated: Boolean(u.is_deactivated),
            assignedAgentId: u.assigned_agent_id || undefined,
            assignedAgentName: u.assigned_agent_name || undefined,
            registeredAt: u.created_at || new Date().toISOString(),
            metrics: {
              viewCount: Number(u.clicks_count || 0),
              leadsCount: Number(u.leads_count || 0),
              clickCount: Number(u.clicks_count || 0),
              lastActive: u.updated_at || u.created_at || new Date().toISOString(),
            },
            staffNotes: u.staff_notes || undefined,
            subscription: {
              id: u.subscription_id || undefined,
              status: u.subscription_status || (u.role === 'CUSTOMER' ? 'ACTIVE' : 'UNSUBSCRIBED'),
              planName: u.subscription_plan_name || undefined,
              quota: Number(u.subscription_quota || 0),
              usedQuota: Number(u.listing_count || 0),
              expiresAt: u.subscription_expires_at || undefined,
            } as any,
          }))
        );
      }
      if (leadsRes?.success && Array.isArray(leadsRes.leads)) {
        setMarketplaceLeads(
          leadsRes.leads.map((l: any) => ({
            id: String(l.id),
            leadRef: `LD-${String(l.id).slice(0, 6).toUpperCase()}`,
            leadType:
              l.action_type === 'CALL'
                ? 'DIRECT_CALL'
                : l.action_type === 'QUOTE'
                ? 'CARGO_QUOTE'
                : l.action_type === 'BOOKING'
                ? 'BOOKING_REQUEST'
                : 'WHATSAPP',
            customerName: l.customer_name || 'Visitor',
            customerPhone: l.customer_phone || '',
            customerCity: l.city || 'Pakistan',
            targetId: l.listing_id || '',
            targetTitle: l.listing_title || l.targetTitle || 'Listing Inquiry',
            targetRole:
              String(l.category || '').toUpperCase() === 'DRIVER'
                ? 'DRIVER'
                : ['CITY_TO_CITY', 'PICK_AND_DROP', 'SHIFTING', 'MOVERS'].includes(String(l.category || '').toUpperCase())
                ? 'PROVIDER'
                : 'LISTER',
            targetOwnerName: l.provider_name || 'GoRido Partner',
            targetOwnerPhone: l.provider_phone || '',
            targetOwnerId: l.provider_id || undefined,
            assignedAgentId: l.assigned_agent_id || undefined,
            assignedAgentName: l.assigned_agent_name || undefined,
            amount: 0,
            status: (l.status === 'CLOSED' ? 'LOST' : l.status === 'QUALIFIED' ? 'CONTACTED' : l.status || 'NEW') as any,
            createdAt: l.created_at || new Date().toISOString(),
            notes: l.notes || '',
          }))
        );
      }
    } catch {}
  };

  useEffect(() => {
    if (currentUser) {
      loadAgentDbUsersAndLeads();
    }
  }, [currentUser]);

  // Caller & Dispute Search Desk State
  const [callerSearchQuery, setCallerSearchQuery] = useState('');
  const [callerCategory, setCallerCategory] = useState<'ALL' | 'CUSTOMER' | 'LISTER' | 'DRIVER' | 'SHUTTLE' | 'CARGO'>('ALL');
  const [selectedCallerModal, setSelectedCallerModal] = useState<any | null>(null);
  const [callerNotice, setCallerNotice] = useState<string | null>(null);

  const [callerDirectory, setCallerDirectory] = useState<any[]>([]);

  // Persistent Resolved Callers & Disputes Registry (persists across page reloads & sessions)
  const [resolvedCallerIds, setResolvedCallerIds] = useState<Record<string, { resolvedAt: string; resolvedBy: string }>>({});

  useEffect(() => {
    try {
      const stored = localStorage.getItem('safarpk_resolved_callers');
      if (stored) {
        setResolvedCallerIds(JSON.parse(stored));
      }
    } catch (e) {
      // ignore
    }
  }, []);

  const handleResolveCallerDispute = async (callerId: string, callerName?: string) => {
    const updatedMap = {
      ...resolvedCallerIds,
      [callerId]: {
        resolvedAt: new Date().toISOString(),
        resolvedBy: agentName,
      },
    };
    try {
      localStorage.setItem('safarpk_resolved_callers', JSON.stringify(updatedMap));
    } catch {}
    setResolvedCallerIds(updatedMap);

    await fetch('/api/admin/users', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: callerId, kycStatus: 'VERIFIED' }),
    }).catch(() => {});

    await loadAgentDbUsersAndLeads();

    setSelectedCallerModal((prev: any) => {
      if (prev && prev.id === callerId) {
        return {
          ...prev,
          activeComplaint: null,
          verificationStatus: 'VERIFIED (Agent Cleared)',
        };
      }
      return prev;
    });

    setCallerNotice(`✓ Issue marked resolved & KYC clearance saved to Neon DB for ${callerName || 'caller'} by ${agentName}.`);
  };

  const staffAccess = useMemo(() => resolveStaffAccess(currentUser), [currentUser]);

  // Enforce strict Website-Only workspace isolation: redirect away from any operational tab automatically!
  useEffect(() => {
    if (!currentUser) return;
    if (staffAccess.isWebsiteOnly && activeTab !== 'website_management' && activeTab !== 'profile') {
      setActiveTab('website_management');
    } else if (!staffAccess.hasAnyWebsiteAccess && activeTab === 'website_management') {
      setActiveTab('assigned_leads');
    }
  }, [currentUser, staffAccess.isWebsiteOnly, staffAccess.hasAnyWebsiteAccess, activeTab]);

  // Agent Granular Permissions (derived dynamically from Super Admin RBAC in Neon DB: permissions + uiPermissions)
  const agentPermsList: string[] = useMemo(() => {
    if (staffAccess.isWebsiteOnly) {
      return Array.from(staffAccess.permissionsSet);
    }
    const rawPerms = (currentAgent as any)?.permissions;
    const rawUiPerms = (currentAgent as any)?.uiPermissions;
    const pList: string[] = Array.isArray(rawPerms)
      ? rawPerms.map(String)
      : rawPerms && typeof rawPerms === 'object'
      ? Object.keys(rawPerms).filter((k) => Boolean(rawPerms[k]))
      : [];
    const uList: string[] = Array.isArray(rawUiPerms)
      ? rawUiPerms.map(String)
      : rawUiPerms && typeof rawUiPerms === 'object'
      ? Object.keys(rawUiPerms).filter((k) => k !== 'workspaceMode' && k !== 'tiers' && Boolean(rawUiPerms[k]))
      : [];
    return Array.from(new Set([...pList, ...uList]));
  }, [currentAgent, staffAccess]);

  const hasPerm = (key: string): boolean => {
    if (currentUser?.role === 'SUPER_ADMIN') return true;
    if (staffAccess.isWebsiteOnly && !key.startsWith('website.') && key !== 'promo.manage' && key !== 'platform.promos') {
      return false;
    }
    if (hasAgentPermission(agentPermsList, key)) return true;
    if (agentPermsList.includes('all')) return true;
    const syns = AGENT_PERM_SYNONYMS[key] || [];
    return syns.some((s) => agentPermsList.includes(s));
  };

  const permissions = {
    canVerifyCnic: hasPerm('customer.verify_kyc') || hasPerm('driver.verify_docs'),
    canVerifyLicense: hasPerm('driver.verify_docs') || hasPerm('driver.approve'),
    canEditCustomer: hasPerm('customer.edit'),
    canEditLister: hasPerm('listing.edit'),
    canCreateListerManual: hasPerm('listing.create') || hasPerm('customer.create'),
    canApproveSubscription: hasPerm('payment.approve') || hasPerm('subscription.approve'),
    canManageFeatured: hasPerm('platform.featured'),
    canDeleteListings: false, // Agents never permanently delete records
    canViewUnmaskedData: hasPerm('customer.view_details') || hasPerm('platform.audit_logs'),
  };

  useEffect(() => {
    setHasFeaturedPerm(hasPerm('platform.featured') || getAgentFeaturedPermission(currentAgent.id));
    setHasAnalyticsPerm(hasPerm('reports.export'));
  }, [agentPermsList, currentAgent.id]);

  const [agentConciergeTarget, setAgentConciergeTarget] = useState<{
    partnerId: string;
    tab: ConciergeTabMode;
  } | null>(null);
  const [inspectingAgentListing, setInspectingAgentListing] = useState<any | null>(null);
  const [highlightedAgentListingId, setHighlightedAgentListingId] = useState<string | null>(null);

  // Live Neon DB Subscription Plans Catalog (for Walk-in Lister onboarding)
  const [dbSubscriptionPlans, setDbSubscriptionPlans] = useState<any[]>([]);
  const [uploadingWalkinSlip, setUploadingWalkinSlip] = useState(false);

  // Live Dynamic Subscription Ledger from Neon DB
  const [subscriptionLedger, setSubscriptionLedger] = useState<SubscriptionPaymentRecord[]>([]);
  const [agentSlipModal, setAgentSlipModal] = useState<{
    url?: string | null;
    urls?: string[];
    amount: number;
    subscriptionId?: string;
    currentReference?: string | null;
    status?: string;
    partnerName?: string;
    partnerPhone?: string;
    planName?: string;
    paymentMode?: string;
  } | null>(null);
  const [agentTidInputs, setAgentTidInputs] = useState<Record<string, string>>({});
  const [ledgerTidFilter, setLedgerTidFilter] = useState<'ALL' | 'TID_PENDING'>('ALL');

  useEffect(() => {
    const syncLedger = () => {
      fetch('/api/subscriptions', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.success && Array.isArray(data.plans)) {
            setDbSubscriptionPlans(data.plans);
          }
          if (data?.success && Array.isArray(data.subscriptions)) {
            setSubscriptionLedger(
              data.subscriptions.map((s: any) => ({
                id: String(s.id),
                userId: String(s.user_id || ''),
                userName: s.full_name || 'Partner',
                businessName: s.business_name || s.full_name || '',
                phone: s.phone || '',
                role: (s.role || 'LISTER') as any,
                planId: String(s.plan_id || ''),
                planName: s.catalog_plan_name || s.plan_name || 'Partner Plan',
                amountPaid: Number(s.amount_paid_pkr ?? s.price_pkr ?? 0),
                currency: 'PKR',
                symbol: 'Rs',
                paymentMode: s.payment_mode || 'Bank Transfer',
                paymentRef: isPendingTransactionRef(s.payment_reference)
                  ? TID_PENDING_MARKER
                  : String(s.payment_reference).trim(),
                date: s.updated_at || s.created_at || new Date().toISOString(),
                status: s.status === 'ACTIVE' ? 'CONFIRMED' : s.status === 'REJECTED' ? 'FAILED' : 'PENDING',
                recordedBy: 'Neon DB',
                slipUrl: s.payment_slip_url || undefined,
                slipUrls: Array.isArray(s.payment_slip_urls) && s.payment_slip_urls.length > 0 ? s.payment_slip_urls : undefined,
              }))
            );
          }
        })
        .catch(() => {});
    };
    syncLedger();
    window.addEventListener('safarpk_ledger_updated', syncLedger);
    return () => {
      window.removeEventListener('safarpk_ledger_updated', syncLedger);
    };
  }, []);

  // Pending Payments Queue
  const pendingPayments = subscriptionLedger.filter((p) => p.status === 'PENDING');
  const [dbPendingSubs, setDbPendingSubs] = useState<any[]>([]);
  const [dbPendingListings, setDbPendingListings] = useState<any[]>([]);
  const [expandedAgentListingId, setExpandedAgentListingId] = useState<string | null>(null);
  const [dbRejectedListings, setDbRejectedListings] = useState<any[]>([]);
  const [dbApprovedListings, setDbApprovedListings] = useState<any[]>([]);
  const seenAgentSubIdsRef = React.useRef<Set<string> | null>(null);
  const seenAgentListingIdsRef = React.useRef<Set<string> | null>(null);

  const playAgentAlertChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [880, 1174.66].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.18, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.35);
      });
    } catch {}
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    const pollAgentQueues = () => {
      fetch(`/api/subscriptions?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.success && Array.isArray(data.subscriptions)) {
            const pendingOnly = data.subscriptions.filter((s: any) => s.status === 'PENDING_APPROVAL');
            const nextIds = new Set<string>(pendingOnly.map((s: any) => String(s.id)));
            if (seenAgentSubIdsRef.current !== null) {
              const newlyArrived = pendingOnly.filter((s: any) => !seenAgentSubIdsRef.current!.has(String(s.id)));
              if (newlyArrived.length > 0) {
                playAgentAlertChime();
                if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                  new Notification('New Subscription Request 🔔', {
                    body: `${newlyArrived[0].full_name || 'Partner'} submitted a subscription for verification.`,
                  });
                }
              }
            }
            seenAgentSubIdsRef.current = nextIds;
            setDbPendingSubs(pendingOnly);
          }
        })
        .catch(() => {});

      Promise.all([
        fetch(`/api/listings?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/drivers?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/intercity?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/shuttles?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/movers?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([vData, dData, iData, sData, mData]) => {
          const vehicles = (Array.isArray(vData?.listings) ? vData.listings : Array.isArray(vData) ? vData : []).map((l: any) => ({
            ...l,
            _serviceEndpoint: 'listings',
            service_category: 'CAR_RENTAL',
            partner_id: l.partner_id || l.owner_id,
            subscription_status: l.subscription_status || 'UNSUBSCRIBED',
          }));
          const drivers = (Array.isArray(dData?.drivers) ? dData.drivers : []).map((d: any) => ({
            ...d,
            _serviceEndpoint: 'drivers',
            service_category: 'DRIVER',
            partner_id: d.partner_id || d.user_id,
            title: d.full_name || d.name || 'Driver Profile',
            category: 'DRIVER',
            owner_name: d.partner_name || d.full_name || d.name,
            owner_phone: d.partner_phone || d.driver_phone || d.phone,
            daily_rate_pkr: d.daily_12h_rate_pkr,
            subscription_status: d.subscription_status || 'UNSUBSCRIBED',
          }));
          const intercity = (Array.isArray(iData?.trips) ? iData.trips : []).map((t: any) => ({
            ...t,
            _serviceEndpoint: 'intercity',
            service_category: 'CITY_TO_CITY',
            partner_id: t.partner_id || t.provider_id,
            title: `${t.origin_city} → ${t.destination_city}`,
            category: 'CITY_TO_CITY',
            city: t.origin_city,
            owner_name: t.partner_name || t.operator_name || t.provider_name,
            owner_phone: t.partner_phone || t.phone || t.provider_phone,
            daily_rate_pkr: t.per_seat_fare_pkr,
            subscription_status: t.subscription_status || 'UNSUBSCRIBED',
          }));
          const shuttles = (Array.isArray(sData?.shuttles) ? sData.shuttles : []).map((s: any) => ({
            ...s,
            _serviceEndpoint: 'shuttles',
            service_category: 'PICK_AND_DROP',
            partner_id: s.partner_id || s.provider_id,
            title: s.route_name || 'Pick & Drop Route',
            category: 'PICK_AND_DROP',
            owner_name: s.partner_name || s.operator || s.operator_name,
            owner_phone: s.partner_phone || s.operator_phone || s.phone,
            daily_rate_pkr: s.monthly_fare_pkr,
            subscription_status: s.subscription_status || 'UNSUBSCRIBED',
          }));
          const movers = (Array.isArray(mData?.movers) ? mData.movers : []).map((m: any) => ({
            ...m,
            _serviceEndpoint: 'movers',
            service_category: 'SHIFTING',
            partner_id: m.partner_id || m.provider_id,
            title: m.company_name || 'Mover Fleet',
            category: 'SHIFTING',
            owner_name: m.partner_name || m.company_name,
            owner_phone: m.partner_phone || m.phone || m.owner_phone,
            daily_rate_pkr: m.base_rate_pkr,
            subscription_status: m.subscription_status || 'UNSUBSCRIBED',
          }));
          const combined = [...vehicles, ...drivers, ...intercity, ...shuttles, ...movers];
          const pendingOnly = combined.filter(
            (l: any) => (l.moderation_status || l.approval_status || l.status) === 'PENDING_APPROVAL'
          );
          const nextIds = new Set<string>(pendingOnly.map((l: any) => String(l.id)));
          if (seenAgentListingIdsRef.current !== null) {
            const newlyArrived = pendingOnly.filter((l: any) => !seenAgentListingIdsRef.current!.has(String(l.id)));
            if (newlyArrived.length > 0) {
              playAgentAlertChime();
              if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                new Notification('New Listing Request 🔔', {
                  body: `${newlyArrived[0].owner_name || 'Partner'} posted "${newlyArrived[0].title || 'Listing'}" for approval.`,
                });
              }
            }
          }
          seenAgentListingIdsRef.current = nextIds;
          setDbPendingListings(pendingOnly);
        })
        .catch(() => {});

      fetch(`/api/admin/concierge?mode=all_listings&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const all = Array.isArray(data?.listings) ? data.listings : [];
          const endpointMap: Record<string, string> = {
            CAR_RENTAL: 'listings',
            DRIVER: 'drivers',
            CITY_TO_CITY: 'intercity',
            PICK_AND_DROP: 'shuttles',
            SHIFTING: 'movers',
          };
          const normalized = all.map((item: any) => ({
            ...item,
            _serviceEndpoint: endpointMap[item.service_category] || 'listings',
            category: item.service_category || item.sub_type || 'CAR_RENTAL',
            owner_name: item.partner_name || item.partner_contact_name,
            owner_phone: item.partner_phone,
            daily_rate_pkr: item.rate_pkr,
          }));
          setDbAllMarketplaceListings(normalized);
          setDbRejectedListings(normalized.filter((x: any) => x.moderation_status === 'REJECTED'));
          setDbApprovedListings(normalized.filter((x: any) => x.moderation_status === 'APPROVED'));
        })
        .catch(() => {});
    };

    pollAgentQueues();
    const timer = setInterval(pollAgentQueues, 5000);
    window.addEventListener('focus', pollAgentQueues);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', pollAgentQueues);
    };
  }, []);

  // Rejection Notice Modal State
  const [rejectingItem, setRejectingItem] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState('Photos blurry or missing clear view of Excise Registration Smart Card.');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // =========================================================================
  // MANUAL LISTER REGISTRATION FORM (AGENT DESK)
  // =========================================================================
  const [manualListerForm, setManualListerForm] = useState({
    businessName: '',
    ownerName: '',
    ownerCnic: '',
    phone: '+92 300 ',
    city: 'Lahore',
    category: 'CAR_RENTAL',
    selectedPlanId: '',
    selectedPlan: '',
    quota: 10,
    officialTariff: 0,
    collectedFee: 0,
    paymentMethod: 'JAZZCASH_TILL',
    trnRef: '',
    paymentSlipUrl: '',
    paymentSlipName: '',
  });

  const walkinFilteredPlans = useMemo(() => {
    const cat = manualListerForm.category;
    const expectedRole = cat === 'DRIVER' ? 'DRIVER' : cat === 'CAR_RENTAL' ? 'LISTER' : 'PROVIDER';
    const matching = dbSubscriptionPlans.filter((p: any) => {
      if (p.is_active === false) return false;
      const pCat = String(p.service_category || '').toUpperCase();
      const pRole = String(p.target_role || '').toUpperCase();
      if (pCat && pCat === cat) return true;
      if (cat === 'COMMERCIAL_CARGO' && (pCat === 'MOVERS' || pCat === 'SHIFTING')) return true;
      if (!pCat && pRole === expectedRole) return true;
      return pRole === expectedRole;
    });
    return matching.length > 0 ? matching : dbSubscriptionPlans.filter((p: any) => p.is_active !== false);
  }, [dbSubscriptionPlans, manualListerForm.category]);

  useEffect(() => {
    if (walkinFilteredPlans.length === 0) return;
    const alreadyValid = walkinFilteredPlans.some(
      (p: any) => String(p.id) === String(manualListerForm.selectedPlanId)
    );
    if (!alreadyValid) {
      const first = walkinFilteredPlans[0];
      const tariff = Number(first.price_pkr ?? 0);
      setManualListerForm((prev) => ({
        ...prev,
        selectedPlanId: String(first.id),
        selectedPlan: String(first.plan_name || 'Partner Plan'),
        quota: Number(first.max_listings_quota || 10),
        officialTariff: tariff,
        collectedFee: tariff,
      }));
    }
  }, [walkinFilteredPlans, manualListerForm.selectedPlanId]);

  const handlePlanChange = (planId: string) => {
    const found = walkinFilteredPlans.find((p: any) => String(p.id) === String(planId)) ||
      dbSubscriptionPlans.find((p: any) => String(p.id) === String(planId));
    if (!found) return;
    const tariff = Number(found.price_pkr ?? 0);
    setManualListerForm((prev) => ({
      ...prev,
      selectedPlanId: String(found.id),
      selectedPlan: String(found.plan_name || 'Partner Plan'),
      quota: Number(found.max_listings_quota || 10),
      officialTariff: tariff,
      collectedFee: tariff,
    }));
  };

  const handleWalkinSlipFileUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingWalkinSlip(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'safarpk/documents');
      fd.append('documentType', 'PAYMENT_SLIP');
      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || (!data?.secureUrl && !data?.url)) {
        alert(data?.error || 'Could not upload payment receipt slip.');
        setUploadingWalkinSlip(false);
        return;
      }
      setManualListerForm((prev) => ({
        ...prev,
        paymentSlipUrl: String(data.secureUrl || data.url),
        paymentSlipName: file.name,
      }));
    } catch {
      alert('Network error while uploading payment slip.');
    }
    setUploadingWalkinSlip(false);
  };

  const handleManualListerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualListerForm.businessName || !manualListerForm.ownerCnic || !manualListerForm.trnRef) {
      alert('Please fill all required fields and enter the Payment Transaction Reference.');
      return;
    }
    if (!manualListerForm.selectedPlanId) {
      alert('Please select a valid Neon DB subscription package.');
      return;
    }
    if (Number(manualListerForm.collectedFee) > 0 && !manualListerForm.paymentSlipUrl) {
      alert('Please upload the authentic payment receipt slip before onboarding.');
      return;
    }

    try {
      const roleForApi =
        manualListerForm.category === 'DRIVER'
          ? 'DRIVER'
          : manualListerForm.category === 'CAR_RENTAL'
          ? 'LISTER'
          : 'PROVIDER';
      const subtypeForApi =
        roleForApi === 'PROVIDER'
          ? manualListerForm.category === 'PICK_AND_DROP'
            ? 'PICK_AND_DROP'
            : manualListerForm.category === 'CITY_TO_CITY'
            ? 'CITY_TO_CITY'
            : 'COMMERCIAL_CARGO'
          : undefined;
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: manualListerForm.ownerName || manualListerForm.businessName,
          businessName: manualListerForm.businessName,
          phone: manualListerForm.phone,
          password: 'GoRido@2026',
          city: manualListerForm.city,
          role: roleForApi,
          ...(subtypeForApi ? { providerSubtype: subtypeForApi } : {}),
          planId: manualListerForm.selectedPlanId,
          planName: manualListerForm.selectedPlan,
          quota: manualListerForm.quota,
          amountPaid: manualListerForm.collectedFee,
          paymentMode: manualListerForm.paymentMethod,
          paymentRef: manualListerForm.trnRef,
          paymentSlipUrl: manualListerForm.paymentSlipUrl || undefined,
          notes: `Onboarded by Agent ${agentName} (CNIC: ${manualListerForm.ownerCnic})`,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        alert(data?.error || 'Could not onboard lister in Neon DB.');
        return;
      }
      await loadAgentDbUsersAndLeads();
      window.dispatchEvent(new Event('safarpk_ledger_updated'));
      setActionNotice(`✅ Lister Profile "${manualListerForm.businessName}" saved to Neon DB with active package! (Default Password: GoRido@2026)`);
      const firstPlan = walkinFilteredPlans[0];
      const defaultTariff = Number(firstPlan?.price_pkr ?? 0);
      setManualListerForm({
        businessName: '',
        ownerName: '',
        ownerCnic: '',
        phone: '+92 300 ',
        city: 'Lahore',
        category: 'CAR_RENTAL',
        selectedPlanId: firstPlan ? String(firstPlan.id) : '',
        selectedPlan: firstPlan ? String(firstPlan.plan_name || '') : '',
        quota: Number(firstPlan?.max_listings_quota || 10),
        officialTariff: defaultTariff,
        collectedFee: defaultTariff,
        paymentMethod: 'JAZZCASH_TILL',
        trnRef: '',
        paymentSlipUrl: '',
        paymentSlipName: '',
      });
      setTimeout(() => setActionNotice(null), 4500);
    } catch {
      alert('Network error while onboarding lister.');
    }
  };

  const handleApproveDbListing = async (id: string, title?: string, serviceEndpoint?: string) => {
    try {
      const targetItem =
        dbPendingListings.find((x) => String(x.id) === String(id)) ||
        dbRejectedListings.find((x) => String(x.id) === String(id));
      const ep = serviceEndpoint || targetItem?._serviceEndpoint || 'listings';
      const url = ep === 'listings' ? `/api/listings/${encodeURIComponent(id)}` : `/api/${ep}`;
      const payload =
        ep === 'listings'
          ? {
              moderationStatus: 'APPROVED',
              approvalStatus: 'APPROVED',
              status: 'LIVE',
            }
          : {
              id,
              moderationStatus: 'APPROVED',
              isPaused: false,
              ...(ep === 'shuttles' ? { isActive: true } : {}),
            };
      const res = await fetch(url, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setDbPendingListings((prev) => prev.filter((l) => l.id !== id));
        setDbRejectedListings((prev) => prev.filter((l) => l.id !== id));
        setActionNotice(`✅ Listing "${title || id}" APPROVED & Published LIVE on GoRido.`);
        setTimeout(() => setActionNotice(null), 4000);
      } else {
        const err = await res.json().catch(() => null);
        setActionNotice(`⚠️ ${err?.error || 'Could not approve listing.'}`);
        setTimeout(() => setActionNotice(null), 4000);
      }
    } catch {}
  };

  const handleRejectListing = async () => {
    if (!rejectingItem) return;
    const reasonText = (rejectionReason || '').trim() || 'Did not meet listing requirements.';
    if (rejectingItem.isDbListing) {
      try {
        const ep = rejectingItem._serviceEndpoint || 'listings';
        const url = ep === 'listings' ? `/api/listings/${encodeURIComponent(rejectingItem.id)}` : `/api/${ep}`;
        const payload =
          ep === 'listings'
            ? {
                moderationStatus: 'REJECTED',
                approvalStatus: 'REJECTED',
                status: 'REJECTED',
                moderationNote: reasonText,
                pauseReason: reasonText,
              }
            : {
                id: rejectingItem.id,
                moderationStatus: 'REJECTED',
                isPaused: true,
                ...(ep === 'shuttles' ? { isActive: false } : {}),
                moderationNote: reasonText,
              };
        const res = await fetch(url, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          setDbPendingListings((prev) => prev.filter((l) => l.id !== rejectingItem.id));
        }
      } catch {}
    }

    const phone = rejectingItem.listerPhone?.replace(/[^0-9]/g, '');
    if (phone) {
      const waText = `As-salamu alaykum ${rejectingItem.listerName || 'Partner'}! Regarding your vehicle listing (${rejectingItem.listingRef} - ${rejectingItem.vehicleTitle}) on GoRido:\n\nOur compliance officer noted: "${reasonText}".\n\nPlease login to your Lister Dashboard to review and re-submit.`;
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(waText)}`, '_blank');
    }

    setActionNotice(`❌ Vehicle Listing ${rejectingItem.listingRef} rejected & cancelled. Reason: "${reasonText}"`);
    setRejectingItem(null);
    setTimeout(() => setActionNotice(null), 4000);
  };

  const handleApprovePayment = async (id: string, ref: string, tidOverride?: string): Promise<boolean> => {
    const candidateTid = (tidOverride ?? agentTidInputs[id] ?? '').trim().toUpperCase();
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          action: 'APPROVE',
          ...(candidateTid && !isPendingTransactionRef(candidateTid) ? { paymentReference: candidateTid } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setDbPendingSubs((prev) => prev.filter((s) => String(s.id) !== String(id)));
        window.dispatchEvent(new Event('safarpk_ledger_updated'));
        const finalRefLabel = candidateTid || formatTransactionRefDisplay(ref);
        setActionNotice(`✅ Subscription Payment (${finalRefLabel}) verified & approved in Neon DB!`);
        setTimeout(() => setActionNotice(null), 4000);
        return true;
      } else {
        setActionNotice(`⚠️ ${data?.error || 'Could not approve subscription payment.'}`);
        setTimeout(() => setActionNotice(null), 5000);
        throw new Error(data?.error || 'Could not approve subscription payment.');
      }
    } catch (err: any) {
      throw err;
    }
  };

  const handleSaveAgentTidOnly = async (id: string, tidValue: string) => {
    const clean = tidValue.trim().toUpperCase();
    if (clean.length < 4) {
      setActionNotice('⚠️ Please enter a valid Transaction ID (minimum 4 characters).');
      setTimeout(() => setActionNotice(null), 3500);
      return;
    }
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'UPDATE_TID', paymentReference: clean }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        window.dispatchEvent(new Event('safarpk_ledger_updated'));
        setActionNotice(`✅ Transaction ID "${clean}" recorded in Neon DB!`);
      } else {
        setActionNotice(`⚠️ ${data?.error || 'Failed to save Transaction ID.'}`);
      }
      setTimeout(() => setActionNotice(null), 4000);
    } catch {}
  };

  const handleRejectPayment = async (id: string, ref: string, reasonOverride?: string) => {
    const reason =
      reasonOverride ||
      prompt('Enter rejection reason for this payment:', 'Bank credit not received / blurry invalid slip');
    if (!reason) return;
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'REJECT', rejectionReason: reason }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setDbPendingSubs((prev) => prev.filter((s) => String(s.id) !== String(id)));
        window.dispatchEvent(new Event('safarpk_ledger_updated'));
        setActionNotice(`❌ Subscription Payment ${ref} rejected in Neon DB. Reason: ${reason}`);
      } else {
        setActionNotice(`⚠️ ${data?.error || 'Could not reject subscription payment.'}`);
      }
      setTimeout(() => setActionNotice(null), 4000);
    } catch {}
  };

  const handleUpdateLeadStatus = async (leadId: string, newStatus: MarketplaceLead['status']) => {
    const apiStatus = newStatus === 'LOST' ? 'CLOSED' : newStatus;
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: leadId, status: apiStatus }),
      });
      if (res.ok) {
        await loadAgentDbUsersAndLeads();
        setActionNotice(`✅ Lead status changed to "${newStatus}" in Neon DB.`);
        setTimeout(() => setActionNotice(null), 3000);
      }
    } catch {}
  };

  const handleAddLeadNote = async (leadId: string) => {
    const note = leadNoteInputs[leadId]?.trim();
    if (!note) return;
    const lead = marketplaceLeads.find((l) => l.id === leadId);
    const existing = lead?.notes ? `${lead.notes}\n` : '';
    const updatedNotes = `${existing}[${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${currentAgent.name}]: ${note}`;
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: leadId, notes: updatedNotes }),
      });
      if (res.ok) {
        await loadAgentDbUsersAndLeads();
        setLeadNoteInputs({ ...leadNoteInputs, [leadId]: '' });
        setActionNotice(`📝 Progress note saved to Neon DB.`);
        setTimeout(() => setActionNotice(null), 3000);
      }
    } catch {}
  };

  const handleAddUserActivityNote = async (userId: string) => {
    const note = userNoteInputs[userId]?.trim();
    if (!note) return;
    const stamped = `[${new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} - ${currentAgent.name}]: ${note}`;
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, staffNote: stamped }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setActionNotice(`⚠️ ${data?.error || 'Could not save CRM note in Neon DB.'}`);
        setTimeout(() => setActionNotice(null), 4000);
        return;
      }
      await loadAgentDbUsersAndLeads();
      setUserNoteInputs({ ...userNoteInputs, [userId]: '' });
      setActionNotice('📝 Account CRM note saved to Neon DB.');
      setTimeout(() => setActionNotice(null), 3000);
    } catch {
      setActionNotice('⚠️ Network error while saving CRM note.');
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  if (!isAuthLoaded) {
    return <DashboardPageSkeleton darkHeader />;
  }

  if (isAuthLoaded && !currentUser) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="w-12 h-12 rounded-2xl bg-gr-fill text-white flex items-center justify-center font-black text-2xl mx-auto shadow-lg">
            R
          </div>
          <h2 className="mt-4 text-2xl font-heading font-black text-white">
            GoRido Agent & Staff Desk
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Dedicated administrative portal for verified compliance, operations, and support officers
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
          <div className="bg-slate-950 border border-slate-800 py-8 px-6 sm:px-8 rounded-3xl shadow-2xl space-y-6">
            {/* Authenticated Staff Credentials Form */}
            <form suppressHydrationWarning
              onSubmit={(e) => {
                e.preventDefault();
                handleAgentLogin();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Agent Email, Username or Phone
                </label>
                <input suppressHydrationWarning
                  type="text"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Enter your staff email or username"
                  className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-300">
                    Access Key / Password
                  </label>
                  <Link
                    href={
                      authEmail.trim()
                        ? `/forgot-password?id=${encodeURIComponent(authEmail.trim())}`
                        : '/forgot-password'
                    }
                    className="text-[11px] font-bold text-emerald-400 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <input suppressHydrationWarning
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs outline-none focus:border-emerald-500"
                />
              </div>

              {authError && (
                <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-800 text-rose-300 text-xs font-semibold">
                  ⚠️ {authError}
                </div>
              )}

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-gr-fill hover:bg-gr-fill-hover text-white font-heading font-extrabold text-xs transition shadow cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Authenticate & Access Workspace</span>
              </button>
            </form>

            <div className="text-center pt-2">
              <Link href="/" className="text-xs text-slate-400 hover:text-white transition">
                ← Return to Public Marketplace
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const myAssignedUsersCount = registeredUsers.filter((u) => u.assignedAgentId === currentAgent.id).length;
  const myAssignedLeadsCount = marketplaceLeads.filter((l) => l.assignedAgentId === currentAgent.id).length;
  const unsubscribedPartnersCount = registeredUsers.filter(
    (u) =>
      u.role !== 'CUSTOMER' &&
      u.role !== 'AGENT' &&
      u.role !== 'SUPER_ADMIN' &&
      (u.subscription?.status === 'UNSUBSCRIBED' || !u.subscription?.status)
  ).length;
  const pendingDriverDocsCount = registeredUsers.filter(
    (u) => u.role === 'DRIVER' && u.kycStatus !== 'VERIFIED'
  ).length;
  const openStaffTicketsCount = dbCustomerTickets.filter(
    (t: any) => t.status !== 'RESOLVED' && t.status !== 'CLOSED' && t.customer_status !== 'RESOLVED'
  ).length;

  const staffSections: WorkNavSection[] = staffAccess.isWebsiteOnly
    ? [
        {
          title: 'Website CMS',
          items: [{ id: 'website_management', label: 'Website Management', icon: Globe }],
        },
        {
          items: [{ id: 'profile', label: 'My Account', icon: ShieldCheck }],
        },
      ]
    : [
        ...(staffAccess.hasAnyWebsiteAccess
          ? [
              {
                title: 'Website CMS',
                items: [{ id: 'website_management', label: 'Website Management', icon: Globe }],
              },
            ]
          : []),
        {
          items: [
            ...(staffAccess.canViewOpsSection('leads') || !currentUser?.uiPermissions
              ? [
                  {
                    id: 'assigned_leads',
                    label: 'Leads',
                    icon: Target,
                    badgeCount: myAssignedLeadsCount + myAssignedUsersCount || undefined,
                  },
                  {
                    id: 'event_requests',
                    label: 'Event Bookings',
                    icon: Calendar,
                    badgeCount: assignedEventCount || undefined,
                  },
                ]
              : []),
            ...(hasPerm('customer.view') || hasPerm('booking.view')
              ? [{ id: 'lookup', label: 'Lookup', icon: Search }]
              : []),
            ...(hasPerm('complaint.view')
              ? [
                  {
                    id: 'complaints',
                    label: 'Complaints',
                    icon: AlertCircle,
                    badgeCount: openStaffTicketsCount > 0 ? openStaffTicketsCount : undefined,
                  },
                ]
              : []),
            { id: 'inbox_link', label: 'Inbox', icon: MessageCircle, href: '/inbox' },
          ],
        },
        {
          title: 'Checking',
          items: [
            ...(hasPerm('listing.view') || hasPerm('listing.approve')
              ? [
                  {
                    id: 'listings',
                    label: 'Approve ads',
                    icon: Car,
                    badgeCount: dbPendingListings.length || undefined,
                  },
                ]
              : []),
            ...(hasPerm('payment.view') || hasPerm('payment.approve')
              ? [
                  {
                    id: 'payments',
                    label: 'Check payments',
                    icon: CreditCard,
                    badgeCount: pendingPayments.length || undefined,
                  },
                ]
              : []),
            ...(hasPerm('driver.view') || hasPerm('driver.verify_docs')
              ? [
                  {
                    id: 'drivers',
                    label: 'Driver licences',
                    icon: User,
                    badgeCount: pendingDriverDocsCount > 0 ? pendingDriverDocsCount : undefined,
                  },
                ]
              : []),
          ],
        },
        {
          title: 'Partners',
          items: [
            ...(hasPerm('listing.create')
              ? [{ id: 'manual_lister', label: 'Register a partner', icon: PlusCircle }]
              : []),
            ...(subscriptionFollowupEnabled && (staffAccess.canViewOpsSection('leads') || !currentUser?.uiPermissions)
              ? [
                  {
                    id: 'subscription_leads',
                    label: 'Renewal follow-ups',
                    icon: PhoneCall,
                    badgeCount: unsubscribedPartnersCount || undefined,
                  },
                ]
              : []),
            ...(hasPerm('platform.featured') || hasPerm('listing.create') || hasPerm('listing.edit')
              ? [{ id: 'featured_ads', label: 'Featured ads', icon: Sparkles }]
              : []),
            ...(hasPerm('partner.intelligence') || hasPerm('reports.view_dashboard')
              ? [{ id: 'partner_intel', label: 'Partner sales logs', icon: BookOpen }]
              : []),
            ...(hasPerm('reports.view_dashboard')
              ? [{ id: 'analytics', label: 'Views and clicks', icon: BarChart2 }]
              : []),
          ],
        },
        {
          items: [{ id: 'profile', label: 'Settings', icon: ShieldCheck }],
        },
      ].filter((sec) => sec.items.length > 0);

  const staffMobileTabs: MobileTabSpec[] = staffAccess.isWebsiteOnly
    ? [
        { id: 'website_management', label: 'Website', icon: Globe },
        { id: 'profile', label: 'Account', icon: ShieldCheck },
      ]
    : [
        ...(staffAccess.hasAnyWebsiteAccess
          ? [{ id: 'website_management', label: 'Website', icon: Globe }]
          : [
              {
                id: 'assigned_leads',
                label: 'Leads',
                icon: Target,
                badgeCount: myAssignedLeadsCount + myAssignedUsersCount || undefined,
              },
            ]),
        hasPerm('customer.view') || hasPerm('booking.view')
          ? { id: 'lookup', label: 'Lookup', icon: Search }
          : { id: 'listings', label: 'Approve', icon: Car, badgeCount: dbPendingListings.length || undefined },
        hasPerm('complaint.view')
          ? {
              id: 'complaints',
              label: 'Complaints',
              icon: AlertCircle,
              badgeCount: openStaffTicketsCount > 0 ? openStaffTicketsCount : undefined,
            }
          : { id: 'payments', label: 'Payments', icon: CreditCard, badgeCount: pendingPayments.length || undefined },
        { id: 'inbox_link', label: 'Inbox', icon: MessageCircle, href: '/inbox' },
        { id: 'more_hub', label: 'More', icon: ShieldCheck, isMoreHub: true },
      ];

  const agentTabTitles: Record<string, { title: string; subtitle?: string }> = {
    website_management: {
      title: 'Website Management',
      subtitle: 'Manage Website Branding, Header, Footer, Socials, Payment Icons, Announcements, Coupons & Pages',
    },
    assigned_leads: { title: 'Leads', subtitle: `${currentAgent.desk || 'Operations Desk'} · Assigned leads & partner onboarding` },
    event_requests: {
      title: 'Assigned Event & Custom Bookings',
      subtitle: 'Wedding, Airport Pickup, Family Event & Custom requests assigned by Super Admin with customer Date & Time',
    },
    lookup: { title: 'Lookup', subtitle: 'Search any user, phone, CNIC, booking ref or vehicle plate' },
    complaints: { title: 'Complaints', subtitle: 'Support tickets, fraud reports & direct call details' },
    listings: { title: 'Approve ads', subtitle: 'Inspect photos, documents & partner subscription before live approval' },
    payments: { title: 'Check payments', subtitle: 'Verify bank/wallet slips & check duplicate Transaction IDs' },
    drivers: { title: 'Driver licences', subtitle: 'Audit commercial driving licences & CNIC papers' },
    manual_lister: { title: 'Register a partner', subtitle: 'Walk-in partner onboarding & package assignment' },
    subscription_leads: { title: 'Renewal follow-ups', subtitle: 'Expiring passes & unsubscribed partner outreach' },
    featured_ads: { title: 'Featured ads', subtitle: 'Concierge partner listings & featured slots' },
    partner_intel: { title: 'Partner sales logs', subtitle: 'Partner coaching & direct rental logs' },
    analytics: { title: 'Views and clicks', subtitle: 'Platform impressions & conversion metrics' },
    profile: { title: 'Settings', subtitle: `Officer ${currentAgent.name} · ID ${agentStaffId}` },
  };
  const agentMeta = agentTabTitles[activeTab] || agentTabTitles.assigned_leads;

  return (
    <>
      <RidoWorkShell
        dataRole="staff"
        activeUser={currentUser}
        actorTitle={currentAgent.name || 'Staff Officer'}
        actorRoleLabel={`${currentAgent.desk || 'Staff Desk'} · ${agentStaffId}`}
        pageTitle={agentMeta.title}
        pageSubtitle={agentMeta.subtitle}
        showMobileHero={activeTab === 'assigned_leads'}
        mobileHeroHeadline={
          dbPendingSubs.length + dbPendingListings.length > 0
            ? `${dbPendingSubs.length + dbPendingListings.length} items waiting`
            : `${myAssignedLeadsCount + myAssignedUsersCount} assigned leads`
        }
        primaryAction={
          hasPerm('listing.create') ? (
            <button
              type="button"
              onClick={() => setActiveTab('manual_lister')}
              className="h-[44px] px-4 rounded-[15px] bg-[var(--g)] hover:bg-[var(--a2)] text-white font-heading font-bold text-xs inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>+ Register partner</span>
            </button>
          ) : undefined
        }
        topBanner={
          <div className="hidden">
            <MobilePullToRefresh />
            <OfflineStatusBanner />
          </div>
        }
        sections={staffSections}
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as any)}
        mobileTabs={staffMobileTabs}
      >
        <div className="space-y-6">
          <DashboardTabScrollAnchor activeTab={activeTab} />
          {!staffAccess.isWebsiteOnly && (dbPendingSubs.length > 0 || dbPendingListings.length > 0) && (
            <section className="rounded-[24px] border-2 border-amber-300 bg-amber-50/95 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-[#D92D20] text-white animate-pulse">
                  PRIORITY
                </span>
                <div className="text-xs sm:text-sm font-extrabold text-[#101828]">
                  Pending Actions: {dbPendingSubs.length} Subscription(s) · {dbPendingListings.length} Listing(s)
                </div>
              </div>
              <div className="flex items-center gap-2">
                {dbPendingSubs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="px-3.5 py-1.5 rounded-[12px] bg-[var(--g)] hover:bg-[var(--a2)] text-white text-xs font-bold cursor-pointer"
                  >
                    Check payments ({dbPendingSubs.length})
                  </button>
                )}
                {dbPendingListings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('listings')}
                    className="px-3.5 py-1.5 rounded-[12px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Approve ads ({dbPendingListings.length})
                  </button>
                )}
              </div>
            </section>
          )}
          {actionNotice && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-[20px] text-emerald-900 text-xs font-bold flex items-center justify-between">
              <span>{actionNotice}</span>
              <button onClick={() => setActionNotice(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">✕</button>
            </div>
          )}

          {/* TAB 0: ASSIGNED LEADS & USER ACCOUNTS (SUPER ADMIN DELEGATED) */}
          {activeTab === 'assigned_leads' && (
            <div className="space-y-6">
              {/* Desk Identity & Real-time Metrics Banner */}
              <div className="bg-slate-900 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-3xl p-6 text-white shadow-xl border border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-2xl">
                      🎯
                    </div>
                    <div>
                      <h2 className="font-black text-lg sm:text-xl tracking-tight">
                        {currentAgent.name} · Operational Desk
                      </h2>
                      <p className="text-xs text-blue-200">
                        {currentAgent.role} · {currentAgent.branch} · Staff ID: <span className="font-mono font-bold text-amber-300">{currentAgent.staffId}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 font-bold text-xs">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      Live Desk Active
                    </span>
                  </div>
                </div>

                {/* 4 Performance KPI Cards */}
                {(() => {
                  const myUsers = registeredUsers.filter((u) => u.assignedAgentId === currentAgent.id);
                  const myLeads = marketplaceLeads.filter((l) => l.assignedAgentId === currentAgent.id);
                  const convertedCount = myLeads.filter((l) => l.status === 'CONVERTED').length;
                  const convRate = myLeads.length > 0 ? Math.round((convertedCount / myLeads.length) * 100) : 0;
                  const totalDeskViews = myUsers.reduce((sum, u) => sum + (u.metrics?.viewCount || 0), 0);
                  const totalDeskClicks = myUsers.reduce((sum, u) => sum + (u.metrics?.clickCount || 0), 0);

                  return (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 backdrop-blur-sm">
                        <span className="text-[11px] text-blue-200 font-medium block">Assigned Accounts</span>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-2xl font-black text-white">{myUsers.length}</span>
                          <span className="text-[10px] text-blue-300">Listers & Drivers</span>
                        </div>
                      </div>

                      <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 backdrop-blur-sm">
                        <span className="text-[11px] text-amber-200 font-medium block">Delegated Leads</span>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-2xl font-black text-amber-300">{myLeads.length}</span>
                          <span className="text-[10px] text-amber-200/80">Inquiries</span>
                        </div>
                      </div>

                      <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 backdrop-blur-sm">
                        <span className="text-[11px] text-emerald-200 font-medium block">Conversion Success</span>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-2xl font-black text-emerald-300">{convRate}%</span>
                          <span className="text-[10px] text-emerald-200/80">{convertedCount} Converted</span>
                        </div>
                      </div>

                      <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 backdrop-blur-sm">
                        <span className="text-[11px] text-sky-200 font-medium block">Desk Traffic Handled</span>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-2xl font-black text-sky-300">{totalDeskClicks}</span>
                          <span className="text-[10px] text-sky-200/80">{totalDeskViews} Views</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* SECTION A: DELEGATED LEADS QUEUE */}
              {(() => {
                const myUsers = registeredUsers.filter((u) => u.assignedAgentId === currentAgent.id);
                const scopeLeads = leadScopeFilter === 'MY_DESK'
                  ? marketplaceLeads.filter((l) => l.assignedAgentId === currentAgent.id)
                  : marketplaceLeads;
                const filteredLeads = leadStatusFilter === 'ALL'
                  ? scopeLeads
                  : scopeLeads.filter((l) => l.status === leadStatusFilter);

                return (
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                          <Target className="w-5 h-5 text-blue-600" />
                          <span>Direct Customer Leads & Inquiries ({filteredLeads.length})</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Follow up with callers, WhatsApp inquiries, and booking requests assigned to your desk.
                        </p>
                      </div>

                      {/* Scope Toggle: My Desk vs All */}
                      <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setLeadScopeFilter('MY_DESK')}
                          className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                            leadScopeFilter === 'MY_DESK' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                          }`}
                        >
                          My Desk ({marketplaceLeads.filter((l) => l.assignedAgentId === currentAgent.id).length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setLeadScopeFilter('ALL_MARKETPLACE')}
                          className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                            leadScopeFilter === 'ALL_MARKETPLACE' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                          }`}
                        >
                          All Inquiries ({marketplaceLeads.length})
                        </button>
                      </div>
                    </div>

                    {/* Status Filter Pills */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {(['ALL', 'NEW', 'CONTACTED', 'CONVERTED', 'LOST'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setLeadStatusFilter(st)}
                          className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                            leadStatusFilter === st
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {st === 'ALL' ? 'All Leads' : st}
                        </button>
                      ))}
                    </div>

                    {/* Leads List */}
                    {filteredLeads.length === 0 ? (
                      <div className="py-12 text-center text-slate-400 text-xs">
                        No leads found in this filter category. New incoming inquiries from WhatsApp and Direct Bookings will automatically appear here.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredLeads.map((lead) => {
                          const leadListingTitle = (lead as any).listing_title || lead.targetTitle || 'Listing Inquiry';
                          const leadCustomerPhone = (lead as any).customer_phone || lead.customerPhone || '';
                          const cleanPhone = leadCustomerPhone.replace(/[^0-9]/g, '') || '';
                          const waLink = `https://wa.me/${cleanPhone}?text=Hello%20${encodeURIComponent(
                            lead.customerName || 'Customer'
                          )},%20this%20is%20${encodeURIComponent(
                            currentAgent.name
                          )}%20from%20Rido%20Support.%20I%20am%20following%20up%20on%20your%20inquiry%20for%20${encodeURIComponent(
                            leadListingTitle
                          )}.`;

                          return (
                            <div
                              key={lead.id}
                              className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-blue-300 transition space-y-3"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-slate-500">{lead.leadRef || lead.id}</span>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                                      lead.leadType === 'WHATSAPP'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : lead.leadType === 'DIRECT_CALL'
                                        ? 'bg-blue-100 text-blue-800'
                                        : 'bg-purple-100 text-purple-800'
                                    }`}
                                  >
                                    {lead.leadType === 'WHATSAPP' ? '💬 WhatsApp Click' : lead.leadType === 'DIRECT_CALL' ? '📞 Direct Call' : '📋 Booking Form'}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                      lead.status === 'NEW'
                                        ? 'bg-amber-100 text-amber-800 animate-pulse'
                                        : lead.status === 'CONTACTED'
                                        ? 'bg-blue-100 text-blue-800'
                                        : lead.status === 'CONVERTED'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    ● {lead.status}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <label className="text-[11px] font-bold text-slate-500">Update Status:</label>
                                  <select suppressHydrationWarning
                                    value={lead.status}
                                    onChange={(e) => handleUpdateLeadStatus(lead.id, e.target.value as any)}
                                    className="bg-white border border-slate-300 text-slate-800 text-xs font-bold px-2 py-1 rounded-xl shadow-xs focus:outline-none focus:border-blue-500 cursor-pointer"
                                  >
                                    <option value="NEW">NEW</option>
                                    <option value="CONTACTED">CONTACTED</option>
                                    <option value="CONVERTED">CONVERTED</option>
                                    <option value="LOST">LOST</option>
                                  </select>
                                </div>
                              </div>

                              {/* Customer & Target Details */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white p-3 rounded-xl border border-slate-100">
                                <div>
                                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Customer</span>
                                  <strong className="text-slate-900 text-sm">{lead.customerName || 'Anonymous Visitor'}</strong>
                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="font-mono font-bold text-slate-700">{leadCustomerPhone || 'No phone'}</span>
                                    {cleanPhone && (
                                      <div className="flex items-center gap-1.5">
                                        <a
                                          href={waLink}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[10px] flex items-center gap-1"
                                        >
                                          <MessageCircle className="w-3 h-3" /> WhatsApp
                                        </a>
                                        <a
                                          href={`tel:${leadCustomerPhone}`}
                                          className="px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-[10px] flex items-center gap-1"
                                        >
                                          <PhoneCall className="w-3 h-3" /> Call
                                        </a>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div>
                                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Target Vehicle / Captain</span>
                                  <strong className="text-slate-900">{leadListingTitle}</strong>
                                  <div className="text-[11px] text-slate-600 mt-0.5">
                                    <span>Partner: {lead.targetOwnerName || lead.targetOwnerPhone || lead.listerPhone || 'GoRido Partner'}</span>
                                    {(lead.amount || lead.quotedAmount) ? (
                                      <span className="ml-2 font-mono font-bold text-emerald-700">
                                        Rs. {(lead.amount || lead.quotedAmount)?.toLocaleString()}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              </div>

                              {lead.customerMessage && (
                                <p className="text-xs text-slate-700 italic bg-amber-50/60 p-2.5 rounded-xl border border-amber-200/50">
                                  💬 "{lead.customerMessage}"
                                </p>
                              )}

                              {/* Progress Notes & Follow-up log */}
                              {lead.notes && (
                                <div className="text-[11px] bg-slate-100 p-2.5 rounded-xl text-slate-700 font-mono whitespace-pre-wrap">
                                  {lead.notes}
                                </div>
                              )}

                              {/* Add Note Bar */}
                              <div className="flex items-center gap-2 pt-1">
                                <input suppressHydrationWarning
                                  type="text"
                                  placeholder="Add follow-up note (e.g. called client, agreed on dates)..."
                                  value={leadNoteInputs[lead.id] || ''}
                                  onChange={(e) => setLeadNoteInputs({ ...leadNoteInputs, [lead.id]: e.target.value })}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleAddLeadNote(lead.id);
                                    }
                                  }}
                                  className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-500"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddLeadNote(lead.id)}
                                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1"
                                >
                                  <Send className="w-3 h-3" /> Save Note
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* SECTION B: ASSIGNED FLEET OWNERS & DRIVERS */}
              {(() => {
                const myUsers = registeredUsers.filter((u) => u.assignedAgentId === currentAgent.id);

                return (
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div>
                        <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                          <Users className="w-5 h-5 text-blue-600" />
                          <span>Assigned Fleet Owners & Drivers ({myUsers.length})</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          These registered listers, drivers, and providers have been delegated to your desk by Super Admin.
                        </p>
                      </div>
                    </div>

                    {myUsers.length === 0 ? (
                      <div className="py-12 text-center text-slate-400 text-xs">
                        No fleet owners or drivers currently assigned to this desk. Super Admin can assign users to {currentAgent.name} from the Admin Directory.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {myUsers.map((u) => (
                          <div
                            key={u.id}
                            className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-blue-300 transition space-y-3"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <span className="text-[10px] font-black uppercase text-blue-700 tracking-wider">
                                  {u.role} {u.providerSubtype ? `· ${u.providerSubtype}` : ''}
                                </span>
                                <h4 className="font-black text-sm text-slate-900">{u.name}</h4>
                                {u.businessName && (
                                  <p className="text-xs font-bold text-slate-600">{u.businessName}</p>
                                )}
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  u.subscription?.status === 'ACTIVE'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {u.subscription?.status || 'UNSUBSCRIBED'}
                              </span>
                            </div>

                            <div className="text-xs space-y-1 text-slate-600">
                              <div className="flex items-center justify-between">
                                <span>Phone: <strong className="font-mono text-slate-900">{u.phone}</strong></span>
                                <span>City: <strong className="text-slate-900">{u.city}</strong></span>
                              </div>
                              {u.email && (
                                <div>Email: <strong className="text-slate-800">{u.email}</strong></div>
                              )}
                            </div>

                            {/* Performance Metrics Strip */}
                            <div className="grid grid-cols-3 gap-2 bg-white p-2.5 rounded-xl border border-slate-100 text-center">
                              <div>
                                <span className="text-[10px] text-slate-400 block">Listing Views</span>
                                <strong className="text-xs text-slate-900 font-black">{u.metrics?.viewCount || 0}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-400 block">Total Leads</span>
                                <strong className="text-xs text-blue-700 font-black">{u.metrics?.leadsCount || 0}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-400 block">Direct Clicks</span>
                                <strong className="text-xs text-emerald-700 font-black">{u.metrics?.clickCount || 0}</strong>
                              </div>
                            </div>

                            {/* Recent CRM Notes (Neon DB) */}
                            {(u as any).staffNotes && (
                              <div className="text-[11px] bg-slate-100/70 p-2.5 rounded-xl text-slate-700 space-y-1">
                                <span className="text-[10px] font-bold text-slate-500 uppercase block">CRM Notes:</span>
                                <div className="text-[11px] text-slate-700 font-mono whitespace-pre-wrap">{(u as any).staffNotes}</div>
                              </div>
                            )}

                            {/* Add User Activity Note */}
                            <div className="flex items-center gap-1.5 pt-1">
                              <input suppressHydrationWarning
                                type="text"
                                placeholder="Log desk interaction (e.g. called for renewal)..."
                                value={userNoteInputs[u.id] || ''}
                                onChange={(e) => setUserNoteInputs({ ...userNoteInputs, [u.id]: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddUserActivityNote(u.id);
                                  }
                                }}
                                className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-500"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddUserActivityNote(u.id)}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                              >
                                Log
                              </button>
                              <a
                                href={`https://wa.me/${u.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(
                                  u.name
                                )},%20this%20is%20${encodeURIComponent(currentAgent.name)}%20from%20Rido%20Support.`}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition cursor-pointer"
                                title="Open WhatsApp"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB: SUBSCRIPTION FOLLOW-UP LEADS (UNSUBSCRIBED REGISTRATIONS) */}
          {activeTab === 'subscription_leads' && subscriptionFollowupEnabled && (
            <SubscriptionFollowUpDesk
              currentRole="AGENT"
              agentName={currentAgent.name}
            />
          )}

          {/* TAB 0B: ANALYTICS & INTELLIGENCE REPORT */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              {!hasAnalyticsPerm && (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl text-amber-900 text-xs font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    Notice: Export capability is currently restricted for staff profile {currentAgent.staffId}. You may view metrics below; contact Super Admin to unlock full CSV export.
                  </span>
                </div>
              )}
              <AnalyticsReportHub
                role="AGENT"
                viewerName={currentAgent.name}
                agentStaffId={currentAgent.staffId}
                allowExport={hasAnalyticsPerm}
                allowClaim={true}
                accentColor="#14213D"
              />
            </div>
          )}

          {/* TAB 1: LISTING APPROVALS & MODERATION */}
          {activeTab === 'listings' && (
            <div className="space-y-6">
              {/* SECTION A: PENDING VERIFICATION QUEUE */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      <span>Pending Vehicle Listings Queue ({dbPendingListings.length})</span>
                      {dbPendingListings.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                          {dbPendingListings.length} Live DB Request{dbPendingListings.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Verify Registration Book / Smart Card, Chassis number, Engine number, and Owner NADRA CNIC before approving.
                    </p>
                  </div>
                </div>

                {dbPendingListings.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    ✓ All pending listings have been reviewed and audited.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {dbPendingListings.map((l: any) => {
                      const hasValidSub =
                        l.subscription_status === 'ACTIVE' &&
                        (!l.subscription_expires_at || new Date(l.subscription_expires_at) > new Date());
                      const isRowHighlighted = highlightedAgentListingId === String(l.id);
                      return (
                        <div
                          key={l.id}
                          className={`p-4 rounded-2xl border-2 space-y-3 transition ${
                            isRowHighlighted
                              ? 'border-gr-text ring-4 ring-emerald-100 bg-emerald-50/40'
                              : 'border-amber-200 bg-amber-50/40'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              {Array.isArray(l.image_gallery) && l.image_gallery[0] && !String(l.image_gallery[0]).includes('images.unsplash.com') ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHighlightedAgentListingId(String(l.id));
                                    setInspectingAgentListing(l);
                                  }}
                                  className="w-24 h-16 overflow-hidden rounded-xl border border-slate-200 shrink-0 cursor-pointer"
                                >
                                  <img
                                    src={l.image_gallery[0]}
                                    alt={l.title || 'Vehicle'}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHighlightedAgentListingId(String(l.id));
                                    setInspectingAgentListing(l);
                                  }}
                                  className="w-24 h-16 rounded-xl bg-gr-soft border border-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Car className="w-6 h-6 text-gr-text" />
                                </button>
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  {isRowHighlighted && (
                                    <span className="px-2 py-0.5 rounded bg-gr-fill text-white text-[10px] font-black uppercase">
                                      ● Last Inspected
                                    </span>
                                  )}
                                  <span className="font-mono text-xs font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                                    {l.registration_number || 'LIVE DB'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHighlightedAgentListingId(String(l.id));
                                      setInspectingAgentListing(l);
                                    }}
                                    className="font-bold text-sm text-slate-900 hover:text-gr-text text-left cursor-pointer"
                                  >
                                    {l.title || 'Vehicle Listing'}
                                  </button>
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${hasValidSub ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                                    {hasValidSub ? 'Sub: ACTIVE' : `Sub: ${l.subscription_status || 'UNSUBSCRIBED'}`}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                  Partner: <strong>{l.owner_name || l.business_name || 'Partner'}</strong> ({l.owner_phone || 'N/A'}) · City: {l.city || 'Pakistan'}
                                </p>
                                <span className="text-xs font-black text-slate-900 mt-1 block">
                                  Daily Rent: PKR {formatPKR(Number(l.daily_rate_pkr || 0))}
                                </span>
                                {(l.owner_safety_warning || l.is_suspicious) && (
                                  <p className="text-[11px] font-bold text-rose-700 bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-300 mt-1.5">
                                    ⚠️ SAFETY WARNING: {l.owner_safety_warning || l.moderation_note || 'Partner flagged for prohibited word attempt — check post carefully before approving!'}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setHighlightedAgentListingId(String(l.id));
                                  setInspectingAgentListing(l);
                                }}
                                className="px-4 py-2 bg-gr-fill hover:bg-gr-fill-hover text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Inspect Details &amp; Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setHighlightedAgentListingId(String(l.id));
                                  setRejectionReason('');
                                  setRejectingItem({
                                    ...l,
                                    isDbListing: true,
                                    listingRef: l.registration_number || l.id.slice(0, 8),
                                    vehicleTitle: l.title || 'Vehicle Listing',
                                    listerName: l.owner_name || l.business_name || 'Partner',
                                    listerPhone: l.owner_phone || '',
                                  });
                                }}
                                className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject with Notice</span>
                              </button>
                            </div>
                          </div>

                          {expandedAgentListingId === String(l.id) && (
                            <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2 text-xs text-slate-700">
                              {Array.isArray(l.image_gallery) && l.image_gallery.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {l.image_gallery.map((imgUrl: string, idx: number) => (
                                    <img
                                      key={idx}
                                      src={imgUrl}
                                      alt={`${l.title || 'Vehicle'} ${idx + 1}`}
                                      className="w-24 h-16 object-cover rounded-lg border border-slate-200"
                                    />
                                  ))}
                                </div>
                              )}
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                                <div><span className="text-slate-400 block">Brand / Model / Year</span><strong>{l.brand || 'N/A'} {l.model || ''} ({l.model_year || 'N/A'})</strong></div>
                                <div><span className="text-slate-400 block">Reg #</span><strong className="font-mono">{l.registration_number || 'N/A'}</strong></div>
                                <div><span className="text-slate-400 block">Transmission / Fuel</span><strong>{l.transmission || 'N/A'} · {l.fuel_type || 'N/A'}</strong></div>
                                <div><span className="text-slate-400 block">Seats / Driver</span><strong>{l.seats || 5} Seats · {l.with_driver ? 'With Driver' : 'Self Drive'}</strong></div>
                                <div><span className="text-slate-400 block">Weekly / Monthly</span><strong>PKR {formatPKR(Number(l.weekly_rate_pkr || 0))} / {formatPKR(Number(l.monthly_rate_pkr || 0))}</strong></div>
                                <div><span className="text-slate-400 block">Pickup Address</span><strong>{l.pickup_address || 'N/A'}</strong></div>
                              </div>
                              {l.description && (
                                <p className="text-[11px]"><strong>Description:</strong> {l.description}</p>
                              )}
                              {l.youtube_url && (
                                <p className="text-[11px]">
                                  <strong>YouTube Video:</strong>{' '}
                                  <a href={l.youtube_url} target="_blank" rel="noreferrer" className="text-sky-700 hover:underline font-bold">
                                    {l.youtube_url}
                                  </a>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* SECTION A2: REJECTED / CANCELLED LISTINGS HISTORY & RE-APPROVAL (GATED ON listing.approve) */}
              {hasPerm('listing.approve') && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900">
                      Rejected / Cancelled Listings History ({dbRejectedListings.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Review rejected listings and reasons. If any listing was rejected by mistake, you can re-approve it here.
                    </p>
                  </div>
                  <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
                    {dbApprovedListings.length} Approved Live
                  </span>
                </div>

                {dbRejectedListings.length === 0 ? (
                  <div className="py-6 text-center text-slate-400 text-xs">
                    No rejected listings in history right now.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {dbRejectedListings.map((l: any) => {
                      const hasValidSub =
                        l.subscription_status === 'ACTIVE' &&
                        (!l.subscription_expires_at || new Date(l.subscription_expires_at) > new Date());
                      return (
                      <div key={l.id} className="p-4 rounded-2xl border border-rose-200 bg-rose-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">{l.title || 'Vehicle Listing'}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              REJECTED / CANCELLED
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {l.category || 'VEHICLE'} · {l.city || 'Pakistan'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Partner: <strong>{l.owner_name || l.business_name || 'Partner'}</strong> ({l.owner_phone || 'N/A'}) · PKR {formatPKR(Number(l.daily_rate_pkr || 0))}/day
                          </p>
                          <p className="text-xs text-rose-700">
                            <strong>Reason:</strong> {l.moderation_note || l.pause_reason || 'No reason recorded'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setHighlightedAgentListingId(String(l.id));
                            setInspectingAgentListing(l);
                          }}
                          className="px-4 py-2 bg-gr-fill hover:bg-gr-fill-hover text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect &amp; Re-Approve</span>
                        </button>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
              )}

              {/* SECTION B: ALL MARKETPLACE LISTINGS & PAUSE / RESUME MODERATION */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      <Car className="w-5 h-5 text-emerald-600" />
                      <span>Live Marketplace Listings & Moderation Desk</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Staff moderation desk: You can pause any reported or non-compliant vehicle listing. Notice: Agents cannot delete listings; deletion is restricted to Super Admin.
                    </p>
                  </div>
                  <span className="text-xs font-bold bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
                    {allMarketplaceListings.length} Total Listings
                  </span>
                </div>

                {/* Search & Status Filters */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input suppressHydrationWarning
                      type="text"
                      value={moderationSearch}
                      onChange={(e) => setModerationSearch(e.target.value)}
                      placeholder="Search listings by title, city, host, or service..."
                      className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    {(['ALL', 'LIVE', 'PAUSED'] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => setModerationStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                          moderationStatusFilter === st
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Listings Grid / Table */}
                <div className="space-y-3">
                  {(() => {
                    const filtered = allMarketplaceListings.filter((l) => {
                      const isPaused = l.isPaused;
                      if (moderationStatusFilter === 'LIVE' && isPaused) return false;
                      if (moderationStatusFilter === 'PAUSED' && !isPaused) return false;
                      if (!moderationSearch.trim()) return true;
                      const q = moderationSearch.toLowerCase();
                      return (
                        l.title.toLowerCase().includes(q) ||
                        l.city.toLowerCase().includes(q) ||
                        l.owner.toLowerCase().includes(q) ||
                        l.serviceLabel.toLowerCase().includes(q)
                      );
                    });

                    if (filtered.length === 0) {
                      return (
                        <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                          No marketplace listings match the selected filters.
                        </div>
                      );
                    }

                    return filtered.map((l) => {
                      const isPaused = l.isPaused;
                      return (
                        <div
                          key={l.id}
                          className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-start gap-3">
                            {l.image ? (
                              <img
                                src={l.image}
                                alt={l.title}
                                className="w-16 h-12 object-cover rounded-xl border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-12 rounded-xl bg-slate-200 flex items-center justify-center font-bold text-slate-500 shrink-0">
                                🚗
                              </div>
                            )}
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-bold text-slate-900 text-sm">{l.title}</h4>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    isPaused
                                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                      : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  }`}
                                >
                                  {isPaused ? '⏸️ PAUSED' : '✅ LIVE ON MARKETPLACE'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Service: <strong>{l.serviceLabel}</strong> · City: <strong>{l.city}</strong> · Host: <strong>{l.owner}</strong> · Rate: <strong className="text-emerald-700">{l.price}</strong>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {(hasPerm('listing.suspend') || hasPerm('listing.activate') || hasPerm('listing.edit')) && (
                              <button
                                type="button"
                                disabled={moderationBusyId === l.id}
                                onClick={() => handleToggleListingPause(l)}
                                className={`px-3.5 py-2 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs disabled:opacity-50 ${
                                  isPaused
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                                }`}
                              >
                                <span>
                                  {moderationBusyId === l.id
                                    ? 'Updating...'
                                    : isPaused
                                    ? '▶️ Resume Listing (Make Live)'
                                    : '⏸️ Pause Listing'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PAYMENT VERIFICATIONS & FINANCIAL LEDGER */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              {/* 1. Pending Approvals Queue */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-emerald-600" />
                      <span>Pending Subscription Payment Proofs ({pendingPayments.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Audit bank receipts, Raast references, and JazzCash/EasyPaisa transaction slips uploaded by listers.
                    </p>
                  </div>
                  {pendingPayments.length > 0 && (
                    <span className="px-3 py-1 bg-amber-100 text-amber-800 border border-amber-300 rounded-full text-xs font-bold animate-pulse">
                      Action Required ({pendingPayments.length})
                    </span>
                  )}
                </div>

                {pendingPayments.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-700">All Payment Proofs Verified!</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">There are no pending subscription deposits waiting in your queue.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingPayments.map((p) => {
                      const pendingTid = isPendingTransactionRef(p.paymentRef);
                      return (
                      <div key={p.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:border-slate-300 transition">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {pendingTid ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                                ⏳ Transaction ID Pending
                              </span>
                            ) : (
                              <span className="font-mono text-xs font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                                {p.paymentRef}
                              </span>
                            )}
                            <h4 className="font-bold text-xs text-slate-900">{p.planName}</h4>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              {p.paymentMode}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            Lister: <strong className="text-slate-800">{p.userName}</strong> {p.businessName ? `(${p.businessName})` : ''} · 📞 {p.phone} · Amount: <strong className="text-emerald-700 font-mono">PKR {formatPKR(p.amountPaid)}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <input suppressHydrationWarning
                            type="text"
                            value={agentTidInputs[p.id] ?? (!pendingTid ? p.paymentRef : '')}
                            onChange={(e) => setAgentTidInputs((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            placeholder={pendingTid ? 'Partner left TID blank' : 'Entered TID'}
                            className="h-8 px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 outline-none focus:border-emerald-600 w-40"
                          />

                          {(agentTidInputs[p.id] || (!pendingTid && p.paymentRef)) && (
                            <button
                              type="button"
                              onClick={() => {
                                const val = (agentTidInputs[p.id] ?? p.paymentRef ?? '').trim();
                                if (val) navigator.clipboard?.writeText(val);
                                setActionNotice(`📋 Copied Transaction ID: ${val}`);
                                setTimeout(() => setActionNotice(null), 2500);
                              }}
                              className="px-2.5 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition cursor-pointer"
                              title="Copy Transaction ID"
                            >
                              📋 Copy
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              const typed = agentTidInputs[p.id]?.trim();
                              setAgentSlipModal({
                                url: p.slipUrl || null,
                                urls: p.slipUrls,
                                amount: Number(p.amountPaid || 0),
                                subscriptionId: p.id,
                                currentReference: typed || p.paymentRef,
                                status: p.status,
                                partnerName: p.businessName || p.userName,
                                partnerPhone: p.phone,
                                planName: p.planName,
                                paymentMode: p.paymentMode,
                              });
                            }}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Verify TID, Check DB &amp; Activate</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRejectPayment(p.id, p.paymentRef)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. Platform Full Financial History Ledger (Agent View) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-slate-600" />
                      <span>All Platform Transactions Ledger ({subscriptionLedger.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Complete history of confirmed, pending, and failed subscription transactions. Click any slip to verify or enter a pending Transaction ID.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setLedgerTidFilter('ALL')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        ledgerTidFilter === 'ALL'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      All ({subscriptionLedger.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLedgerTidFilter('TID_PENDING')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        ledgerTidFilter === 'TID_PENDING'
                          ? 'bg-amber-600 text-white'
                          : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      ⏳ TID Pending (
                      {subscriptionLedger.filter((p) => isPendingTransactionRef(p.paymentRef)).length})
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[760px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px]">
                        <th className="py-2.5 px-3">Subscriber</th>
                        <th className="py-2.5 px-3">Plan</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">Channel &amp; Transaction ID</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Slip / TID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {subscriptionLedger
                        .filter((p) =>
                          ledgerTidFilter === 'TID_PENDING' ? isPendingTransactionRef(p.paymentRef) : true
                        )
                        .map((p) => {
                          const pendingTid = isPendingTransactionRef(p.paymentRef);
                          return (
                          <tr key={p.id} className="hover:bg-slate-50 transition">
                            <td className="py-2.5 px-3">
                              <span className="font-bold text-slate-900 block">{p.userName}</span>
                              <span className="text-[10px] text-slate-400">{p.phone}</span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{p.planName}</td>
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                              PKR {formatPKR(p.amountPaid)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="block text-slate-800">{p.paymentMode}</span>
                              {pendingTid ? (
                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                                    ⏳ Transaction ID Pending
                                  </span>
                                  {!p.slipUrl && (
                                    <div className="flex items-center gap-1">
                                      <input suppressHydrationWarning
                                        type="text"
                                        value={agentTidInputs[p.id] || ''}
                                        onChange={(e) =>
                                          setAgentTidInputs((prev) => ({ ...prev, [p.id]: e.target.value }))
                                        }
                                        placeholder="Enter TID"
                                        className="h-6 px-2 rounded border border-slate-300 text-[10px] font-mono w-28"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveAgentTidOnly(p.id, agentTidInputs[p.id] || '')}
                                        className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold cursor-pointer"
                                      >
                                        Save
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[10px] text-slate-500 font-mono">Ref: {p.paymentRef}</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500 text-[11px] whitespace-nowrap">
                              {new Date(p.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {p.status === 'CONFIRMED' ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  ✓ Paid &amp; Active
                                </span>
                              ) : p.status === 'PENDING' ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 animate-pulse">
                                  ⏳ Pending Review
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                  ✕ Failed
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setAgentSlipModal({
                                    url: p.slipUrl || null,
                                    urls: p.slipUrls,
                                    amount: Number(p.amountPaid || 0),
                                    subscriptionId: p.id,
                                    currentReference: p.paymentRef,
                                    status: p.status,
                                    partnerName: p.businessName || p.userName,
                                    partnerPhone: p.phone,
                                    planName: p.planName,
                                    paymentMode: p.paymentMode,
                                  })
                                }
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                                  pendingTid
                                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                                    : 'text-emerald-700 hover:bg-emerald-50'
                                }`}
                                title="Inspect Payment, Check DB & Record TID"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{pendingTid ? 'Enter TID' : p.slipUrl ? 'Slip & TID' : 'Check TID'}</span>
                              </button>
                            </td>
                          </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Agent Slip Verification & Duplicate Fraud Check Modal */}
              {agentSlipModal && (
                <SlipVerifyModal
                  slipUrl={agentSlipModal.url || null}
                  slipUrls={agentSlipModal.urls}
                  expectedAmountPkr={agentSlipModal.amount}
                  subscriptionId={agentSlipModal.subscriptionId}
                  currentReference={agentSlipModal.currentReference}
                  subscriptionStatus={agentSlipModal.status}
                  partnerName={agentSlipModal.partnerName}
                  partnerPhone={agentSlipModal.partnerPhone}
                  planName={agentSlipModal.planName}
                  paymentMode={agentSlipModal.paymentMode}
                  onReferenceSaved={(newRef) => {
                    window.dispatchEvent(new Event('safarpk_ledger_updated'));
                    setAgentSlipModal((prev) => (prev ? { ...prev, currentReference: newRef } : null));
                  }}
                  onApproveWithTid={async (subId, tidToSave) => {
                    await handleApprovePayment(subId, agentSlipModal.currentReference || '', tidToSave);
                  }}
                  onRejectSubscription={async (subId, reason) => {
                    await handleRejectPayment(subId, agentSlipModal.currentReference || '', reason);
                  }}
                  onClose={() => setAgentSlipModal(null)}
                />
              )}
            </div>
          )}

          {/* TAB 2B: CALLER & DISPUTE SEARCH DESK (FOR CALL-IN COMPLAINTS & INQUIRIES) */}
          {activeTab === 'lookup' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                    <Search className="w-5 h-5 text-blue-600" />
                    <span>Caller & Complaint Search Desk</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Live call center lookups. Search any caller by Name, Phone (+92), NADRA CNIC, or Booking ID to resolve complaints on-call.
                  </p>
                </div>
                <span className="text-xs font-bold bg-blue-50 text-blue-800 px-3 py-1 rounded-full border border-blue-200 self-start sm:self-auto">
                  Desk Active: {agentStaffId}
                </span>
              </div>

              {callerNotice && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center justify-between">
                  <span>{callerNotice}</span>
                  <button onClick={() => setCallerNotice(null)} className="text-emerald-700 font-bold">✕</button>
                </div>
              )}

              {/* Search Bar & Role Filter */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input suppressHydrationWarning
                    type="text"
                    value={callerSearchQuery}
                    onChange={(e) => setCallerSearchQuery(e.target.value)}
                    placeholder="Search caller by Phone (03xx, 923xx, 3xx), CNIC (with/without dashes), Name, Licence, or Booking Ref..."
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none transition"
                  />
                  {callerSearchQuery && (
                    <button
                      onClick={() => setCallerSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Role Tabs */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {[
                    { id: 'ALL', label: 'All Callers' },
                    { id: 'CUSTOMER', label: 'Customers' },
                    { id: 'LISTER', label: 'Fleet Owners (Listers)' },
                    { id: 'DRIVER', label: 'Drivers' },
                    { id: 'SHUTTLE', label: 'Pick & Drop Providers' },
                    { id: 'CARGO', label: 'Cargo Movers' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setCallerCategory(cat.id as any)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                        callerCategory === cat.id
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Directory Search Results */}
              <div className="space-y-3">
                {(() => {
                  const combinedDirectory = [
                    ...registeredUsers.map((u) => {
                      const isResolved = !!resolvedCallerIds[u.id];
                      const isPlanActive = u.subscription?.status === 'ACTIVE' || isResolved;
                      return {
                        id: u.id,
                        name: u.name + (u.businessName ? ` (${u.businessName})` : ''),
                        phone: u.phone,
                        email: u.email,
                        cnic: u.nationalId || 'Verified NADRA Profile',
                        role: u.role === 'PROVIDER' ? (u.providerSubtype === 'PICK_AND_DROP' ? 'SHUTTLE' : 'CARGO') : u.role,
                        city: u.city,
                        license: u.licenseNumber || 'Verified ID',
                        recentBookingRef: `ACC-${u.id.slice(-5).toUpperCase()}`,
                        bookingStatus: isPlanActive ? 'ACTIVE_PLAN' : 'PENDING_SUBSCRIPTION',
                        assignedVehicle: u.businessName || `${u.role} Account (${u.city})`,
                        activeComplaint: isResolved ? null : (u.subscription?.rejectionReason || null),
                        verificationStatus: isPlanActive ? (isResolved ? 'VERIFIED (Agent Cleared)' : 'VERIFIED') : 'PENDING',
                        fbrNtn: undefined,
                        activeListingsCount: u.subscription?.usedQuota || 0,
                        subscriptionPlan: u.subscription?.planName || undefined,
                        subscriptionId: (u.subscription as any)?.id || undefined,
                        isSubPaused: u.subscription?.status === 'PAUSED',
                        isDeactivated: !!u.isDeactivated,
                      };
                    }),
                    ...callerDirectory.map((c) => {
                      const matchedUser = registeredUsers.find((u) => u.id === c.id || u.phone === c.phone);
                      const isSubPaused = matchedUser?.subscription?.status === 'PAUSED';
                      const isDeactivated = !!matchedUser?.isDeactivated;
                      if (resolvedCallerIds[c.id]) {
                        return {
                          ...c,
                          isSubPaused,
                          isDeactivated,
                          activeComplaint: null,
                          verificationStatus: 'VERIFIED (Agent Cleared)',
                        };
                      }
                      return {
                        ...c,
                        isSubPaused,
                        isDeactivated,
                      };
                    }),
                  ];

                  const filteredList = combinedDirectory.filter((c) => {
                    const matchesCat = callerCategory === 'ALL' || c.role === callerCategory;
                    const rawQ = callerSearchQuery.trim();
                    if (!rawQ) return matchesCat;

                    const q = rawQ.toLowerCase();
                    const qDigits = rawQ.replace(/\D/g, '');
                    const qAlpha = rawQ.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

                    // 1. Phone number smart matching across all Pakistani formats:
                    // Matches: 033312, 030044, 9230044, 30044, +92 300 44, 3331286257, etc.
                    let matchesPhone = (c.phone || '').toLowerCase().includes(q);
                    if (!matchesPhone && qDigits.length >= 2) {
                      const cDigits = (c.phone || '').replace(/\D/g, '');
                      const cCore = cDigits.startsWith('92') ? cDigits.slice(2) : cDigits.startsWith('0') ? cDigits.slice(1) : cDigits;
                      const qCore = qDigits.startsWith('92') ? qDigits.slice(2) : qDigits.startsWith('0') ? qDigits.slice(1) : qDigits;
                      const cLocal = '0' + cCore;
                      const cIntl = '92' + cCore;

                      matchesPhone =
                        cDigits.includes(qDigits) ||
                        cCore.includes(qCore) ||
                        cLocal.includes(qDigits) ||
                        cIntl.includes(qDigits) ||
                        cCore.includes(qDigits) ||
                        (qCore.length >= 2 && cDigits.includes(qCore)) ||
                        (qCore.length >= 2 && cLocal.includes(qCore));
                    }

                    // 2. CNIC smart matching (with or without dashes: 3520198210453 vs 35201-9821045-3):
                    let matchesCnic = (c.cnic || '').toLowerCase().includes(q);
                    if (!matchesCnic && qDigits.length >= 3) {
                      const cnicDigits = (c.cnic || '').replace(/\D/g, '');
                      matchesCnic = cnicDigits.includes(qDigits);
                    }

                    // 3. Driving Licence smart matching (with or without dashes / spaces: LHR-DL-449102 vs 449102):
                    let matchesLicense = (c.license || '').toLowerCase().includes(q);
                    if (!matchesLicense && qAlpha.length >= 3) {
                      const licenseAlpha = (c.license || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
                      matchesLicense = licenseAlpha.includes(qAlpha);
                    }

                    // 4. Booking Reference / Account Reference smart matching (BKG-8492 vs bkg8492 vs 8492):
                    let matchesRef = (c.recentBookingRef || '').toLowerCase().includes(q);
                    if (!matchesRef && qAlpha.length >= 3) {
                      const refAlpha = (c.recentBookingRef || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
                      matchesRef = refAlpha.includes(qAlpha);
                    }

                    // 5. Name, Business Name, City, Email, Vehicle, NTN matching:
                    const matchesName = (c.name || '').toLowerCase().includes(q);
                    const matchesBusiness = Boolean(c.businessName && c.businessName.toLowerCase().includes(q));
                    const matchesCity = Boolean(c.city && c.city.toLowerCase().includes(q));
                    const matchesEmail = Boolean(c.email && c.email.toLowerCase().includes(q));
                    const matchesVehicle = Boolean(c.assignedVehicle && c.assignedVehicle.toLowerCase().includes(q));
                    const matchesNtn = Boolean(c.fbrNtn && (c.fbrNtn.toLowerCase().includes(q) || (qDigits.length >= 3 && c.fbrNtn.replace(/\D/g, '').includes(qDigits))));

                    const matchesQ =
                      matchesPhone ||
                      matchesCnic ||
                      matchesLicense ||
                      matchesRef ||
                      matchesName ||
                      matchesBusiness ||
                      matchesCity ||
                      matchesEmail ||
                      matchesVehicle ||
                      matchesNtn;

                    return matchesCat && matchesQ;
                  });

                  if (filteredList.length === 0) {
                    return (
                      <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                        <Search className="w-8 h-8 text-slate-300 mx-auto" />
                        <h4 className="font-bold text-sm text-slate-800">No Callers or Complaints Found</h4>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          No records matched "{callerSearchQuery}". You can search by any Pakistani phone format (e.g. 03xx, 923xx, 3xx), CNIC with or without dashes, driving licence, name, or booking ref.
                        </p>
                      </div>
                    );
                  }

                  return filteredList.map((caller) => (
                    <div
                      key={caller.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition space-y-3 text-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            caller.role === 'CUSTOMER'
                              ? 'bg-purple-100 text-purple-800'
                              : caller.role === 'LISTER'
                              ? 'bg-blue-100 text-blue-800'
                              : caller.role === 'DRIVER'
                              ? 'bg-amber-100 text-amber-800'
                              : caller.role === 'SHUTTLE'
                              ? 'bg-teal-100 text-teal-800'
                              : caller.role === 'CARGO'
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {caller.role === 'CUSTOMER'
                              ? '👤 Customer (Traveler)'
                              : caller.role === 'LISTER'
                              ? '🚗 Rent Vehicle Host'
                              : caller.role === 'DRIVER'
                              ? '👨‍✈️ Private Captain'
                              : caller.role === 'SHUTTLE'
                              ? '🚌 Pick & Drop Shuttle'
                              : caller.role === 'CARGO'
                              ? '📦 Cargo & Moving Host'
                              : caller.role}
                          </span>
                          <strong className="text-sm font-black text-slate-900">{caller.name}</strong>
                          <span className="text-slate-400">•</span>
                          <span className="text-slate-600 font-semibold">{caller.city}</span>
                          {caller.isDeactivated && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                              🚫 DEACTIVATED
                            </span>
                          )}
                          {caller.isSubPaused && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                              ⏸️ SUB PAUSED
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-bold text-xs text-slate-800 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                          {caller.phone}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <div>
                          <span className="text-slate-400 block text-[10px]">NADRA CNIC</span>
                          <span className="font-mono font-bold text-slate-800">{caller.cnic}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Associated Reference</span>
                          <span className="font-mono font-bold text-emerald-800">
                            {caller.recentBookingRef || caller.fbrNtn || `${caller.activeListingsCount || 0} Listings`}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">License / Tax Status</span>
                          <span className="font-bold text-slate-800">
                            {caller.license || caller.fbrNtn || caller.subscriptionPlan || 'Verified'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Compliance Clearance</span>
                          <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
                            ✓ {caller.verificationStatus}
                          </span>
                        </div>
                      </div>

                      {/* Active Caller Complaint Banner */}
                      {caller.activeComplaint && (
                        <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span><strong>Active Caller Inquiry:</strong> {caller.activeComplaint}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              handleResolveCallerDispute(caller.id, caller.name);
                            }}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[10px] shrink-0 cursor-pointer transition"
                          >
                            ✓ Mark Issue Resolved
                          </button>
                        </div>
                      )}

                      {/* Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/60">
                        <span className="text-[10px] text-slate-500">
                          Assigned: <strong>{caller.assignedVehicle || caller.vehicle || caller.route || 'General Profile'}</strong>
                        </span>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {caller.role !== 'CUSTOMER' &&
                            (permissions.canApproveSubscription ||
                              permissions.canManageFeatured ||
                              permissions.canCreateListerManual ||
                              permissions.canEditLister) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setAgentConciergeTarget({
                                    partnerId: caller.id,
                                    tab: permissions.canApproveSubscription
                                      ? 'package'
                                      : permissions.canManageFeatured
                                      ? 'featured'
                                      : 'listings',
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-gr-fill hover:bg-gr-fill-hover text-white font-extrabold text-xs transition cursor-pointer flex items-center gap-1"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>Manage Partner (Plan · Featured · Ads)</span>
                              </button>
                            )}
                          {/* Pause / Resume Subscription (Available to Agent & Super Admin) */}
                          {caller.subscriptionId && (
                            <button
                              type="button"
                              onClick={async () => {
                                const isPaused = caller.isSubPaused;
                                const res = await fetch('/api/subscriptions', {
                                  method: 'PATCH',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: caller.subscriptionId, action: isPaused ? 'RESUME' : 'PAUSE' }),
                                });
                                if (res.ok) {
                                  await loadAgentDbUsersAndLeads();
                                  setCallerNotice(`✓ Subscription ${isPaused ? 'RESUMED' : 'PAUSED'} in Neon DB.`);
                                } else {
                                  setCallerNotice('⚠️ You lack permission to pause/resume subscriptions.');
                                }
                                setTimeout(() => setCallerNotice(null), 3500);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg font-bold text-xs border transition cursor-pointer flex items-center gap-1 ${
                                caller.isSubPaused
                                  ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                              }`}
                              title={caller.isSubPaused ? 'Resume user subscription' : 'Pause user subscription'}
                            >
                              <span>{caller.isSubPaused ? '▶️ Resume Sub' : '⏸️ Pause Sub'}</span>
                            </button>
                          )}

                          {/* Deactivate / Reactivate Profile (Strict: customer.suspend RBAC & No user deletion) */}
                          {hasPerm('customer.suspend') && (
                            <button
                              type="button"
                              onClick={async () => {
                                const willDeact = !caller.isDeactivated;
                                const reason = willDeact
                                  ? prompt('Reason for profile deactivation:', 'Violation of GoRido Policy')
                                  : undefined;
                                if (willDeact && reason === null) return;
                                const res = await fetch('/api/admin/users', {
                                  method: 'PATCH',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ userId: caller.id, isDeactivated: willDeact }),
                                });
                                if (res.ok) {
                                  await loadAgentDbUsersAndLeads();
                                  setCallerNotice(`✓ Profile ${willDeact ? 'DEACTIVATED' : 'REACTIVATED'} in Neon DB.`);
                                } else {
                                  setCallerNotice('⚠️ You lack permission to deactivate profiles.');
                                }
                                setTimeout(() => setCallerNotice(null), 3500);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg font-bold text-xs border transition cursor-pointer flex items-center gap-1 ${
                                caller.isDeactivated
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200'
                                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                              }`}
                              title={caller.isDeactivated ? 'Reactivate profile' : 'Deactivate profile'}
                            >
                              <span>{caller.isDeactivated ? '✅ Reactivate' : '🚫 Deactivate'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedCallerModal(caller)}
                            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-blue-400" />
                            <span>Inspect Full Record</span>
                          </button>
                          <a
                            href={`https://wa.me/${caller.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(caller.name)},%20this%20is%20${encodeURIComponent(currentAgent.name)}%20from%20Rido%20Support%20regarding%20your%20account.`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp Caller</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
          )}

          {/* TAB 3: REGISTER WALK-IN / ASSISTED LISTER (WITH MANDATORY PAYMENT PROOF) */}
          {activeTab === 'manual_lister' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-extrabold text-base text-slate-900">
                  Register Walk-in / Assisted Lister Profile
                </h3>
                <p className="text-xs text-slate-500">
                  As an authorized GoRido agent, you can register fleet owners directly. All cash/transfers must be reconciled with official tariffs and accompanied by proof of payment.
                </p>
              </div>

              <form suppressHydrationWarning onSubmit={handleManualListerSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Business / Agency Name *</label>
                    <input suppressHydrationWarning
                      type="text"
                      required
                      placeholder="e.g. Royal Punjab Car Rentals"
                      value={manualListerForm.businessName}
                      onChange={(e) => setManualListerForm({ ...manualListerForm, businessName: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Owner Full Name *</label>
                    <input suppressHydrationWarning
                      type="text"
                      required
                      placeholder="e.g. Mian Tariq"
                      value={manualListerForm.ownerName}
                      onChange={(e) => setManualListerForm({ ...manualListerForm, ownerName: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Owner NADRA CNIC *</label>
                    <input suppressHydrationWarning
                      type="text"
                      required
                      placeholder="35202-*******-*"
                      value={manualListerForm.ownerCnic}
                      onChange={(e) => setManualListerForm({ ...manualListerForm, ownerCnic: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Contact Phone (+92) *</label>
                    <input suppressHydrationWarning
                      type="text"
                      required
                      value={manualListerForm.phone}
                      onChange={(e) => setManualListerForm({ ...manualListerForm, phone: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Operating City</label>
                    <input suppressHydrationWarning
                      type="text"
                      required
                      value={manualListerForm.city}
                      onChange={(e) => setManualListerForm({ ...manualListerForm, city: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                    />
                  </div>
                </div>

                {/* Partner Service Category & Live Neon DB Subscription Plan */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Partner Service Category *</label>
                      <select suppressHydrationWarning
                        value={manualListerForm.category}
                        onChange={(e) =>
                          setManualListerForm((prev) => ({
                            ...prev,
                            category: e.target.value,
                            selectedPlanId: '',
                          }))
                        }
                        className="w-full p-2.5 border border-slate-300 rounded-xl font-semibold bg-white"
                      >
                        <option value="CAR_RENTAL">Rent a Car Fleet (LISTER)</option>
                        <option value="DRIVER">Chauffeur / Driver (DRIVER)</option>
                        <option value="CITY_TO_CITY">City-to-City Rides (PROVIDER)</option>
                        <option value="PICK_AND_DROP">Pick &amp; Drop Shuttle (PROVIDER)</option>
                        <option value="COMMERCIAL_CARGO">Movers &amp; Cargo Shifting (PROVIDER)</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Neon DB Subscription Package *</label>
                      <select suppressHydrationWarning
                        required
                        value={manualListerForm.selectedPlanId}
                        onChange={(e) => handlePlanChange(e.target.value)}
                        className="w-full p-2.5 border border-slate-300 rounded-xl font-semibold bg-white"
                      >
                        {walkinFilteredPlans.length === 0 ? (
                          <option value="">Loading live packages from Neon DB...</option>
                        ) : (
                          walkinFilteredPlans.map((plan: any) => (
                            <option key={plan.id} value={String(plan.id)}>
                              {plan.plan_name} — PKR {formatPKR(Number(plan.price_pkr || 0))} ({plan.max_listings_quota || 1} slots)
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>

                  {walkinFilteredPlans.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {walkinFilteredPlans.map((plan: any) => (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => handlePlanChange(String(plan.id))}
                          className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                            String(manualListerForm.selectedPlanId) === String(plan.id)
                              ? 'bg-blue-50 border-blue-600 text-blue-900 ring-2 ring-blue-500/20'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <strong className="block text-xs">{plan.plan_name}</strong>
                          <span className="text-xs font-bold text-emerald-700">
                            PKR {formatPKR(Number(plan.price_pkr || 0))} · {plan.max_listings_quota || 1} listings
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Official Tariff</label>
                      <input suppressHydrationWarning
                        type="text"
                        disabled
                        value={`PKR ${formatPKR(manualListerForm.officialTariff)}`}
                        className="w-full p-2.5 bg-slate-200 border border-slate-300 rounded-xl font-bold text-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Fee Collected by Agent (PKR) *</label>
                      <input suppressHydrationWarning
                        type="number"
                        required
                        value={manualListerForm.collectedFee}
                        onChange={(e) => setManualListerForm({ ...manualListerForm, collectedFee: Number(e.target.value) })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl font-bold text-emerald-700"
                      />
                    </div>
                  </div>
                </div>

                {/* Mandatory Payment Proof Upload */}
                <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2 text-amber-900 font-bold">
                    <Receipt className="w-4 h-4 text-amber-700" />
                    <span>Mandatory Proof of Payment Verification</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    GoRido audit rules require attaching the bank slip, JazzCash screenshot, or cash receipt voucher for all manual onboardings.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Payment Method</label>
                      <select suppressHydrationWarning
                        value={manualListerForm.paymentMethod}
                        onChange={(e) => setManualListerForm({ ...manualListerForm, paymentMethod: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl font-semibold bg-white"
                      >
                        <option value="JAZZCASH_TILL">JazzCash Till / Merchant QR</option>
                        <option value="EASYPAISA_MERCHANT">EasyPaisa Merchant</option>
                        <option value="MEEZAN_BANK_TRANSFER">Meezan Bank Raast / IBFT</option>
                        <option value="CASH_COUNTER_RECEIPT">Office Cash Counter Deposit</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Transaction Ref / Slip # *</label>
                      <input suppressHydrationWarning
                        type="text"
                        required
                        placeholder="e.g. JC-8921849102-PK"
                        value={manualListerForm.trnRef}
                        onChange={(e) => setManualListerForm({ ...manualListerForm, trnRef: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                  </div>

                  {/* Real Payment Slip Upload via /api/upload */}
                  <div className="p-3 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileCheck className={`w-5 h-5 shrink-0 ${manualListerForm.paymentSlipUrl ? 'text-emerald-600' : 'text-slate-400'}`} />
                      <div className="min-w-0">
                        <span className="font-bold text-slate-800 block text-xs truncate">
                          {uploadingWalkinSlip
                            ? 'Uploading receipt to secure storage...'
                            : manualListerForm.paymentSlipName || 'No payment receipt uploaded yet'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {manualListerForm.paymentSlipUrl
                            ? 'Verified Payment Voucher Slip Uploaded'
                            : 'Upload JPG, PNG, WebP, HEIC, or PDF receipt (max 3MB)'}
                        </span>
                      </div>
                    </div>
                    <label className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{manualListerForm.paymentSlipUrl ? 'Replace Receipt' : 'Upload Receipt'}</span>
                      <input suppressHydrationWarning
                        type="file"
                        accept="image/*,application/pdf"
                        disabled={uploadingWalkinSlip}
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          handleWalkinSlipFileUpload(file);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Submit & Onboard Lister</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 4: DRIVER LICENSE AUDITS (REAL REGISTERED DRIVERS — ZERO DUMMY DATA) */}
          {activeTab === 'drivers' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-4">
              <div>
                <h3 className="font-heading font-extrabold text-base text-slate-900">Driver Licence Compliance Audits</h3>
                <p className="text-xs text-slate-500">Live registered captains and driving licence verification status.</p>
              </div>

              {registeredUsers.filter((u) => u.role === 'DRIVER').length === 0 ? (
                <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                  No registered independent drivers awaiting licence audit right now.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {registeredUsers
                    .filter((u) => u.role === 'DRIVER')
                    .map((drv) => (
                      <div key={drv.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <strong className="text-slate-900 block truncate">
                            {drv.name} {drv.licenseNumber ? `(${drv.licenseNumber})` : ''}
                          </strong>
                          <span className="text-[11px] text-slate-500 block truncate">
                            {drv.city || 'Pakistan'} · {drv.phone || drv.email || 'Registered Captain'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              drv.kycStatus === 'VERIFIED' || drv.licenseUploaded
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {drv.kycStatus === 'VERIFIED' || drv.licenseUploaded ? 'Verified' : 'In Review'}
                          </span>
                          {permissions.canVerifyLicense && (
                            <button
                              type="button"
                              onClick={async () => {
                                const nextKyc = drv.kycStatus === 'VERIFIED' ? 'UNVERIFIED' : 'VERIFIED';
                                const res = await fetch('/api/admin/users', {
                                  method: 'PATCH',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ userId: drv.id, kycStatus: nextKyc }),
                                });
                                if (res.ok) {
                                  await loadAgentDbUsersAndLeads();
                                  setActionNotice(`✓ Driver ${drv.name} KYC set to ${nextKyc} in Neon DB.`);
                                  setTimeout(() => setActionNotice(null), 3000);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold cursor-pointer"
                            >
                              {drv.kycStatus === 'VERIFIED' ? 'Revoke KYC' : '✓ Verify Licence'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: COMPLAINTS & ASSIGNED CUSTOMER ISSUES (LIVE NEON DB) */}
          {activeTab === 'complaints' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    Support, Fraud, Guidance &amp; Feedback Desk ({dbCustomerTickets.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Live Neon DB tickets for GoRido technical/profile help, subscription payments, fraud reports, missing-info mediation, feature guidance &amp; user suggestions.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loadingAgentTickets}
                  onClick={loadAgentTickets}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {loadingAgentTickets ? '↻ Refreshing...' : '↻ Refresh Issues'}
                </button>
              </div>

              {dbCustomerTickets.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                  No customer complaints or assigned issues in Neon DB right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {dbCustomerTickets.map((t: any) => {
                    const currentCustStatus = ticketStatusInputs[t.id] || t.customer_status || t.status || 'OPEN';
                    const currentRemarks = ticketRemarkInputs[t.id] ?? (t.resolution_notes || '');
                    const isSolved = t.status === 'RESOLVED' || t.customer_status === 'RESOLVED' || t.status === 'CLOSED';
                    return (
                      <div key={t.id} className={`p-4 rounded-2xl border text-xs space-y-3 ${isSolved ? 'bg-emerald-50/40 border-emerald-200' : 'bg-amber-50/40 border-amber-200'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                                {t.ticket_ref || 'ISSUE'}
                              </span>
                              <strong className="text-sm text-slate-900">{t.subject || 'Customer Support Issue'}</strong>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isSolved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}>
                                {(t.customer_status || t.status || 'OPEN').replace(/_/g, ' ')}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                String(t.category || '').includes('FRAUD')
                                  ? 'bg-rose-100 text-rose-800'
                                  : String(t.category || '') === 'FEEDBACK_SUGGESTION'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : String(t.category || '') === 'HOW_TO_USE_GUIDE'
                                      ? 'bg-sky-100 text-sky-800'
                                      : 'bg-slate-100 text-slate-700'
                              }`}>
                                {t.priority || 'MEDIUM'} · {String(t.category || 'GENERAL').replace(/_/g, ' ')}
                              </span>
                              {t.user_role && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                  {t.user_role}
                                </span>
                              )}
                              {t.booking_ref && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  Ref: {t.booking_ref}
                                </span>
                              )}
                            </div>
                            <p className="text-slate-700">
                              User: <strong>{t.user_business_name || t.user_name || t.reporter_name || 'Customer'}</strong>
                              {' · '}Phone: <span className="font-mono font-bold">{t.user_phone || t.reporter_phone || 'N/A'}</span>
                              {(t.user_email || t.reporter_email) && (
                                <span className="ml-2">· Email: <strong>{t.user_email || t.reporter_email}</strong></span>
                              )}
                              {t.assigned_agent_name && (
                                <span className="ml-2 text-sky-700 font-semibold">· Assigned to: {t.assigned_agent_name}</span>
                              )}
                            </p>
                            <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-800">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">Reported Issue Details:</span>
                              {t.description}
                            </div>
                            <StaffTicketThreadDrawer
                              ticketId={t.id}
                              attachmentUrl={t.attachment_url}
                              ticket={t}
                              onTicketUpdated={loadAgentTickets}
                              dark={false}
                            />
                          </div>
                        </div>

                        {/* Customer-Specific Follow-up Status & Remarks (NOT Partner Subscription Statuses) */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-slate-200/70">
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Customer Issue Status</label>
                            <select suppressHydrationWarning
                              value={currentCustStatus}
                              onChange={(e) => setTicketStatusInputs((prev) => ({ ...prev, [t.id]: e.target.value }))}
                              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold text-xs"
                            >
                              <option value="OPEN">Open (New Issue)</option>
                              <option value="INVESTIGATING">Investigating Issue</option>
                              <option value="CONTACTED_CUSTOMER">Contacted Customer</option>
                              <option value="AWAITING_PARTNER">Awaiting Partner Response</option>
                              <option value="ESCALATED">Escalated to Super Admin</option>
                              <option value="RESOLVED">Solved / Resolved</option>
                              <option value="CLOSED">Closed</option>
                            </select>
                          </div>

                          <div className="md:col-span-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                              {currentCustStatus === 'CLOSED'
                                ? 'Mandatory Close Reason * (Saved & Sent to User)'
                                : 'Agent Remarks / Resolution Note (Shown in User Notification)'}
                            </label>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input suppressHydrationWarning
                                type="text"
                                value={currentRemarks}
                                onChange={(e) => setTicketRemarkInputs((prev) => ({ ...prev, [t.id]: e.target.value }))}
                                placeholder="Write remarks or how the issue was solved..."
                                className="flex-1 h-9 px-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                              />
                              <button
                                type="button"
                                disabled={ticketBusyId === t.id}
                                onClick={() => handleAgentUpdateCustomerIssue(t, currentCustStatus, currentRemarks)}
                                className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer disabled:opacity-50 shrink-0"
                              >
                                Update Status
                              </button>
                              {!isSolved && (
                                <button
                                  type="button"
                                  disabled={ticketBusyId === t.id}
                                  onClick={() => handleAgentUpdateCustomerIssue(t, 'RESOLVED', currentRemarks || 'Issue resolved by support agent.')}
                                  className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                  ✓ Mark Solved
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: WEBSITE MANAGEMENT STUDIO (DELEGATED STAFF CMS) */}
          {activeTab === 'website_management' && staffAccess.hasAnyWebsiteAccess && (
            <WebsiteManagementStudio
              currentUser={currentUser}
              onNotice={(msg) => {
                setActionNotice(msg);
                setTimeout(() => setActionNotice(null), 4500);
              }}
            />
          )}

          {/* TAB: ASSIGNED EVENT & CUSTOM CONCIERGE BOOKINGS */}
          {activeTab === 'event_requests' && (
            <ConciergeEventRequestsDesk
              mode="AGENT"
              onNewCountChange={setAssignedEventCount}
            />
          )}

          {/* TAB: AGENT PROFILE - MY ACCOUNT (PRIVATE SELF-DETAILS ONLY) */}
          {activeTab === 'profile' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 shadow-xs space-y-6">
              {/* Profile Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-heading font-black text-xl shadow-xs shrink-0">
                    {currentAgent.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-heading font-extrabold text-lg sm:text-xl text-slate-900">{currentAgent.name}</h3>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {currentAgent.employeeId || 'AGY-PK-101'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {currentAgent.desk || 'Punjab & Islamabad Operations Desk'} · GoRido Staff Identity
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1.5 shadow-2xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                    <span>Active on Duty · Staff Clearance Active</span>
                  </span>
                </div>
              </div>

              {/* Profile Contact & Hub Meta Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Official Work Email</span>
                  <span className="font-bold text-xs text-slate-900 mt-0.5 block truncate">{currentAgent.email || 'staff@gorido.co'}</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Direct Contact Phone</span>
                  <span className="font-bold text-xs text-slate-900 mt-0.5 block font-mono">{currentAgent.phone}</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Operational Hub / City</span>
                  <span className="font-bold text-xs text-slate-900 mt-0.5 block">{currentAgent.city} Operations Hub</span>
                </div>
              </div>

              {/* Duty Shift & Work Schedule Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                  <span className="font-bold text-xs text-slate-800">Operational Shift & Duty Details</span>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded">
                    Core Operations
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 text-[10px] block">Standard Shift Hours:</span>
                    <strong className="text-slate-800">09:00 AM – 06:00 PM (PKT)</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Desk Assignment:</span>
                    <strong className="text-slate-800">{currentAgent.desk || 'Operations Desk'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Duty Station:</span>
                    <strong className="text-slate-800">{currentAgent.branch || 'Punjab Regional Centre'}</strong>
                  </div>
                </div>
              </div>

              {/* Password & Account Security Self-Service Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 space-y-4 shadow-2xs">
                <div>
                  <h4 className="font-heading font-extrabold text-sm text-slate-900">
                    Staff Account Password & Security PIN
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Update your staff login password or security PIN for accessing this workspace.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">Current Password *</label>
                    <input suppressHydrationWarning
                      type="password"
                      placeholder="Enter current password"
                      value={staffCurrentPassword}
                      onChange={(e) => setStaffCurrentPassword(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold outline-none focus:bg-white focus:border-emerald-600 transition"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">New Password *</label>
                    <input suppressHydrationWarning
                      type="password"
                      placeholder="••••••••••••"
                      value={staffNewPassword}
                      onChange={(e) => setStaffNewPassword(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold outline-none focus:bg-white focus:border-emerald-600 transition"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">Confirm Password *</label>
                    <input suppressHydrationWarning
                      type="password"
                      placeholder="••••••••••••"
                      value={staffConfirmPassword}
                      onChange={(e) => setStaffConfirmPassword(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold outline-none focus:bg-white focus:border-emerald-600 transition"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-500">
                    Minimum 8 characters with 1 letter &amp; 1 number
                  </span>
                  <button
                    type="button"
                    onClick={handleUpdateStaffPassword}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer active:scale-95 shadow-sm self-start sm:self-auto"
                  >
                    Update Password
                  </button>
                </div>
              </div>

              {/* Internal Staff Gateway Notice */}
              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-1.5 text-xs shadow-md">
                <div className="flex items-center gap-2 font-bold text-amber-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>GoRido Staff Gateway & Quality Assurance Policy</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Your session is authenticated via GoRido Secure Internal Staff Gateway. All customer dispute resolutions, caller lookups, listing reviews, and onboarding outreach calls are securely logged for customer service quality assurance.
                </p>
              </div>
            </div>
          )}

          {/* TAB 7: LIVE NEON DB FEATURED & PARTNER LISTINGS CONCIERGE DESK */}
          {activeTab === 'featured_ads' && (
            <div className="space-y-6">
              {!permissions.canManageFeatured && !permissions.canCreateListerManual && !permissions.canEditLister ? (
                <div className="bg-white rounded-3xl border border-amber-200 p-8 shadow-xs text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                    <Lock className="w-7 h-7" />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Featured Ads &amp; Listing Concierge Authority Not Assigned
                  </h3>
                  <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                    Your staff account does not currently have Super Admin permission to manage Featured Ads or publish partner listings.
                  </p>
                </div>
              ) : (
                <AdminMultiCategoryListingsPanel
                  mode={permissions.canCreateListerManual || permissions.canEditLister ? 'ALL_LISTINGS' : 'FEATURED_ONLY'}
                  partners={registeredUsers
                    .filter((u) => u.role !== 'CUSTOMER' && u.role !== 'AGENT' && u.role !== 'SUPER_ADMIN')
                    .map((u) => ({
                      id: u.id,
                      full_name: u.name,
                      business_name: u.businessName,
                      phone: u.phone,
                    }))}
                  isSuperAdmin={false}
                  canManageListings={permissions.canCreateListerManual || permissions.canEditLister}
                  canGrantFeatured={permissions.canManageFeatured}
                  canDeleteListings={false}
                  onOpenConcierge={(pid, tab) => setAgentConciergeTarget({ partnerId: pid, tab })}
                  onNotice={(msg) => {
                    setActionNotice(msg);
                    setTimeout(() => setActionNotice(null), 4000);
                  }}
                />
              )}
            </div>
          )}

          {activeTab === 'partner_intel' &&
            (hasPerm('partner.intelligence') || hasPerm('reports.view_dashboard')) && (
              <PartnerIntelligenceHub darkTheme={false} />
            )}

          <InAppUserGuide role="AGENT" />
        </div>
      </RidoWorkShell>

      {/* Agent Full Listing Inspection & Approval Popup Modal */}
      {inspectingAgentListing && (
        <ListingInspectionApprovalModal
          listing={{
            ...inspectingAgentListing,
            partner_id:
              inspectingAgentListing.partner_id ||
              inspectingAgentListing.owner_id ||
              inspectingAgentListing.user_id ||
              inspectingAgentListing.provider_id,
            partner_name:
              inspectingAgentListing.partner_name ||
              inspectingAgentListing.business_name ||
              inspectingAgentListing.owner_name ||
              'Partner',
            partner_phone:
              inspectingAgentListing.partner_phone ||
              inspectingAgentListing.owner_phone ||
              inspectingAgentListing.phone,
          }}
          isSuperAdmin={false}
          canManageListings={true}
          canGrantFeatured={permissions.canManageFeatured}
          onClose={() => setInspectingAgentListing(null)}
          onOpenPartnerConcierge={(pid, tab) => setAgentConciergeTarget({ partnerId: pid, tab })}
          onRunOperation={async (item, op, reason) => {
            if (op === 'APPROVE') {
              await handleApproveDbListing(item.id, item.title, item._serviceEndpoint);
              setInspectingAgentListing(null);
            } else {
              const cat =
                item.service_category ||
                (item._serviceEndpoint === 'drivers'
                  ? 'DRIVER'
                  : item._serviceEndpoint === 'intercity'
                  ? 'CITY_TO_CITY'
                  : item._serviceEndpoint === 'shuttles'
                  ? 'PICK_AND_DROP'
                  : item._serviceEndpoint === 'movers'
                  ? 'SHIFTING'
                  : 'CAR_RENTAL');
              const res = await fetch('/api/admin/concierge', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'LISTING_STATUS',
                  partnerId: item.partner_id || item.owner_id || item.user_id || item.provider_id,
                  listingId: item.id,
                  serviceCategory: cat,
                  operation: op,
                  reason,
                }),
              });
              const data = await res.json().catch(() => null);
              if (res.ok && data?.success) {
                setActionNotice(`✅ "${item.title || 'Listing'}" updated (${op}) in Neon DB.`);
                setInspectingAgentListing(null);
                loadAgentDbUsersAndLeads();
              } else {
                setActionNotice(`⚠️ ${data?.error || `Failed to ${op} listing.`}`);
              }
              setTimeout(() => setActionNotice(null), 4000);
            }
          }}
        />
      )}

      {/* RBAC-Gated Agent Concierge Partner Manager Modal */}
      {agentConciergeTarget && (
        <ConciergePartnerManagerModal
          partnerId={agentConciergeTarget.partnerId}
          initialTab={agentConciergeTarget.tab}
          permissions={{
            isSuperAdmin: false,
            canAssignPackage: permissions.canApproveSubscription,
            canGrantFeatured: permissions.canManageFeatured,
            canManageListings: permissions.canCreateListerManual || permissions.canEditLister,
            canDeleteListings: false,
          }}
          onClose={() => setAgentConciergeTarget(null)}
          onSuccess={(msg) => {
            setActionNotice(msg);
            setTimeout(() => setActionNotice(null), 4500);
            loadAgentDbUsersAndLeads();
            window.dispatchEvent(new Event('safarpk_ledger_updated'));
          }}
        />
      )}

      {/* Rejection Modal */}
      {rejectingItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto rido-scroll-emerald">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto -mt-2 mb-1 sm:hidden" />
            <h3 className="font-black text-base text-slate-900">
              Reject Listing: {rejectingItem.listingRef}
            </h3>
            <p className="text-xs text-slate-500">
              Select standard rejection reason. A direct WhatsApp message with this notice will open so the lister can rectify the issue immediately.
            </p>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Rejection Reason</label>
              <textarea suppressHydrationWarning
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectingItem(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRejectListing}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Send WhatsApp Notice & Reject</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CALLER INSPECTION & DISPUTE RESOLUTION MODAL */}
      {selectedCallerModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setSelectedCallerModal(null)}
        >
          <div
            className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-100 max-h-[90dvh] overflow-y-auto rido-scroll-emerald text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto -mt-2 mb-1 sm:hidden" />
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  🔍
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">
                    Call Center User & Dispute Record
                  </h3>
                  <span className="text-[10px] text-blue-700 font-bold">
                    Agent Investigation & Assistance Desk
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedCallerModal(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Profile Overview */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block">Subject Name</span>
                  <strong className="text-sm text-slate-900">{selectedCallerModal.name}</strong>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900 border border-blue-200">
                  {selectedCallerModal.role === 'CUSTOMER'
                    ? '👤 Customer (Traveler)'
                    : selectedCallerModal.role === 'LISTER'
                    ? '🚗 Rent Vehicle Host'
                    : selectedCallerModal.role === 'DRIVER'
                    ? '👨‍✈️ Private Captain'
                    : selectedCallerModal.role === 'SHUTTLE'
                    ? '🚌 Pick & Drop Shuttle'
                    : selectedCallerModal.role === 'CARGO'
                    ? '📦 Cargo & Moving Host'
                    : selectedCallerModal.role}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div>
                  <span className="text-slate-400 block text-[10px]">Direct Phone:</span>
                  <span className="font-mono font-bold text-slate-900">{selectedCallerModal.phone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">NADRA CNIC:</span>
                  <span className="font-mono font-bold text-slate-900">{selectedCallerModal.cnic}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Operating City:</span>
                  <span className="font-bold text-slate-800">{selectedCallerModal.city}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Account Clearance:</span>
                  <span className="font-bold text-emerald-700">✓ {selectedCallerModal.verificationStatus}</span>
                </div>
              </div>
            </div>

            {/* Association & Booking Data */}
            <div className="p-3.5 bg-blue-50/70 rounded-2xl border border-blue-200 space-y-2">
              <span className="font-bold text-blue-950 block text-xs">Active Asset / Booking Details:</span>
              <div className="text-[11px] space-y-1 text-slate-700">
                <p>
                  <strong>Assigned Asset:</strong> {selectedCallerModal.assignedVehicle || selectedCallerModal.vehicle || selectedCallerModal.route || selectedCallerModal.businessName || 'General Account'}
                </p>
                {selectedCallerModal.recentBookingRef && (
                  <p>
                    <strong>Recent Booking:</strong> <span className="font-mono text-blue-800 font-bold">{selectedCallerModal.recentBookingRef}</span> ({selectedCallerModal.bookingStatus || 'CONFIRMED'})
                  </p>
                )}
                {selectedCallerModal.fbrNtn && (
                  <p>
                    <strong>FBR Tax Registration:</strong> <span className="font-mono text-slate-800 font-bold">{selectedCallerModal.fbrNtn}</span>
                  </p>
                )}
                {selectedCallerModal.license && (
                  <p>
                    <strong>Driving License:</strong> <span className="font-mono text-slate-800 font-bold">{selectedCallerModal.license}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Dispute / Inquiry Status */}
            <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 space-y-1.5">
              <span className="font-bold text-amber-950 block text-xs">Call Center Inquiry Log:</span>
              <p className="text-[11px] text-amber-900">
                {selectedCallerModal.activeComplaint || 'No active complaints logged. Caller inquiring about booking confirmation and document verification.'}
              </p>
            </div>

            {/* Account Moderation Controls (Strict: No User Deletion) */}
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <span className="font-bold text-[11px] text-slate-800 block">Staff Moderation Controls:</span>
              <div className="flex flex-wrap gap-2">
                {selectedCallerModal.subscriptionId && (
                  <button
                    type="button"
                    onClick={async () => {
                      const isPaused = selectedCallerModal.isSubPaused;
                      const res = await fetch('/api/subscriptions', {
                        method: 'PATCH',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: selectedCallerModal.subscriptionId, action: isPaused ? 'RESUME' : 'PAUSE' }),
                      });
                      if (res.ok) {
                        await loadAgentDbUsersAndLeads();
                        setSelectedCallerModal({ ...selectedCallerModal, isSubPaused: !isPaused });
                        setCallerNotice(`✓ Subscription ${isPaused ? 'RESUMED' : 'PAUSED'} in Neon DB.`);
                      }
                      setTimeout(() => setCallerNotice(null), 3500);
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      selectedCallerModal.isSubPaused
                        ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span>{selectedCallerModal.isSubPaused ? '▶️ Resume Subscription' : '⏸️ Pause Subscription'}</span>
                  </button>
                )}

                {hasPerm('customer.suspend') && (
                  <button
                    type="button"
                    onClick={async () => {
                      const willDeact = !selectedCallerModal.isDeactivated;
                      const reason = willDeact
                        ? prompt('Reason for profile deactivation:', 'Violation of GoRido Policy')
                        : undefined;
                      if (willDeact && reason === null) return;
                      const res = await fetch('/api/admin/users', {
                        method: 'PATCH',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: selectedCallerModal.id, isDeactivated: willDeact }),
                      });
                      if (res.ok) {
                        await loadAgentDbUsersAndLeads();
                        setSelectedCallerModal({ ...selectedCallerModal, isDeactivated: willDeact });
                        setCallerNotice(`✓ Profile ${willDeact ? 'DEACTIVATED' : 'REACTIVATED'} in Neon DB.`);
                      } else {
                        setCallerNotice('⚠️ You lack permission to deactivate profiles.');
                      }
                      setTimeout(() => setCallerNotice(null), 3500);
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      selectedCallerModal.isDeactivated
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200'
                        : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                    }`}
                  >
                    <span>{selectedCallerModal.isDeactivated ? '✅ Reactivate Profile' : '🚫 Deactivate Profile'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Agent Actions */}
            <div className="space-y-2 pt-1">
              <div className="flex gap-2">
                {resolvedCallerIds[selectedCallerModal.id] || selectedCallerModal.verificationStatus?.includes('Agent Cleared') ? (
                  <button
                    type="button"
                    disabled
                    className="flex-1 py-2.5 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-default"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>✓ Dispute Cleared & Verified</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleResolveCallerDispute(selectedCallerModal.id, selectedCallerModal.name);
                    }}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition cursor-pointer active:scale-98 shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <span>✓ Mark Dispute Resolved & Clear Caller</span>
                  </button>
                )}
                <a
                  href={`https://wa.me/${selectedCallerModal.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(selectedCallerModal.name)},%20this%20is%20${encodeURIComponent(currentAgent.name)}%20from%20Rido%20Support%20following%20up%20on%20your%20call.`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCallerModal(null)}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Close Record
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
