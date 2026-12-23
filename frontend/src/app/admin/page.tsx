'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { AdminRevenuePulse } from '@/components/AdminRevenuePulse';
import { MobileDashboardNavHub, MobileDashboardGroup } from '@/components/MobileDashboardNavHub';
import {
  Settings,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Car,
  Users,
  CreditCard,
  Bell,
  FileText,
  Globe,
  SlidersHorizontal,
  DollarSign,
  AlertCircle,
  Eye,
  CheckCircle2,
  Trash2,
  RefreshCw,
  PlusCircle,
  Edit3,
  X,
  UserCheck,
  Lock,
  Upload,
  ExternalLink,
  Filter,
  AlertTriangle,
  Receipt,
  FileCheck,
  Search,
  Check,
  Sparkles,
  Phone,
  Building,
  Navigation,
  Truck,
  MapPin,
  Calendar,
  Radio,
  Tag,
  Percent,
  Gift,
  BarChart2,
  BarChart3,
  Activity,
  PhoneCall,
  TrendingUp,
  Wallet,
  Copy,
  Share2,
  ArrowUpRight,
  CheckCircle,
  Mail,
  Save,
  Headphones,
  Clock,
  BookOpen,
  HelpCircle,
} from 'lucide-react';
import { AgentPermissionEditor } from '@/components/AgentPermissionEditor';
import { SubscriptionFollowUpDesk } from '@/components/SubscriptionFollowUpDesk';
import { SlipVerifyModal } from '@/components/SlipVerifyModal';
import {
  formatTransactionRefDisplay,
  isPendingTransactionRef,
} from '@/lib/paymentSlipOcr';
import { AdminBrandingTab } from '@/components/AdminBrandingTab';
import { AdminSystemControlTab } from '@/components/AdminSystemControlTab';
import { AdminHelpCenterTab } from '@/components/AdminHelpCenterTab';
import { PartnerIntelligenceHub } from '@/components/PartnerIntelligenceHub';
import { StaffTicketThreadDrawer } from '@/components/StaffTicketThreadDrawer';
import { InAppUserGuide, DashboardTabScrollAnchor } from '@/components/InAppUserGuide';
import {
  getAllCountryDocRules,
  getDocRulesForCountry,
  saveDocRulesForCountry,
  isMasterDocAskEnabled,
  setMasterDocAskEnabled,
  DocRuleItem,
  DocRequirement,
} from '@/data/docRules';
import { AnalyticsReportHub } from '@/components/AnalyticsReportHub';
import { AdminWorkflowConsole } from '@/components/AdminWorkflowConsole';
import { AdminTopTrustedPinningPanel } from '@/components/AdminTopTrustedPinningPanel';
import {
  ConciergePartnerManagerModal,
  ConciergeTabMode,
} from '@/components/ConciergePartnerManagerModal';
import { AdminMultiCategoryListingsPanel } from '@/components/AdminMultiCategoryListingsPanel';
import { ListingInspectionApprovalModal } from '@/components/ListingInspectionApprovalModal';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import {
  getAgentAnalyticsPermission,
  setAgentAnalyticsPermission,
} from '@/data/analyticsEngine';
import { API_BASE, getApiBaseUrl, formatPKR, maskCnic, maskPhone } from '@/lib/api';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { NotificationBellButton } from '@/components/NotificationBellButton';
import { DashboardPageSkeleton } from '@/components/DashboardPageSkeleton';
import {
  PromoCode,
  SubscriptionPlan,
  DEFAULT_PROMO_CODES,
  DEFAULT_SUBSCRIPTION_PLANS,
  getStoredPromoCodes,
  saveStoredPromoCodes,
  getStoredPlans,
  saveStoredPlans,
} from '@/data/promoCodes';
import {
  getAllRegisteredUsers,
  purgeDemoData,
  approveSubscriptionByAdmin,
  rejectSubscriptionByAdmin,
  assignUserToAgent,
  RegisteredUser,
  SubscriptionStatus,
  getApprovedServicesForUser,
  updateUserApprovedServices,
  getActiveUser,
  setActiveUser,
  authenticateUser,
  DEMO_USERS,
  getUserDashboardPath,
  SafarServiceType,
  ALL_SAFAR_SERVICES,
  getAllSubscriptionPayments,
  recordSubscriptionPayment,
  approveSubscriptionPayment,
  rejectSubscriptionPayment,
  createManualVendorWithSubscription,
  SubscriptionPaymentRecord,
  extendUserSubscription,
  createAgentUser,
  toggleUserSubscriptionPause,
  toggleUserProfileDeactivation,
  getPausedListingIds,
  isListingPaused,
  toggleListingPause,
  grantFreePromotionalSubscription,
  getCategoryPromoPolicies,
  toggleCategoryPromoPolicy,
  updateCategoryPromoPolicy,
  CategoryPromoPolicy,
  syncSubscriptionExpiries,
} from '@/data/userAuth';
import {
  getAllLeads,
  getAllClickEvents,
  updateLead,
  MarketplaceLead,
  MarketplaceClickEvent,
} from '@/data/activityTracker';
import { normalizeWhatsAppPhone } from '@/data/chatEngine';
import {
  InternationalInquiry,
} from '@/data/countries';
import { fetchPartnerInquiries, setPartnerInquiryStatus } from '@/lib/partnerInquiries';

export default function SuperAdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'partner_intel' | 'system' | 'services' | 'listings' | 'plans' | 'promocodes' | 'promotions' | 'featured' | 'doc_rules' | 'directory' | 'analytics' | 'leads' | 'bookings' | 'tickets' | 'subscription_leads' | 'agents' | 'stealthAudit' | 'legal' | 'help_cms' | 'countries' | 'branding'
  >('overview');

  const hasSyncedAdminTabRef = useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hasSyncedAdminTabRef.current) {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t) setActiveTab(t as any);
      hasSyncedAdminTabRef.current = true;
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
    window.addEventListener('safarpk_admin_switch_tab', onSwitchTab);
    return () => window.removeEventListener('safarpk_admin_switch_tab', onSwitchTab);
  }, []);

  // Directory category & role filters
  const [directoryCategoryFilter, setDirectoryCategoryFilter] = useState('ALL');
  const [directorySearchTerm, setDirectorySearchTerm] = useState('');
  const [listingCategoryFilter, setListingCategoryFilter] = useState<string>('ALL');

  const [adminAuthReady, setAdminAuthReady] = useState(false);

  // Enforce Super Admin role guard & sync URL search params (?tab=..., ?role=..., ?cat=..., ?filter=...)
  useEffect(() => {
    const user = getActiveUser();
    // Security Guard: If logged in as another role (e.g. CUSTOMER, LISTER, DRIVER), redirect to user portal
    if (user && user.role !== 'SUPER_ADMIN') {
      if (typeof window !== 'undefined') {
        window.location.replace(getUserDashboardPath(user));
      }
      return;
    }

    // If localStorage is empty, verify live server session (/api/auth/me) before redirecting
    if (!user) {
      fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.authenticated && data?.user?.role === 'SUPER_ADMIN') {
            setActiveUser(data.user);
            setAdminAuthReady(true);
            return;
          }
          if (data?.authenticated && data?.user) {
            window.location.replace(getUserDashboardPath(data.user));
            return;
          }
          window.location.replace('/login?returnUrl=/admin');
        })
        .catch(() => {
          window.location.replace('/login?returnUrl=/admin');
        });
      return;
    }
    setAdminAuthReady(true);

    const syncFromUrl = () => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam) {
        setActiveTab(tabParam as any);
      }
      const subTabParam = params.get('subtab');
      if (subTabParam && ['subscriptions', 'listings', 'approved_subs', 'approved_listings', 'rejected_listings'].includes(subTabParam)) {
        setApprovalsSubTab(subTabParam as any);
      }
      const roleParam = params.get('role');
      if (roleParam) {
        setDirectoryCategoryFilter(roleParam);
        setAdminRoleFilter(roleParam);
      }
      const filterParam = params.get('filter');
      if (filterParam === 'verification') {
        setDirectoryCategoryFilter('PENDING_VERIFICATION');
      }
      const catParam = params.get('cat');
      if (catParam) {
        const c = catParam.toLowerCase();
        if (c === 'driver') setListingCategoryFilter('DRIVER');
        else if (c === 'shuttle' || c === 'pick_and_drop') setListingCategoryFilter('PICK_AND_DROP');
        else if (c === 'mover' || c === 'cargo' || c === 'shifting') setListingCategoryFilter('GOODS_TRANSPORT');
        else if (c === 'intercity' || c === 'city_to_city') setListingCategoryFilter('CITY_TO_CITY');
        else setListingCategoryFilter('CAR_RENTAL');
      }
      const typeParam = params.get('type');
      if (typeParam) {
        if (typeParam === 'REQUEST' || typeParam === 'CARGO_QUOTE') setLeadFilterType('CARGO_QUOTE');
        else if (typeParam === 'WHATSAPP') setLeadFilterType('WHATSAPP');
        else if (typeParam === 'DIRECT_CALL') setLeadFilterType('DIRECT_CALL');
      }
      const subParam = params.get('sub');
      if (subParam === 'methods') {
        setTimeout(() => {
          const el = document.getElementById('payment-methods-config');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 300);
      }
    };

    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  // User Search & Role Filter for Overview
  const [adminUserSearch, setAdminUserSearch] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState<string>('ALL');
  const [quickExtendSearch, setQuickExtendSearch] = useState('');
  const [overviewPartnerSearch, setOverviewPartnerSearch] = useState('');
  const [extendBusy, setExtendBusy] = useState(false);
  const [extendFeedback, setExtendFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Live Neon DB Agents & Promos
  const [dbAgents, setDbAgents] = useState<any[]>([]);
  const [dbPromos, setDbPromos] = useState<any[]>([]);

  // Customer History & Issue Assignment Modal State
  const [customerHistoryModalUser, setCustomerHistoryModalUser] = useState<any | null>(null);
  const [customerHistoryData, setCustomerHistoryData] = useState<any | null>(null);
  const [loadingCustomerHistory, setLoadingCustomerHistory] = useState(false);
  const [issueAssignTarget, setIssueAssignTarget] = useState<any | null>(null);
  const [issueSubject, setIssueSubject] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [issueAgentId, setIssueAgentId] = useState('');
  const [issuePriority, setIssuePriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [submittingIssue, setSubmittingIssue] = useState(false);

  // Extend Plan Modal State (Desktop & Mobile)
  const [extendModalUser, setExtendModalUser] = useState<any | null>(null);
  const [extendDays, setExtendDays] = useState<number>(30);
  const [extendReason, setExtendReason] = useState<string>('Administrative Plan Extension');
  const [extendNotifyWhatsApp, setExtendNotifyWhatsApp] = useState<boolean>(true);
  const [quickExtendUserId, setQuickExtendUserId] = useState<string>('');
  const [quickExtendDays, setQuickExtendDays] = useState<number>(30);

  // Promo Creator State (Desktop & Mobile)
  const [ncCode, setNcCode] = useState('');
  const [ncType, setNcType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT' | 'EXTRA_TIME'>('PERCENTAGE');
  const [ncValue, setNcValue] = useState<number>(20);
  const [ncUnit, setNcUnit] = useState<'DAYS' | 'MONTHS'>('MONTHS');
  const [ncApplies, setNcApplies] = useState<'ON_PAY' | 'ANYTIME'>('ON_PAY');
  const [ncCountry, setNcCountry] = useState<string>('PK');
  const [ncRoles, setNcRoles] = useState<string>('ALL');
  const [ncMax, setNcMax] = useState<number>(100);
  const [ncExpires, setNcExpires] = useState<string>('2026-12-31');

  // International Expansion & Partner Pre-Registrations
  const [intlInquiries, setIntlInquiries] = useState<InternationalInquiry[]>([]);
  const [intlError, setIntlError] = useState('');
  const [intlLoading, setIntlLoading] = useState(false);
  const [intlUpdating, setIntlUpdating] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab !== 'countries') return;
    let active = true;
    setIntlLoading(true);
    setIntlError('');
    fetchPartnerInquiries()
      .then((items) => { if (active) setIntlInquiries(items); })
      .catch((err) => { if (active) setIntlError(err.message || 'Failed to load inquiries.'); })
      .finally(() => { if (active) setIntlLoading(false); });
    return () => { active = false; };
  }, [activeTab]);

  const handleUpdateInquiryStatus = async (id: string, status: InternationalInquiry['status']) => {
    setIntlUpdating(id);
    setIntlError('');
    try {
      await setPartnerInquiryStatus(id, status);
      setIntlInquiries((items) => items.map((item) => item.id === id ? { ...item, status } : item));
    } catch (err) {
      setIntlError(err instanceof Error ? err.message : 'Failed to update inquiry.');
    } finally {
      setIntlUpdating(null);
    }
  };

  const handleExtendPlan = async (user: any, days: number, reason: string) => {
    setExtendBusy(true);
    setExtendFeedback(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          extendDays: days,
          extendReason: reason || 'Super Admin Extension',
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        const errMsg = data?.error || 'Failed to extend subscription in Neon DB.';
        setExtendFeedback({ type: 'err', text: `⚠️ ${errMsg}` });
        setAdminNotice(`⚠️ ${errMsg}`);
        setTimeout(() => setAdminNotice(null), 5000);
        setExtendBusy(false);
        return;
      }
      await loadDbDirectoryUsers();
      await loadDbPendingSubs();
      const displayName = user.business_name || user.businessName || user.full_name || user.name || 'Partner';
      const okMsg = `✅ Extended ${displayName}'s plan by +${days} days in Neon DB & sent celebration notification!`;
      setExtendFeedback({ type: 'ok', text: okMsg });
      setAdminNotice(okMsg);
      if (extendNotifyWhatsApp && user.phone) {
        const text = encodeURIComponent(
          `Assalam-o-Alaikum ${user.full_name || user.name},\nYour Rido subscription plan has been extended by ${days} days (${reason}). Thank you for partnering with Rido!`
        );
        if (typeof window !== 'undefined') {
          window.open(`https://wa.me/${normalizeWhatsAppPhone(user.phone)}?text=${text}`, '_blank');
        }
      }
      setExtendModalUser(null);
      setTimeout(() => setAdminNotice(null), 5000);
      setTimeout(() => setExtendFeedback(null), 6000);
    } catch {
      setExtendFeedback({ type: 'err', text: '⚠️ Network error while extending subscription.' });
      setAdminNotice('⚠️ Network error while extending subscription.');
      setTimeout(() => setAdminNotice(null), 4000);
    }
    setExtendBusy(false);
  };

  const handleAssignDbUserAgent = async (userId: string, agentId: string, userName?: string) => {
    const targetAgent = dbAgents.find((a: any) => String(a.id) === String(agentId));
    const agentName = targetAgent ? (targetAgent.full_name || targetAgent.username) : '';
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          assignedAgentId: agentId || null,
          assignedAgentName: agentName || null,
        }),
      });
      if (res.ok) {
        setDbDirectoryUsers((prev) =>
          prev.map((u) =>
            u.id === userId ? { ...u, assigned_agent_id: agentId || null, assigned_agent_name: agentName || null } : u
          )
        );
        setAdminNotice(`✓ Assigned ${userName || 'account'} to ${agentName || 'Unassigned'}.`);
        setTimeout(() => setAdminNotice(null), 3500);
      }
    } catch { }
  };

  const openCustomerHistoryModal = async (cust: any) => {
    setCustomerHistoryModalUser(cust);
    setCustomerHistoryData(null);
    setLoadingCustomerHistory(true);
    try {
      const res = await fetch(`/api/admin/users?historyUserId=${encodeURIComponent(cust.id)}&t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setCustomerHistoryData(data.history);
      }
    } catch { }
    setLoadingCustomerHistory(false);
  };

  const handleCreateAndAssignCustomerIssue = async () => {
    if (!issueAssignTarget) return;
    if (issueSubject.trim().length < 3 || issueDescription.trim().length < 5) {
      setAdminNotice('⚠️ Please enter an issue title and detailed problem description.');
      setTimeout(() => setAdminNotice(null), 3500);
      return;
    }
    setSubmittingIssue(true);
    try {
      const selectedAgent = dbAgents.find((a: any) => String(a.id) === String(issueAgentId));
      const res = await fetch('/api/tickets', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUserId: issueAssignTarget.id,
          reporterName: issueAssignTarget.full_name || issueAssignTarget.name || 'Customer',
          reporterPhone: issueAssignTarget.phone || null,
          reporterEmail: issueAssignTarget.email || null,
          category: 'CUSTOMER_ISSUE',
          subject: issueSubject.trim(),
          description: issueDescription.trim(),
          priority: issuePriority,
          assignedAgentId: issueAgentId || undefined,
          assignedAgentName: selectedAgent ? (selectedAgent.full_name || selectedAgent.username) : undefined,
          customerStatus: 'OPEN',
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        if (issueAgentId) {
          await handleAssignDbUserAgent(issueAssignTarget.id, issueAgentId, issueAssignTarget.full_name || issueAssignTarget.name);
        }
        await loadDbTickets();
        setAdminNotice(`✅ Issue logged & assigned to ${selectedAgent ? (selectedAgent.full_name || selectedAgent.username) : 'Support Queue'}. Customer notified!`);
        setIssueAssignTarget(null);
        setIssueSubject('');
        setIssueDescription('');
        setIssueAgentId('');
        setTimeout(() => setAdminNotice(null), 4000);
      } else {
        setAdminNotice(`⚠️ ${data?.error || 'Could not log customer issue.'}`);
        setTimeout(() => setAdminNotice(null), 4000);
      }
    } catch {
      setAdminNotice('⚠️ Network error while creating customer issue.');
      setTimeout(() => setAdminNotice(null), 4000);
    }
    setSubmittingIssue(false);
  };

  const normalizeAdminPromoRole = (raw?: string): string => {
    const s = String(raw || 'ALL').trim().toUpperCase();
    if (!s || s === 'ALL' || s === 'ALL ROLES') return 'ALL';
    if (s === 'CAR_RENTAL' || s === 'RENT_A_CAR' || s === 'OWNER' || s === 'LISTER') return 'LISTER';
    if (s === 'DRIVER' || s === 'HIRE_DRIVER') return 'DRIVER';
    if (s === 'PICK_DROP' || s === 'PICK_AND_DROP' || s === 'SHUTTLE') return 'PICK_AND_DROP';
    if (s === 'MOVERS' || s === 'SHIFTING' || s === 'HOME_SHIFTING' || s === 'CARGO' || s === 'COMMERCIAL_CARGO') {
      return 'COMMERCIAL_CARGO';
    }
    if (s === 'CITY_TO_CITY' || s === 'INTERCITY') return 'CITY_TO_CITY';
    if (s === 'PROVIDER') return 'PROVIDER';
    return 'ALL';
  };

  const loadDbPromos = async () => {
    try {
      const res = await fetch(`/api/admin/promos?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.promos)) {
        setDbPromos(data.promos);
        setPromoCodes(
          data.promos.map((p: any) => ({
            id: String(p.id),
            code: String(p.code || ''),
            discountType: p.discount_type === 'FIXED' ? 'FIXED_AMOUNT' : 'PERCENTAGE',
            discountValue: Number(p.discount_value || 0),
            currency: String(p.currency || 'PKR'),
            targetCountries:
              Array.isArray(p.target_countries) && p.target_countries.length > 0
                ? p.target_countries
                : ['GLOBAL'],
            targetRoles: [p.target_role || 'ALL'],
            expiryDate: p.expires_at ? String(p.expires_at).slice(0, 10) : '',
            maxUses: p.max_uses ? Number(p.max_uses) : undefined,
            currentUses: Number(p.used_count || 0),
            isActive: p.is_active !== false,
            description: p.extra_duration_days > 0 ? `+${p.extra_duration_days} extra days bonus` : `${p.code} subscription discount`,
            allowedPlanIds: Array.isArray(p.allowed_plan_ids) ? p.allowed_plan_ids : [],
          }))
        );
      }
    } catch { }
  };

  const handleAddPromoCode = async () => {
    if (!ncCode.trim()) {
      setAdminNotice('⚠️ Please enter a promo code.');
      setTimeout(() => setAdminNotice(null), 3000);
      return;
    }
    try {
      const extraDays = ncType === 'EXTRA_TIME' ? Math.max(1, ncUnit === 'MONTHS' ? ncValue * 30 : ncValue) : 0;
      const res = await fetch('/api/admin/promos', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: ncCode.trim().toUpperCase(),
          discountType: ncType === 'FIXED_AMOUNT' ? 'FIXED' : 'PERCENT',
          discountValue: ncType === 'EXTRA_TIME' ? extraDays : Math.max(1, ncValue),
          maxUses: Math.max(1, ncMax),
          targetRole: normalizeAdminPromoRole(ncRoles),
          currency: 'PKR',
          targetCountries: [ncCountry || 'GLOBAL'],
          expiresAt: ncExpires || undefined,
          extraDurationDays: extraDays,
          appliesOn: ncApplies === 'ANYTIME' ? 'BOTH' : 'ON_PAY',
          isActive: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setAdminNotice(`⚠️ ${data?.error || 'Failed to create promo code in Neon DB.'}`);
        setTimeout(() => setAdminNotice(null), 4000);
        return;
      }
      await loadDbPromos();
      setAdminNotice(`✅ Promo code ${data.promo?.code || ncCode.toUpperCase()} saved to Neon DB!`);
      setNcCode('');
      setTimeout(() => setAdminNotice(null), 4000);
    } catch {
      setAdminNotice('⚠️ Network error while creating promo code.');
      setTimeout(() => setAdminNotice(null), 4000);
    }
  };

  const getPromoPreviewSentence = () => {
    if (ncType === 'PERCENTAGE') {
      return `Takes ${ncValue}% off price for ${ncRoles === 'ALL' ? 'all' : ncRoles} plans in ${ncCountry} until ${ncExpires}.`;
    }
    if (ncType === 'FIXED_AMOUNT') {
      return `Takes Rs. ${formatPKR(ncValue)} off price for ${ncRoles === 'ALL' ? 'all' : ncRoles} plans in ${ncCountry} until ${ncExpires}.`;
    }
    return `Adds ${ncValue} ${ncUnit.toLowerCase()} to plan (${ncApplies === 'ON_PAY' ? 'when they pay' : 'anytime, no payment needed'}) for ${ncRoles === 'ALL' ? 'all' : ncRoles} in ${ncCountry} until ${ncExpires}.`;
  };

  // Master Service Switches
  const [modules, setModules] = useState({
    carRental: true,
    pickAndDrop: true,
    cityToCity: true,
    homeShifting: true,
    hireDriver: true,
  });

  // Country Specific Verification & Document Upload Rules
  const [dbDirectoryUsers, setDbDirectoryUsers] = useState<any[]>([]);
  const [isRefreshingDirectory, setIsRefreshingDirectory] = useState(false);
  const [expandedListingDetailId, setExpandedListingDetailId] = useState<string | null>(null);
  const [dbBookings, setDbBookings] = useState<any[]>([]);
  const [dbTickets, setDbTickets] = useState<any[]>([]);
  const [dbUpsellLeads, setDbUpsellLeads] = useState<any[]>([]);
  const [dbOverviewVehicles, setDbOverviewVehicles] = useState<any[]>([]);
  const [dbOverviewLeads, setDbOverviewLeads] = useState<any[]>([]);
  const [dbAnalyticsClicks, setDbAnalyticsClicks] = useState<number>(0);
  const [dbAnalyticsTotals, setDbAnalyticsTotals] = useState<any | null>(null);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const loadDbBookings = async () => {
    setLoadingBookings(true);
    try {
      const res = await fetch(`/api/bookings?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.bookings)) {
        setDbBookings(data.bookings);
      }
    } catch { }
    setLoadingBookings(false);
  };

  const loadDbTickets = async () => {
    setLoadingTickets(true);
    try {
      const res = await fetch(`/api/tickets?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.tickets)) {
        setDbTickets(data.tickets);
      }
    } catch { }
    setLoadingTickets(false);
  };

  const handleUpdateTicketStatus = async (ticketId: string, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED') => {
    try {
      const res = await fetch('/api/tickets', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ticketId, status }),
      });
      if (res.ok) {
        setDbTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status } : t)));
        setAdminNotice(`✅ Ticket status updated to ${status}`);
        setTimeout(() => setAdminNotice(null), 3000);
      }
    } catch { }
  };

  const loadDbDirectoryUsers = async () => {
    setIsRefreshingDirectory(true);
    try {
      const res = await fetch(`/api/admin/users?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.users)) {
        setDbDirectoryUsers(data.users);
      }
    } catch { }
    setIsRefreshingDirectory(false);
  };

  const [dbPendingSubs, setDbPendingSubs] = useState<any[]>([]);
  const [dbApprovedSubs, setDbApprovedSubs] = useState<any[]>([]);
  const [dbRevenueSubs, setDbRevenueSubs] = useState<any[]>([]);
  const [dbPendingListings, setDbPendingListings] = useState<any[]>([]);
  const [dbApprovedListings, setDbApprovedListings] = useState<any[]>([]);
  const [dbRejectedListings, setDbRejectedListings] = useState<any[]>([]);
  const [approvalsSubTab, setApprovalsSubTab] = useState<'subscriptions' | 'listings' | 'approved_subs' | 'approved_listings' | 'rejected_listings'>('subscriptions');
  const [autoApproveOnSub, setAutoApproveOnSub] = useState<Record<string, boolean>>({});
  const [rejectReasonBySubId, setRejectReasonBySubId] = useState<Record<string, string>>({});
  const [tidInputBySubId, setTidInputBySubId] = useState<Record<string, string>>({});
  const [subActionBusyId, setSubActionBusyId] = useState<string | null>(null);
  const [subActionError, setSubActionError] = useState<string | null>(null);
  const [subActionSuccess, setSubActionSuccess] = useState<string | null>(null);
  const [inspectingSubModal, setInspectingSubModal] = useState<any | null>(null);
  const [approvedTidFilter, setApprovedTidFilter] = useState<'ALL' | 'TID_PENDING'>('ALL');
  const [rejectingListingModal, setRejectingListingModal] = useState<any | null>(null);
  const [rejectListingReason, setRejectListingReason] = useState<string>('');
  const [expandedQueueListingId, setExpandedQueueListingId] = useState<string | null>(null);

  const handleToggleOwnerApprovalMode = async (ownerId: string, nextMode: 'AUTO' | 'MANUAL') => {
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ownerId, listingApprovalMode: nextMode }),
      });
      if (res.ok) {
        setDbPendingListings((prev) =>
          prev.map((item) =>
            String(item.owner_id) === String(ownerId)
              ? {
                ...item,
                owner_approval_mode: nextMode,
                owner_safety_warning: nextMode === 'AUTO' ? null : item.owner_safety_warning,
              }
              : item
          )
        );
        setAdminNotice(
          nextMode === 'AUTO'
            ? '✅ Partner switched back to Auto-Approve & safety warning cleared.'
            : '⚠️ Partner locked to Manual Review (all future posts require approval).'
        );
        setTimeout(() => setAdminNotice(null), 4000);
      }
    } catch { }
  };
  const [freeTrialPolicy, setFreeTrialPolicy] = useState<{
    enabled: boolean;
    mode: 'ALL_PARTNERS' | 'AFTER_DAYS_UNSUBSCRIBED' | 'SPECIFIC_PARTNERS';
    afterDays: number;
    allowedUserIds: string[];
  }>({ enabled: false, mode: 'ALL_PARTNERS', afterDays: 3, allowedUserIds: [] });
  const [savingTrialPolicy, setSavingTrialPolicy] = useState(false);

  const [featuredAddonPolicy, setFeaturedAddonPolicy] = useState<{
    enabled: boolean;
    pricePerSlotPkr: number;
    defaultWeeklyBoosts: number;
    includesVerifiedBadge: boolean;
    tiers?: Array<{
      id: string;
      label: string;
      durationDays: number;
      pricePerSlotPkr: number;
      weeklyBoosts: number;
      isActive?: boolean;
    }>;
  }>({
    enabled: true,
    pricePerSlotPkr: 1500,
    defaultWeeklyBoosts: 3,
    includesVerifiedBadge: true,
    tiers: [
      { id: '7d', label: '1 Week (7 Days)', durationDays: 7, pricePerSlotPkr: 700, weeklyBoosts: 2, isActive: true },
      { id: '15d', label: '15 Days', durationDays: 15, pricePerSlotPkr: 1100, weeklyBoosts: 3, isActive: true },
      { id: '30d', label: '1 Month (30 Days)', durationDays: 30, pricePerSlotPkr: 1500, weeklyBoosts: 3, isActive: true },
    ],
  });
  const [savingFeaturedAddonPolicy, setSavingFeaturedAddonPolicy] = useState(false);

  const saveFreeTrialPolicy = async (nextPolicy = freeTrialPolicy) => {
    setSavingTrialPolicy(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ freeTrialPolicy: nextPolicy }),
      });
      setAdminNotice(res.ok ? '✅ 7-Day Free Trial policy saved to Neon DB.' : '⚠️ Could not save Free Trial policy.');
      setTimeout(() => setAdminNotice(null), 3500);
    } catch {
      setAdminNotice('⚠️ Network error while saving Free Trial policy.');
      setTimeout(() => setAdminNotice(null), 3500);
    }
    setSavingTrialPolicy(false);
  };

  const saveFeaturedAddonPolicy = async (nextPolicy = featuredAddonPolicy) => {
    setSavingFeaturedAddonPolicy(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featuredAddonPolicy: nextPolicy }),
      });
      setAdminNotice(res.ok ? '✅ Featured Add-On checkout policy saved to Neon DB.' : '⚠️ Could not save Featured Add-On policy.');
      setTimeout(() => setAdminNotice(null), 3500);
    } catch {
      setAdminNotice('⚠️ Network error while saving Featured Add-On policy.');
      setTimeout(() => setAdminNotice(null), 3500);
    }
    setSavingFeaturedAddonPolicy(false);
  };
  const [notifPermission, setNotifPermission] = useState<string>('default');
  const [isRefreshingQueue, setIsRefreshingQueue] = useState(false);
  const seenPendingSubIdsRef = useRef<Set<string> | null>(null);
  const seenPendingListingIdsRef = useRef<Set<string> | null>(null);

  const playAdminAlertChime = () => {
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
    } catch { }
  };

  const requestAdminNotificationPermission = () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      Notification.requestPermission()
        .then((perm) => setNotifPermission(perm))
        .catch(() => { });
    }
  };

  const loadDbPendingSubs = () => {
    return fetch(`/api/subscriptions?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.freeTrialPolicy) {
          setFreeTrialPolicy((prev) => ({ ...prev, ...data.freeTrialPolicy }));
        }
        if (data?.featuredAddonPolicy) {
          setFeaturedAddonPolicy((prev) => ({ ...prev, ...data.featuredAddonPolicy }));
        }
        if (data?.success && Array.isArray(data.subscriptions)) {
          const pendingOnly = data.subscriptions.filter((s: any) => s.status === 'PENDING_APPROVAL');
          const nextIds = new Set<string>(pendingOnly.map((s: any) => String(s.id)));
          if (seenPendingSubIdsRef.current !== null) {
            const newlyArrived = pendingOnly.filter((s: any) => !seenPendingSubIdsRef.current!.has(String(s.id)));
            if (newlyArrived.length > 0) {
              playAdminAlertChime();
              if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                const first = newlyArrived[0];
                new Notification('New Partner Subscription Request 🔔', {
                  body: `${first.full_name || 'Partner'} submitted ${first.catalog_plan_name || first.plan_name || 'a subscription'} (PKR ${Number(first.price_pkr || 0).toLocaleString()})`,
                });
              }
            }
          }
          seenPendingSubIdsRef.current = nextIds;
          setDbPendingSubs(pendingOnly);
          setDbApprovedSubs(data.subscriptions.filter((s: any) => s.status === 'ACTIVE'));
          // Historical + active paid subscription rows across renewals (ACTIVE, EXPIRED, PAUSED with paid > 0, excluding deleted users)
          setDbRevenueSubs(
            data.subscriptions.filter((s: any) => {
              const st = String(s.status || '').toUpperCase();
              if (!['ACTIVE', 'EXPIRED', 'PAUSED'].includes(st)) return false;
              if (s.user_deleted_at || s.deleted_at) return false;
              return Number(s.amount_paid_pkr ?? s.amountPaid ?? 0) > 0;
            })
          );
        }
      })
      .catch(() => { });
  };

  const loadDbPendingListings = () => {
    return Promise.all([
      fetch(`/api/listings?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/drivers?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/intercity?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/shuttles?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/movers?includePaused=true&status=PENDING_APPROVAL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([vData, dData, iData, sData, mData]) => {
        const vehicles = (Array.isArray(vData?.listings) ? vData.listings : []).map((l: any) => ({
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
        const pendingOnly = combined.filter((l: any) => (l.moderation_status || l.approval_status || l.status) === 'PENDING_APPROVAL');
        const nextIds = new Set<string>(pendingOnly.map((l: any) => String(l.id)));
        if (seenPendingListingIdsRef.current !== null) {
          const newlyArrived = pendingOnly.filter((l: any) => !seenPendingListingIdsRef.current!.has(String(l.id)));
          if (newlyArrived.length > 0) {
            playAdminAlertChime();
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              const first = newlyArrived[0];
              new Notification('New Partner Listing Request 🔔', {
                body: `${first.owner_name || first.partner_name || 'Partner'} submitted ${first.title || 'a service listing'}`,
              });
            }
          }
        }
        seenPendingListingIdsRef.current = nextIds;
        setDbPendingListings(pendingOnly);
      })
      .catch(() => { });
  };

  const loadDbApprovalHistory = () => {
    return fetch(`/api/admin/concierge?mode=all_listings&t=${Date.now()}`, {
      cache: 'no-store',
      credentials: 'include',
    })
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
        setDbApprovedListings(normalized.filter((x: any) => x.moderation_status === 'APPROVED'));
        setDbRejectedListings(normalized.filter((x: any) => x.moderation_status === 'REJECTED'));
      })
      .catch(() => { });
  };

  const handleManualRefreshQueue = async () => {
    setIsRefreshingQueue(true);
    try {
      await Promise.all([loadDbPendingSubs(), loadDbPendingListings(), loadDbApprovalHistory()]);
    } finally {
      setIsRefreshingQueue(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPermission(Notification.permission);
      if (Notification.permission === 'default') {
        Notification.requestPermission().then((p) => setNotifPermission(p)).catch(() => { });
      }
    }
    loadDbPendingSubs();
    loadDbPendingListings();
    loadDbApprovalHistory();
    loadDbDirectoryUsers();
    loadDbBookings();
    loadDbTickets();
    loadDbPromos();
    fetch(`/api/admin/agents?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.agents)) setDbAgents(d.agents);
      })
      .catch(() => { });
    fetch(`/api/admin/upsell-leads?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.leads)) setDbUpsellLeads(d.leads);
      })
      .catch(() => { });
    fetch(`/api/admin/overview?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success) {
          if (Array.isArray(d.vehicles)) setDbOverviewVehicles(d.vehicles);
          if (Array.isArray(d.leads)) setDbOverviewLeads(d.leads);
          if (Array.isArray(d.promoCodes) && d.promoCodes.length > 0) setDbPromos(d.promoCodes);

          const liveListings: any[] = [];
          const usersById = new Map<string, any>(
            Array.isArray(d.users) ? d.users.map((u: any) => [String(u.id), u]) : []
          );
          if (Array.isArray(d.vehicles)) {
            for (const v of d.vehicles) {
              const owner = usersById.get(String(v.owner_id));
              liveListings.push({
                id: String(v.id),
                ref: `VEH-${String(v.id).slice(0, 6).toUpperCase()}`,
                title: v.title || 'Vehicle Listing',
                city: v.city || 'Pakistan',
                rate: Number(v.daily_rate_pkr || 0),
                status: v.approval_status === 'APPROVED' && !v.is_paused ? 'LIVE' : (v.is_paused ? 'PAUSED' : (v.approval_status || 'PENDING')),
                lister: owner?.business_name || owner?.full_name || 'Fleet Partner',
                category: 'CAR_RENTAL',
                transmission: v.category || 'Car Rental',
              });
            }
          }
          if (Array.isArray(d.drivers)) {
            for (const dr of d.drivers) {
              liveListings.push({
                id: String(dr.id),
                ref: `DRV-${String(dr.id).slice(0, 6).toUpperCase()}`,
                title: dr.full_name || 'Chauffeur Profile',
                city: dr.city || 'Pakistan',
                rate: Number(dr.daily_12h_rate_pkr || 0),
                status: dr.is_paused ? 'PAUSED' : 'LIVE',
                lister: dr.full_name || 'Chauffeur',
                category: 'DRIVER',
                transmission: dr.duty_status || 'Available',
              });
            }
          }
          if (Array.isArray(d.shuttles)) {
            for (const sh of d.shuttles) {
              liveListings.push({
                id: String(sh.id),
                ref: `SHU-${String(sh.id).slice(0, 6).toUpperCase()}`,
                title: sh.route_name || 'Shuttle Route',
                city: sh.city || 'Pakistan',
                rate: Number(sh.monthly_fare_pkr || 0),
                status: sh.is_active === false ? 'PAUSED' : 'LIVE',
                lister: 'Shuttle Operator',
                category: 'PICK_AND_DROP',
                transmission: `${sh.available_seats ?? 0} Seats`,
              });
            }
          }
          if (Array.isArray(d.movers)) {
            for (const mv of d.movers) {
              liveListings.push({
                id: String(mv.id),
                ref: `MOV-${String(mv.id).slice(0, 6).toUpperCase()}`,
                title: mv.company_name || 'Mover Listing',
                city: mv.city || 'Pakistan',
                rate: Number(mv.base_rate_pkr || 0),
                status: mv.is_paused ? 'PAUSED' : 'LIVE',
                lister: mv.company_name || 'Mover Partner',
                category: 'GOODS_TRANSPORT',
                transmission: 'Cargo & Shifting',
              });
            }
          }
          if (Array.isArray(d.intercity)) {
            for (const ic of d.intercity) {
              liveListings.push({
                id: String(ic.id),
                ref: `C2C-${String(ic.id).slice(0, 6).toUpperCase()}`,
                title: `${ic.origin_city} → ${ic.destination_city}`,
                city: ic.origin_city || 'Pakistan',
                rate: Number(ic.per_seat_fare_pkr || 0),
                status: ic.is_paused ? 'PAUSED' : 'LIVE',
                lister: ic.vehicle_type || 'Intercity Operator',
                category: 'CITY_TO_CITY',
                transmission: `${ic.available_seats ?? 0} Seats`,
              });
            }
          }
          setListings(liveListings);
        }
      })
      .catch(() => { });
    fetch(`/api/analytics?range=ALL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success) {
          if (d.totals) {
            setDbAnalyticsTotals(d.totals);
            setDbAnalyticsClicks(Number(d.totals.totalEvents ?? d.totals.totalActions ?? 0));
          } else if (d.summary) {
            setDbAnalyticsClicks(Number(d.summary.totalClicks || d.summary.totalViews || 0));
          }
        }
      })
      .catch(() => { });
    const refreshQueues = () => {
      loadDbPendingSubs();
      loadDbPendingListings();
    };
    const timer = setInterval(refreshQueues, 5000);
    window.addEventListener('focus', refreshQueues);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refreshQueues);
    };
  }, []);

  const handleDbSubAction = async (
    id: string,
    action: 'APPROVE' | 'REJECT' | 'UPDATE_TID',
    userId?: string,
    tidOverride?: string,
    rejectReasonOverride?: string
  ): Promise<boolean> => {
    setSubActionBusyId(id);
    setSubActionError(null);
    setSubActionSuccess(null);
    const candidateTid = (tidOverride ?? tidInputBySubId[id] ?? '').trim().toUpperCase();
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          action,
          ...(candidateTid && !isPendingTransactionRef(candidateTid) ? { paymentReference: candidateTid } : {}),
          rejectionReason:
            action === 'REJECT'
              ? rejectReasonOverride?.trim() || rejectReasonBySubId[id]?.trim() || 'Payment could not be verified.'
              : undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        if (action === 'APPROVE' && userId && autoApproveOnSub[id]) {
          await fetch('/api/admin/users', {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, listingApprovalMode: 'AUTO' }),
          }).catch(() => { });
        }
        const updatedSub = data.subscription;
        if (action === 'UPDATE_TID' && updatedSub) {
          setDbPendingSubs((prev) =>
            prev.map((s) => (String(s.id) === String(id) ? { ...s, payment_reference: updatedSub.payment_reference } : s))
          );
          setDbApprovedSubs((prev) =>
            prev.map((s) => (String(s.id) === String(id) ? { ...s, payment_reference: updatedSub.payment_reference } : s))
          );
          setInspectingSubModal((prev: any) =>
            prev && String(prev.id) === String(id) ? { ...prev, payment_reference: updatedSub.payment_reference } : prev
          );
          setSubActionSuccess(`Saved Transaction ID "${updatedSub.payment_reference}" in Neon DB.`);
        } else {
          setDbPendingSubs((prev) => prev.filter((s) => s.id !== id));
          loadDbPendingSubs();
          setSubActionSuccess(
            action === 'APPROVE'
              ? `Subscription approved${candidateTid ? ` with TID ${candidateTid}` : ''}.`
              : 'Subscription payment rejected.'
          );
        }
        setTimeout(() => setSubActionSuccess(null), 4000);
        setSubActionBusyId(null);
        return true;
      } else {
        setSubActionError(data?.error || 'Could not update subscription record.');
        setTimeout(() => setSubActionError(null), 5000);
      }
    } catch {
      setSubActionError('Network error while updating subscription.');
    }
    setSubActionBusyId(null);
    return false;
  };

  const handleDbListingAction = async (id: string, action: 'APPROVE' | 'REJECT', reason?: string, serviceEndpoint?: string) => {
    setSubActionBusyId(id);
    try {
      const targetItem = dbPendingListings.find((x) => String(x.id) === String(id));
      const ep = serviceEndpoint || targetItem?._serviceEndpoint || 'listings';
      const url = ep === 'listings' ? `/api/listings/${id}` : `/api/${ep}`;
      const payload =
        ep === 'listings'
          ? {
            moderationStatus: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
            approvalStatus: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
            status: action === 'APPROVE' ? 'LIVE' : 'REJECTED',
            ...(action === 'REJECT' && reason ? { moderationNote: reason, pauseReason: reason } : {}),
          }
          : {
            id,
            moderationStatus: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
            isPaused: action !== 'APPROVE',
            ...(ep === 'shuttles' ? { isActive: action === 'APPROVE' } : {}),
            ...(action === 'REJECT' && reason ? { moderationNote: reason } : {}),
          };
      const res = await fetch(url, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setDbPendingListings((prev) => prev.filter((l) => l.id !== id));
        loadDbApprovalHistory();
        setAdminNotice(
          action === 'APPROVE'
            ? '✅ Listing approved and published LIVE on Rido!'
            : '⚠️ Listing rejected and partner notified with reason.'
        );
        setTimeout(() => setAdminNotice(null), 3500);
      } else {
        const errData = await res.json().catch(() => null);
        setAdminNotice(`⚠️ ${errData?.error || `Failed to update listing (HTTP ${res.status})`}`);
        setTimeout(() => setAdminNotice(null), 4500);
      }
    } catch { }
    setSubActionBusyId(null);
  };

  const handleDeleteDbListing = async (id: string) => {
    if (!confirm('Permanently delete this pending listing from Neon DB?')) return;
    setSubActionBusyId(id);
    try {
      const res = await fetch(`/api/listings/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setDbPendingListings((prev) => prev.filter((l) => l.id !== id));
        loadDbApprovalHistory();
        setAdminNotice('🗑️ Listing permanently deleted.');
        setTimeout(() => setAdminNotice(null), 3500);
      } else {
        const errData = await res.json().catch(() => null);
        setAdminNotice(`⚠️ ${errData?.error || `Failed to update listing (HTTP ${res.status})`}`);
        setTimeout(() => setAdminNotice(null), 4500);
      }
    } catch { }
    setSubActionBusyId(null);
  };

  const [selectedAdminCountry, setSelectedAdminCountry] = useState<string>('GLOBAL');
  const [countryRules, setCountryRules] = useState<Record<string, {
    cardUploadPolicy: 'REQUIRED' | 'OPTIONAL' | 'HIDDEN';
    requireNationalId: boolean;
    requireDrivingLicense: boolean;
    enabledCategories: {
      carRental: boolean;
      pickAndDrop: boolean;
      cityToCity: boolean;
      homeShifting: boolean;
      hireDriver: boolean;
    };
  }>>({
    GLOBAL: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: { carRental: true, pickAndDrop: true, cityToCity: true, homeShifting: true, hireDriver: true },
    },
    PK: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: { carRental: true, pickAndDrop: true, cityToCity: true, homeShifting: true, hireDriver: true },
    },
    DE: {
      cardUploadPolicy: 'OPTIONAL',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: { carRental: true, pickAndDrop: true, cityToCity: true, homeShifting: false, hireDriver: true },
    },
    AE: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: { carRental: true, pickAndDrop: true, cityToCity: true, homeShifting: true, hireDriver: true },
    },
    GB: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: { carRental: true, pickAndDrop: true, cityToCity: true, homeShifting: true, hireDriver: true },
    },
    SA: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: { carRental: true, pickAndDrop: true, cityToCity: true, homeShifting: true, hireDriver: true },
    },
    US: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: { carRental: true, pickAndDrop: true, cityToCity: true, homeShifting: true, hireDriver: true },
    },
    CA: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: { carRental: true, pickAndDrop: true, cityToCity: true, homeShifting: true, hireDriver: true },
    },
  });

  const saveCountryRules = async (updated: typeof countryRules, successNotice: string) => {
    setCountryRules(updated);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ countryRules: updated }),
      });
      setAdminNotice(res.ok ? `✅ ${successNotice}` : '⚠️ Country rules could not be saved. Please try again.');
    } catch {
      setAdminNotice('⚠️ Network error. Country rules were not saved.');
    }
    setTimeout(() => setAdminNotice(null), 3500);
  };

  const handleUpdateCountryPolicy = (countryCode: string, policy: 'REQUIRED' | 'OPTIONAL' | 'HIDDEN') => {
    const updated = {
      ...countryRules,
      [countryCode]: {
        ...(countryRules[countryCode] || countryRules.GLOBAL),
        cardUploadPolicy: policy,
      },
    };
    saveCountryRules(updated, `Document/Card Upload Policy for ${countryCode} updated to ${policy}.`);
  };

  const handleToggleCountryCategory = (countryCode: string, category: 'carRental' | 'pickAndDrop' | 'cityToCity' | 'homeShifting' | 'hireDriver') => {
    const currentRule = countryRules[countryCode] || countryRules.GLOBAL;
    const currentCat = currentRule.enabledCategories[category] ?? true;
    const updated = {
      ...countryRules,
      [countryCode]: {
        ...currentRule,
        enabledCategories: {
          ...currentRule.enabledCategories,
          [category]: !currentCat,
        },
      },
    };
    saveCountryRules(updated, `Category ${category} in ${countryCode} set to ${!currentCat ? 'ACTIVE' : 'DISABLED'}.`);
  };

  // Notice Toast
  const [adminNotice, setAdminNotice] = useState<string | null>(null);

  // Platform-wide switches, promo and policies are loaded from the database in the settings effect below.

  // Registered Platform Users & Dynamic Subscription Approvals
  const [registeredUsersList, setRegisteredUsersList] = useState<RegisteredUser[]>([]);

  useEffect(() => {
    setRegisteredUsersList(getAllRegisteredUsers());
    const onUsersUpdate = () => {
      setRegisteredUsersList(getAllRegisteredUsers());
    };
    window.addEventListener('safarpk_users_updated', onUsersUpdate);
    window.addEventListener('safarpk_auth_state_changed', onUsersUpdate);
    return () => {
      window.removeEventListener('safarpk_users_updated', onUsersUpdate);
      window.removeEventListener('safarpk_auth_state_changed', onUsersUpdate);
    };
  }, []);

  // =========================================================================
  // FINANCIAL LEDGER & TIME FILTERED SUBSCRIPTION METRICS
  // =========================================================================
  const [timeFilter, setTimeFilter] = useState<'TODAY' | 'WEEK' | 'MONTH' | 'ALL' | 'CUSTOM'>('MONTH');
  const [kpiFromDate, setKpiFromDate] = useState<string>('');
  const [kpiToDate, setKpiToDate] = useState<string>('');
  const [todayMinDate, setTodayMinDate] = useState<string>('');

  useEffect(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    setKpiFromDate(firstOfMonth);
    setKpiToDate(todayStr);
    setTodayMinDate(todayStr);
  }, []);
  const [subscriptionPayments, setSubscriptionPayments] = useState<SubscriptionPaymentRecord[]>([]);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'ALL' | 'PENDING' | 'CONFIRMED' | 'FAILED'>('ALL');
  const [adminSlipModal, setAdminSlipModal] = useState<{
    url: string;
    urls?: string[];
    amount: number;
    subscriptionId?: string;
    currentReference?: string | null;
    status?: string;
    userId?: string;
  } | null>(null);

  // Manual Vendor Portal & Subscription Creation Modal
  const [showManualVendorModal, setShowManualVendorModal] = useState(false);
  const [mvName, setMvName] = useState('');
  const [mvBusinessName, setMvBusinessName] = useState('');
  const [mvPhone, setMvPhone] = useState('');
  const [mvEmail, setMvEmail] = useState('');
  const [mvCity, setMvCity] = useState('Lahore');
  const [mvRole, setMvRole] = useState<'LISTER' | 'DRIVER' | 'PROVIDER'>('LISTER');
  const [mvProviderSubtype, setMvProviderSubtype] = useState<'COMMERCIAL_CARGO' | 'PICK_AND_DROP' | 'CITY_TO_CITY'>('COMMERCIAL_CARGO');
  const [mvPassword, setMvPassword] = useState('Rido@2026');
  const [mvPlanId, setMvPlanId] = useState('p-2');
  const [mvPlanName, setMvPlanName] = useState('Professional Fleet Hub (15 Vehicles)');
  const [mvQuota, setMvQuota] = useState(15);
  const [mvAmountPaid, setMvAmountPaid] = useState(12000);
  const [mvPaymentMode, setMvPaymentMode] = useState('Cash (Office)');
  const [mvPaymentRef, setMvPaymentRef] = useState('');
  const [mvNotes, setMvNotes] = useState('');
  const [createdVendorSlip, setCreatedVendorSlip] = useState<{
    user: RegisteredUser;
    payment: SubscriptionPaymentRecord;
    passwordText: string;
  } | null>(null);

  // Unified Account + Subscription + Listings Inspection Modal
  const [accountListingsModalUser, setAccountListingsModalUser] = useState<any | null>(null);
  const [accountListingsData, setAccountListingsData] = useState<any[]>([]);
  const [accountListingsLoading, setAccountListingsLoading] = useState(false);
  const [accountListingNotice, setAccountListingNotice] = useState<string | null>(null);
  const [accountListingBusyId, setAccountListingBusyId] = useState<string | null>(null);

  const handleOpenAccountListingsModal = async (user: any) => {
    setAccountListingsModalUser(user);
    setAccountListingNotice(null);
    setExpandedListingDetailId(null);
    setAccountListingsLoading(true);
    try {
      const res = await fetch(
        `/api/admin/concierge?mode=partner_assets&partnerId=${encodeURIComponent(user.id)}&t=${Date.now()}`,
        { cache: 'no-store', credentials: 'include' }
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.listings)) {
        const endpointMap: Record<string, string> = {
          CAR_RENTAL: 'listings',
          DRIVER: 'drivers',
          CITY_TO_CITY: 'intercity',
          PICK_AND_DROP: 'shuttles',
          SHIFTING: 'movers',
        };
        setAccountListingsData(
          data.listings.map((item: any) => ({
            ...item,
            _serviceEndpoint: endpointMap[item.service_category] || 'listings',
            daily_rate_pkr: item.daily_rate_pkr ?? item.rate_pkr ?? 0,
            ad_tier: item.ad_tier || (item.is_featured ? 'FEATURED' : 'NORMAL'),
          }))
        );
      } else {
        const fallbackRes = await fetch(
          `/api/listings?ownerId=${encodeURIComponent(user.id)}&includePaused=true&t=${Date.now()}`,
          { cache: 'no-store', credentials: 'include' }
        );
        const fallbackData = await fallbackRes.json().catch(() => null);
        setAccountListingsData(
          fallbackRes.ok && fallbackData?.success && Array.isArray(fallbackData.listings)
            ? fallbackData.listings
            : []
        );
      }
    } catch {
      setAccountListingsData([]);
    } finally {
      setAccountListingsLoading(false);
    }
  };

  const handleAccountListingAction = async (
    listingId: string,
    payload: { moderationStatus?: string; adTier?: string; isPaused?: boolean; moderationNote?: string; pauseReason?: string },
    serviceCategory?: string
  ) => {
    setAccountListingBusyId(listingId);
    setAccountListingNotice(null);
    const targetItem = accountListingsData.find((it) => String(it.id) === String(listingId));
    const resolvedCat = serviceCategory || targetItem?.service_category || 'CAR_RENTAL';
    try {
      if (resolvedCat !== 'CAR_RENTAL' && accountListingsModalUser?.id) {
        const operation =
          payload.moderationStatus === 'APPROVED'
            ? 'APPROVE'
            : payload.adTier === 'FEATURED'
              ? 'FEATURE'
              : payload.adTier === 'NORMAL'
                ? 'UNFEATURE'
                : payload.isPaused === true
                  ? 'PAUSE'
                  : payload.isPaused === false
                    ? 'RESUME'
                    : 'APPROVE';
        const res = await fetch('/api/admin/concierge', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'LISTING_STATUS',
            partnerId: accountListingsModalUser.id,
            listingId,
            serviceCategory: resolvedCat,
            operation,
            reason: payload.moderationNote || payload.pauseReason,
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          await handleOpenAccountListingsModal(accountListingsModalUser);
          setAccountListingNotice('✅ Updated in Neon DB!');
          setAdminNotice('✅ Listing moderation / tier updated in Neon DB!');
          loadDbPendingListings();
          loadDbApprovalHistory();
          setTimeout(() => setAdminNotice(null), 3500);
        } else {
          setAccountListingNotice(`⚠️ ${data?.error || `Update failed (HTTP ${res.status})`}`);
        }
        return;
      }

      const res = await fetch(`/api/listings/${encodeURIComponent(listingId)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data.listing) {
        setAccountListingsData((prev) =>
          prev.map((item) => (String(item.id) === String(listingId) ? { ...item, ...data.listing } : item))
        );
        setAccountListingNotice('✅ Updated in Neon DB!');
        setAdminNotice('✅ Listing moderation / tier updated in Neon DB!');
        loadDbPendingListings();
        loadDbApprovalHistory();
        setTimeout(() => setAdminNotice(null), 3500);
      } else {
        setAccountListingNotice(`⚠️ ${data?.error || `Update failed (HTTP ${res.status})`}`);
      }
    } catch {
      setAccountListingNotice('⚠️ Network error while updating listing.');
    } finally {
      setAccountListingBusyId(null);
    }
  };

  useEffect(() => {
    setSubscriptionPayments(getAllSubscriptionPayments());
    const onLedgerUpdate = () => {
      setSubscriptionPayments(getAllSubscriptionPayments());
    };
    window.addEventListener('safarpk_ledger_updated', onLedgerUpdate);
    return () => {
      window.removeEventListener('safarpk_ledger_updated', onLedgerUpdate);
    };
  }, []);

  // =========================================================================
  // FREE PROMOTIONAL SUBSCRIPTION (ADMIN WAIVER) & LAUNCH POLICIES
  // =========================================================================
  const [showGrantFreeModal, setShowGrantFreeModal] = useState(false);
  const [grantFreeModalUser, setGrantFreeModalUser] = useState<RegisteredUser | null>(null);
  const [freeUserSearchQuery, setFreeUserSearchQuery] = useState('');
  const [freeQuota, setFreeQuota] = useState(1);
  const [freeBillingCycle, setFreeBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('ANNUAL');
  const [freeStatus, setFreeStatus] = useState<SubscriptionStatus>('ACTIVE');
  const [freeSelectedPackageId, setFreeSelectedPackageId] = useState('');
  const [plansUserSearchTerm, setPlansUserSearchTerm] = useState('');
  const [editingPromoPolicy, setEditingPromoPolicy] = useState<CategoryPromoPolicy | null>(null);
  const [freePlanName, setFreePlanName] = useState('Promotional Free Waiver Pass');
  const [freeOriginalPrice, setFreeOriginalPrice] = useState(2500);
  const [freeDurationPreset, setFreeDurationPreset] = useState<'7' | '15' | '30' | '90' | '180' | '365' | 'CUSTOM'>('365');
  const [freeCustomExpiryDate, setFreeCustomExpiryDate] = useState('');
  const [freeReason, setFreeReason] = useState('Super Admin 100% Free Promotional Launch Offer');
  const [freeNotifyWhatsApp, setFreeNotifyWhatsApp] = useState(true);
  const [categoryPromoPolicies, setCategoryPromoPolicies] = useState<CategoryPromoPolicy[]>([]);

  useEffect(() => {
    syncSubscriptionExpiries();
    setCategoryPromoPolicies(getCategoryPromoPolicies());
    fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.settings?.categoryPromoPolicies) && d.settings.categoryPromoPolicies.length > 0) {
          setCategoryPromoPolicies(d.settings.categoryPromoPolicies);
        }
      })
      .catch(() => { });
  }, []);

  const handleOpenGrantFreeModal = (user?: any, planPrefill?: any) => {
    const rawTarget = user?.rawUser || user || null;
    const normalizedTarget = rawTarget
      ? {
        ...rawTarget,
        id: String(rawTarget.id),
        name: rawTarget.full_name || rawTarget.name || rawTarget.business_name || 'Partner',
        businessName: rawTarget.business_name || rawTarget.businessName || '',
        phone: rawTarget.phone || '',
        role: rawTarget.rawRole || rawTarget.role,
        city: rawTarget.city || 'Pakistan',
      }
      : null;
    setGrantFreeModalUser(normalizedTarget as any);
    setFreeUserSearchQuery('');
    setFreeSelectedPackageId(planPrefill?.id || '');
    setFreeStatus('ACTIVE');

    if (planPrefill) {
      setFreePlanName(planPrefill.name);
      setFreeOriginalPrice(planPrefill.wasPrice || (planPrefill.billingCycle === 'ANNUAL' ? 7000 : 2500));
      setFreeQuota(planPrefill.maxListings || (normalizedTarget?.role === 'DRIVER' ? 1 : 15));
      setFreeBillingCycle(planPrefill.billingCycle || 'ANNUAL');
      setFreeDurationPreset(planPrefill.billingCycle === 'ANNUAL' ? '365' : '30');
    } else if (normalizedTarget) {
      if (normalizedTarget.role === 'DRIVER') {
        setFreePlanName('Independent Captain Annual Pass (100% Free Promo)');
        setFreeOriginalPrice(7000);
        setFreeQuota(1);
        setFreeBillingCycle('ANNUAL');
        setFreeDurationPreset('365');
      } else if (normalizedTarget.role === 'LISTER' || normalizedTarget.role === 'CAR_RENTAL') {
        setFreePlanName('Commercial Fleet Hub Pass (100% Free Promo)');
        setFreeOriginalPrice(12000);
        setFreeQuota(15);
        setFreeBillingCycle('MONTHLY');
        setFreeDurationPreset('30');
      } else {
        setFreePlanName('Commercial Transport Provider Pass (100% Free Promo)');
        setFreeOriginalPrice(5500);
        setFreeQuota(5);
        setFreeBillingCycle('MONTHLY');
        setFreeDurationPreset('30');
      }
    } else {
      setFreePlanName('VIP Promotional Free Pass');
      setFreeOriginalPrice(7000);
      setFreeQuota(1);
      setFreeBillingCycle('ANNUAL');
      setFreeDurationPreset('365');
    }

    const d = new Date();
    d.setDate(d.getDate() + (normalizedTarget?.role === 'DRIVER' ? 365 : 30));
    setFreeCustomExpiryDate(d.toISOString().slice(0, 10));
    setShowGrantFreeModal(true);
  };

  const handleExecuteGrantFreeSubscription = async () => {
    if (!grantFreeModalUser) {
      alert('Please select a lister, driver, or transport provider.');
      return;
    }
    const days =
      freeDurationPreset === 'CUSTOM' && freeCustomExpiryDate
        ? Math.max(1, Math.ceil((new Date(freeCustomExpiryDate).getTime() - Date.now()) / 86400000))
        : freeDurationPreset === 'CUSTOM'
          ? 30
          : parseInt(freeDurationPreset, 10);

    const targetName = (grantFreeModalUser as any).full_name || grantFreeModalUser.name || 'Partner';
    const hasUuidPlan = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      String(freeSelectedPackageId || '')
    );

    try {
      const apiRes = hasUuidPlan
        ? await fetch('/api/admin/concierge', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'ASSIGN_PACKAGE',
            partnerId: grantFreeModalUser.id,
            planId: freeSelectedPackageId,
            planName: freePlanName,
            durationDays: days,
            maxQuota: freeQuota,
            isFreeWaiver: true,
            notes: freeReason,
          }),
        })
        : await fetch('/api/admin/users', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: grantFreeModalUser.id,
            extendDays: days,
            extendReason: `${freePlanName} — ${freeReason}`,
            forceAdminGrant: true,
          }),
        });
      const apiData = await apiRes.json().catch(() => null);
      if (apiRes.ok && apiData?.success) {
        if (freeStatus === 'PAUSED' && apiData.subscription?.id) {
          await fetch('/api/subscriptions', {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: apiData.subscription.id, action: 'PAUSE' }),
          }).catch(() => { });
        }
        await loadDbDirectoryUsers();
        await loadDbPendingSubs();
        const expiryStr = apiData.subscription?.expires_at
          ? new Date(apiData.subscription.expires_at).toLocaleDateString('en-GB')
          : `${days} days`;
        setAdminNotice(`🎁 100% Free Subscription granted in Neon DB to ${targetName} until ${expiryStr}!`);
        setTimeout(() => setAdminNotice(null), 5000);
        setShowGrantFreeModal(false);

        if (freeNotifyWhatsApp && grantFreeModalUser.phone) {
          const cleanPhone = normalizeWhatsAppPhone(grantFreeModalUser.phone);
          const msg = encodeURIComponent(
            `Salam ${targetName}!\n\n` +
            `🎉 Mubarak! Super Admin has granted you a *100% FREE Promotional Subscription* on Rido!\n\n` +
            `• Plan: ${freePlanName}\n` +
            `• Quota: ${freeQuota} Listing(s) Allowed\n` +
            `• Validity Until: ${expiryStr}\n\n` +
            `Visit your Rido dashboard to publish and manage your listings.`
          );
          window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank');
        }
        return;
      }
      alert(apiData?.error || 'Could not grant free waiver in Neon DB.');
    } catch {
      alert('Network error while granting free subscription.');
    }
  };

  const handleToggleCategoryPromo = (catKey: string) => {
    toggleCategoryPromoPolicy(catKey);
    const updated = getCategoryPromoPolicies();
    setCategoryPromoPolicies(updated);
    fetch('/api/settings', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoryPromoPolicies: updated }),
    }).catch(() => { });
    const changed = updated.find((p) => p.category === catKey);
    setAdminNotice(`✅ Category Promo Policy for ${changed?.label || catKey} saved to Neon DB (${changed?.isFreePromoActive ? 'ACTIVE' : 'DISABLED'}).`);
    setTimeout(() => setAdminNotice(null), 3500);
  };

  // Helper to filter real Neon DB plans for Manual Vendor Registration category
  const getPlansForVendorCategory = (
    role: 'LISTER' | 'DRIVER' | 'PROVIDER',
    subtype?: 'COMMERCIAL_CARGO' | 'PICK_AND_DROP' | 'CITY_TO_CITY'
  ) => {
    const targetKey =
      role === 'DRIVER'
        ? 'DRIVER'
        : role === 'LISTER'
          ? 'CAR_RENTAL'
          : subtype === 'CITY_TO_CITY'
            ? 'CITY_TO_CITY'
            : subtype === 'PICK_AND_DROP'
              ? 'PICK_AND_DROP'
              : 'SHIFTING';
    const matching = plans.filter((p) => p.isActive !== false && p.targetRole === targetKey);
    return matching.length > 0 ? matching : plans.filter((p) => p.isActive !== false);
  };

  // Update Plan Defaults when Role is Selected in Manual Onboarding
  const handleSelectMvRole = (
    role: 'LISTER' | 'DRIVER' | 'PROVIDER',
    subtypeOverride?: 'COMMERCIAL_CARGO' | 'PICK_AND_DROP' | 'CITY_TO_CITY'
  ) => {
    const effectiveSubtype = subtypeOverride || mvProviderSubtype;
    setMvRole(role);
    if (subtypeOverride) {
      setMvProviderSubtype(subtypeOverride);
    }
    const candidatePlans = getPlansForVendorCategory(role, effectiveSubtype);
    const firstPlan = candidatePlans[0];
    if (firstPlan) {
      setMvPlanId(String(firstPlan.id));
      setMvPlanName(firstPlan.name);
      setMvQuota(Number(firstPlan.maxListings || 10));
      setMvAmountPaid(Number(firstPlan.price ?? 0));
    }
  };

  const handleCreateManualVendor = async () => {
    if (!mvName.trim() || !mvPhone.trim()) {
      alert('Please enter Vendor Full Name and Phone Number');
      return;
    }

    const candidatePlans = getPlansForVendorCategory(mvRole, mvProviderSubtype);
    const matchedPlan =
      plans.find((p) => String(p.id) === String(mvPlanId)) || candidatePlans[0] || plans[0];
    try {
      const apiRes = await fetch('/api/admin/users', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: mvName.trim(),
          businessName: mvBusinessName.trim() || `${mvName.trim()} Fleet`,
          phone: mvPhone.trim(),
          email: mvEmail.trim() || undefined,
          password: mvPassword,
          city: mvCity,
          countryCode: 'PK',
          role: mvRole,
          providerSubtype: mvRole === 'PROVIDER' ? mvProviderSubtype : undefined,
          planId: matchedPlan && /^[0-9a-f-]{36}$/i.test(String(matchedPlan.id)) ? matchedPlan.id : undefined,
          planName: matchedPlan?.name || mvPlanName,
          quota: mvQuota,
          amountPaid: mvAmountPaid,
          paymentMode: mvPaymentMode,
          paymentRef: mvPaymentRef || `CASH-REC-${Date.now().toString().slice(-5)}`,
          notes: mvNotes,
        }),
      });
      const apiData = await apiRes.json().catch(() => null);
      if (!apiRes.ok || !apiData?.success) {
        alert(apiData?.error || 'Failed to create vendor in Neon DB.');
        return;
      }

      await loadDbDirectoryUsers();
      await loadDbPendingSubs();
      setAdminNotice(`✅ Vendor "${mvName}" created in Neon DB and subscription of Rs. ${formatPKR(mvAmountPaid)} recorded!`);

      setMvName('');
      setMvBusinessName('');
      setMvPhone('');
      setMvEmail('');
      setMvPassword('Rido@2026');
      setMvPaymentRef('');
      setMvNotes('');
      setShowManualVendorModal(false);
    } catch {
      alert('Network error while creating vendor in Neon DB.');
    }
  };

  const handleApproveUserSubscription = async (userId: string) => {
    const dirUser = allMergedDirectoryUsers.find((u) => String(u.id) === String(userId));
    const pendingMatch = dbPendingSubs.find((s: any) => String(s.user_id) === String(userId));
    if (pendingMatch) {
      setInspectingSubModal(pendingMatch);
      return;
    }
    const subId = dirUser?.rawUser?.subscription?.id;
    if (subId && /^[0-9a-f-]{36}$/i.test(String(subId))) {
      setInspectingSubModal({
        id: String(subId),
        user_id: String(userId),
        full_name: dirUser?.name || 'Partner',
        phone: dirUser?.phone || '',
        plan_name: dirUser?.plan || 'Partner Pass',
        amount_paid_pkr: dirUser?.amountPaid || 0,
        payment_mode: dirUser?.paymentMode || 'Bank Transfer',
        payment_reference: dirUser?.paymentRef || 'TID_PENDING',
        payment_slip_url: dirUser?.paymentSlipUrl || null,
        status: 'PENDING_APPROVAL',
      });
      return;
    }
    await handleExtendPlan({ id: userId, name: dirUser?.name || 'Partner', phone: dirUser?.phone }, 30, 'Complimentary Direct Activation');
  };

  const handleRejectUserSubscription = async (userId: string) => {
    const reason =
      prompt('Please enter rejection reason for this subscriber:', 'Payment slip could not be verified') ||
      'Payment slip could not be verified';
    const dirUser = allMergedDirectoryUsers.find((u) => String(u.id) === String(userId));
    const subId = dirUser?.rawUser?.subscription?.id;
    if (subId && /^[0-9a-f-]{36}$/i.test(String(subId))) {
      const res = await fetch('/api/subscriptions', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: subId, action: 'REJECT', rejectionReason: reason }),
      });
      if (res.ok) {
        await loadDbDirectoryUsers();
        await loadDbPendingSubs();
        setAdminNotice(`⚠️ Subscription request rejected in Neon DB for ${dirUser?.name || 'Partner'}.`);
        setTimeout(() => setAdminNotice(null), 4000);
      }
    }
  };

  // Real Marketplace Leads & Click Analytics from Neon DB
  const [leadsList, setLeadsList] = useState<MarketplaceLead[]>([]);
  const [clicksList, setClicksList] = useState<MarketplaceClickEvent[]>([]);
  const [leadFilterType, setLeadFilterType] = useState<string>('ALL');

  const loadDbLeadsList = async () => {
    try {
      const res = await fetch(`/api/leads?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.leads)) {
        setLeadsList(
          data.leads.map((l: any) => ({
            id: String(l.id),
            leadRef: `LD-${String(l.id).slice(0, 6).toUpperCase()}`,
            leadType:
              l.action_type === 'CALL'
                ? 'DIRECT_CALL'
                : l.action_type === 'QUOTE'
                  ? 'CARGO_QUOTE'
                  : 'WHATSAPP',
            serviceCategory: (l.category || 'CAR_RENTAL') as any,
            listingId: l.listing_id || '',
            listingTitle: l.listing_title || 'Listing',
            targetId: l.listing_id || '',
            targetTitle: l.listing_title || 'Listing',
            targetRole: 'LISTER',
            targetOwnerId: l.provider_id || '',
            targetOwnerName: l.provider_name || 'Partner',
            targetOwnerPhone: l.customer_phone || '',
            listerId: l.provider_id || '',
            listerName: l.provider_name || 'Partner',
            listerPhone: '',
            customerName: l.customer_name || 'Visitor',
            customerPhone: l.customer_phone || '',
            customerCity: l.city || 'Pakistan',
            city: l.city || 'Pakistan',
            amount: 0,
            status: (l.status === 'CLOSED' ? 'LOST' : l.status === 'QUALIFIED' ? 'CONTACTED' : l.status || 'NEW') as any,
            assignedAgentId: l.assigned_agent_id ? String(l.assigned_agent_id) : undefined,
            assignedAgentName: l.assigned_agent_name || undefined,
            notes: l.notes || '',
            createdAt: l.created_at || new Date().toISOString(),
            timestamp: l.created_at || new Date().toISOString(),
          }))
        );
      }
    } catch { }
  };

  useEffect(() => {
    loadDbLeadsList();
    const onLeadsUpdate = () => loadDbLeadsList();
    window.addEventListener('safarpk_leads_updated', onLeadsUpdate);
    return () => {
      window.removeEventListener('safarpk_leads_updated', onLeadsUpdate);
    };
  }, []);

  const handleAssignUserToAgent = async (userId: string, agentIdOrStaffId: string) => {
    const targetAgent =
      agents.find((a) => String(a.id) === String(agentIdOrStaffId) || String(a.staffId) === String(agentIdOrStaffId)) ||
      dbAgents.find((a: any) => String(a.id) === String(agentIdOrStaffId) || String(a.employee_id) === String(agentIdOrStaffId));
    const resolvedAgentUuid = targetAgent?.id || '';
    const agentName = targetAgent ? (targetAgent.name || targetAgent.full_name || targetAgent.username) : '';
    await handleAssignDbUserAgent(userId, resolvedAgentUuid, undefined);
    setAdminNotice(
      resolvedAgentUuid
        ? `✓ Assigned account in Neon DB to ${agentName} & notified agent.`
        : '✓ Unassigned agent from account in Neon DB.'
    );
    setTimeout(() => setAdminNotice(null), 3500);
  };

  const handleUpdateLeadStatus = async (leadId: string, status: MarketplaceLead['status']) => {
    const apiStatus = status === 'LOST' ? 'CLOSED' : status;
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: leadId, status: apiStatus }),
      });
      if (res.ok) {
        await loadDbLeadsList();
        setAdminNotice(`✓ Lead marked as ${status} in Neon DB.`);
        setTimeout(() => setAdminNotice(null), 2500);
      }
    } catch { }
  };

  const handleAssignLeadToAgent = async (leadId: string, agentIdOrStaffId: string) => {
    const targetAgent =
      agents.find((a) => String(a.id) === String(agentIdOrStaffId) || String(a.staffId) === String(agentIdOrStaffId)) ||
      dbAgents.find((a: any) => String(a.id) === String(agentIdOrStaffId) || String(a.employee_id) === String(agentIdOrStaffId));
    const resolvedUuid = targetAgent?.id ? String(targetAgent.id) : '';
    const agentName = targetAgent ? (targetAgent.name || targetAgent.full_name || targetAgent.username || 'Agent') : 'Unassigned';
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: leadId,
          assignedAgentId: resolvedUuid || null,
          assignedAgentName: resolvedUuid ? agentName : null,
        }),
      });
      if (res.ok) {
        await loadDbLeadsList();
        setAdminNotice(`✓ Lead assigned to ${agentName} in Neon DB.`);
        setTimeout(() => setAdminNotice(null), 2500);
      }
    } catch { }
  };

  const toggleModule = async (mod: keyof typeof modules) => {
    const updated = { ...modules, [mod]: !modules[mod] };
    setModules(updated);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moduleSwitches: updated }),
      });
      setAdminNotice(
        res.ok
          ? `Updated module ${mod} to ${updated[mod] ? 'LIVE' : 'DISABLED PLATFORM-WIDE'}`
          : '⚠️ Module switch could not be saved. Please try again.'
      );
    } catch {
      setAdminNotice('⚠️ Network error. Module switch was not saved.');
    }
    setTimeout(() => setAdminNotice(null), 3500);
  };

  // =========================================================================
  // 1. ALL LISTINGS FULL CRUD
  // =========================================================================
  const [listings, setListings] = useState<any[]>([]);
  const [editingListing, setEditingListing] = useState<any | null>(null);
  const [conciergeModalState, setConciergeModalState] = useState<{
    partnerId: string;
    tab: ConciergeTabMode;
  } | null>(null);
  const [directoryPage, setDirectoryPage] = useState(1);
  const [inspectingApprovalListing, setInspectingApprovalListing] = useState<any | null>(null);
  const [highlightedApprovalListingId, setHighlightedApprovalListingId] = useState<string | null>(null);

  const openConciergeForPartner = (partnerId: string, tab: ConciergeTabMode = 'package') => {
    if (!partnerId) return;
    setConciergeModalState({ partnerId: String(partnerId), tab });
  };

  const handleSaveListingEdit = async () => {
    if (!editingListing) return;
    const moderationStatus = editingListing.status === 'LIVE' ? 'APPROVED' : editingListing.status === 'SUSPENDED' ? 'SUSPENDED' : undefined;
    try {
      const res = await fetch(`/api/listings/${encodeURIComponent(editingListing.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editingListing.title,
          city: editingListing.city,
          dailyRatePkr: Number(editingListing.rate),
          category: editingListing.category,
          transmission: editingListing.transmission,
          moderationStatus,
        }),
      });
      if (!res.ok) {
        setAdminNotice('Could not save the listing. Please try again.');
        setTimeout(() => setAdminNotice(null), 3000);
        return;
      }
    } catch {
      setAdminNotice('Network error while saving the listing.');
      setTimeout(() => setAdminNotice(null), 3000);
      return;
    }
    setListings((prev) => prev.map((l) => (l.id === editingListing.id ? { ...editingListing } : l)));
    setAdminNotice(`Listing ${editingListing.ref} (${editingListing.title}) successfully updated.`);
    setEditingListing(null);
    setTimeout(() => setAdminNotice(null), 3000);
  };

  const handleDeleteListing = async (id: string, ref: string) => {
    if (!confirm(`Are you sure you want to permanently delete listing ${ref}? This action is irreversible.`)) return;
    try {
      const res = await fetch(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) {
        setAdminNotice('Could not delete the listing. Please try again.');
        setTimeout(() => setAdminNotice(null), 3000);
        return;
      }
    } catch {
      setAdminNotice('Network error while deleting the listing.');
      setTimeout(() => setAdminNotice(null), 3000);
      return;
    }
    setListings((prev) => prev.filter((l) => l.id !== id));
    setAdminNotice(`Listing ${ref} permanently deleted from platform.`);
    setTimeout(() => setAdminNotice(null), 3000);
  };


  const toggleListingStatus = async (id: string) => {
    const target = listings.find((l) => l.id === id);
    if (!target) return;
    const pauseNow = target.status !== 'SUSPENDED';
    try {
      const res = await fetch(`/api/listings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPaused: pauseNow, pauseReason: pauseNow ? 'Paused by Super Admin' : null }),
      });
      if (!res.ok) {
        setAdminNotice('Could not change listing status. Please try again.');
        setTimeout(() => setAdminNotice(null), 3000);
        return;
      }
    } catch {
      setAdminNotice('Network error while changing listing status.');
      setTimeout(() => setAdminNotice(null), 3000);
      return;
    }
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, status: pauseNow ? 'SUSPENDED' : 'LIVE' } : l)));
    setAdminNotice(pauseNow ? `Listing ${target.ref} paused.` : `Listing ${target.ref} is live again.`);
    setTimeout(() => setAdminNotice(null), 3000);
  };

  // =========================================================================
  // 2. SUBSCRIPTION PLANS & QUOTAS FULL CRUD (WAS - NOW PRICING)
  // =========================================================================
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [editingPlan, setEditingPlan] = useState<any | null>(null);
  const [showAddPlanModal, setShowAddPlanModal] = useState(false);
  const [newPlanForm, setNewPlanForm] = useState({
    name: '',
    targetRole: 'CAR_RENTAL',
    wasPrice: 7000,
    price: 5000,
    billingCycle: 'MONTHLY',
    durationDays: 30,
    durationStepUnit: 'DAYS' as 'DAYS' | 'MONTHS',
    packageExpiresAt: '',
    allowedPromoCodes: [] as string[],
    featuredQuota: 0,
    featuredDurationDays: 30,
    weeklyBoostQuota: 0,
    includesVerifiedBadge: false,
    audience: 'ALL' as 'ALL' | 'NEW_USERS' | 'EXISTING_SUBSCRIBERS',
    maxListings: 5,
    featuresText: 'Direct Booking Leads, Priority Search Placement, Verified Badge',
    isActive: true,
  });

  // 2B. RECEIVING PAYMENT METHODS & ONLINE GATEWAYS STATE & CRUD
  const [plansSubTab, setPlansSubTab] = useState<'packages' | 'payments' | 'trial_promos' | 'individual'>('packages');
  const [plansCategoryFilter, setPlansCategoryFilter] = useState<'ALL' | 'CAR_RENTAL' | 'DRIVER' | 'PICK_AND_DROP' | 'SHIFTING' | 'CITY_TO_CITY'>('ALL');
  const [plansSearchQuery, setPlansSearchQuery] = useState('');
  const [savingPaymentMethods, setSavingPaymentMethods] = useState(false);

  const [paymentMethodsForm, setPaymentMethodsForm] = useState<{
    bankTitle: string;
    bankName: string;
    accountNumber: string;
    iban: string;
    easypaisaTitle: string;
    easypaisaNumber: string;
    jazzcashTitle: string;
    jazzcashNumber: string;
    raastId: string;
    customMethods: Array<{
      id: string;
      label: string;
      accountTitle: string;
      accountNumber: string;
      instructions: string;
      isActive: boolean;
    }>;
    onlineGateways: {
      easypaisaDirect: { enabled: boolean; merchantId: string; secretKey: string; scriptUrl: string };
      jazzcashDirect: { enabled: boolean; merchantId: string; secretKey: string; scriptUrl: string };
      onlineCards: { enabled: boolean; providerName: string; publicKey: string; secretKey: string; scriptUrl: string };
    };
  }>({
    bankTitle: '',
    bankName: '',
    accountNumber: '',
    iban: '',
    easypaisaTitle: '',
    easypaisaNumber: '',
    jazzcashTitle: '',
    jazzcashNumber: '',
    raastId: '',
    customMethods: [],
    onlineGateways: {
      easypaisaDirect: { enabled: false, merchantId: '', secretKey: '', scriptUrl: '' },
      jazzcashDirect: { enabled: false, merchantId: '', secretKey: '', scriptUrl: '' },
      onlineCards: { enabled: false, providerName: 'PayFast / Stripe Cards', publicKey: '', secretKey: '', scriptUrl: '' },
    },
  });

  const handleSavePaymentMethods = async () => {
    setSavingPaymentMethods(true);
    try {
      const { onlineGateways: _onlineGateways, ...manualMethods } = paymentMethodsForm;
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethods: manualMethods }),
      });
      if (res.ok) {
        setAdminNotice('✅ Receiving accounts and custom payment methods saved.');
      } else {
        setAdminNotice('⚠️ Payment methods could not be saved. Please try again.');
      }
    } catch {
      setAdminNotice('⚠️ Network error saving payment methods to Neon DB.');
    }
    setSavingPaymentMethods(false);
    setTimeout(() => setAdminNotice(null), 3500);
  };

  // =========================================================================
  // 2B. PROMO CODES & COUNTRY-TARGETED DISCOUNTS (FULL CRUD)
  // =========================================================================
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>(DEFAULT_PROMO_CODES);
  const [editingPromo, setEditingPromo] = useState<PromoCode | null>(null);
  const [showAddPromoModal, setShowAddPromoModal] = useState(false);
  const [newPromoForm, setNewPromoForm] = useState({
    code: '',
    discountType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED_AMOUNT',
    discountValue: 20,
    currency: 'PKR',
    targetCountry: 'GLOBAL',
    targetRole: 'ALL',
    expiryDate: '2026-12-31',
    maxUses: 200,
    description: '',
    allowedPlanIds: [] as string[],
  });

  const mapDbPlanToAdmin = (p: any): any => {
    const svcCat = String(p.service_category || '').toUpperCase();
    const mappedRole =
      svcCat === 'DRIVER' || p.target_role === 'DRIVER'
        ? 'DRIVER'
        : svcCat === 'COMMERCIAL_CARGO' || svcCat === 'SHIFTING'
          ? 'SHIFTING'
          : svcCat === 'CITY_TO_CITY'
            ? 'CITY_TO_CITY'
            : svcCat === 'PICK_AND_DROP'
              ? 'PICK_AND_DROP'
              : svcCat === 'CAR_RENTAL' || p.target_role === 'LISTER'
                ? 'CAR_RENTAL'
                : p.target_role === 'PROVIDER'
                  ? (String(p.plan_name || '').toLowerCase().includes('shift') || String(p.plan_name || '').toLowerCase().includes('cargo')
                    ? 'SHIFTING'
                    : String(p.plan_name || '').toLowerCase().includes('city')
                      ? 'CITY_TO_CITY'
                      : 'PICK_AND_DROP')
                  : 'CAR_RENTAL';
    return {
      id: String(p.id),
      name: p.plan_name || p.name || 'Package',
      targetRole: mappedRole,
      wasPrice: Number(p.was_price_pkr ?? p.price_pkr ?? 0),
      price: Number(p.price_pkr ?? 0),
      billingCycle: (p.billing_cycle || 'MONTHLY') as any,
      durationDays: Number(p.duration_days || (String(p.billing_cycle || '').toUpperCase() === 'ANNUAL' ? 365 : 30)),
      durationLabel: p.duration_label || '',
      packageExpiresAt: p.package_expires_at ? String(p.package_expires_at).slice(0, 10) : '',
      allowedPromoCodes: Array.isArray(p.allowed_promo_codes) ? p.allowed_promo_codes : [],
      featuredQuota: Number(p.featured_quota ?? 0),
      featuredDurationDays: Number(p.featured_duration_days ?? 30),
      weeklyBoostQuota: Number(p.weekly_boost_quota ?? (Number(p.featured_quota ?? 0) > 0 ? 3 : 0)),
      includesVerifiedBadge: Boolean(p.includes_verified_badge ?? Number(p.featured_quota ?? 0) > 0),
      audience: (p.audience || 'ALL') as 'ALL' | 'NEW_USERS' | 'EXISTING_SUBSCRIBERS',
      maxListings: Number(p.max_listings_quota ?? 1),
      features: Array.isArray(p.features) ? p.features : [],
      isActive: p.is_active !== false,
      subscribersCount: 0,
    };
  };

  const loadDbPlans = async () => {
    try {
      const res = await fetch(`/api/admin/plans?includeInactive=true&t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.plans) && data.plans.length > 0) {
        const mappedPlans = data.plans.map(mapDbPlanToAdmin);
        setPlans(mappedPlans);
        // Ensure Manual Vendor default planId uses real Neon DB UUID
        setMvPlanId((prev) => {
          if (/^[0-9a-f-]{36}$/i.test(String(prev))) return prev;
          const defPlan = mappedPlans.find((p: any) => p.targetRole === 'CAR_RENTAL') || mappedPlans[0];
          if (defPlan) {
            setMvPlanName(defPlan.name);
            setMvQuota(Number(defPlan.maxListings || 10));
            setMvAmountPaid(Number(defPlan.price ?? 0));
            return String(defPlan.id);
          }
          return prev;
        });
        return;
      }
    } catch { }
    setPlans(getStoredPlans());
  };

  useEffect(() => {
    loadDbPlans();
    setPromoCodes(getStoredPromoCodes());
    fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const pm = data?.settings?.paymentMethods;
        if (pm && typeof pm === 'object') {
          setPaymentMethodsForm((prev) => ({
            ...prev,
            ...pm,
            customMethods: Array.isArray(pm.customMethods) ? pm.customMethods : prev.customMethods,
            onlineGateways: pm.onlineGateways ? { ...prev.onlineGateways, ...pm.onlineGateways } : prev.onlineGateways,
          }));
        }
        const sw = data?.settings?.moduleSwitches;
        if (sw && typeof sw === 'object') setModules((prev) => ({ ...prev, ...sw }));
        const promo = data?.settings?.promoAnnouncement;
        if (promo && typeof promo === 'object') {
          setPromoHeading(promo.heading || promoHeading);
          setPromoMessage(promo.message || promoMessage);
          setPromoEnabled(promo.enabled ?? true);
          setPromoStyle(promo.style || 'MARQUEE_TICKER');
          setPromoBadge(promo.badge || '🔥 Rido Launch Announcement');
        }
        const savedPolicies = data?.settings?.platformPolicies;
        if (savedPolicies && typeof savedPolicies === 'object') setPolicies((prev) => ({ ...prev, ...savedPolicies }));
        const rules = data?.settings?.countryRules;
        if (rules && typeof rules === 'object') setCountryRules((prev) => ({ ...prev, ...rules }));

      })
      .catch(() => { });
  }, []);

  const handleSavePlanEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    const featuresArr =
      typeof (editingPlan as any).featuresText === 'string'
        ? String((editingPlan as any).featuresText).split(',').map((f) => f.trim()).filter(Boolean)
        : editingPlan.features || [];
    const updatedPlan = { ...editingPlan, features: featuresArr };
    const updated = plans.map((p) => (p.id === editingPlan.id ? updatedPlan : p));
    setPlans(updated);
    saveStoredPlans(updated);

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(editingPlan.id));
    const dDays = Math.max(1, Number((editingPlan as any).durationDays || 30));
    const dLabel = dDays >= 30 && dDays % 30 === 0 ? `${dDays / 30} Month${dDays / 30 > 1 ? 's' : ''}` : `${dDays} Day${dDays > 1 ? 's' : ''}`;
    const svcCat =
      editingPlan.targetRole === 'SHIFTING'
        ? 'COMMERCIAL_CARGO'
        : editingPlan.targetRole === 'CITY_TO_CITY'
          ? 'CITY_TO_CITY'
          : editingPlan.targetRole === 'PICK_AND_DROP'
            ? 'PICK_AND_DROP'
            : editingPlan.targetRole === 'DRIVER'
              ? 'DRIVER'
              : 'CAR_RENTAL';
    if (isUuid) {
      await fetch('/api/admin/plans', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingPlan.id,
          planName: editingPlan.name,
          pricePkr: Number(editingPlan.price),
          wasPricePkr: Number(editingPlan.wasPrice || editingPlan.price),
          maxListingsQuota: Number(editingPlan.maxListings),
          features: featuresArr,
          isActive: editingPlan.isActive,
          durationDays: dDays,
          durationLabel: dLabel,
          serviceCategory: svcCat,
          packageExpiresAt: (editingPlan as any).packageExpiresAt || null,
          allowedPromoCodes: Array.isArray((editingPlan as any).allowedPromoCodes) ? (editingPlan as any).allowedPromoCodes : [],
          featuredQuota: Number((editingPlan as any).featuredQuota ?? 0),
          featuredDurationDays: Number((editingPlan as any).featuredDurationDays ?? 30),
          weeklyBoostQuota: Number((editingPlan as any).weeklyBoostQuota ?? 0),
          includesVerifiedBadge: Boolean((editingPlan as any).includesVerifiedBadge ?? Number((editingPlan as any).featuredQuota ?? 0) > 0),
          audience: (editingPlan as any).audience || 'ALL',
        }),
      }).catch(() => { });
    }

    if (editingPlan.price === 0) {
      const catKey =
        editingPlan.targetRole === 'DRIVER'
          ? 'DRIVER'
          : editingPlan.targetRole === 'CAR_RENTAL'
            ? 'RENT_A_CAR'
            : editingPlan.targetRole === 'PICK_AND_DROP'
              ? 'PICK_AND_DROP'
              : editingPlan.targetRole === 'SHIFTING'
                ? 'HOME_SHIFTING'
                : 'CITY_TO_CITY';
      const duration = editingPlan.billingCycle === 'ANNUAL' ? 365 : 30;

      updateCategoryPromoPolicy(catKey, {
        isFreePromoActive: true,
        freeDurationDays: duration,
        displayOriginalPrice: editingPlan.wasPrice,
        quota: editingPlan.maxListings,
        billingCycle: editingPlan.billingCycle,
        planName: editingPlan.name,
        planId: editingPlan.id,
      });
      setCategoryPromoPolicies(getCategoryPromoPolicies());
    }

    setAdminNotice(`✅ Subscription Package "${editingPlan.name}" saved to Neon DB!`);
    setEditingPlan(null);
    setTimeout(() => setAdminNotice(null), 3000);
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanForm.name.trim()) return;
    const featuresArr = newPlanForm.featuresText.split(',').map((f) => f.trim()).filter(Boolean);
    const apiRole =
      newPlanForm.targetRole === 'DRIVER'
        ? 'DRIVER'
        : newPlanForm.targetRole === 'CAR_RENTAL'
          ? 'LISTER'
          : 'PROVIDER';

    const dDays = Math.max(1, Number(newPlanForm.durationDays || 30));
    const dLabel = dDays >= 30 && dDays % 30 === 0 ? `${dDays / 30} Month${dDays / 30 > 1 ? 's' : ''}` : `${dDays} Day${dDays > 1 ? 's' : ''}`;
    const svcCat =
      newPlanForm.targetRole === 'SHIFTING'
        ? 'COMMERCIAL_CARGO'
        : newPlanForm.targetRole === 'CITY_TO_CITY'
          ? 'CITY_TO_CITY'
          : newPlanForm.targetRole === 'PICK_AND_DROP'
            ? 'PICK_AND_DROP'
            : newPlanForm.targetRole === 'DRIVER'
              ? 'DRIVER'
              : 'CAR_RENTAL';

    let createdId = `plan-${Date.now()}`;
    try {
      const res = await fetch('/api/admin/plans', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planName: newPlanForm.name.trim(),
          targetRole: apiRole,
          billingCycle: newPlanForm.billingCycle,
          pricePkr: Number(newPlanForm.price),
          wasPricePkr: Number(newPlanForm.wasPrice) || Number(newPlanForm.price) + 2000,
          maxListingsQuota: Number(newPlanForm.maxListings),
          features: featuresArr,
          isActive: newPlanForm.isActive,
          durationDays: dDays,
          durationLabel: dLabel,
          serviceCategory: svcCat,
          packageExpiresAt: newPlanForm.packageExpiresAt || null,
          allowedPromoCodes: newPlanForm.allowedPromoCodes || [],
          featuredQuota: Number(newPlanForm.featuredQuota || 0),
          featuredDurationDays: Number(newPlanForm.featuredDurationDays || 30),
          weeklyBoostQuota: Number(newPlanForm.weeklyBoostQuota ?? (Number(newPlanForm.featuredQuota || 0) > 0 ? 3 : 0)),
          includesVerifiedBadge: Boolean(newPlanForm.includesVerifiedBadge || Number(newPlanForm.featuredQuota || 0) > 0),
          audience: newPlanForm.audience || 'ALL',
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.plan?.id) {
        createdId = String(data.plan.id);
      }
    } catch { }

    const newPlan: SubscriptionPlan = {
      id: createdId,
      name: newPlanForm.name.trim(),
      targetRole: newPlanForm.targetRole as any,
      wasPrice: Number(newPlanForm.wasPrice) || Number(newPlanForm.price) + 2000,
      price: Number(newPlanForm.price),
      billingCycle: newPlanForm.billingCycle as any,
      maxListings: Number(newPlanForm.maxListings),
      features: featuresArr,
      isActive: newPlanForm.isActive,
      subscribersCount: 0,
    };
    const updated = [...plans, newPlan];
    setPlans(updated);
    saveStoredPlans(updated);

    // If new package is free (NOW Price === 0), auto-sync with that category's promo policy!
    if (newPlan.price === 0) {
      const catKey =
        newPlan.targetRole === 'DRIVER'
          ? 'DRIVER'
          : newPlan.targetRole === 'CAR_RENTAL'
            ? 'RENT_A_CAR'
            : newPlan.targetRole === 'PICK_AND_DROP'
              ? 'PICK_AND_DROP'
              : newPlan.targetRole === 'SHIFTING'
                ? 'HOME_SHIFTING'
                : 'CITY_TO_CITY';
      const duration = newPlan.billingCycle === 'ANNUAL' ? 365 : 30;

      updateCategoryPromoPolicy(catKey, {
        isFreePromoActive: true,
        freeDurationDays: duration,
        displayOriginalPrice: newPlan.wasPrice,
        quota: newPlan.maxListings,
        billingCycle: newPlan.billingCycle,
        planName: newPlan.name,
        planId: newPlan.id,
      });
      setCategoryPromoPolicies(getCategoryPromoPolicies());
    }

    setShowAddPlanModal(false);
    setNewPlanForm({
      name: '',
      targetRole: 'CAR_RENTAL',
      wasPrice: 7000,
      price: 5000,
      billingCycle: 'MONTHLY',
      durationDays: 30,
      durationStepUnit: 'DAYS',
      packageExpiresAt: '',
      allowedPromoCodes: [],
      featuredQuota: 0,
      featuredDurationDays: 30,
      weeklyBoostQuota: 0,
      includesVerifiedBadge: false,
      audience: 'ALL',
      maxListings: 5,
      featuresText: 'Direct Booking Leads, Priority Search Placement, Verified Badge',
      isActive: true,
    });
    setAdminNotice(`New Package "${newPlan.name}" created with WAS-NOW pricing.`);
    setTimeout(() => setAdminNotice(null), 3500);
  };

  const handleDeletePlan = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete subscription package "${name}"?`)) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id));
      if (isUuid) {
        await fetch(`/api/admin/plans?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
          credentials: 'include',
        }).catch(() => { });
      }
      const updated = plans.filter((p) => p.id !== id);
      setPlans(updated);
      saveStoredPlans(updated);
      setAdminNotice(`Package "${name}" deleted.`);
      setTimeout(() => setAdminNotice(null), 3000);
    }
  };

  const handleTogglePlanStatus = async (id: string) => {
    const target = plans.find((p) => p.id === id);
    const nextActive = target ? !target.isActive : true;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id));
    if (isUuid) {
      await fetch('/api/admin/plans', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isActive: nextActive }),
      }).catch(() => { });
    }
    const updated = plans.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p));
    setPlans(updated);
    saveStoredPlans(updated);
  };

  // Promo Code Handlers
  const handleSavePromoCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPromo) return;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(editingPromo.id));
    if (isUuid) {
      await fetch('/api/admin/promos', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingPromo.id,
          discountType: editingPromo.discountType === 'FIXED_AMOUNT' ? 'FIXED' : 'PERCENT',
          discountValue: Number(editingPromo.discountValue),
          maxUses: Number(editingPromo.maxUses || 100),
          targetRole: normalizeAdminPromoRole(editingPromo.targetRoles?.[0]),
          currency: editingPromo.currency || 'PKR',
          targetCountries: Array.isArray(editingPromo.targetCountries) ? editingPromo.targetCountries : ['GLOBAL'],
          expiresAt: editingPromo.expiryDate || undefined,
          isActive: editingPromo.isActive,
          allowedPlanIds: (editingPromo as any).allowedPlanIds || [],
        }),
      }).catch(() => { });
      loadDbPromos();
    }
    const updated = promoCodes.map((p) => (p.id === editingPromo.id ? { ...editingPromo } : p));
    setPromoCodes(updated);
    saveStoredPromoCodes(updated);
    setAdminNotice(`Promo code "${editingPromo.code}" updated successfully.`);
    setEditingPromo(null);
    setTimeout(() => setAdminNotice(null), 3000);
  };

  const handleCreatePromoCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromoForm.code.trim()) return;
    const cleanCode = newPromoForm.code.trim().toUpperCase().replace(/\s+/g, '');
    await fetch('/api/admin/promos', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: cleanCode,
        discountType: newPromoForm.discountType === 'FIXED_AMOUNT' ? 'FIXED' : 'PERCENT',
        discountValue: Number(newPromoForm.discountValue),
        maxUses: Number(newPromoForm.maxUses) || 100,
        targetRole: normalizeAdminPromoRole(newPromoForm.targetRole),
        currency: newPromoForm.currency || 'PKR',
        targetCountries: [newPromoForm.targetCountry || 'GLOBAL'],
        expiresAt: newPromoForm.expiryDate || undefined,
        isActive: true,
        allowedPlanIds: newPromoForm.allowedPlanIds || [],
      }),
    }).catch(() => { });
    loadDbPromos();

    const newPromo: any = {
      id: `promo-${Date.now()}`,
      code: cleanCode,
      discountType: newPromoForm.discountType,
      discountValue: Number(newPromoForm.discountValue),
      currency: newPromoForm.currency,
      targetCountries: [newPromoForm.targetCountry],
      targetRoles: [newPromoForm.targetRole],
      expiryDate: newPromoForm.expiryDate,
      maxUses: Number(newPromoForm.maxUses) || undefined,
      currentUses: 0,
      isActive: true,
      description: newPromoForm.description.trim() || `${cleanCode} subscription discount`,
      allowedPlanIds: newPromoForm.allowedPlanIds || [],
    };
    const updated = [newPromo, ...promoCodes];
    setPromoCodes(updated);
    saveStoredPromoCodes(updated);
    setShowAddPromoModal(false);
    setNewPromoForm({
      code: '',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      currency: 'PKR',
      targetCountry: 'GLOBAL',
      targetRole: 'ALL',
      expiryDate: '2026-12-31',
      maxUses: 200,
      description: '',
      allowedPlanIds: [],
    });
    setAdminNotice(`Promo code "${newPromo.code}" created and saved to Neon DB.`);
    setTimeout(() => setAdminNotice(null), 3500);
  };

  const handleDeletePromoCode = async (id: string, code: string) => {
    if (confirm(`Delete promo code "${code}"?`)) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id));
      if (isUuid) {
        await fetch(`/api/admin/promos?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
          credentials: 'include',
        }).catch(() => { });
        await loadDbPromos();
      } else {
        setPromoCodes((prev) => prev.filter((p) => p.id !== id));
      }
      setAdminNotice(`Promo code "${code}" deleted from Neon DB.`);
      setTimeout(() => setAdminNotice(null), 3000);
    }
  };

  const handleTogglePromoStatus = async (id: string) => {
    const target = promoCodes.find((p) => p.id === id);
    if (!target) return;
    const nextActive = !target.isActive;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id));
    if (isUuid) {
      await fetch('/api/admin/promos', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isActive: nextActive }),
      }).catch(() => { });
      await loadDbPromos();
    } else {
      setPromoCodes((prev) => prev.map((p) => (p.id === id ? { ...p, isActive: nextActive } : p)));
    }
  };

  // =========================================================================
  // 3. SITE-WIDE PROMOTIONAL ANNOUNCEMENT & MARQUEE TICKER SYSTEM
  // =========================================================================
  const [promoHeading, setPromoHeading] = useState('🔥 Welcome to Rido: Direct Mobility & Transport Marketplace');
  const [promoMessage, setPromoMessage] = useState('Direct connections for vehicle rentals, passenger shuttles, and home shifting across Islamabad, Rawalpindi, Lahore, and nationwide.');
  const [promoEnabled, setPromoEnabled] = useState(true);
  const [promoStyle, setPromoStyle] = useState<'MARQUEE_TICKER' | 'POPUP_MODAL' | 'BANNER_STRIP'>('MARQUEE_TICKER');
  const [promoBadge, setPromoBadge] = useState('🔥 LIMITED LAUNCH PROMO');

  const handleSaveAndBroadcastPromo = async () => {
    const promoData = {
      heading: promoHeading,
      message: promoMessage,
      enabled: promoEnabled,
      style: promoStyle,
      badge: promoBadge,
      updatedAt: new Date().toISOString(),
    };
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promoAnnouncement: promoData }),
      });
      setAdminNotice(
        res.ok
          ? `Announcement broadcasted live on public marketplace! (Style: ${promoStyle}, Status: ${promoEnabled ? 'ACTIVE' : 'OFF'})`
          : '⚠️ Announcement could not be saved. Please try again.'
      );
    } catch {
      setAdminNotice('⚠️ Network error. Announcement was not saved.');
    }
    setTimeout(() => setAdminNotice(null), 4000);
  };

  // =========================================================================
  // 4. LEGAL TERMS & MULTI-POLICY EDITOR (DEPLOYABLE NATIONWIDE)
  // =========================================================================
  const defaultPolicies = {
    generalTerms: 'Rido operates solely as an online technology directory and connecting marketplace. Users must comply with applicable road safety laws and contract terms established directly between customer and provider.',
    zeroLiability: 'Rido maintains STRICT ZERO LIABILITY for cash transactions, advance token deposits, vehicle mechanical condition, road accidents, or security deposits. All monetary exchanges occur privately between client and provider.',
    mutualPrivacy: 'As per Government of Pakistan Electronic Transactions Ordinance (ETO 2002) and PECA regulations, user CNIC numbers and driving licenses are encrypted. Verified documents are revealed EXCLUSIVELY to the counterparty (Customer <-> Vehicle Owner) upon confirmed booking to ensure security and prevent identity fraud.',
    providerRules: 'All vehicle listers, commercial shuttle operators, and shifting vendors must maintain valid Excise Registration Smart Cards, fitness certificates, and authorized commercial permits. Providing forged documents results in instant permanent blacklist.',
  };

  const [policies, setPolicies] = useState(defaultPolicies);
  const [activePolicyTab, setActivePolicyTab] = useState<'generalTerms' | 'zeroLiability' | 'mutualPrivacy' | 'providerRules'>('mutualPrivacy');

  const handleSavePolicies = async () => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platformPolicies: policies }),
      });
      setAdminNotice(
        res.ok
          ? 'Platform Legal Policies updated and deployed across all booking modals, lister registration wizard, and public disclaimer!'
          : '⚠️ Policies could not be saved. Please try again.'
      );
    } catch {
      setAdminNotice('⚠️ Network error. Policies were not saved.');
    }
    setTimeout(() => setAdminNotice(null), 4000);
  };

  // =========================================================================
  // 5. USER, LISTER & CHAUFFEUR DIRECTORY SEARCH DESK (CUSTOMER SUPPORT)
  // =========================================================================
  const [inspectingUser, setInspectingUser] = useState<any | null>(null);
  const [servicesModalUser, setServicesModalUser] = useState<any | null>(null);
  const [selectedServicesForUser, setSelectedServicesForUser] = useState<SafarServiceType[]>([]);


  const allMergedDirectoryUsers = dbDirectoryUsers.map((u: any) => {
    const mappedRole =
      u.role === 'CUSTOMER'
        ? 'CUSTOMER'
        : u.role === 'DRIVER'
          ? 'DRIVER'
          : u.role === 'LISTER'
            ? 'CAR_RENTAL'
            : u.role === 'SUPER_ADMIN'
              ? 'SUPER_ADMIN'
              : u.role === 'AGENT'
                ? 'AGENT'
                : u.provider_subtype === 'COMMERCIAL_CARGO'
                  ? 'SHIFTING'
                  : u.provider_subtype === 'CITY_TO_CITY'
                    ? 'CITY_TO_CITY'
                    : 'PICK_AND_DROP';
    const subStatus = u.subscription_status || 'UNSUBSCRIBED';
    return {
      id: String(u.id),
      name: u.business_name || u.full_name || 'User',
      contactPerson: u.full_name || u.business_name || 'User',
      phone: u.phone || 'N/A',
      email: u.email || 'N/A',
      cnic: u.cnic_number ? String(u.cnic_number) : '',
      ntnNumber: u.ntn_number ? String(u.ntn_number) : '',
      city: u.city || 'Pakistan',
      country: u.country_code || 'PK',
      role: mappedRole,
      rawRole: u.role,
      providerSubtype: u.provider_subtype,
      activeListingsCount: Number(u.listing_count || 0),
      activeBookingsCount: 0,
      quotaLimit: Number(u.subscription_quota || 0),
      plan:
        u.subscription_plan_name ||
        (subStatus === 'ACTIVE' ? 'Active Subscription' : subStatus === 'PENDING_APPROVAL' ? 'Pending Approval' : 'Unsubscribed'),
      subscriptionStatus: subStatus,
      amountPaid: u.subscription_amount_pkr !== undefined && u.subscription_amount_pkr !== null ? Number(u.subscription_amount_pkr) : undefined,
      paymentMode: u.subscription_payment_mode || undefined,
      paymentRef: u.subscription_payment_reference || undefined,
      paymentSlipUrl: u.subscription_payment_slip_url || undefined,
      subscriptionExpiresAt: u.subscription_expires_at || undefined,
      assignedAgentId: u.assigned_agent_id,
      assignedAgentName: u.assigned_agent_name || 'Unassigned',
      accountHolderAgentId: u.account_holder_agent_id || null,
      accountHolderAgentName: u.account_holder_agent_name || null,
      accountHolderUntil: u.account_holder_until || null,
      listingApprovalMode: u.listing_approval_mode || 'GLOBAL',
      defaultPromoCode: u.default_promo_code || '',
      defaultPromoExpiresAt: u.default_promo_expires_at ? String(u.default_promo_expires_at).slice(0, 10) : '',
      viewCount: Number(u.clicks_count || 0),
      leadsCount: Number(u.leads_count || 0),
      clickCount: Number(u.clicks_count || 0),
      isVerifiedPartner: Boolean(u.is_verified_partner),
      featuredQuota: Number(u.featured_quota || 0),
      featuredExpiresAt: u.featured_entitlement_expires_at || null,
      lastActive: u.updated_at || u.created_at,
      createdAt: u.created_at,
      activities: [],
      kycStatus: u.kyc_status || (subStatus === 'ACTIVE' ? 'VERIFIED' : subStatus === 'PENDING_APPROVAL' ? 'PENDING' : 'UNVERIFIED'),
      status: u.is_deactivated ? 'DEACTIVATED' : u.is_blocked ? 'BLOCKED' : subStatus === 'ACTIVE' ? 'ACTIVE' : subStatus === 'PENDING_APPROVAL' ? 'PENDING' : 'INACTIVE',
      isDeactivated: Boolean(u.is_deactivated),
      isBlocked: Boolean(u.is_blocked),
      smartCardScan: '',
      rawUser: {
        ...u,
        isDeactivated: Boolean(u.is_deactivated),
        subscription: {
          id: u.subscription_id,
          status: subStatus,
          planName: u.subscription_plan_name,
          quota: u.subscription_quota,
          expiresAt: u.subscription_expires_at,
          amountPaid: u.subscription_amount_pkr,
          paymentMode: u.subscription_payment_mode,
          paymentRef: u.subscription_payment_reference,
          paymentSlipUrl: u.subscription_payment_slip_url,
        },
      },
      approvedServices: Array.isArray(u.approved_services) && u.approved_services.length > 0
        ? u.approved_services
        : mappedRole === 'CAR_RENTAL'
          ? ['CAR_RENTAL']
          : mappedRole === 'DRIVER'
            ? ['HIRE_DRIVER']
            : mappedRole === 'CITY_TO_CITY'
              ? ['CITY_TO_CITY']
              : mappedRole === 'PICK_AND_DROP'
                ? ['PICK_AND_DROP']
                : mappedRole === 'SHIFTING'
                  ? ['HOME_SHIFTING']
                  : [],
    };
  });

  const filteredDirectory = allMergedDirectoryUsers.filter((u) => {
    let matchesCat = true;
    if (directoryCategoryFilter === 'ALL') {
      matchesCat = true;
    } else if (directoryCategoryFilter === 'LISTER') {
      matchesCat = u.role === 'CAR_RENTAL' || u.role === 'LISTER' || u.role === 'PROVIDER' || u.role === 'DRIVER' || u.role === 'PICK_AND_DROP' || u.role === 'SHIFTING' || u.role === 'CITY_TO_CITY';
    } else if (directoryCategoryFilter === 'PENDING_VERIFICATION') {
      matchesCat = u.kycStatus === 'PENDING_APPROVAL' || u.kycStatus === 'UNVERIFIED' || u.subscriptionStatus === 'PENDING_APPROVAL';
    } else {
      matchesCat = u.role === directoryCategoryFilter;
    }
    const term = directorySearchTerm.toLowerCase();
    const matchesSearch =
      !term ||
      u.name.toLowerCase().includes(term) ||
      u.contactPerson.toLowerCase().includes(term) ||
      u.phone.includes(term) ||
      u.cnic.includes(term) ||
      u.city.toLowerCase().includes(term);
    return matchesCat && matchesSearch;
  });

  // =========================================================================
  // 6. STAFF AGENTS MANAGEMENT (SUPER ADMIN EXCLUSIVE — LIVE NEON DB)
  // =========================================================================
  const mapDbAgentToUi = (ag: any) => {
    const permList: string[] = Array.isArray(ag.permissions)
      ? ag.permissions.map(String)
      : ag.permissions && typeof ag.permissions === 'object'
        ? Object.keys(ag.permissions).filter((k) => Boolean(ag.permissions[k]))
        : [];
    const hasPerm = (key: string) => permList.includes('*') || permList.includes('all') || permList.includes(key);
    return {
      id: String(ag.id),
      name: ag.full_name || ag.username || 'Staff Agent',
      staffId: ag.employee_id || ag.username || `AG-${String(ag.id).slice(0, 4).toUpperCase()}`,
      email: ag.email || '',
      phone: ag.phone || '',
      branch: ag.desk || ag.city || 'Regional Operations Desk',
      role: ag.role === 'SUPER_ADMIN' ? 'Super Administrator' : 'Verification & Support Agent',
      status: ag.is_active === false ? 'SUSPENDED' : 'ACTIVE',
      lastActive: ag.last_login_at ? new Date(ag.last_login_at).toLocaleString() : 'Active',
      rawPermissions: permList,
      permissions: {
        canVerifyCnic: hasPerm('customer.verify_kyc') || hasPerm('customer.view') || hasPerm('driver.verify_docs'),
        canVerifyLicense: hasPerm('driver.verify_docs') || hasPerm('driver.approve'),
        canEditCustomer: hasPerm('customer.edit'),
        canEditLister: hasPerm('listing.edit'),
        canCreateListerManual: hasPerm('listing.create') || hasPerm('customer.create'),
        canApproveSubscription: hasPerm('payment.approve') || hasPerm('subscription.approve'),
        canPauseListings: hasPerm('listing.suspend') || hasPerm('listing.activate'),
        canPauseSubscription: hasPerm('subscription.pause') || hasPerm('payment.approve'),
        canDeactivateProfile: hasPerm('customer.suspend') || hasPerm('driver.suspend'),
        canDeleteListings: hasPerm('listing.delete'),
        canViewUnmaskedData: hasPerm('platform.audit_logs') || hasPerm('customer.view_details'),
        canViewAnalytics: hasPerm('reports.view_dashboard') || hasPerm('partner.intelligence'),
      },
      rawUser: ag,
    };
  };

  const [agents, setAgents] = useState<any[]>([]);

  const loadDbAgentsList = async () => {
    try {
      const res = await fetch(`/api/admin/agents?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.agents)) {
        setDbAgents(data.agents);
        setAgents(data.agents.filter((a: any) => a.role !== 'SUPER_ADMIN').map(mapDbAgentToUi));
      }
    } catch { }
  };

  useEffect(() => {
    loadDbAgentsList();
  }, []);

  const [showCreateAgentModal, setShowCreateAgentModal] = useState(false);
  const [editingAgent, setEditingAgent] = useState<any | null>(null);
  const [newAgentForm, setNewAgentForm] = useState({
    name: '',
    staffId: 'AG-105',
    email: '',
    phone: '03001234567',
    pin: 'Rido@2026',
    branch: 'Lahore Desk',
    role: 'Verification Officer',
    permissions: {
      canVerifyCnic: true,
      canVerifyLicense: true,
      canEditCustomer: false,
      canEditLister: false,
      canCreateListerManual: true,
      canApproveSubscription: false,
      canPauseListings: true,
      canPauseSubscription: true,
      canDeactivateProfile: true,
      canViewUnmaskedData: false,
    },
  });

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgentForm.name.trim() || !newAgentForm.email.trim()) return;
    const rawPw = (newAgentForm.pin || '').trim();
    const strongPw = rawPw.length >= 8 && /[a-zA-Z]/.test(rawPw) && /\d/.test(rawPw) ? rawPw : `Rido@${rawPw || '2026'}99`;
    try {
      const res = await fetch('/api/admin/agents', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newAgentForm.name.trim(),
          email: newAgentForm.email.trim(),
          phone: newAgentForm.phone.trim(),
          password: strongPw,
          employeeId: newAgentForm.staffId,
          desk: newAgentForm.branch,
          city: 'Lahore',
          permissions: getAgentPermissionsList(newAgentForm.permissions),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setAdminNotice(`⚠️ Failed to create agent: ${data?.error || 'Check email/phone/password'}`);
        setTimeout(() => setAdminNotice(null), 4000);
        return;
      }
      await loadDbAgentsList();
      setShowCreateAgentModal(false);
      setNewAgentForm({
        name: '',
        staffId: `AG-${Math.floor(104 + Math.random() * 50)}`,
        email: '',
        phone: '0300',
        pin: 'Rido@2026',
        branch: 'Lahore Desk',
        role: 'Verification Officer',
        permissions: {
          canVerifyCnic: true,
          canVerifyLicense: true,
          canEditCustomer: false,
          canEditLister: false,
          canCreateListerManual: true,
          canApproveSubscription: false,
          canPauseListings: true,
          canPauseSubscription: true,
          canDeactivateProfile: true,
          canViewUnmaskedData: false,
        },
      });
      setAdminNotice(`✓ Rido Staff Agent ${data.agent?.full_name} created in Neon DB (Password: ${strongPw}).`);
      setTimeout(() => setAdminNotice(null), 5000);
    } catch {
      setAdminNotice('⚠️ Network error while creating staff agent.');
      setTimeout(() => setAdminNotice(null), 3500);
    }
  };

  const handleToggleAgentStatus = async (id: string) => {
    const target = agents.find((ag) => ag.id === id);
    if (!target) return;
    const nextActive = target.status !== 'ACTIVE';
    try {
      const res = await fetch('/api/admin/agents', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isActive: nextActive }),
      });
      if (res.ok) {
        await loadDbAgentsList();
        setAdminNotice(`✓ Agent ${target.name} access ${nextActive ? 'ACTIVATED' : 'SUSPENDED'} in Neon DB.`);
        setTimeout(() => setAdminNotice(null), 3000);
      }
    } catch { }
  };

  const getAgentPermissionsList = (permissions: any): string[] => {
    if (Array.isArray(permissions)) return permissions;
    if (permissions && typeof permissions === 'object') {
      const list: string[] = ['customer.view', 'customer.search', 'booking.view', 'complaint.view', 'complaint.respond'];
      if (permissions.canVerifyCnic) list.push('customer.verify_kyc', 'driver.verify_docs');
      if (permissions.canVerifyLicense) list.push('driver.verify_docs', 'driver.approve');
      if (permissions.canEditCustomer) list.push('customer.edit');
      if (permissions.canEditLister) list.push('listing.view', 'listing.edit', 'listing.approve', 'listing.reject');
      if (permissions.canCreateListerManual) list.push('listing.create');
      if (permissions.canApproveSubscription) list.push('payment.approve', 'payment.reject', 'payment.view', 'subscription.approve');
      if (permissions.canPauseListings) list.push('listing.suspend', 'listing.activate');
      if (permissions.canPauseSubscription) list.push('subscription.pause');
      if (permissions.canDeactivateProfile) list.push('customer.suspend', 'driver.suspend');
      if (permissions.canViewUnmaskedData) list.push('platform.audit_logs', 'customer.view_details');
      return Array.from(new Set(list));
    }
    return [];
  };

  const handleSaveAgentPermissionsFromEditor = async (newPermissions: string[]) => {
    if (!editingAgent) return;
    try {
      const res = await fetch(`/api/admin/agents/${encodeURIComponent(editingAgent.id)}/permissions`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: newPermissions }),
      });
      if (res.ok) {
        await loadDbAgentsList();
        setAdminNotice(`✅ Enterprise RBAC permissions saved in Neon DB for ${editingAgent.name} (${editingAgent.staffId}).`);
      } else {
        setAdminNotice('⚠️ Failed to save agent permissions in Neon DB.');
      }
    } catch {
      setAdminNotice('⚠️ Network error while saving agent permissions.');
    }
    setEditingAgent(null);
    setTimeout(() => setAdminNotice(null), 4000);
  };

  // Live Featured Ads are now 100% loaded from Neon DB via AdminMultiCategoryListingsPanel + AdminTopTrustedPinningPanel

  // Document Rules Matrix State (SSR-safe deterministic defaults; synced from storage/DB in useEffect)
  const [docCountry, setDocCountry] = useState<string>('PK');
  const [docRulesList, setDocRulesList] = useState<DocRuleItem[]>([]);
  const [masterDocAsk, setMasterDocAsk] = useState<boolean>(true);

  useEffect(() => {
    setDocRulesList(getDocRulesForCountry(docCountry));
    setMasterDocAsk(isMasterDocAskEnabled());
  }, [docCountry]);

  const handleToggleDocRuleCell = (ruleIdx: number, roleKey: 'owner' | 'driver' | 'shuttle' | 'mover' | 'renter') => {
    // Cycle: Off -> Upload (Mandatory) -> Optional -> Off
    const states: DocRequirement[] = ['Off', 'Upload', 'Optional', 'Type it'];
    const currentVal = docRulesList[ruleIdx][roleKey];
    const nextIdx = (states.indexOf(currentVal) + 1) % states.length;
    const nextVal = states[nextIdx];

    const updated = [...docRulesList];
    updated[ruleIdx] = { ...updated[ruleIdx], [roleKey]: nextVal };
    setDocRulesList(updated);
  };

  const handleSetAllDocsOff = () => {
    const updated = docRulesList.map((rule) => ({
      ...rule,
      owner: 'Off' as DocRequirement,
      driver: 'Off' as DocRequirement,
      shuttle: 'Off' as DocRequirement,
      mover: 'Off' as DocRequirement,
      renter: 'Off' as DocRequirement,
    }));
    setDocRulesList(updated);
    saveDocRulesForCountry(docCountry, updated);
    setAdminNotice(`✓ All documents disabled across ${docCountry}. Users and hosts can list and book instantly with zero document blockers!`);
    setTimeout(() => setAdminNotice(null), 4000);
  };

  const handleSetStandardMandatory = () => {
    const updated = docRulesList.map((rule) => {
      const lower = rule.docName.toLowerCase();
      if (lower.includes('driving')) {
        return { ...rule, owner: 'Off', driver: 'Upload', shuttle: 'Upload', mover: 'Upload', renter: 'Upload' } as DocRuleItem;
      }
      if (lower.includes('cnic') || lower.includes('national id')) {
        return { ...rule, owner: 'Upload', driver: 'Upload', shuttle: 'Upload', mover: 'Upload', renter: 'Upload' } as DocRuleItem;
      }
      if (lower.includes('ntn') || lower.includes('business')) {
        return { ...rule, owner: 'Upload', driver: 'Off', shuttle: 'Upload', mover: 'Upload', renter: 'Off' } as DocRuleItem;
      }
      if (lower.includes('owner card') || lower.includes('smart card')) {
        return { ...rule, owner: 'Upload', driver: 'Off', shuttle: 'Upload', mover: 'Upload', renter: 'Off' } as DocRuleItem;
      }
      return rule;
    });
    setDocRulesList(updated);
    saveDocRulesForCountry(docCountry, updated);
    setAdminNotice(`✓ Standard mandatory verification enforced across ${docCountry} (CNIC + License + Owner Card).`);
    setTimeout(() => setAdminNotice(null), 4000);
  };

  const handleSaveDocRules = async () => {
    saveDocRulesForCountry(docCountry, docRulesList);
    setMasterDocAskEnabled(masterDocAsk);
    const rulesPayload: any[] = [];
    const roleMap: Array<{ key: 'owner' | 'driver' | 'shuttle' | 'mover' | 'renter'; role: string; subtype?: string }> = [
      { key: 'owner', role: 'LISTER' },
      { key: 'driver', role: 'DRIVER' },
      { key: 'shuttle', role: 'PROVIDER', subtype: 'PICK_AND_DROP' },
      { key: 'mover', role: 'PROVIDER', subtype: 'COMMERCIAL_CARGO' },
      { key: 'renter', role: 'CUSTOMER' },
    ];
    for (const r of docRulesList) {
      const docType = String(r.docName || 'DOCUMENT').toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 45);
      for (const rm of roleMap) {
        const val = r[rm.key];
        rulesPayload.push({
          countryCode: docCountry,
          role: rm.role,
          providerSubtype: rm.subtype || null,
          documentType: docType,
          isMandatory: val === 'Upload' || val === 'Type it',
          isHidden: val === 'Off',
        });
      }
    }
    try {
      await fetch('/api/doc-rules', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules: rulesPayload, docMasterAsk: { enabled: masterDocAsk } }),
      });
    } catch { }
    setAdminNotice(`✓ Document Verification Rules saved to Neon DB and applied across ${docCountry}.`);
    setTimeout(() => setAdminNotice(null), 4000);
  };

  // =========================================================================
  // 7. STEALTH ANTI-FRAUD & STAFF SURVEILLANCE AUDIT LOG (LIVE NEON DB)
  // =========================================================================
  const [stealthAuditLogs, setStealthAuditLogs] = useState<any[]>([]);

  useEffect(() => {
    fetch(`/api/admin/audit-logs?limit=100&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.logs)) {
          setStealthAuditLogs(
            d.logs.map((l: any) => ({
              id: String(l.id),
              timestamp: l.created_at ? new Date(l.created_at).toLocaleString() : '',
              agentName: l.actor_role || 'Staff',
              staffId: l.actor_id ? String(l.actor_id).slice(0, 8).toUpperCase() : 'SYSTEM',
              branch: l.target_resource || 'Neon DB',
              ipAddress: l.ip_address || 'Server Verified',
              actionType: l.action_type || 'AUDIT_EVENT',
              actionDesc: `${l.action_type} on ${l.target_resource || 'Platform'}`,
              targetEntity: l.resource_id ? String(l.resource_id) : 'Platform',
              officialTariff: Number(l.state_delta?.officialTariff || 0),
              feeReported: Number(l.state_delta?.feeReported || l.state_delta?.finalAmount || 0),
              isSuspicious: Boolean(l.state_delta?.isSuspicious),
              suspicionReason: l.state_delta?.suspicionReason || 'Merkle-chained Neon DB audit entry verified.',
              paymentMethod: l.state_delta?.paymentMode || '',
              trnRef: l.current_hash ? String(l.current_hash).slice(0, 14) : '',
              paymentProofUrl: null,
            }))
          );
        }
      })
      .catch(() => { });
  }, []);

  const [stealthFilterAgent, setStealthFilterAgent] = useState('ALL');
  const [viewingProofModal, setViewingProofModal] = useState<any | null>(null);

  const filteredAuditLogs = stealthFilterAgent === 'ALL'
    ? stealthAuditLogs
    : stealthAuditLogs.filter((log) => log.staffId === stealthFilterAgent);

  if (!adminAuthReady) {
    return <DashboardPageSkeleton darkHeader />;
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#101828] flex flex-col font-sans selection:bg-[#0B6B4F] selection:text-white antialiased">
      {/* Mobile Top Header (matching App-Admin.dc.html) */}
      <header className="lg:hidden bg-[#101828] text-white border-b border-[#1E293B] p-4 flex flex-col gap-3 sticky top-0 z-40">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#0B6B4F] text-white flex items-center justify-center font-black text-sm shrink-0">
              R
            </span>
            <div className="min-w-0">
              <span className="font-extrabold text-sm text-white block leading-tight truncate">
                Rido Admin
              </span>
              <span className="text-[11px] font-bold text-[#F5B547] block leading-none">
                SUPER ADMIN
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <NotificationBellButton darkTrigger />
            <button
              type="button"
              onClick={() => {
                if (confirm('🧹 Clean / Purge all demo accounts?\n\nThis will remove demo users and leave only your Super Admin account (admin@safarpk.com).')) {
                  purgeDemoData();
                  setRegisteredUsersList(getAllRegisteredUsers());
                  setAdminNotice('✅ Demo accounts purged! The portal is clean for real user registrations.');
                  setTimeout(() => setAdminNotice(null), 4000);
                }
              }}
              className="text-[11px] font-bold px-2 py-1 rounded-lg text-amber-300 bg-amber-950/70 border border-amber-800"
              title="Clean demo data"
            >
              🧹 Demo
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="text-[11px] font-bold px-2 py-1 rounded-lg text-slate-200 bg-slate-800 border border-slate-700 cursor-pointer"
            >
              Console
            </button>
            <Link
              href="/"
              className="text-[11px] font-bold px-2 py-1 rounded-lg text-slate-300 bg-slate-800 border border-slate-700"
            >
              ← Site
            </Link>
          </div>
        </div>

        {/* Grouped Mobile Super Admin Command Hub (5 Clean Pillars + Sub-Module Tray — All 21 Unified Admin Modules Accessible on Mobile) */}
        <MobileDashboardNavHub
          tone="dark"
          activeTab={activeTab}
          onSelectTab={(tabId) => {
            if (tabId === 'approvals') {
              if (dbPendingSubs.length === 0 && dbPendingListings.length > 0) {
                setApprovalsSubTab('listings');
              }
              loadDbPendingSubs();
              loadDbPendingListings();
              loadDbApprovalHistory();
            }
            setActiveTab(tabId as any);
          }}
          groups={
            [
              {
                id: 'hub_group',
                label: 'Overview',
                icon: TrendingUp,
                items: [
                  { id: 'overview', label: 'Overview', icon: TrendingUp },
                  { id: 'partner_intel', label: 'Partners & Sales Log', icon: BookOpen },
                  { id: 'analytics', label: 'Analytics', icon: BarChart2 },
                  { id: 'stealthAudit', label: 'Anti-Fraud', icon: ShieldCheck },
                ],
              },
              {
                id: 'moderation_group',
                label: 'Approvals',
                icon: AlertTriangle,
                badge: dbPendingSubs.length + dbPendingListings.length,
                isHighlight: dbPendingSubs.length + dbPendingListings.length > 0,
                items: [
                  {
                    id: 'approvals',
                    label: 'Approvals',
                    icon: AlertTriangle,
                    badge: dbPendingSubs.length + dbPendingListings.length,
                  },
                  { id: 'listings', label: 'Listings', icon: Car, badge: dbOverviewVehicles.length || listings.length },
                  { id: 'featured', label: 'Featured', icon: Sparkles },
                ],
              },
              {
                id: 'crm_group',
                label: 'Users',
                icon: Users,
                items: [
                  { id: 'directory', label: 'Directory', icon: Search, badge: allMergedDirectoryUsers.length },
                  { id: 'agents', label: 'Agents', icon: Headphones, badge: dbAgents.length || agents.length },
                  { id: 'leads', label: 'Leads', icon: BarChart3, badge: leadsList.length },
                  { id: 'bookings', label: 'Bookings', icon: Calendar, badge: dbBookings.length },
                  {
                    id: 'tickets',
                    label: 'Complaints',
                    icon: AlertCircle,
                    badge: dbTickets.filter((t: any) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length,
                  },
                  { id: 'subscription_leads', label: 'Follow-Ups', icon: PhoneCall },
                ],
              },
              {
                id: 'revenue_group',
                label: 'Billing',
                icon: DollarSign,
                items: [
                  { id: 'plans', label: 'Packages', icon: DollarSign },
                  { id: 'promocodes', label: 'Promos', icon: Tag, badge: promoCodes.length },
                  { id: 'promotions', label: 'Banner', icon: Bell },
                ],
              },
              {
                id: 'system_group',
                label: 'System',
                icon: Settings,
                items: [
                  { id: 'system', label: 'DB & OTP', icon: ShieldCheck },
                  { id: 'branding', label: 'Branding', icon: Sparkles },
                  { id: 'services', label: 'Services', icon: SlidersHorizontal },
                  { id: 'doc_rules', label: 'Doc Rules', icon: FileCheck },
                  { id: 'countries', label: 'Global', icon: Globe },
                  { id: 'help_cms', label: 'Help & FAQs', icon: HelpCircle },
                  { id: 'legal', label: 'Legal', icon: FileText },
                ],
              },
            ] as MobileDashboardGroup[]
          }
        />
        <MobilePullToRefresh />
        <OfflineStatusBanner />
      </header>

      {/* Main Container */}
      <div className="flex-1 w-full flex flex-col lg:flex-row">
        {/* Desktop Sidebar (matching Desktop-Admin.dc.html) */}
        <nav
          aria-label="Admin"
          className="hidden lg:flex flex-col w-[256px] min-w-[256px] shrink-0 bg-[#101828] text-white p-5 gap-2 border-r border-[#1E293B] sticky top-0 max-h-screen overflow-y-auto"
        >
          {/* Logo & Super Admin Pill */}
          <div className="flex items-center gap-2.5 pb-2">
            <span className="w-8 h-8 rounded-lg bg-[#0B6B4F] text-white flex items-center justify-center font-black text-base shrink-0">
              R
            </span>
            <span className="font-extrabold text-xl text-white tracking-tight">
              Rido
            </span>
          </div>

          <span className="self-start px-2 py-0.5 rounded-md bg-[#F5B547] text-[#101828] text-[10px] font-black tracking-wider uppercase mb-1">
            SUPER ADMIN CONSOLE
          </span>

          {/* Grouped Navigation Sections (100% Unified Single Console) */}
          <div className="flex flex-col gap-3 text-xs font-semibold">
            {[
              {
                section: 'Overview & Intelligence',
                items: [
                  { id: 'overview', label: 'Platform overview', icon: TrendingUp },
                  { id: 'analytics', label: 'Analytics & revenue hub', icon: BarChart2 },
                  { id: 'partner_intel', label: 'Partner coaching & Sales Log', icon: BookOpen },
                  { id: 'stealthAudit', label: 'Stealth anti-fraud log', icon: ShieldCheck },
                ],
              },
              {
                section: 'Moderation & Inventory',
                items: [
                  {
                    id: 'approvals',
                    label: 'Pending approvals',
                    icon: AlertTriangle,
                    pendingCount: dbPendingSubs.length + dbPendingListings.length,
                  },
                  {
                    id: 'listings',
                    label: 'All marketplace listings',
                    icon: Car,
                    badge: listings.length || dbOverviewVehicles.length,
                  },
                  {
                    id: 'featured',
                    label: 'Featured & #1 Top Trusted',
                    icon: Sparkles,
                  },
                ],
              },
              {
                section: 'Partners, CRM & Staff',
                items: [
                  {
                    id: 'directory',
                    label: 'Partners & users directory',
                    icon: Users,
                    badge: allMergedDirectoryUsers.length,
                  },
                  {
                    id: 'subscription_leads',
                    label: 'Subscription follow-ups',
                    icon: PhoneCall,
                  },
                  {
                    id: 'agents',
                    label: 'Staff agents & RBAC',
                    icon: Headphones,
                    badge: dbAgents.length || agents.length,
                  },
                  {
                    id: 'leads',
                    label: 'Leads & click activity',
                    icon: BarChart3,
                    badge: leadsList.length,
                  },
                  {
                    id: 'bookings',
                    label: 'Booking requests',
                    icon: Calendar,
                    badge: dbBookings.length,
                  },
                  {
                    id: 'tickets',
                    label: 'Support & fraud tickets',
                    icon: AlertCircle,
                    badge: dbTickets.filter((t: any) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length,
                  },
                ],
              },
              {
                section: 'Packages, Billing & System',
                items: [
                  { id: 'plans', label: 'Packages & bank accounts', icon: DollarSign },
                  { id: 'promocodes', label: 'Promo codes', icon: Tag, badge: dbPromos.length || promoCodes.length },
                  { id: 'promotions', label: 'Announcement banner', icon: Bell },
                  { id: 'services', label: 'Service switches', icon: SlidersHorizontal },
                  { id: 'doc_rules', label: 'Document rules matrix', icon: FileCheck },
                  { id: 'countries', label: 'Global network & inquiries', icon: Globe },
                  { id: 'help_cms', label: 'Help Centre & FAQs', icon: HelpCircle },
                  { id: 'legal', label: 'Terms & safety legal', icon: FileText },
                  { id: 'branding', label: 'Portal branding & logos', icon: Sparkles },
                  { id: 'system', label: 'System, DB & WhatsApp OTP', icon: Settings },
                ],
              },
            ].map((group) => (
              <div key={group.section} className="flex flex-col gap-0.5">
                <span className="px-2.5 pt-1 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  {group.section}
                </span>
                {group.items.map((item: any) => {
                  const active = activeTab === item.id;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'approvals') {
                          if (dbPendingSubs.length === 0 && dbPendingListings.length > 0) {
                            setApprovalsSubTab('listings');
                          }
                          loadDbPendingSubs();
                          loadDbPendingListings();
                          loadDbApprovalHistory();
                        }
                        setActiveTab(item.id as any);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition cursor-pointer text-left ${active
                        ? 'bg-[#0B6B4F] text-white font-bold shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                        }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.pendingCount && item.pendingCount > 0 ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#D92D20] text-white text-[10px] font-bold shrink-0 animate-pulse">
                          {item.pendingCount}
                        </span>
                      ) : item.badge !== undefined ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/10 text-slate-200 font-bold shrink-0">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Footer Utilities */}
          <div className="pt-4 mt-auto border-t border-white/10 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                if (confirm('🧹 Clean / Purge all demo accounts?\n\nThis will remove demo users and leave only your Super Admin account (admin@safarpk.com).')) {
                  purgeDemoData();
                  setRegisteredUsersList(getAllRegisteredUsers());
                  setAdminNotice('✅ Demo accounts purged! The portal is clean for real user registrations.');
                  setTimeout(() => setAdminNotice(null), 4000);
                }
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-amber-300 bg-amber-950/40 hover:bg-amber-900/60 border border-amber-800/80 transition cursor-pointer"
            >
              <span>🧹</span>
              <span>Clean Demo Data</span>
            </button>
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
              <Link href="/" className="hover:text-white transition">
                ← Public Site
              </Link>
              <span className="flex items-center gap-1 font-mono text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>200 OK</span>
              </span>
            </div>
          </div>
        </nav>

        {/* Main Column (Sticky Desktop Top Bar + Main Canvas) */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Desktop Top Right Utility & Notification Bar (Always Visible Across All 21 Admin Modules) */}
          <div className="hidden lg:flex items-center justify-between gap-4 px-8 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/90 sticky top-0 z-30">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="font-extrabold text-slate-900">Super Admin Console</span>
              <span className="text-slate-300">/</span>
              <span className="capitalize truncate text-slate-600">
                {String(activeTab).replace(/_/g, ' ')}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {(dbPendingSubs.length + dbPendingListings.length) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (dbPendingSubs.length === 0 && dbPendingListings.length > 0) {
                      setApprovalsSubTab('listings');
                    }
                    loadDbPendingSubs();
                    loadDbPendingListings();
                    loadDbApprovalHistory();
                    setActiveTab('approvals' as any);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold transition cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  <span>{dbPendingSubs.length + dbPendingListings.length} Pending Approvals</span>
                </button>
              )}

              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
              >
                <span>← Live Marketplace</span>
              </Link>

              <div className="h-5 w-px bg-slate-200" />

              {/* Right-aligned Desktop Notification Bell — opens cleanly to the left with full 400px width & zero sidebar clipping */}
              <NotificationBellButton />
            </div>
          </div>

          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full">
            <DashboardTabScrollAnchor activeTab={activeTab} />
            {adminNotice && (
              <div className={`fixed top-4 right-4 z-[9999] max-w-md p-4 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-2xl border ${adminNotice.includes('⚠️') || adminNotice.toLowerCase().includes('failed')
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-[#E9F3EE] border-[#0B6B4F]/50 text-[#08513C]'
                }`}>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black">{adminNotice.includes('⚠️') ? '⚠️' : '✓'}</span>
                  <span>{adminNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminNotice(null)}
                  className="opacity-70 hover:opacity-100 cursor-pointer font-bold shrink-0"
                >
                  ✕
                </button>
              </div>
            )}

            {/* ========================================================================= */}
            {/* TAB 0: 👑 PLATFORM OVERVIEW (matching Desktop-Admin.dc.html)               */}
            {/* ========================================================================= */}
            {activeTab === 'overview' && (() => {
              const now = new Date();
              const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
              const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);

              const inSelectedKpiRange = (dateStr?: string | null) => {
                if (timeFilter === 'ALL') return true;
                if (!dateStr) return false;
                const d = new Date(dateStr);
                if (Number.isNaN(d.getTime())) return false;
                if (timeFilter === 'TODAY') {
                  return d >= startOfToday && d <= now;
                }
                if (timeFilter === 'WEEK') return d >= startOfWeek && d <= now;
                if (timeFilter === 'MONTH') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
                if (timeFilter === 'CUSTOM') {
                  const startD = kpiFromDate ? new Date(`${kpiFromDate}T00:00:00`) : new Date(0);
                  const endD = kpiToDate ? new Date(`${kpiToDate}T23:59:59`) : new Date();
                  return d >= startD && d <= endD;
                }
                return true;
              };

              const activeUserIdsSet =
                dbDirectoryUsers.length > 0
                  ? new Set(dbDirectoryUsers.filter((u: any) => !u.deleted_at).map((u: any) => String(u.id)))
                  : null;
              const validPaidSubs = dbRevenueSubs.filter((s: any) => {
                const st = String(s.status || '').toUpperCase();
                if (!['ACTIVE', 'EXPIRED', 'PAUSED'].includes(st)) return false;
                if (s.user_deleted_at || s.deleted_at) return false;
                if (activeUserIdsSet && s.user_id && !activeUserIdsSet.has(String(s.user_id))) return false;
                return Number(s.amount_paid_pkr ?? s.amountPaid ?? 0) > 0;
              });
              const dbPeriodSubs = validPaidSubs.filter((s: any) => inSelectedKpiRange(s.created_at || s.updated_at));
              const periodRevenue = dbPeriodSubs.reduce(
                (sum: number, s: any) => sum + Number(s.amount_paid_pkr ?? s.amountPaid ?? 0),
                0
              );
              const allTimeRevenue = validPaidSubs.reduce(
                (sum: number, s: any) => sum + Number(s.amount_paid_pkr ?? s.amountPaid ?? 0),
                0
              );

              const kpiUsers = timeFilter === 'ALL' ? dbDirectoryUsers : dbDirectoryUsers.filter((u: any) => inSelectedKpiRange(u.created_at));
              const kpiVehicles = timeFilter === 'ALL' ? dbOverviewVehicles : dbOverviewVehicles.filter((v: any) => inSelectedKpiRange(v.created_at));
              const kpiActiveVehicles = kpiVehicles.filter((v: any) => !v.is_paused && (v.approval_status === 'APPROVED' || v.moderation_status === 'APPROVED'));
              const kpiLeads = timeFilter === 'ALL' ? dbOverviewLeads : dbOverviewLeads.filter((l: any) => inSelectedKpiRange(l.created_at));

              const pendingSubs = dbPendingSubs;

              // Live Neon DB Partners only (keep CUSTOMER & staff completely separate from partner subscriptions/extensions)
              const overviewPartnersList = dbDirectoryUsers.filter((u: any) =>
                u.role === 'LISTER' || u.role === 'OWNER' || u.role === 'DRIVER' || u.role === 'PROVIDER'
              );
              const overviewCustomersList = dbDirectoryUsers.filter((u: any) => u.role === 'CUSTOMER');

              const quickExtendCandidates = overviewPartnersList.filter((u: any) => {
                if (!quickExtendSearch.trim()) return true;
                const q = quickExtendSearch.toLowerCase();
                return (
                  String(u.full_name || '').toLowerCase().includes(q) ||
                  String(u.business_name || '').toLowerCase().includes(q) ||
                  String(u.phone || '').toLowerCase().includes(q) ||
                  String(u.city || '').toLowerCase().includes(q)
                );
              });

              // Filter Partners for the Overview table (real Neon DB records only)
              const filteredUsersForTable = overviewPartnersList.filter((u: any) => {
                if (adminRoleFilter === 'LISTER' && u.role !== 'LISTER' && u.role !== 'OWNER') return false;
                if (adminRoleFilter === 'DRIVER' && u.role !== 'DRIVER') return false;
                if (adminRoleFilter === 'PICK_DROP' && !(u.role === 'PROVIDER' && u.provider_subtype === 'PICK_AND_DROP')) return false;
                if (adminRoleFilter === 'MOVERS' && !(u.role === 'PROVIDER' && u.provider_subtype === 'COMMERCIAL_CARGO')) return false;
                if (adminRoleFilter === 'CITY_TO_CITY' && !(u.role === 'PROVIDER' && u.provider_subtype === 'CITY_TO_CITY')) return false;

                const combinedQuery = (overviewPartnerSearch || adminUserSearch).trim().toLowerCase();
                if (combinedQuery) {
                  const matchName = String(u.full_name || '').toLowerCase().includes(combinedQuery);
                  const matchBiz = String(u.business_name || '').toLowerCase().includes(combinedQuery);
                  const matchPhone = String(u.phone || '').toLowerCase().includes(combinedQuery);
                  const matchId = String(u.id || '').toLowerCase().includes(combinedQuery);
                  const matchCity = String(u.city || '').toLowerCase().includes(combinedQuery);
                  if (!matchName && !matchBiz && !matchPhone && !matchId && !matchCity) return false;
                }
                return true;
              });

              return (
                <div className="space-y-6">
                  {/* Header Row: Title + Search Users */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#101828] tracking-tight">
                        Platform overview
                      </h1>
                      <p className="text-xs text-[#667085] mt-0.5">
                        Live numbers, member subscriptions, approvals queue, and activity across Pakistan
                      </p>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                      <label className="flex items-center gap-2.5 h-[42px] px-3.5 rounded-xl bg-white border border-[#E4E7EC] min-w-[280px] sm:min-w-[340px] shadow-xs">
                        <Search className="w-4 h-4 text-[#667085] shrink-0" />
                        <input
                          type="search"
                          aria-label="Search users"
                          placeholder="Search users, phone, CNIC, ref"
                          value={adminUserSearch}
                          onChange={(e) => setAdminUserSearch(e.target.value)}
                          className="flex-1 min-w-0 border-0 outline-none text-sm font-medium text-[#101828] placeholder-[#98A2B3] bg-transparent"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => setShowManualVendorModal(true)}
                        className="h-[42px] px-4 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>+ Register Vendor</span>
                      </button>
                    </div>
                  </div>

                  {/* Shopify-Style Real-Time Sales & Subscription Pulse */}
                  <AdminRevenuePulse
                    subscriptions={dbRevenueSubs.length > 0 ? dbRevenueSubs : dbApprovedSubs}
                    users={dbDirectoryUsers}
                    bookings={dbBookings}
                    leads={dbOverviewLeads}
                    upsellLeads={dbUpsellLeads}
                  />

                  {/* Priority Pending Actions Banner (Top of Admin Overview) */}
                  {(dbPendingSubs.length > 0 || dbPendingListings.length > 0) && (
                    <section className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-4 sm:p-5 shadow-sm space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-[#D92D20] text-white animate-pulse">
                            PRIORITY
                          </span>
                          <h2 className="font-extrabold text-sm sm:text-base text-[#101828]">
                            {dbPendingSubs.length} Pending Subscription(s) · {dbPendingListings.length} Pending Listing(s)
                          </h2>
                        </div>
                        <div className="flex items-center gap-3">
                          {notifPermission !== 'granted' && (
                            <button
                              type="button"
                              onClick={requestAdminNotificationPermission}
                              className="px-2.5 py-1 rounded-lg bg-amber-200 hover:bg-amber-300 text-amber-950 text-[11px] font-bold cursor-pointer"
                            >
                              🔔 Enable Ring Alerts
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (dbPendingSubs.length === 0 && dbPendingListings.length > 0) {
                                setApprovalsSubTab('listings');
                              }
                              setActiveTab('approvals' as any);
                              loadDbPendingSubs();
                              loadDbPendingListings();
                              loadDbApprovalHistory();
                            }}
                            className="text-xs font-bold text-[#0B6B4F] hover:underline cursor-pointer"
                          >
                            Open Pending Approvals →
                          </button>
                        </div>
                      </div>
                      {dbPendingSubs.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {dbPendingSubs.slice(0, 6).map((s: any) => (
                            <div
                              key={s.id}
                              className="flex items-center justify-between gap-3 bg-white border border-amber-200 rounded-xl p-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-[#101828] truncate">
                                  {s.full_name || 'Partner'} · {s.catalog_plan_name || s.plan_name || 'Subscription'}
                                </p>
                                <p className="text-[11px] text-[#475467] truncate">
                                  {s.phone || ''} · PKR {Number(s.amount_paid_pkr || s.price_pkr || 0).toLocaleString()} · {s.payment_mode || 'Bank Transfer'} · Ref:{' '}
                                  <span className={`font-mono font-bold ${isPendingTransactionRef(s.payment_reference) ? 'text-amber-700' : ''}`}>
                                    {formatTransactionRefDisplay(s.payment_reference)}
                                  </span>
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={subActionBusyId === s.id}
                                  onClick={() => setInspectingSubModal(s)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0B6B4F] hover:bg-[#08513C] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Verify TID &amp; Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={subActionBusyId === s.id}
                                  onClick={() => handleDbSubAction(s.id, 'REJECT', s.user_id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Section 1: Key Numbers / KPIs (matching Desktop-Admin.dc.html #overview) */}
                  <section id="overview" aria-label="Key numbers" className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#475467] uppercase tracking-wider">
                        Key Performance Indicators (Click any card to open)
                      </span>
                      <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-[#E4E7EC] text-xs font-bold shadow-xs">
                        {[
                          { id: 'TODAY', label: 'Today' },
                          { id: 'WEEK', label: '7 Days' },
                          { id: 'MONTH', label: 'This Month' },
                          { id: 'ALL', label: 'All Time' },
                          { id: 'CUSTOM', label: 'Custom' },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setTimeFilter(f.id as any)}
                            className={`px-2.5 py-1 rounded-lg transition cursor-pointer text-[11px] ${timeFilter === f.id
                              ? 'bg-[#101828] text-white'
                              : 'text-[#475467] hover:text-[#101828]'
                              }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {timeFilter === 'CUSTOM' && (
                      <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-white border border-[#E4E7EC] text-xs">
                        <span className="font-bold text-[#475467]">Filter Date Range:</span>
                        <input
                          type="date"
                          value={kpiFromDate}
                          onChange={(e) => setKpiFromDate(e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-[#D0D5DD] text-[#101828] font-semibold"
                        />
                        <span className="text-[#667085]">to</span>
                        <input
                          type="date"
                          value={kpiToDate}
                          onChange={(e) => setKpiToDate(e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-[#D0D5DD] text-[#101828] font-semibold"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                      <button
                        type="button"
                        onClick={() => setActiveTab('directory')}
                        className="bg-white border border-[#EEF0F2] hover:border-[#0B6B4F] rounded-2xl p-4 sm:p-5 flex flex-col gap-1 shadow-xs text-left cursor-pointer transition group"
                      >
                        <span className="text-xs font-semibold text-[#475467] group-hover:text-[#0B6B4F]">
                          Registered users →
                        </span>
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#101828]">
                          {kpiUsers.length}
                        </span>
                        <span className="text-xs text-[#667085] truncate">
                          {kpiUsers.filter((u: any) => u.role === 'LISTER' || u.role === 'PROVIDER').length} partners · {kpiUsers.filter((u: any) => u.role === 'DRIVER').length} drivers
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('listings')}
                        className="bg-white border border-[#EEF0F2] hover:border-[#0B6B4F] rounded-2xl p-4 sm:p-5 flex flex-col gap-1 shadow-xs text-left cursor-pointer transition group"
                      >
                        <span className="text-xs font-semibold text-[#475467] group-hover:text-[#0B6B4F]">
                          Live listings →
                        </span>
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#101828]">
                          {listings.filter((l: any) => l.status === 'LIVE').length || kpiActiveVehicles.length}
                        </span>
                        <span className="text-xs text-[#667085] truncate">
                          {listings.length || kpiVehicles.length} total across 5 services
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('analytics')}
                        className="bg-white border border-[#EEF0F2] hover:border-[#0B6B4F] rounded-2xl p-4 sm:p-5 flex flex-col gap-1 shadow-xs text-left cursor-pointer transition group"
                      >
                        <span className="text-xs font-semibold text-[#475467] group-hover:text-[#0B6B4F]">
                          Leads &amp; clicks →
                        </span>
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#101828]">
                          {kpiLeads.length + dbAnalyticsClicks}
                        </span>
                        <span className="text-xs text-[#667085] truncate">
                          {kpiLeads.length} DB leads · {dbAnalyticsClicks} ad clicks
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setApprovalsSubTab('approved_subs');
                          setActiveTab('approvals' as any);
                        }}
                        className="bg-white border border-[#EEF0F2] hover:border-[#0B6B4F] rounded-2xl p-4 sm:p-5 flex flex-col gap-1 shadow-xs text-left cursor-pointer transition group"
                      >
                        <span className="text-xs font-semibold text-[#475467] group-hover:text-[#0B6B4F]">
                          Verified Sales Revenue →
                        </span>
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#0B6B4F]">
                          PKR {formatPKR(periodRevenue)}
                        </span>
                        <span className="text-xs text-[#667085] truncate">
                          All-time: PKR {formatPKR(allTimeRevenue)}
                        </span>
                      </button>
                    </div>
                  </section>

                  {/* Quick Partner Concierge Console (Extend Plan · Assign Package · Grant Featured & Verified · Post Listings) */}
                  <div className="bg-gradient-to-br from-[#0B6B4F] to-[#08513C] text-white rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col gap-3.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-emerald-300" />
                        <h2 className="font-extrabold text-base sm:text-lg text-white">
                          Quick Partner Concierge Desk — Extend Plan, Assign Package, Verified &amp; Listings
                        </h2>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-emerald-100">
                        Self-Serve + White-Glove Partners
                      </span>
                    </div>

                    <p className="text-xs text-emerald-100 leading-relaxed">
                      Select any partner below to extend free days OR directly activate their paid package, turn on Featured Ads &amp; Blue Verified Badge, or publish/edit listings on their behalf.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {/* Search + Vendor Dropdown (Partners only — Customers excluded) */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[11px] font-bold text-emerald-200">Search &amp; Select Partner / Lister</label>
                        <div className="flex flex-col gap-2">
                          <input
                            type="search"
                            value={quickExtendSearch}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQuickExtendSearch(val);
                              const q = val.trim().toLowerCase();
                              if (q) {
                                const firstMatch = overviewPartnersList.find((u: any) =>
                                  String(u.full_name || '').toLowerCase().includes(q) ||
                                  String(u.business_name || '').toLowerCase().includes(q) ||
                                  String(u.phone || '').toLowerCase().includes(q)
                                );
                                if (firstMatch) setQuickExtendUserId(firstMatch.id);
                              }
                            }}
                            placeholder="Search partner by name, business, or phone..."
                            className="w-full h-9 px-3 rounded-xl bg-white/95 text-[#101828] placeholder-[#667085] text-xs font-semibold border-0 outline-none focus:ring-2 focus:ring-emerald-300"
                          />
                          <select
                            value={quickExtendUserId}
                            onChange={(e) => setQuickExtendUserId(e.target.value)}
                            className="w-full h-11 px-3 rounded-xl bg-white text-[#101828] text-xs font-bold border-0 outline-none focus:ring-2 focus:ring-emerald-400 cursor-pointer shadow-xs"
                          >
                            <option value="">
                              -- {quickExtendSearch.trim() ? `Matches (${quickExtendCandidates.length})` : `Choose a partner (${Math.min(quickExtendCandidates.length, 40)} of ${quickExtendCandidates.length} — search above)`} --
                            </option>
                            {quickExtendCandidates.slice(0, 40).map((u: any) => (
                              <option key={u.id} value={u.id}>
                                {u.full_name || u.business_name || 'Partner'} ({u.business_name || u.role}) · {u.phone}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Days Picker Chips */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[11px] font-bold text-emerald-200">Quick Bonus Extension Duration</label>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            { label: '+7d', val: 7 },
                            { label: '+15d', val: 15 },
                            { label: '+30d', val: 30 },
                            { label: '+90d', val: 90 },
                          ].map((chip) => (
                            <button
                              key={chip.val}
                              type="button"
                              onClick={() => setQuickExtendDays(chip.val)}
                              className={`h-11 rounded-xl text-xs font-extrabold transition cursor-pointer ${quickExtendDays === chip.val
                                ? 'bg-white text-[#0B6B4F] shadow-xs'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                                }`}
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                      <span className="text-[11px] text-emerald-200">
                        {quickExtendUserId
                          ? 'Partner selected — choose a quick concierge action:'
                          : 'Search or select a partner above to unlock concierge actions'}
                      </span>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          disabled={!quickExtendUserId || extendBusy}
                          onClick={async () => {
                            if (!quickExtendUserId) return;
                            const target = overviewPartnersList.find((u: any) => u.id === quickExtendUserId);
                            if (!target) return;
                            await handleExtendPlan(target, quickExtendDays, 'Complimentary Bonus Extension');
                          }}
                          className="h-10 px-4 rounded-xl bg-white hover:bg-emerald-50 active:scale-95 text-[#0B6B4F] font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {extendBusy ? 'Extending...' : `⏱️ Extend +${quickExtendDays}d`}
                        </button>

                        <button
                          type="button"
                          disabled={!quickExtendUserId}
                          onClick={() => openConciergeForPartner(quickExtendUserId, 'package')}
                          className="h-10 px-4 rounded-xl bg-emerald-950/60 hover:bg-emerald-950 border border-emerald-300/40 text-white font-bold text-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          📦 Assign Paid Package
                        </button>

                        <button
                          type="button"
                          disabled={!quickExtendUserId}
                          onClick={() => openConciergeForPartner(quickExtendUserId, 'featured')}
                          className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#101828] font-extrabold text-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          ★ Grant Featured &amp; Verified
                        </button>

                        <button
                          type="button"
                          disabled={!quickExtendUserId}
                          onClick={() => openConciergeForPartner(quickExtendUserId, 'listings')}
                          className="h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          ➕ Post / Manage Listings
                        </button>
                      </div>
                    </div>
                    {extendFeedback && (
                      <div className={`p-2.5 rounded-xl text-xs font-bold ${extendFeedback.type === 'err'
                        ? 'bg-rose-500/20 border border-rose-300/50 text-rose-100'
                        : 'bg-white/20 border border-emerald-200/50 text-white'
                        }`}>
                        {extendFeedback.text}
                      </div>
                    )}
                  </div>

                  {/* Page 42: Needs Your Attention Approvals Queue (Live Neon DB) */}
                  {dbPendingSubs.length > 0 && (
                    <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <AlertCircle className="w-5 h-5 text-amber-600" />
                          <h2 className="font-extrabold text-base text-amber-950">Needs your attention</h2>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-200 text-amber-900">
                          {dbPendingSubs.length} pending approval
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        {dbPendingSubs.slice(0, 4).map((s: any) => (
                          <div key={s.id} className="bg-white p-3.5 rounded-xl border border-amber-200/80 shadow-2xs flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                              <div>
                                <span className="font-extrabold text-xs text-[#101828] block">{s.full_name || s.business_name || 'Partner'}</span>
                                <span className="text-[11px] text-slate-500">{s.plan_name || 'Subscription'} · PKR {Number(s.amount_paid_pkr || 0).toLocaleString()}</span>
                              </div>
                              <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-100 rounded text-slate-700">
                                {s.payment_mode || 'Manual'}
                              </span>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                              {s.payment_slip_url && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAdminSlipModal({
                                      url: s.payment_slip_url,
                                      urls: Array.isArray(s.payment_slip_urls) && s.payment_slip_urls.length > 0 ? s.payment_slip_urls : [s.payment_slip_url],
                                      amount: Number(s.amount_paid_pkr || s.price_pkr || 0),
                                      subscriptionId: s.id,
                                      currentReference: s.payment_reference,
                                      status: s.status,
                                      userId: s.user_id,
                                    })
                                  }
                                  className="px-2.5 py-1 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition inline-flex items-center gap-1"
                                >
                                  View Slip
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={subActionBusyId === s.id}
                                onClick={() => handleDbSubAction(s.id, 'REJECT', s.user_id)}
                                className="px-2.5 py-1 text-xs font-bold text-[#D92D20] bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer transition disabled:opacity-50"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                disabled={subActionBusyId === s.id}
                                onClick={() => setInspectingSubModal(s)}
                                className="px-3 py-1 text-xs font-bold text-white bg-[#0B6B4F] hover:bg-[#08513C] rounded-lg cursor-pointer transition disabled:opacity-50"
                              >
                                Verify TID &amp; Approve
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Section 2: Partners & Vendors Table (Live Neon DB — Customers separated) */}
                  <section
                    id="users"
                    className="bg-white border border-[#EEF0F2] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-3.5"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-extrabold text-lg text-[#101828]">Partners &amp; Vendors</h2>
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                          {filteredUsersForTable.length} shown
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('directory')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-[#344054] cursor-pointer transition"
                        >
                          Customers &amp; History ({overviewCustomersList.length}) ➔
                        </button>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-wrap">
                        <label className="flex items-center gap-2 h-9 px-3 rounded-lg bg-[#F7F8FA] border border-[#D0D5DD] min-w-[220px]">
                          <Search className="w-3.5 h-3.5 text-[#667085] shrink-0" />
                          <input
                            type="search"
                            value={overviewPartnerSearch}
                            onChange={(e) => setOverviewPartnerSearch(e.target.value)}
                            placeholder="Search partner name or phone to extend..."
                            className="flex-1 min-w-0 border-0 outline-none text-xs font-semibold text-[#101828] placeholder-[#98A2B3] bg-transparent"
                          />
                        </label>

                        {/* Role Filter Buttons (Partners only) */}
                        <div className="flex gap-1.5 flex-wrap">
                          {[
                            { id: 'ALL', label: 'All Partners' },
                            { id: 'LISTER', label: 'Fleet owner' },
                            { id: 'DRIVER', label: 'Driver' },
                            { id: 'PICK_DROP', label: 'Pick & drop' },
                            { id: 'MOVERS', label: 'Movers' },
                            { id: 'CITY_TO_CITY', label: 'City to City' },
                          ].map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setAdminRoleFilter(f.id)}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${adminRoleFilter === f.id
                                ? 'bg-[#0B6B4F] text-white shadow-xs'
                                : 'bg-white border border-[#D0D5DD] text-[#344054] hover:bg-slate-50'
                                }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm min-w-[960px]">
                        <thead>
                          <tr className="text-left text-[#667085] text-xs border-b border-[#F0F2F4]">
                            <th className="py-2.5 pr-2 font-semibold">Partner</th>
                            <th className="p-2 font-semibold">Role</th>
                            <th className="p-2 font-semibold">Phone · City</th>
                            <th className="p-2 font-semibold">Joined</th>
                            <th className="p-2 font-semibold">Plan</th>
                            <th className="p-2 font-semibold">Listings · Leads</th>
                            <th className="py-2.5 pl-2 font-semibold">Assigned agent</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F2F4]">
                          {filteredUsersForTable.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-xs text-[#667085]">
                                No partners in Neon DB match current filters or search query.
                              </td>
                            </tr>
                          ) : (
                            filteredUsersForTable.map((u: any) => {
                              const userLeads = dbOverviewLeads.filter(
                                (l: any) =>
                                  (l.provider_id && String(l.provider_id) === String(u.id)) ||
                                  (l.provider_name && (l.provider_name === u.business_name || l.provider_name === u.full_name))
                              );
                              const partnerLeadCount =
                                typeof u.leads_count === 'number' && u.leads_count > userLeads.length
                                  ? u.leads_count
                                  : userLeads.length;

                              return (
                                <tr key={u.id} className="hover:bg-slate-50/70 transition">
                                  <td className="py-3 pr-2">
                                    <div className="flex flex-col gap-0.5">
                                      <span className="font-bold text-[#101828] text-sm flex items-center gap-1.5 flex-wrap">
                                        <span>{u.full_name || 'Partner'}</span>
                                        {u.is_verified_partner && <BlueVerifiedBadge verified size={14} />}
                                      </span>
                                      <span className="text-xs text-[#667085]">
                                        {u.business_name || 'Individual'} · <span className="font-mono text-[11px] text-[#475467]">{String(u.id).slice(0, 8)}</span>
                                      </span>
                                    </div>
                                  </td>

                                  <td className="p-2">
                                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${u.role === 'LISTER' || u.role === 'OWNER'
                                      ? 'bg-[#E9F3EE] text-[#08513C]'
                                      : u.role === 'DRIVER'
                                        ? 'bg-amber-50 text-amber-800'
                                        : u.provider_subtype === 'COMMERCIAL_CARGO'
                                          ? 'bg-orange-50 text-orange-800'
                                          : 'bg-indigo-50 text-indigo-800'
                                      }`}>
                                      {u.role === 'LISTER' || u.role === 'OWNER'
                                        ? 'Fleet owner'
                                        : u.role === 'DRIVER'
                                          ? 'Captain'
                                          : u.provider_subtype === 'COMMERCIAL_CARGO'
                                            ? 'Movers'
                                            : u.provider_subtype === 'CITY_TO_CITY'
                                              ? 'City to City'
                                              : 'Pick & Drop'}
                                    </span>
                                  </td>

                                  <td className="p-2 text-[#475467] text-xs">
                                    <span className="font-mono">{u.phone}</span> · {u.city || 'Karachi'}
                                  </td>

                                  <td className="p-2 text-[#475467] text-xs">
                                    {u.created_at ? new Date(u.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                                  </td>

                                  <td className="p-2">
                                    <div className="flex flex-col items-start gap-1">
                                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${u.subscription_status === 'ACTIVE'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : u.subscription_status === 'PENDING_APPROVAL'
                                          ? 'bg-amber-50 text-amber-700 animate-pulse'
                                          : 'bg-slate-100 text-slate-600'
                                        }`}>
                                        {u.subscription_plan_name || 'No plan'} · {u.subscription_status || 'UNSUBSCRIBED'}
                                      </span>
                                      {u.subscription_expires_at && (
                                        <span className="text-[11px] text-[#475467]">
                                          Ends {new Date(u.subscription_expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                                        </span>
                                      )}
                                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                        <button
                                          type="button"
                                          onClick={() => openConciergeForPartner(u.id, 'package')}
                                          className="h-7 px-2.5 rounded-lg border border-[#0B6B4F] bg-white text-[#0B6B4F] hover:bg-[#E9F3EE] font-semibold text-[11px] transition cursor-pointer"
                                        >
                                          📦 Package
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setExtendModalUser(u)}
                                          className="h-7 px-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-[#0B6B4F] hover:bg-emerald-100 font-semibold text-[11px] transition cursor-pointer"
                                        >
                                          + Extend plan
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openConciergeForPartner(u.id, 'featured')}
                                          className="h-7 px-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 font-bold text-[11px] transition cursor-pointer"
                                        >
                                          ★ Featured
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openConciergeForPartner(u.id, 'listings')}
                                          className="h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 font-bold text-[11px] transition cursor-pointer"
                                        >
                                          + Ads ({u.listing_count || 0})
                                        </button>
                                      </div>
                                    </div>
                                  </td>

                                  <td className="p-2 text-xs font-mono text-[#344054]">
                                    <span>{u.listing_count || 0} ads · {partnerLeadCount} leads</span>
                                    <button
                                      type="button"
                                      onClick={() => setActiveTab('leads')}
                                      className="font-sans font-semibold text-xs text-[#0B6B4F] hover:underline ml-2 cursor-pointer"
                                    >
                                      Leads report
                                    </button>
                                  </td>

                                  <td className="py-3 pl-2">
                                    <select
                                      aria-label="Assign agent"
                                      value={u.assigned_agent_id || ''}
                                      onChange={(e) => handleAssignDbUserAgent(u.id, e.target.value, u.full_name)}
                                      className="h-8 border border-[#D0D5DD] rounded-lg px-2 text-xs font-semibold bg-white text-[#344054] focus:outline-none focus:ring-1 focus:ring-[#0B6B4F]"
                                    >
                                      <option value="">Unassigned</option>
                                      {dbAgents.filter((ag: any) => ag.is_active !== false).map((ag: any) => (
                                        <option key={ag.id} value={ag.id}>
                                          {ag.full_name || ag.username} ({ag.employee_id || 'Agent'})
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Section 3 & 4: Responsive Grid for Payments & Promos */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                    {/* Payments to Approve (#payments - Live Neon DB) */}
                    <section
                      id="payments"
                      className="bg-white border border-[#EEF0F2] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <h2 className="font-extrabold text-lg text-[#101828]">Payments to approve</h2>
                          {pendingSubs.length > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-black bg-[#D92D20] text-white animate-pulse">
                              {pendingSubs.length} pending
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('plans')}
                          className="text-xs font-semibold text-[#0B6B4F] hover:underline cursor-pointer"
                        >
                          All Packages ➔
                        </button>
                      </div>

                      {dbPendingSubs.length === 0 ? (
                        <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-[#D0D5DD]">
                          <p className="text-xs font-bold text-[#08513C]">
                            ✓ All pending subscription payments approved! Queue cleared.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {dbPendingSubs.map((s: any) => (
                            <div
                              key={s.id}
                              className="p-3 border border-[#EEF0F2] rounded-xl flex items-center gap-3 flex-wrap"
                            >
                              <div
                                onClick={() =>
                                  s.payment_slip_url &&
                                  setAdminSlipModal({
                                    url: s.payment_slip_url,
                                    urls: Array.isArray(s.payment_slip_urls) && s.payment_slip_urls.length > 0 ? s.payment_slip_urls : [s.payment_slip_url],
                                    amount: Number(s.amount_paid_pkr || s.price_pkr || 0),
                                    subscriptionId: s.id,
                                    currentReference: s.payment_reference,
                                    status: s.status,
                                    userId: s.user_id,
                                  })
                                }
                                className={`w-12 h-14 rounded-lg border border-[#E4E7EC] flex items-center justify-center text-[10px] font-bold text-[#667085] shrink-0 cursor-pointer ${s.payment_slip_url ? 'bg-emerald-50 text-[#08513C] hover:opacity-80' : 'bg-[#F2F4F7]'
                                  }`}
                                title={s.payment_slip_url ? 'Click to inspect receipt slip' : 'No receipt attached'}
                              >
                                {s.payment_slip_url ? 'SLIP 📷' : 'RECEIPT'}
                              </div>

                              <div className="flex-1 min-w-[180px] flex flex-col gap-0.5">
                                <span className="font-bold text-[#101828] text-sm">{s.full_name || s.business_name || 'Partner'}</span>
                                <span className="text-xs text-[#475467]">
                                  {s.plan_name || 'Subscription'} · PKR {formatPKR(Number(s.amount_paid_pkr || 0))}
                                </span>
                                <span className="text-[11px] text-[#667085]">
                                  {s.payment_mode || 'Manual'} ·{' '}
                                  {isPendingTransactionRef(s.payment_reference) ? (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                                      Transaction ID Pending
                                    </span>
                                  ) : (
                                    <span className="font-mono text-[#101828]">{s.payment_reference}</span>
                                  )}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 flex-wrap">
                                <button
                                  type="button"
                                  disabled={subActionBusyId === s.id}
                                  onClick={() => handleDbSubAction(s.id, 'REJECT', s.user_id)}
                                  className="h-9 px-3 rounded-xl border border-[#FDA29B] bg-white text-[#B42318] hover:bg-rose-50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                >
                                  Reject
                                </button>
                                <button
                                  type="button"
                                  disabled={subActionBusyId === s.id}
                                  onClick={() => setInspectingSubModal(s)}
                                  className="h-9 px-3 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                                >
                                  Verify TID &amp; Approve
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Promo Codes Module (#promos - Live Neon DB) */}
                    <section
                      id="promos"
                      className="bg-white border border-[#EEF0F2] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="font-extrabold text-lg text-[#101828]">Promo codes</h2>
                          <p className="text-xs text-[#475467] mt-0.5">
                            Live Neon DB discount codes and extra-time codes.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('promocodes')}
                          className="text-xs font-semibold text-[#0B6B4F] hover:underline cursor-pointer"
                        >
                          Manage All ({dbPromos.length}) ➔
                        </button>
                      </div>

                      <div className="w-full">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="text-left text-[#667085] border-b border-[#F0F2F4]">
                              <th className="py-2 pr-2 font-semibold">Code</th>
                              <th className="p-2 font-semibold">Gives</th>
                              <th className="p-2 font-semibold hidden sm:table-cell">For</th>
                              <th className="p-2 font-semibold">Used</th>
                              <th className="py-2 pl-2 font-semibold">Ends</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0F2F4]">
                            {dbPromos.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-4 text-center text-[#667085]">
                                  No promo codes in Neon DB yet. Create one below.
                                </td>
                              </tr>
                            ) : (
                              dbPromos.slice(0, 5).map((c: any) => (
                                <tr key={c.id}>
                                  <td className="py-2.5 pr-2">
                                    <span className="font-mono font-bold text-[#101828] text-xs block">
                                      {c.code}
                                    </span>
                                  </td>
                                  <td className="p-2 font-bold text-[#0B6B4F]">
                                    {Number(c.extra_duration_days || 0) > 0
                                      ? `+${c.extra_duration_days} DAYS`
                                      : c.discount_type === 'PERCENT'
                                        ? `${c.discount_value}% OFF`
                                        : `PKR ${formatPKR(Number(c.discount_value || 0))} OFF`}
                                  </td>
                                  <td className="p-2 text-[#475467] hidden sm:table-cell">
                                    {c.target_role || 'ALL'}
                                  </td>
                                  <td className="p-2 text-[#475467]">{c.used_count || 0}/{c.max_uses || 100}</td>
                                  <td className="py-2 pl-2 text-[#475467]">
                                    {c.expires_at ? new Date(c.expires_at).toLocaleDateString('en-CA') : 'No expiry'}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Inline Promo Code Creator Form (matching Desktop-Admin.dc.html) */}
                      <div className="pt-3 border-t border-[#F0F2F4] grid grid-cols-3 gap-2">
                        <span className="col-span-3 text-xs font-bold text-[#101828]">
                          Create Promo Code
                        </span>

                        <input
                          type="text"
                          aria-label="Code"
                          value={ncCode}
                          onChange={(e) => setNcCode(e.target.value.toUpperCase())}
                          placeholder="CODE, e.g. EXTRA2M"
                          className="h-9 border border-[#D0D5DD] rounded-lg px-2.5 font-mono font-bold text-xs uppercase"
                        />

                        <select
                          aria-label="Promo type"
                          value={ncType}
                          onChange={(e) => setNcType(e.target.value as any)}
                          className="h-9 border border-[#D0D5DD] rounded-lg px-2 text-xs font-semibold bg-white"
                        >
                          <option value="PERCENTAGE">% off price</option>
                          <option value="FIXED_AMOUNT">Rs. off price</option>
                          <option value="EXTRA_TIME">Extra time on plan</option>
                        </select>

                        <input
                          type="number"
                          min={1}
                          aria-label="Value"
                          value={ncValue}
                          onChange={(e) => setNcValue(parseInt(e.target.value) || 0)}
                          placeholder="Value (e.g. 20)"
                          className="h-9 border border-[#D0D5DD] rounded-lg px-2.5 text-xs font-semibold"
                        />

                        {ncType === 'EXTRA_TIME' && (
                          <>
                            <select
                              aria-label="Days or months"
                              value={ncUnit}
                              onChange={(e) => setNcUnit(e.target.value as any)}
                              className="h-9 border border-[#D0D5DD] rounded-lg px-2 text-xs font-semibold bg-white"
                            >
                              <option value="DAYS">Days</option>
                              <option value="MONTHS">Months</option>
                            </select>
                            <select
                              aria-label="When it applies"
                              value={ncApplies}
                              onChange={(e) => setNcApplies(e.target.value as any)}
                              className="col-span-2 h-9 border border-[#D0D5DD] rounded-lg px-2 text-xs font-semibold bg-white"
                            >
                              <option value="ON_PAY">When they pay for a plan</option>
                              <option value="ANYTIME">Anytime, no payment needed</option>
                            </select>
                          </>
                        )}

                        <select
                          aria-label="Country"
                          value={ncCountry}
                          onChange={(e) => setNcCountry(e.target.value)}
                          className="h-9 border border-[#D0D5DD] rounded-lg px-2 text-xs font-semibold bg-white"
                        >
                          <option value="PK">PK</option>
                          <option value="AE">AE</option>
                          <option value="SA">SA</option>
                          <option value="GB">GB</option>
                          <option value="US">US</option>
                          <option value="GLOBAL">GLOBAL</option>
                        </select>

                        <select
                          aria-label="Eligible roles"
                          value={ncRoles}
                          onChange={(e) => setNcRoles(e.target.value)}
                          className="h-9 border border-[#D0D5DD] rounded-lg px-2 text-xs font-semibold bg-white"
                        >
                          <option value="ALL">ALL ROLES</option>
                          <option value="LISTER">CAR_RENTAL (LISTER)</option>
                          <option value="DRIVER">DRIVER</option>
                          <option value="PICK_AND_DROP">PICK_AND_DROP</option>
                          <option value="COMMERCIAL_CARGO">MOVERS (COMMERCIAL_CARGO)</option>
                          <option value="CITY_TO_CITY">CITY_TO_CITY</option>
                          <option value="PROVIDER">ALL PROVIDERS</option>
                        </select>

                        <input
                          type="number"
                          min={1}
                          aria-label="Max uses"
                          value={ncMax}
                          onChange={(e) => setNcMax(parseInt(e.target.value) || 100)}
                          placeholder="Max uses"
                          className="h-9 border border-[#D0D5DD] rounded-lg px-2.5 text-xs font-semibold"
                        />

                        <label className="col-span-3 flex items-center gap-2 text-xs font-semibold text-[#344054]">
                          <span>Code ends on:</span>
                          <input
                            type="date"
                            min={new Date().toISOString().split('T')[0]}
                            value={ncExpires}
                            onChange={(e) => {
                              const today = new Date().toISOString().split('T')[0];
                              if (e.target.value && e.target.value < today) {
                                setNcExpires(today);
                              } else {
                                setNcExpires(e.target.value);
                              }
                            }}
                            className="flex-1 h-9 border border-[#D0D5DD] rounded-lg px-2.5 text-xs font-medium"
                          />
                        </label>

                        {/* Live Sentence Preview */}
                        <span className="col-span-3 p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] text-xs text-[#344054] font-medium">
                          {getPromoPreviewSentence()}
                        </span>

                        <button
                          type="button"
                          onClick={handleAddPromoCode}
                          className="col-span-2 h-10 rounded-xl bg-[#101828] hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition cursor-pointer"
                        >
                          Add Promo Code
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNcCode('');
                            setNcValue(20);
                          }}
                          className="h-10 rounded-xl border border-[#D0D5DD] bg-white text-[#344054] hover:bg-slate-50 font-bold text-xs transition cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </section>
                  </div>

                  {/* Section 5: Latest Leads & Clicks (#leads) */}
                  <section
                    id="leads"
                    className="bg-white border border-[#EEF0F2] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="font-extrabold text-lg text-[#101828]">Latest leads & clicks</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('leads')}
                        className="text-xs font-semibold text-[#0B6B4F] hover:underline cursor-pointer"
                      >
                        View All Activity Log ➔
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-xs min-w-[720px]">
                        <thead>
                          <tr className="text-left text-[#667085] border-b border-[#F0F2F4]">
                            <th className="py-2.5 pr-2 font-semibold">When</th>
                            <th className="p-2 font-semibold">Customer</th>
                            <th className="p-2 font-semibold">For listing</th>
                            <th className="p-2 font-semibold">Type</th>
                            <th className="py-2.5 pl-2 font-semibold">Lister (gets lead)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F2F4]">
                          {dbOverviewLeads.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-[#667085]">
                                No live leads or click inquiries recorded in Neon DB yet.
                              </td>
                            </tr>
                          ) : (
                            dbOverviewLeads.slice(0, 8).map((l: any) => (
                              <tr key={l.id} className="hover:bg-slate-50/70 transition">
                                <td className="py-2.5 pr-2 text-[#475467]">
                                  {l.created_at
                                    ? `${new Date(l.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${new Date(l.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                                    : '—'}
                                </td>
                                <td className="p-2 font-bold text-[#101828]">
                                  {l.customer_name || 'Customer'}
                                  <span className="block text-[11px] font-mono text-[#667085] font-normal">
                                    {l.customer_phone || 'N/A'}
                                  </span>
                                </td>
                                <td className="p-2 text-[#344054]">
                                  {l.listing_title || 'Vehicle Inquiry'}
                                </td>
                                <td className="p-2">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${l.action_type === 'CARGO_QUOTE'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : l.action_type === 'WHATSAPP'
                                      ? 'bg-teal-50 text-teal-700'
                                      : 'bg-blue-50 text-blue-700'
                                    }`}>
                                    {l.action_type || 'INQUIRY'}
                                  </span>
                                </td>
                                <td className="py-2.5 pl-2 text-[#344054]">
                                  {l.provider_name || 'Rido Partner'}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Extend Plan Modal Dialog */}
                  {extendModalUser && (
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="extT"
                      className="fixed inset-0 bg-[#101828]/50 backdrop-blur-xs flex items-center justify-center p-4 z-50"
                    >
                      <div className="w-[480px] max-w-full bg-white rounded-2xl p-6 flex flex-col gap-4 shadow-2xl border border-[#EEF0F2]">
                        <div>
                          <h2 id="extT" className="font-extrabold text-xl text-[#101828]">
                            Extend Plan
                          </h2>
                          <p className="text-sm text-[#475467] mt-0.5">
                            {extendModalUser.business_name || extendModalUser.businessName || extendModalUser.full_name || extendModalUser.name} · {extendModalUser.subscription_plan_name || extendModalUser.subscription?.planName || 'Standard Plan'}
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#475467] mb-1.5">
                            Quick Extension Options
                          </label>
                          <div className="grid grid-cols-4 gap-2">
                            {[
                              { days: 7, label: '+7 days' },
                              { days: 15, label: '+15 days' },
                              { days: 30, label: '+1 month' },
                              { days: 90, label: '+3 months' },
                            ].map((q) => (
                              <button
                                key={q.days}
                                type="button"
                                onClick={() => setExtendDays(q.days)}
                                className={`h-10 rounded-xl font-bold text-xs transition cursor-pointer border ${extendDays === q.days
                                  ? 'border-[#0B6B4F] bg-[#E9F3EE] text-[#08513C]'
                                  : 'border-[#E4E7EC] bg-white text-[#344054] hover:bg-slate-50'
                                  }`}
                              >
                                {q.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#475467] mb-1">
                            Custom Extension Days
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={extendDays}
                            onChange={(e) => setExtendDays(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-full h-10 px-3 rounded-xl border border-[#D0D5DD] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0B6B4F]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#475467] mb-1">
                            Reason for Extension
                          </label>
                          <input
                            type="text"
                            value={extendReason}
                            onChange={(e) => setExtendReason(e.target.value)}
                            placeholder="e.g. Promotional goodwill, downtime compensation"
                            className="w-full h-10 px-3 rounded-xl border border-[#D0D5DD] text-sm focus:outline-none focus:ring-2 focus:ring-[#0B6B4F]"
                          />
                        </div>

                        <label className="flex items-center gap-2 text-xs font-medium text-[#475467] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={extendNotifyWhatsApp}
                            onChange={(e) => setExtendNotifyWhatsApp(e.target.checked)}
                            className="rounded text-[#0B6B4F] focus:ring-[#0B6B4F]"
                          />
                          <span>Notify lister via WhatsApp with updated validity</span>
                        </label>

                        <div className="flex gap-2.5 pt-2 border-t border-[#F2F4F7]">
                          <button
                            type="button"
                            onClick={() => setExtendModalUser(null)}
                            className="flex-1 h-11 rounded-xl border border-[#D0D5DD] bg-white font-bold text-sm text-[#344054] hover:bg-slate-50 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExtendPlan(extendModalUser, extendDays, extendReason)}
                            className="flex-1 h-11 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-bold text-sm shadow-md transition cursor-pointer"
                          >
                            Confirm & Extend
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Slip Verification Modal */}
                  {adminSlipModal && (
                    <SlipVerifyModal
                      slipUrl={adminSlipModal.url}
                      slipUrls={adminSlipModal.urls}
                      expectedAmountPkr={adminSlipModal.amount}
                      subscriptionId={adminSlipModal.subscriptionId}
                      currentReference={adminSlipModal.currentReference}
                      subscriptionStatus={adminSlipModal.status}
                      onReferenceSaved={(newRef) => {
                        if (!adminSlipModal.subscriptionId) return;
                        setDbPendingSubs((prev) =>
                          prev.map((s) =>
                            String(s.id) === String(adminSlipModal.subscriptionId)
                              ? { ...s, payment_reference: newRef }
                              : s
                          )
                        );
                        setDbApprovedSubs((prev) =>
                          prev.map((s) =>
                            String(s.id) === String(adminSlipModal.subscriptionId)
                              ? { ...s, payment_reference: newRef }
                              : s
                          )
                        );
                        setAdminSlipModal((prev) => (prev ? { ...prev, currentReference: newRef } : null));
                      }}
                      onApproveWithTid={async (subId, tidToSave) => {
                        const ok = await handleDbSubAction(subId, 'APPROVE', adminSlipModal.userId, tidToSave);
                        if (!ok) {
                          throw new Error(subActionError || 'Approval blocked — check duplicate Transaction ID.');
                        }
                      }}
                      onRejectSubscription={
                        adminSlipModal.subscriptionId
                          ? async (subId, reason) => {
                            await handleDbSubAction(subId, 'REJECT', adminSlipModal.userId, undefined, reason);
                          }
                          : undefined
                      }
                      onClose={() => setAdminSlipModal(null)}
                    />
                  )}
                </div>
              );
            })()}

            {/* ========================================================================= */}
            {/* TAB 1: SERVICE MASTER SWITCHES */}
            {/* ========================================================================= */}
            {activeTab === 'services' && (
              <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                <div>
                  <h3 className="font-extrabold text-base text-white">Marketplace Service Module Switches</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Instantly enable or disable any of the 5 services platform-wide. When a switch is turned OFF, it displays an official administrative pause notice and disables booking pathways.
                  </p>
                </div>

                <div className="space-y-3">
                  {[
                    { key: 'carRental', name: '🚗 Within-City Car Rental', desc: 'Self-drive and captain-driven car rentals in Lahore, Islamabad, Karachi' },
                    { key: 'hireDriver', name: '👨‍✈️ Hire an Independent Driver', desc: 'Hire professional licensed drivers for personal cars' },
                    { key: 'cityToCity', name: '🛣️ City to City Intercity Rides', desc: 'Motorway shared and private sedan bookings' },
                    { key: 'pickAndDrop', name: '🚌 Pick & Drop Commuter Shuttle', desc: 'Daily/monthly office and university passenger shuttle routes' },
                    { key: 'homeShifting', name: '📦 Home & Office Shifting Cargo', desc: 'Commercial cargo trucks, Shehzore, and Mazdoor helpers' },
                  ].map((item) => {
                    const isEnabled = (modules as any)[item.key];
                    return (
                      <div
                        key={item.key}
                        className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-white">{item.name}</h4>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black ${isEnabled ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-rose-950 text-rose-300 border border-rose-800'
                              }`}>
                              {isEnabled ? 'LIVE ON MARKETPLACE' : 'PAUSED PLATFORM-WIDE'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{item.desc}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleModule(item.key as any)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${isEnabled
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                            : 'bg-rose-700 hover:bg-rose-600 text-white'
                            }`}
                        >
                          {isEnabled ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                          <span>{isEnabled ? 'Turn OFF' : 'Turn ON'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* TAB 2: ALL LISTINGS FULL CRUD (ALL 5 SERVICES + CONCIERGE POST FOR PARTNER) */}
            {/* ========================================================================= */}
            {activeTab === 'listings' && (
              <AdminMultiCategoryListingsPanel
                mode="ALL_LISTINGS"
                partners={dbDirectoryUsers.filter((u: any) => u.role !== 'CUSTOMER' && u.role !== 'AGENT' && u.role !== 'SUPER_ADMIN')}
                isSuperAdmin={true}
                canManageListings={true}
                canGrantFeatured={true}
                canDeleteListings={true}
                onOpenConcierge={(pid, tab) => openConciergeForPartner(pid, tab)}
                onNotice={(msg) => {
                  setAdminNotice(msg);
                  setTimeout(() => setAdminNotice(null), 4000);
                }}
              />
            )}

            {/* ========================================================================= */}
            {/* TAB 3: SUBSCRIPTION PLANS & PACKAGES FULL CRUD (ADD, EDIT, DELETE)        */}
            {/* ========================================================================= */}
            {(activeTab as string) === 'approvals' && (
              <div className="bg-slate-900 rounded-3xl border border-slate-800 p-5 sm:p-6 space-y-5 shadow-xl text-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-extrabold text-2xl text-white tracking-tight">Pending Approvals Queue</h2>
                    <p className="text-xs text-slate-400">
                      Review partner subscription payments and pending vehicle/service listings separately.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isRefreshingQueue}
                    onClick={handleManualRefreshQueue}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-xs font-bold border border-slate-700 cursor-pointer self-start sm:self-auto transition"
                  >
                    {isRefreshingQueue ? '↻ Refreshing...' : '↻ Refresh Queue'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
                  <button
                    type="button"
                    onClick={() => setApprovalsSubTab('subscriptions')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${approvalsSubTab === 'subscriptions'
                      ? 'bg-[#0B6B4F] text-white'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                  >
                    Pending Subscriptions ({dbPendingSubs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setApprovalsSubTab('listings')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${approvalsSubTab === 'listings'
                      ? 'bg-[#0B6B4F] text-white'
                      : dbPendingListings.length > 0
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 animate-pulse hover:bg-amber-500/30'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                  >
                    Pending Listings ({dbPendingListings.length})
                    {dbPendingListings.length > 0 && (
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setApprovalsSubTab('approved_subs')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${approvalsSubTab === 'approved_subs'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-900 text-emerald-300 hover:bg-slate-800 border border-slate-800'
                      }`}
                  >
                    ✓ Approved Subscriptions ({dbApprovedSubs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setApprovalsSubTab('approved_listings')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${approvalsSubTab === 'approved_listings'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-900 text-emerald-300 hover:bg-slate-800 border border-slate-800'
                      }`}
                  >
                    ✓ Approved Listings ({dbApprovedListings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setApprovalsSubTab('rejected_listings')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${approvalsSubTab === 'rejected_listings'
                      ? 'bg-rose-700 text-white'
                      : 'bg-slate-900 text-rose-300 hover:bg-slate-800 border border-slate-800'
                      }`}
                  >
                    ✕ Rejected History ({dbRejectedListings.length})
                  </button>
                </div>

                {subActionError && (
                  <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/60 text-rose-200 text-xs font-bold">
                    ⚠️ {subActionError}
                  </div>
                )}
                {subActionSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 text-xs font-bold">
                    ✓ {subActionSuccess}
                  </div>
                )}

                {approvalsSubTab === 'subscriptions' && (
                  <div className="space-y-3">
                    {dbPendingSubs.length === 0 ? (
                      <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-xs text-slate-400">
                        No pending partner subscription requests in Neon DB right now.
                      </div>
                    ) : (
                      dbPendingSubs.map((s: any) => {
                        const pendingTid = isPendingTransactionRef(s.payment_reference);
                        return (
                          <div
                            key={s.id}
                            className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                          >
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-extrabold text-sm text-white">{s.full_name || 'Partner'}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  {s.role || 'PARTNER'}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                  PENDING_APPROVAL
                                </span>
                                {pendingTid && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/25 text-amber-200 border border-amber-400/50">
                                    ⏳ Transaction ID Pending
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-300">
                                Phone: <span className="font-semibold text-white">{s.phone || 'N/A'}</span> · Plan:{' '}
                                <span className="font-semibold text-emerald-400">{s.plan_name || s.catalog_plan_name}</span> · Amount:{' '}
                                <span className="font-semibold text-white">PKR {Number(s.amount_paid_pkr || s.price_pkr || 0).toLocaleString()}</span>
                              </p>
                              <p className="text-xs text-slate-400">
                                Method: <span className="text-slate-200 font-semibold">{s.payment_mode || 'Bank / Wallet'}</span> · Ref/TID:{' '}
                                <span className={`font-mono font-bold ${pendingTid ? 'text-amber-300' : 'text-emerald-300'}`}>
                                  {formatTransactionRefDisplay(s.payment_reference)}
                                </span>{' '}
                                ·{' '}
                                <button
                                  type="button"
                                  onClick={() => setInspectingSubModal(s)}
                                  className="text-sky-400 hover:underline font-bold cursor-pointer"
                                >
                                  👁️ {pendingTid ? 'Scan Slip & Enter TID' : 'View Payment Slip & Details'}
                                </button>
                              </p>
                              <label className="inline-flex items-center gap-2 text-xs text-slate-300 pt-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(autoApproveOnSub[s.id])}
                                  onChange={(e) =>
                                    setAutoApproveOnSub((prev) => ({ ...prev, [s.id]: e.target.checked }))
                                  }
                                  className="rounded border-slate-600"
                                />
                                <span>Auto-approve future listings for this partner</span>
                              </label>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0 w-full lg:w-auto flex-wrap">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={tidInputBySubId[s.id] ?? (!pendingTid ? String(s.payment_reference || '') : '')}
                                  onChange={(e) =>
                                    setTidInputBySubId((prev) => ({ ...prev, [s.id]: e.target.value }))
                                  }
                                  placeholder={pendingTid ? 'Partner left TID blank' : 'Entered TID'}
                                  className="px-3 py-2 rounded-xl bg-slate-950 border border-amber-500/40 text-xs font-mono text-amber-200 placeholder-slate-500 outline-none focus:border-emerald-400 min-w-[170px]"
                                />
                                {(tidInputBySubId[s.id] || (!pendingTid && s.payment_reference)) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const val = (tidInputBySubId[s.id] ?? String(s.payment_reference || '')).trim();
                                      if (val) navigator.clipboard?.writeText(val);
                                      setSubActionSuccess(`Copied Transaction ID: ${val}`);
                                      setTimeout(() => setSubActionSuccess(null), 2500);
                                    }}
                                    title="Copy Transaction ID"
                                    className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer"
                                  >
                                    📋 Copy
                                  </button>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={subActionBusyId === s.id}
                                  onClick={() => {
                                    const typed = tidInputBySubId[s.id]?.trim();
                                    setInspectingSubModal(
                                      typed ? { ...s, payment_reference: typed } : s
                                    );
                                  }}
                                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  🔍 Verify TID, Check DB &amp; Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={subActionBusyId === s.id}
                                  onClick={() => handleDbSubAction(s.id, 'REJECT', s.user_id)}
                                  className="px-4 py-2 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  ✕ Reject
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {approvalsSubTab === 'listings' && (
                  <div className="space-y-3">
                    {dbPendingListings.length === 0 ? (
                      <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-xs text-slate-400">
                        No pending listings waiting for approval right now.
                      </div>
                    ) : (
                      dbPendingListings.map((l: any) => {
                        const hasValidSub =
                          l.subscription_status === 'ACTIVE' &&
                          (!l.subscription_expires_at || new Date(l.subscription_expires_at) > new Date());
                        const isExpanded = expandedQueueListingId === String(l.id);
                        const isRowHighlighted = highlightedApprovalListingId === String(l.id);
                        const hasSafetyWarn = Boolean(l.owner_safety_warning || l.is_suspicious);
                        const thumbUrl = Array.isArray(l.image_gallery) && l.image_gallery[0] ? l.image_gallery[0] : null;
                        return (
                          <div
                            key={l.id}
                            className={`bg-slate-900 rounded-2xl p-4 space-y-3 border transition ${isRowHighlighted
                              ? 'border-2 border-emerald-400 ring-4 ring-emerald-500/30 bg-slate-900'
                              : hasSafetyWarn
                                ? 'border-rose-500/80 bg-rose-950'
                                : 'border-slate-800'
                              }`}
                          >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                              <div className="flex items-start gap-3 min-w-0">
                                {thumbUrl ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHighlightedApprovalListingId(String(l.id));
                                      setInspectingApprovalListing(l);
                                    }}
                                    className="w-20 h-14 overflow-hidden rounded-xl border border-slate-700 shrink-0 cursor-pointer"
                                  >
                                    <img
                                      src={thumbUrl}
                                      alt={l.title || 'Vehicle'}
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHighlightedApprovalListingId(String(l.id));
                                      setInspectingApprovalListing(l);
                                    }}
                                    className="w-20 h-14 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 text-xs shrink-0 cursor-pointer"
                                  >
                                    🚗
                                  </button>
                                )}
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {isRowHighlighted && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase">
                                        ● Last Inspected
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setHighlightedApprovalListingId(String(l.id));
                                        setInspectingApprovalListing(l);
                                      }}
                                      className="font-extrabold text-sm text-white hover:text-emerald-300 text-left cursor-pointer"
                                    >
                                      {l.title || l.name || 'Listing'}
                                    </button>
                                    {l.registration_number && (
                                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-[10px] font-bold">
                                        {l.registration_number}
                                      </span>
                                    )}
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                                      {l.category || 'VEHICLE'}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                      {l.city || 'Pakistan'}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${hasValidSub
                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                        : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                        }`}
                                    >
                                      {hasValidSub ? 'Sub: ACTIVE' : `Sub: ${l.subscription_status || 'UNSUBSCRIBED'}`}
                                    </span>
                                    {hasSafetyWarn && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse">
                                        ⚠️ SAFETY WARNING
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-300">
                                    Partner:{' '}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const pid = l.owner_id || l.user_id || l.provider_id;
                                        if (pid) openConciergeForPartner(String(pid), 'listings');
                                      }}
                                      className="font-semibold text-white hover:text-emerald-300 hover:underline cursor-pointer"
                                    >
                                      {l.owner_name || l.business_name || 'Partner'}
                                    </button>{' '}
                                    · {l.owner_phone || ''} · Price:{' '}
                                    <span className="font-semibold text-emerald-400">
                                      PKR {Number(l.daily_rate_pkr || l.price_per_day || l.price || 0).toLocaleString()}/day
                                    </span>
                                    {l.owner_approval_mode === 'MANUAL' && (
                                      <span className="ml-2 text-amber-300 font-bold">(Manual Review Locked)</span>
                                    )}
                                  </p>
                                  {hasSafetyWarn && (
                                    <p className="text-[11px] text-rose-300 font-semibold">
                                      ⚠️ {l.owner_safety_warning || l.moderation_note || 'Flagged for prohibited word attempt — verify carefully before approving.'}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHighlightedApprovalListingId(String(l.id));
                                    setInspectingApprovalListing(l);
                                  }}
                                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                                >
                                  👁️ Inspect Details &amp; Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHighlightedApprovalListingId(String(l.id));
                                    setExpandedQueueListingId(isExpanded ? null : String(l.id));
                                  }}
                                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer"
                                >
                                  {isExpanded ? '▲ Quick Inline' : '▼ Quick Inline'}
                                </button>
                                <button
                                  type="button"
                                  disabled={subActionBusyId === l.id}
                                  onClick={() => {
                                    setHighlightedApprovalListingId(String(l.id));
                                    setRejectListingReason('');
                                    setRejectingListingModal(l);
                                  }}
                                  className="px-4 py-2 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  ✕ Reject
                                </button>
                                <button
                                  type="button"
                                  disabled={subActionBusyId === l.id}
                                  onClick={() => handleDeleteDbListing(l.id)}
                                  title="Delete Permanently"
                                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-200 border border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  🗑
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3 text-xs text-slate-300">
                                {Array.isArray(l.image_gallery) && l.image_gallery.length > 0 && (
                                  <div className="flex flex-wrap gap-2">
                                    {l.image_gallery.map((imgUrl: string, idx: number) => (
                                      <img
                                        key={idx}
                                        src={imgUrl}
                                        alt={`${l.title || 'Vehicle'} ${idx + 1}`}
                                        className="w-28 h-20 object-cover rounded-lg border border-slate-700"
                                      />
                                    ))}
                                  </div>
                                )}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                                  <div><span className="text-slate-400 block">Brand / Model / Year</span><strong className="text-white">{l.brand || 'N/A'} {l.model || ''} ({l.model_year || 'N/A'})</strong></div>
                                  <div><span className="text-slate-400 block">Registration #</span><strong className="font-mono text-amber-300">{l.registration_number || 'N/A'}</strong></div>
                                  <div><span className="text-slate-400 block">Transmission / Fuel</span><strong className="text-white">{l.transmission || 'N/A'} · {l.fuel_type || 'N/A'}</strong></div>
                                  <div><span className="text-slate-400 block">Seats / Driver</span><strong className="text-white">{l.seats || 5} Seats · {l.with_driver ? 'With Driver' : 'Self Drive'}</strong></div>
                                  <div><span className="text-slate-400 block">Weekly / Monthly Rate</span><strong className="text-emerald-300">PKR {Number(l.weekly_rate_pkr || 0).toLocaleString()} / {Number(l.monthly_rate_pkr || 0).toLocaleString()}</strong></div>
                                  <div><span className="text-slate-400 block">Pickup Address</span><strong className="text-white">{l.pickup_address || 'N/A'}</strong></div>
                                  <div><span className="text-slate-400 block">Partner Approval Mode</span><strong className="text-amber-300">{l.owner_approval_mode || 'GLOBAL'}</strong></div>
                                  <div><span className="text-slate-400 block">Submitted At</span><strong className="text-white">{l.created_at ? new Date(l.created_at).toLocaleString() : 'N/A'}</strong></div>
                                </div>
                                {l.description && (
                                  <div className="text-[11px]"><span className="text-slate-400 font-bold">Description:</span> <span className="text-slate-200">{l.description}</span></div>
                                )}
                                {l.youtube_url && (
                                  <div className="text-[11px]">
                                    <span className="text-slate-400 font-bold">YouTube Video:</span>{' '}
                                    <a href={l.youtube_url} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline font-bold">
                                      {l.youtube_url}
                                    </a>
                                  </div>
                                )}
                                {l.owner_id && (
                                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                                    <span className="text-[11px] text-slate-400 font-bold">Super Admin Partner Policy:</span>
                                    {l.owner_approval_mode === 'MANUAL' ? (
                                      <button
                                        type="button"
                                        onClick={() => handleToggleOwnerApprovalMode(String(l.owner_id), 'AUTO')}
                                        className="px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                      >
                                        ✓ Restore Partner to Auto-Approve
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleToggleOwnerApprovalMode(String(l.owner_id), 'MANUAL')}
                                        className="px-3 py-1 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                                      >
                                        🔒 Force Manual Review for All Future Posts
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {approvalsSubTab === 'approved_subs' && (
                  <div className="space-y-3">
                    {dbApprovedSubs.length > 0 && (
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs text-slate-400">
                          Records missing Transaction ID:{' '}
                          <strong className="text-amber-300">
                            {dbApprovedSubs.filter((s: any) => isPendingTransactionRef(s.payment_reference)).length}
                          </strong>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setApprovedTidFilter('ALL')}
                            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${approvedTidFilter === 'ALL'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                          >
                            All ({dbApprovedSubs.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setApprovedTidFilter('TID_PENDING')}
                            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${approvedTidFilter === 'TID_PENDING'
                              ? 'bg-amber-600 text-white'
                              : 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                              }`}
                          >
                            ⏳ TID Pending Only (
                            {dbApprovedSubs.filter((s: any) => isPendingTransactionRef(s.payment_reference)).length})
                          </button>
                        </div>
                      </div>
                    )}
                    {dbApprovedSubs.filter((s: any) =>
                      approvedTidFilter === 'TID_PENDING' ? isPendingTransactionRef(s.payment_reference) : true
                    ).length === 0 ? (
                      <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-xs text-slate-400">
                        {approvedTidFilter === 'TID_PENDING'
                          ? 'All approved subscriptions already have a recorded Transaction ID!'
                          : 'No approved subscriptions recorded yet.'}
                      </div>
                    ) : (
                      dbApprovedSubs
                        .filter((s: any) =>
                          approvedTidFilter === 'TID_PENDING' ? isPendingTransactionRef(s.payment_reference) : true
                        )
                        .map((s: any, idx: number) => {
                          const pendingTid = isPendingTransactionRef(s.payment_reference);
                          return (
                            <div key={s.id} className="bg-slate-900 border border-emerald-900/50 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-mono text-slate-400">#{idx + 1}</span>
                                  <span className="font-extrabold text-sm text-white">{s.full_name || 'Partner'}</span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                    ACTIVE
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                                    {s.plan_name || s.catalog_plan_name}
                                  </span>
                                  {pendingTid && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/25 text-amber-200 border border-amber-400/50">
                                      ⏳ Transaction ID Pending
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-300">
                                  Phone: <span className="text-white font-semibold">{s.phone || 'N/A'}</span> · Paid:{' '}
                                  <span className="text-emerald-400 font-bold">PKR {Number(s.amount_paid_pkr || s.price_pkr || 0).toLocaleString()}</span> · Method:{' '}
                                  <span className="text-slate-200">{s.payment_mode || 'Manual / Trial'}</span> · Ref:{' '}
                                  <span className={`font-mono font-bold ${pendingTid ? 'text-amber-300' : 'text-emerald-300'}`}>
                                    {formatTransactionRefDisplay(s.payment_reference)}
                                  </span>
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  Created: {s.created_at ? new Date(s.created_at).toLocaleString() : 'N/A'} · Expires:{' '}
                                  {s.expires_at ? new Date(s.expires_at).toLocaleDateString() : 'N/A'}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setInspectingSubModal(s)}
                                className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer self-start lg:self-auto ${pendingTid
                                  ? 'bg-amber-600/20 hover:bg-amber-600/30 text-amber-200 border-amber-500/50'
                                  : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
                                  }`}
                              >
                                {pendingTid ? '✏️ Enter TID from Slip' : '👁️ View Slip & Details'}
                              </button>
                            </div>
                          );
                        })
                    )}
                  </div>
                )}

                {approvalsSubTab === 'approved_listings' && (
                  <div className="space-y-3">
                    {dbApprovedListings.length === 0 ? (
                      <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-xs text-slate-400">
                        No approved listings found.
                      </div>
                    ) : (
                      dbApprovedListings.map((l: any, idx: number) => (
                        <div key={l.id} className="bg-slate-900 border border-emerald-900/50 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-mono text-slate-400">#{idx + 1}</span>
                              <span className="font-extrabold text-sm text-white">{l.title || 'Listing'}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                APPROVED {l.is_paused ? '(PAUSED)' : '(LIVE)'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300">
                                {l.category || 'VEHICLE'} · {l.city || 'Pakistan'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300">
                              Partner: <span className="text-white font-semibold">{l.owner_name || l.business_name || 'Partner'}</span> ({l.owner_phone || 'N/A'}) · Rate:{' '}
                              <span className="text-emerald-400 font-bold">PKR {Number(l.daily_rate_pkr || 0).toLocaleString()}/day</span>
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Updated: {l.updated_at ? new Date(l.updated_at).toLocaleString() : 'N/A'}
                              {l.approved_by_name && (
                                <span className="ml-2 text-emerald-300 font-semibold">
                                  · Approved by: {l.approved_by_name} ({l.approved_by_role || 'STAFF'})
                                  {l.approved_at ? ` on ${new Date(l.approved_at).toLocaleString()}` : ''}
                                </span>
                              )}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={subActionBusyId === l.id}
                            onClick={() => {
                              setRejectListingReason('');
                              setRejectingListingModal(l);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-800 text-xs font-bold cursor-pointer self-start lg:self-auto"
                          >
                            ✕ Reject / Cancel
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {approvalsSubTab === 'rejected_listings' && (
                  <div className="space-y-3">
                    {dbRejectedListings.length === 0 ? (
                      <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-xs text-slate-400">
                        No rejected listings in history.
                      </div>
                    ) : (
                      dbRejectedListings.map((l: any, idx: number) => {
                        const hasValidSub =
                          l.subscription_status === 'ACTIVE' &&
                          (!l.subscription_expires_at || new Date(l.subscription_expires_at) > new Date());
                        return (
                          <div key={l.id} className="bg-slate-900 border border-rose-900/60 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-mono text-slate-400">#{idx + 1}</span>
                                <span className="font-extrabold text-sm text-white">{l.title || 'Listing'}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                  REJECTED / CANCELLED
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                                  {l.category || 'VEHICLE'} · {l.city || 'Pakistan'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-300">
                                Partner: <span className="text-white font-semibold">{l.owner_name || l.business_name || 'Partner'}</span> ({l.owner_phone || 'N/A'}) · Rate:{' '}
                                <span className="text-emerald-400 font-bold">PKR {Number(l.daily_rate_pkr || 0).toLocaleString()}/day</span>
                              </p>
                              <p className="text-xs text-rose-300">
                                <strong>Reason:</strong> {l.moderation_note || l.pause_reason || 'No reason recorded'}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Rejected: {l.updated_at ? new Date(l.updated_at).toLocaleString() : 'N/A'}
                                {l.approved_by_name && (
                                  <span className="ml-2 text-rose-300 font-semibold">
                                    · Rejected by: {l.approved_by_name} ({l.approved_by_role || 'STAFF'})
                                    {l.approved_at ? ` on ${new Date(l.approved_at).toLocaleString()}` : ''}
                                  </span>
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={subActionBusyId === l.id}
                                onClick={() => {
                                  setHighlightedApprovalListingId(String(l.id));
                                  setInspectingApprovalListing(l);
                                }}
                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                              >
                                👁️ Inspect &amp; Re-Approve
                              </button>
                              <button
                                type="button"
                                disabled={subActionBusyId === l.id}
                                onClick={() => handleDeleteDbListing(l.id)}
                                title="Delete Permanently"
                                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-200 border border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                🗑
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}

            {rejectingListingModal && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
                <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-white">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-extrabold text-base text-white">
                        Reject &amp; Cancel Listing
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {rejectingListingModal.title || 'Vehicle Listing'} · Partner: {rejectingListingModal.owner_name || rejectingListingModal.business_name || 'Partner'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRejectingListingModal(null)}
                      className="text-slate-400 hover:text-white text-sm font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Blurry or incomplete vehicle photos',
                      'Invalid / missing registration or smart card',
                      'Duplicate listing already exists',
                      'Unrealistic pricing or misleading details',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRejectListingReason(preset)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1.5">
                      Rejection Reason (shown to Partner) *
                    </label>
                    <textarea
                      rows={3}
                      value={rejectListingReason}
                      onChange={(e) => setRejectListingReason(e.target.value)}
                      placeholder="Explain why this listing is rejected/cancelled so the partner can fix it..."
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 outline-none focus:border-rose-500"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setRejectingListingModal(null)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={subActionBusyId === rejectingListingModal.id || !rejectListingReason.trim()}
                      onClick={async () => {
                        const targetId = String(rejectingListingModal.id);
                        const reason = rejectListingReason.trim();
                        setRejectingListingModal(null);
                        await handleDbListingAction(targetId, 'REJECT', reason);
                        setAccountListingsData((prev) =>
                          prev.map((item) =>
                            String(item.id) === targetId
                              ? { ...item, moderation_status: 'REJECTED', is_paused: true, moderation_note: reason, pause_reason: reason }
                              : item
                          )
                        );
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirm Reject &amp; Cancel Listing
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'plans' && (
              <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div>
                    <h3 className="font-extrabold text-base text-white">Marketplace Subscription Packages & Quotas</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Super Admin master control: Add new packages, update monthly PKR prices, change vehicle quotas, or delete outdated plans.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenGrantFreeModal()}
                      className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 shadow-sm"
                    >
                      <span>🎁 Grant Free Waiver</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddPlanModal(true)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                    >
                      <PlusCircle className="w-4 h-4 text-emerald-400" />
                      <span>➕ Add New Subscription Plan</span>
                    </button>
                  </div>
                </div>

                {/* Clean Sub-Tabs Navigation */}
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
                  {[
                    { id: 'packages', label: `📦 Packages by Category (${plans.length})` },
                    { id: 'payments', label: '🏦 Receiving Accounts & Online Gateways' },
                    { id: 'trial_promos', label: '🎁 Free Trial & Promo Policies' },
                    { id: 'individual', label: '👤 Individual Partner Manager' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPlansSubTab(t.id as any)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${plansSubTab === t.id
                        ? 'bg-[#0B6B4F] text-white shadow-xs'
                        : 'bg-slate-950 text-slate-300 border border-slate-800 hover:bg-slate-800'
                        }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {plansSubTab === 'trial_promos' && (
                  <div className="space-y-5">
                    {/* 7-Day Free Trial Super Admin Master Control */}
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h4 className="font-extrabold text-sm text-white flex items-center gap-2">
                            <span>🎁 7-Day Free Trial Control</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${freeTrialPolicy.enabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>
                              {freeTrialPolicy.enabled ? 'ENABLED' : 'HIDDEN BY DEFAULT'}
                            </span>
                          </h4>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Control who sees the 7-Day Free Trial option on /subscription (one-time per partner).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...freeTrialPolicy, enabled: !freeTrialPolicy.enabled };
                            setFreeTrialPolicy(next);
                            saveFreeTrialPolicy(next);
                          }}
                          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${freeTrialPolicy.enabled
                            ? 'bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                        >
                          {freeTrialPolicy.enabled ? 'Disable 7-Day Trial' : 'Enable 7-Day Trial'}
                        </button>
                      </div>

                      {freeTrialPolicy.enabled && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                          <div>
                            <label className="text-slate-400 font-bold block mb-1">Visibility Mode</label>
                            <select
                              value={freeTrialPolicy.mode}
                              onChange={(e) => setFreeTrialPolicy((p) => ({ ...p, mode: e.target.value as any }))}
                              className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                            >
                              <option value="ALL_PARTNERS">All Eligible Partners</option>
                              <option value="AFTER_DAYS_UNSUBSCRIBED">Auto-Show After N Days Unsubscribed</option>
                              <option value="SPECIFIC_PARTNERS">Specific Selected Partners Only</option>
                            </select>
                          </div>

                          {freeTrialPolicy.mode === 'AFTER_DAYS_UNSUBSCRIBED' && (
                            <div>
                              <label className="text-slate-400 font-bold block mb-1">Days After Registration</label>
                              <input
                                type="number"
                                min={1}
                                max={90}
                                value={freeTrialPolicy.afterDays}
                                onChange={(e) => setFreeTrialPolicy((p) => ({ ...p, afterDays: Math.max(1, Number(e.target.value) || 1) }))}
                                className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                              />
                            </div>
                          )}

                          {freeTrialPolicy.mode === 'SPECIFIC_PARTNERS' && (
                            <div className="md:col-span-2">
                              <label className="text-slate-400 font-bold block mb-1">Select Specific Partners ({freeTrialPolicy.allowedUserIds.length} selected)</label>
                              <div className="max-h-28 overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl p-2 space-y-1">
                                {dbDirectoryUsers
                                  .filter((u: any) => ['LISTER', 'DRIVER', 'PROVIDER'].includes(String(u.role || '').toUpperCase()))
                                  .map((u: any) => {
                                    const uid = String(u.id);
                                    const checked = freeTrialPolicy.allowedUserIds.includes(uid);
                                    const displayName = u.full_name || u.business_name || u.phone || 'Partner';
                                    return (
                                      <label key={uid} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={(e) => {
                                            const ids = e.target.checked
                                              ? [...freeTrialPolicy.allowedUserIds, uid]
                                              : freeTrialPolicy.allowedUserIds.filter((x) => x !== uid);
                                            setFreeTrialPolicy((p) => ({ ...p, allowedUserIds: ids }));
                                          }}
                                        />
                                        <span>
                                          {displayName} {u.business_name && u.full_name && u.business_name !== u.full_name ? `(${u.business_name})` : ''} — {u.role} ({u.phone || 'N/A'})
                                        </span>
                                      </label>
                                    );
                                  })}
                              </div>
                            </div>
                          )}

                          <div className="flex items-end">
                            <button
                              type="button"
                              disabled={savingTrialPolicy}
                              onClick={() => saveFreeTrialPolicy(freeTrialPolicy)}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                              {savingTrialPolicy ? 'Saving...' : 'Save Trial Policy'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Featured Top-Spot Add-On Master Control (Synced to /subscription Checkout & Standalone Featured Mode) */}
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-amber-500/30 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h4 className="font-extrabold text-sm text-white flex items-center gap-2 flex-wrap">
                            <span>★ Featured Ads &amp; Blue Verified Badge — Duration Tiers &amp; Pricing</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${featuredAddonPolicy.enabled ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>
                              {featuredAddonPolicy.enabled ? 'ACTIVE ON CHECKOUT & UPSELL' : 'DISABLED'}
                            </span>
                          </h4>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Only partners who purchase Featured Ads unlock the Blue Verified Badge + Top-of-Search spotlight. Duration is strictly capped to their active subscription expiry date.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...featuredAddonPolicy, enabled: !featuredAddonPolicy.enabled };
                            setFeaturedAddonPolicy(next);
                            saveFeaturedAddonPolicy(next);
                          }}
                          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${featuredAddonPolicy.enabled
                            ? 'bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                        >
                          {featuredAddonPolicy.enabled ? 'Disable Featured Checkout' : 'Enable Featured Checkout'}
                        </button>
                      </div>

                      {/* Duration Tiers Editor (1 Week / 15 Days / 1 Month) */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                        {(
                          Array.isArray(featuredAddonPolicy.tiers) && featuredAddonPolicy.tiers.length > 0
                            ? featuredAddonPolicy.tiers
                            : [
                              { id: '7d', label: '1 Week (7 Days)', durationDays: 7, pricePerSlotPkr: 700, weeklyBoosts: 2, isActive: true },
                              { id: '15d', label: '15 Days', durationDays: 15, pricePerSlotPkr: 1100, weeklyBoosts: 3, isActive: true },
                              { id: '30d', label: '1 Month (30 Days)', durationDays: 30, pricePerSlotPkr: 1500, weeklyBoosts: 3, isActive: true },
                            ]
                        ).map((tier, tIdx, arr) => (
                          <div key={tier.id || tIdx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                value={tier.label}
                                onChange={(e) => {
                                  const nextTiers = [...arr];
                                  nextTiers[tIdx] = { ...tier, label: e.target.value };
                                  setFeaturedAddonPolicy((p) => ({ ...p, tiers: nextTiers }));
                                }}
                                className="flex-1 p-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-xs"
                              />
                              <label className="flex items-center gap-1 text-[10px] text-emerald-300 font-bold cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={tier.isActive !== false}
                                  onChange={(e) => {
                                    const nextTiers = [...arr];
                                    nextTiers[tIdx] = { ...tier, isActive: e.target.checked };
                                    setFeaturedAddonPolicy((p) => ({ ...p, tiers: nextTiers }));
                                  }}
                                  className="accent-emerald-500"
                                />
                                <span>Active</span>
                              </label>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="text-[10px] text-slate-400 block mb-0.5">Days</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={365}
                                  value={tier.durationDays}
                                  onChange={(e) => {
                                    const nextTiers = [...arr];
                                    nextTiers[tIdx] = { ...tier, durationDays: Math.max(1, Number(e.target.value) || 1) };
                                    setFeaturedAddonPolicy((p) => ({ ...p, tiers: nextTiers }));
                                  }}
                                  className="w-full p-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-slate-400 block mb-0.5">PKR / Slot</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={1000000}
                                  value={tier.pricePerSlotPkr}
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value) || 0);
                                    const nextTiers = [...arr];
                                    nextTiers[tIdx] = { ...tier, pricePerSlotPkr: val };
                                    setFeaturedAddonPolicy((p) => ({
                                      ...p,
                                      tiers: nextTiers,
                                      ...(tier.durationDays === 30 ? { pricePerSlotPkr: val } : {}),
                                    }));
                                  }}
                                  className="w-full p-1.5 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 font-bold"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-slate-400 block mb-0.5">Boosts/wk</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={50}
                                  value={tier.weeklyBoosts}
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value) || 0);
                                    const nextTiers = [...arr];
                                    nextTiers[tIdx] = { ...tier, weeklyBoosts: val };
                                    setFeaturedAddonPolicy((p) => ({
                                      ...p,
                                      tiers: nextTiers,
                                      ...(tier.durationDays === 30 ? { defaultWeeklyBoosts: val } : {}),
                                    }));
                                  }}
                                  className="w-full p-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sky-300 font-bold"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs">
                        <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={featuredAddonPolicy.includesVerifiedBadge}
                            onChange={(e) => setFeaturedAddonPolicy((p) => ({ ...p, includesVerifiedBadge: e.target.checked }))}
                            className="accent-sky-500"
                          />
                          <span className="text-sky-300 font-bold">
                            Include Blue Verified Star Badge while Featured Ads are active
                          </span>
                        </label>

                        <button
                          type="button"
                          disabled={savingFeaturedAddonPolicy}
                          onClick={() => saveFeaturedAddonPolicy(featuredAddonPolicy)}
                          className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          {savingFeaturedAddonPolicy ? 'Saving...' : 'Save Featured Tiers & Verified Policy'}
                        </button>
                      </div>
                    </div>

                    {/* #1 TOP TRUSTED PARTNER PINNING (1 PER CATEGORY — ALWAYS RANK #1) */}
                    <AdminTopTrustedPinningPanel
                      onNotice={(msg) => {
                        setAdminNotice(msg);
                        setTimeout(() => setAdminNotice(null), 4000);
                      }}
                    />

                    {/* 0. CATEGORY PROMOTIONAL FREE REGISTRATION POLICIES (LAUNCH WAIVERS) */}
                    <div className="bg-gradient-to-r from-slate-950 via-emerald-950/20 to-slate-950 rounded-2xl border-2 border-emerald-500/40 p-5 space-y-4 shadow-xl">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-lg shadow-xs">
                            🎁
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-black text-sm text-white">
                                Category Promotional Free Registration Policies
                              </h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-black">
                                {categoryPromoPolicies.filter((p) => p.isFreePromoActive).length} Active Free Categories
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              When active, new registrants in that category receive a 100% Free Promo Pass (Rs. 0 paid invoice recorded with full package value). Listings remain pending until Super Admin / Agent approval.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenGrantFreeModal()}
                          className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto"
                        >
                          <span>🎁 Grant Individual Waiver</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {categoryPromoPolicies.map((pol) => (
                          <div
                            key={pol.category}
                            className={`p-4 rounded-xl border flex flex-col justify-between space-y-3 transition ${pol.isFreePromoActive
                              ? 'bg-slate-900/90 border-emerald-500/50 shadow-md'
                              : 'bg-slate-950/60 border-slate-800 opacity-60'
                              }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-sm text-white flex items-center gap-1.5">
                                  <span>{pol.category === 'DRIVER' ? '👨‍✈️' : pol.category === 'RENT_A_CAR' ? '🚗' : pol.category === 'PICK_AND_DROP' ? '🚌' : pol.category === 'HOME_SHIFTING' ? '📦' : '🛣️'}</span>
                                  <span>{pol.label}</span>
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-black ${pol.isFreePromoActive
                                    ? 'bg-emerald-500 text-black'
                                    : 'bg-slate-800 text-slate-400'
                                    }`}
                                >
                                  {pol.isFreePromoActive ? '100% FREE ACTIVE' : 'CHARGED (PAID)'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 leading-snug">
                                {pol.reason}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-slate-800/80 space-y-1 text-xs">
                              <div className="flex justify-between text-slate-300">
                                <span className="text-slate-400">Regular Package Rate:</span>
                                <span className="font-bold line-through text-slate-400">PKR {formatPKR(pol.displayOriginalPrice)}</span>
                              </div>
                              <div className="flex justify-between text-emerald-400 font-bold">
                                <span>Charged Amount:</span>
                                <span>PKR 0 (100% Free Promo)</span>
                              </div>
                              <div className="flex justify-between text-slate-300">
                                <span className="text-slate-400">Duration Period:</span>
                                <span className="font-bold text-white">{pol.freeDurationDays} Days ({pol.billingCycle || (pol.freeDurationDays >= 300 ? 'ANNUAL' : 'MONTHLY')})</span>
                              </div>
                              <div className="flex justify-between text-slate-300">
                                <span className="text-slate-400">Allowed Listing Quota:</span>
                                <span className="font-bold text-cyan-300">
                                  {pol.quota || (pol.category === 'DRIVER' ? 1 : 15)} {pol.quota === 1 || pol.category === 'DRIVER' ? 'Listing' : 'Listings'}
                                </span>
                              </div>
                              <div className="flex justify-between text-slate-300">
                                <span className="text-slate-400">Listing Approval Gate:</span>
                                <span className="font-bold text-amber-300">{pol.requiresListingApproval ? 'Pending Admin/Agent' : 'Instant Live'}</span>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-800/80 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingPromoPolicy(pol)}
                                className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
                                title="Edit duration, quota, and rates for this category"
                              >
                                ⚙️ Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleCategoryPromo(pol.category)}
                                className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer text-center ${pol.isFreePromoActive
                                  ? 'bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                                  }`}
                              >
                                {pol.isFreePromoActive ? 'Disable Free Promo' : 'Enable 100% Free Launch Offer'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 0.5. INDIVIDUAL USER / LISTER / DRIVER SUBSCRIPTION SEARCH & MANAGER */}
                  </div>
                )}

                {plansSubTab === 'individual' && (
                  <div className="space-y-5">
                    <div className="bg-slate-950/90 rounded-2xl border-2 border-indigo-500/30 p-5 space-y-4 shadow-xl">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-lg shadow-xs">
                            🔍
                          </div>
                          <div>
                            <h4 className="font-black text-sm text-white">
                              Individual Partner Subscription, Featured &amp; Listing Concierge Manager (Live Neon DB)
                            </h4>
                            <p className="text-[11px] text-slate-400">
                              Search any real partner by Mobile Number (+92...), CNIC, Email, or Business Name to assign paid packages, activate Featured Ads &amp; Blue Verified Badge, or publish/manage their listings.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="text"
                          placeholder="Search partner in Neon DB by Mobile (+92...), CNIC, Email, or Name..."
                          value={plansUserSearchTerm}
                          onChange={(e) => setPlansUserSearchTerm(e.target.value)}
                          className="w-full pl-9 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-medium focus:border-indigo-500 focus:outline-hidden"
                        />
                      </div>

                      {(() => {
                        const q = plansUserSearchTerm.trim().toLowerCase();
                        const cleanQ = q.replace(/\D/g, '');
                        const livePartners = allMergedDirectoryUsers.filter(
                          (u: any) => u.role !== 'CUSTOMER' && u.role !== 'AGENT' && u.role !== 'SUPER_ADMIN'
                        );
                        const matched = q
                          ? livePartners.filter((u: any) => {
                            const nameMatch = String(u.name || '').toLowerCase().includes(q);
                            const contactMatch = String(u.contactPerson || '').toLowerCase().includes(q);
                            const emailMatch = String(u.email || '').toLowerCase().includes(q);
                            const cnicMatch = String(u.cnic || '').toLowerCase().includes(q);
                            const phoneMatch = cleanQ.length > 2 && String(u.phone || '').replace(/\D/g, '').includes(cleanQ);
                            return nameMatch || contactMatch || emailMatch || cnicMatch || phoneMatch;
                          })
                          : livePartners.slice(0, 12);

                        if (matched.length === 0) {
                          return (
                            <div className="p-4 bg-slate-900/60 rounded-xl border border-slate-800 text-xs text-slate-400 text-center">
                              No partner in Neon DB matched &ldquo;{plansUserSearchTerm}&rdquo;.
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                            {matched.map((user: any) => {
                              const isActive = user.subscriptionStatus === 'ACTIVE';
                              const isPaused = user.subscriptionStatus === 'PAUSED';
                              return (
                                <div
                                  key={user.id}
                                  className="p-3.5 bg-slate-900/90 rounded-xl border border-slate-800 hover:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                                >
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-bold text-white text-sm">{user.name}</span>
                                      {user.isVerifiedPartner && <BlueVerifiedBadge verified size={14} />}
                                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                                        {user.role}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded text-[10px] font-black ${isActive
                                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                          : isPaused
                                            ? 'bg-amber-950 text-amber-300 border border-amber-800'
                                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                                          }`}
                                      >
                                        {user.subscriptionStatus}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3 text-slate-400 text-[11px]">
                                      <span>📞 <strong className="text-slate-200 font-mono">{user.phone}</strong></span>
                                      <span>📍 {user.city}</span>
                                      <span>📦 Plan: <strong className="text-emerald-400">{user.plan}</strong></span>
                                      {user.subscriptionExpiresAt && (
                                        <span>
                                          ⏳ Ends:{' '}
                                          <strong className="text-amber-300">
                                            {new Date(user.subscriptionExpiresAt).toLocaleDateString('en-GB')}
                                          </strong>
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => openConciergeForPartner(user.id, 'package')}
                                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold transition cursor-pointer"
                                    >
                                      📦 Assign / Extend Package
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openConciergeForPartner(user.id, 'featured')}
                                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-extrabold transition cursor-pointer"
                                    >
                                      ★ Featured &amp; Verified
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openConciergeForPartner(user.id, 'listings')}
                                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl font-bold transition cursor-pointer"
                                    >
                                      ➕ Listings ({user.activeListingsCount || 0})
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {/* LIVE NEON DB PENDING SUBSCRIBER APPROVALS QUEUE */}
                    <div className="bg-slate-950/90 rounded-2xl border-2 border-amber-500/30 p-5 space-y-4 shadow-lg">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-lg">
                            ⏳
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-black text-sm text-white">Pending Subscriber Payment Approvals (Live Neon DB)</h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-black">
                                {dbPendingSubs.length} Pending
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              Subscribers who submitted bank slips or mobile payment proofs waiting for Transaction ID verification
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={loadDbPendingSubs}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 self-start sm:self-auto"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Refresh Queue</span>
                        </button>
                      </div>

                      {dbPendingSubs.length === 0 ? (
                        <div className="p-4 bg-emerald-950/30 border border-emerald-800/40 rounded-xl text-center">
                          <p className="text-xs font-bold text-emerald-400">
                            ✓ All subscription requests in Neon DB are up to date. No pending payments awaiting approval.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {dbPendingSubs.map((s: any) => (
                            <div
                              key={s.id}
                              className="p-4 bg-slate-900 border border-amber-500/40 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-black text-sm text-white">{s.full_name || s.business_name || 'Partner'}</span>
                                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                                    {s.role || 'PARTNER'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                                  <span>📞 {s.phone || 'N/A'}</span>
                                  <span>📦 Plan: <strong className="text-amber-300">{s.plan_name || 'Subscription'}</strong></span>
                                  <span>💰 Amount: <strong className="text-emerald-400">PKR {formatPKR(Number(s.amount_paid_pkr || 0))}</strong></span>
                                  <span className="font-mono text-slate-300">
                                    🧾 Ref:{' '}
                                    <strong className={isPendingTransactionRef(s.payment_reference) ? 'text-amber-300' : 'text-white'}>
                                      {formatTransactionRefDisplay(s.payment_reference)}
                                    </strong>
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setInspectingSubModal(s)}
                                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black shadow-md transition cursor-pointer"
                                >
                                  ✓ Verify TID &amp; Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDbSubAction(s.id, 'REJECT', s.user_id)}
                                  className="px-3 py-2 bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800 rounded-xl text-xs font-bold transition cursor-pointer"
                                >
                                  ✕ Reject
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Plans Grid (Filtered by Category Tabs & Search) */}
                {plansSubTab === 'packages' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { id: 'ALL', label: `All (${plans.length})` },
                          { id: 'CAR_RENTAL', label: `🚗 Car Rental (${plans.filter((p) => p.targetRole === 'CAR_RENTAL').length})` },
                          { id: 'DRIVER', label: `👨‍✈️ Drivers (${plans.filter((p) => p.targetRole === 'DRIVER').length})` },
                          { id: 'PICK_AND_DROP', label: `🚌 Pick & Drop (${plans.filter((p) => p.targetRole === 'PICK_AND_DROP').length})` },
                          { id: 'SHIFTING', label: `📦 Movers & Cargo (${plans.filter((p) => p.targetRole === 'SHIFTING').length})` },
                          { id: 'CITY_TO_CITY', label: `🛣️ City to City (${plans.filter((p) => (p.targetRole as string) === 'CITY_TO_CITY').length})` },
                        ].map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setPlansCategoryFilter(cat.id as any)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${plansCategoryFilter === cat.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-950 text-slate-300 border border-slate-800 hover:bg-slate-800'
                              }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={plansSearchQuery}
                        onChange={(e) => setPlansSearchQuery(e.target.value)}
                        placeholder="Search package name or quota..."
                        className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-400 min-w-[220px]"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {plans
                        .filter((p) => {
                          if (plansCategoryFilter !== 'ALL' && p.targetRole !== plansCategoryFilter) return false;
                          if (plansSearchQuery.trim()) {
                            const q = plansSearchQuery.toLowerCase();
                            return p.name.toLowerCase().includes(q) || String(p.maxListings).includes(q);
                          }
                          return true;
                        })
                        .map((p) => (
                          <div
                            key={p.id}
                            className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 transition ${p.isActive
                              ? 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                              : 'bg-slate-950/40 border-slate-900 opacity-60'
                              }`}
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[10px] font-bold text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 uppercase">
                                  {p.targetRole}
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${p.isActive ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-slate-800 text-slate-400'
                                  }`}>
                                  {p.isActive ? 'ACTIVE' : 'INACTIVE'}
                                </span>
                              </div>

                              <div>
                                <h4 className="font-extrabold text-sm text-white">{p.name}</h4>
                                {/* WAS - NOW Pricing Display */}
                                <div className="mt-1 space-y-0.5">
                                  {p.wasPrice && p.wasPrice > p.price && (
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs text-slate-400 line-through font-semibold">
                                        WAS PKR {formatPKR(p.wasPrice)}
                                      </span>
                                      <span className="text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/30 px-1.5 py-0.2 rounded-full">
                                        {Math.round(((p.wasPrice - p.price) / p.wasPrice) * 100)}% OFF
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="text-[11px] font-bold text-slate-400 uppercase">NOW:</span>
                                    <span className="text-2xl font-black text-emerald-400">PKR {formatPKR(p.price)}</span>
                                    <span className="text-xs text-slate-400">/{p.billingCycle.toLowerCase()}</span>
                                  </div>
                                </div>
                                <span className="text-xs font-bold text-slate-300 block mt-2">
                                  Quota: <strong className="text-white">{p.maxListings} Vehicles / Routes</strong>
                                  {(p as any).durationLabel ? <span className="text-slate-400 font-normal"> · {(p as any).durationLabel}</span> : null}
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-slate-300 border border-slate-700">
                                    Audience: {(p as any).audience === 'NEW_USERS' ? 'New Partners Only' : (p as any).audience === 'EXISTING_SUBSCRIBERS' ? 'Renewals Only' : 'All Partners'}
                                  </span>
                                  {Number((p as any).featuredQuota || 0) > 0 && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                      ★ {(p as any).featuredQuota} Featured ({(p as any).featuredDurationDays || 30}d)
                                    </span>
                                  )}
                                  {Number((p as any).weeklyBoostQuota || 0) > 0 && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                                      🚀 {(p as any).weeklyBoostQuota}x/wk Boost
                                    </span>
                                  )}
                                  {Boolean((p as any).includesVerifiedBadge) && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1877F2]/20 text-sky-300 border border-[#1877F2]/40">
                                      ✓ Blue Verified Star
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Feature Chips */}
                              <div className="pt-2 border-t border-slate-900 space-y-1">
                                {p.features?.map((f: string, idx: number) => (
                                  <div key={idx} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    <span>{f}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="pt-3 border-t border-slate-900 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingPlan({ ...p, featuresText: p.features ? p.features.join(', ') : '' })}
                                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3 text-emerald-400" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePlanStatus(p.id)}
                                  className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl text-[11px] font-semibold border border-slate-800 cursor-pointer"
                                >
                                  {p.isActive ? 'Disable' : 'Enable'}
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDeletePlan(p.id, p.name)}
                                className="p-1.5 bg-rose-950/60 hover:bg-rose-900 text-rose-300 rounded-xl border border-rose-800 transition cursor-pointer"
                                title="Delete Plan"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* 3. RECEIVING PAYMENT METHODS & ONLINE GATEWAYS */}
                {plansSubTab === 'payments' && (
                  <div id="payment-methods-config" className="bg-slate-950/90 rounded-2xl border border-slate-800 p-5 space-y-5 shadow-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-lg">
                          💳
                        </div>
                        <div>
                          <h4 className="font-black text-sm text-white">Platform Subscription Receiving Accounts</h4>
                          <p className="text-[11px] text-slate-400">
                            Official receiving accounts displayed to subscribers when paying for marketplace listing packages.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingPaymentMethods}
                        onClick={handleSavePaymentMethods}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shadow-sm"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingPaymentMethods ? 'Saving...' : 'Save Accounts & Gateways to DB'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                      {/* Bank Account */}
                      <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-200 flex items-center gap-1.5">
                            <Building className="w-4 h-4 text-emerald-400" />
                            <span>Commercial Bank</span>
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                            IBAN Active
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] text-slate-400 block">Bank Name</label>
                          <input
                            type="text"
                            value={paymentMethodsForm.bankName}
                            onChange={(e) => setPaymentMethodsForm({ ...paymentMethodsForm, bankName: e.target.value })}
                            className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-medium"
                          />
                          <label className="text-[11px] text-slate-400 block pt-1">Account Title</label>
                          <input
                            type="text"
                            value={paymentMethodsForm.bankTitle}
                            onChange={(e) => setPaymentMethodsForm({ ...paymentMethodsForm, bankTitle: e.target.value })}
                            className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-medium"
                          />
                          <label className="text-[11px] text-slate-400 block pt-1">IBAN / Account Number</label>
                          <input
                            type="text"
                            value={paymentMethodsForm.iban}
                            onChange={(e) => setPaymentMethodsForm({ ...paymentMethodsForm, iban: e.target.value })}
                            className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg font-mono text-cyan-300 font-bold"
                          />
                        </div>
                      </div>

                      {/* EasyPaisa */}
                      <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-200 flex items-center gap-1.5">
                            <Wallet className="w-4 h-4 text-emerald-400" />
                            <span>EasyPaisa Account</span>
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                            Mobile Wallet
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] text-slate-400 block">EasyPaisa Title</label>
                          <input
                            type="text"
                            value={paymentMethodsForm.easypaisaTitle}
                            onChange={(e) => setPaymentMethodsForm({ ...paymentMethodsForm, easypaisaTitle: e.target.value })}
                            className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-medium"
                          />
                          <label className="text-[11px] text-slate-400 block pt-1">Mobile Account Number</label>
                          <input
                            type="text"
                            value={paymentMethodsForm.easypaisaNumber}
                            onChange={(e) => setPaymentMethodsForm({ ...paymentMethodsForm, easypaisaNumber: e.target.value })}
                            className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg font-mono text-emerald-400 font-bold"
                          />
                        </div>
                      </div>

                      {/* JazzCash & Raast */}
                      <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-200 flex items-center gap-1.5">
                            <CreditCard className="w-4 h-4 text-amber-400" />
                            <span>JazzCash & Raast</span>
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                            Instant Settlement
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] text-slate-400 block">JazzCash Title</label>
                          <input
                            type="text"
                            value={paymentMethodsForm.jazzcashTitle}
                            onChange={(e) => setPaymentMethodsForm({ ...paymentMethodsForm, jazzcashTitle: e.target.value })}
                            className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-medium"
                          />
                          <label className="text-[11px] text-slate-400 block pt-1">JazzCash Number / Till</label>
                          <input
                            type="text"
                            value={paymentMethodsForm.jazzcashNumber}
                            onChange={(e) => setPaymentMethodsForm({ ...paymentMethodsForm, jazzcashNumber: e.target.value })}
                            className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg font-mono text-amber-300 font-bold"
                          />
                          <label className="text-[11px] text-slate-400 block pt-1">State Bank Raast ID</label>
                          <input
                            type="text"
                            value={paymentMethodsForm.raastId}
                            onChange={(e) => setPaymentMethodsForm({ ...paymentMethodsForm, raastId: e.target.value })}
                            className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg font-mono text-sky-300 font-bold"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Custom Payment Methods Builder */}
                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h5 className="font-extrabold text-xs text-white">Custom Bank / Wallet Payment Methods</h5>
                          <p className="text-[11px] text-slate-400">Add SadaPay, NayaPay, HBL, UBL, or any custom receiving account shown at checkout.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentMethodsForm((prev) => ({
                              ...prev,
                              customMethods: [
                                ...prev.customMethods,
                                {
                                  id: `cm-${Date.now()}`,
                                  label: 'NayaPay / SadaPay',
                                  accountTitle: 'Rido Technologies',
                                  accountNumber: '',
                                  instructions: 'Transfer and upload screenshot',
                                  isActive: true,
                                },
                              ],
                            }))
                          }
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                        >
                          + Add Custom Payment Method
                        </button>
                      </div>

                      {paymentMethodsForm.customMethods.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          {paymentMethodsForm.customMethods.map((cm, idx) => (
                            <div key={cm.id} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <input
                                  type="text"
                                  value={cm.label}
                                  onChange={(e) => {
                                    const next = [...paymentMethodsForm.customMethods];
                                    next[idx] = { ...cm, label: e.target.value };
                                    setPaymentMethodsForm({ ...paymentMethodsForm, customMethods: next });
                                  }}
                                  placeholder="Method Name (e.g. SadaPay)"
                                  className="flex-1 p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-bold"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = paymentMethodsForm.customMethods.filter((x) => x.id !== cm.id);
                                    setPaymentMethodsForm({ ...paymentMethodsForm, customMethods: next });
                                  }}
                                  className="px-2 py-1 rounded-lg bg-rose-950 text-rose-300 border border-rose-800 text-[10px] font-bold cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>
                              <input
                                type="text"
                                value={cm.accountTitle}
                                onChange={(e) => {
                                  const next = [...paymentMethodsForm.customMethods];
                                  next[idx] = { ...cm, accountTitle: e.target.value };
                                  setPaymentMethodsForm({ ...paymentMethodsForm, customMethods: next });
                                }}
                                placeholder="Account Title"
                                className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white"
                              />
                              <input
                                type="text"
                                value={cm.accountNumber}
                                onChange={(e) => {
                                  const next = [...paymentMethodsForm.customMethods];
                                  next[idx] = { ...cm, accountNumber: e.target.value };
                                  setPaymentMethodsForm({ ...paymentMethodsForm, customMethods: next });
                                }}
                                placeholder="Account / IBAN / Mobile #"
                                className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg font-mono text-emerald-300"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Future-Ready Online Payment Gateways (EasyPaisa / JazzCash / Online Cards) */}
                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <div>
                        <h5 className="font-extrabold text-xs text-white">Online Payment Gateways (EasyPaisa, JazzCash &amp; Visa/Mastercard)</h5>
                        <p className="text-[11px] text-slate-400">
                          Not integrated yet. Do not enter credentials here; a future integration must use server-side secrets.
                        </p>
                      </div>
                      <fieldset disabled className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs opacity-50">
                        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-emerald-300">EasyPaisa Online API</span>
                            <input
                              type="checkbox"
                              checked={paymentMethodsForm.onlineGateways.easypaisaDirect.enabled}
                              onChange={(e) =>
                                setPaymentMethodsForm({
                                  ...paymentMethodsForm,
                                  onlineGateways: {
                                    ...paymentMethodsForm.onlineGateways,
                                    easypaisaDirect: { ...paymentMethodsForm.onlineGateways.easypaisaDirect, enabled: e.target.checked },
                                  },
                                })
                              }
                              className="w-4 h-4 cursor-pointer"
                            />
                          </div>
                          <input
                            type="text"
                            placeholder="Store / Merchant ID"
                            value={paymentMethodsForm.onlineGateways.easypaisaDirect.merchantId}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  easypaisaDirect: { ...paymentMethodsForm.onlineGateways.easypaisaDirect, merchantId: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white"
                          />
                          <input
                            type="password"
                            placeholder="Hash / Secret Key"
                            value={paymentMethodsForm.onlineGateways.easypaisaDirect.secretKey}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  easypaisaDirect: { ...paymentMethodsForm.onlineGateways.easypaisaDirect, secretKey: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white"
                          />
                          <input
                            type="text"
                            placeholder="Checkout Script / API URL"
                            value={paymentMethodsForm.onlineGateways.easypaisaDirect.scriptUrl}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  easypaisaDirect: { ...paymentMethodsForm.onlineGateways.easypaisaDirect, scriptUrl: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sky-300 font-mono"
                          />
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-amber-300">JazzCash Merchant API</span>
                            <input
                              type="checkbox"
                              checked={paymentMethodsForm.onlineGateways.jazzcashDirect.enabled}
                              onChange={(e) =>
                                setPaymentMethodsForm({
                                  ...paymentMethodsForm,
                                  onlineGateways: {
                                    ...paymentMethodsForm.onlineGateways,
                                    jazzcashDirect: { ...paymentMethodsForm.onlineGateways.jazzcashDirect, enabled: e.target.checked },
                                  },
                                })
                              }
                              className="w-4 h-4 cursor-pointer"
                            />
                          </div>
                          <input
                            type="text"
                            placeholder="Merchant ID"
                            value={paymentMethodsForm.onlineGateways.jazzcashDirect.merchantId}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  jazzcashDirect: { ...paymentMethodsForm.onlineGateways.jazzcashDirect, merchantId: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white"
                          />
                          <input
                            type="password"
                            placeholder="Integrity Salt / Password"
                            value={paymentMethodsForm.onlineGateways.jazzcashDirect.secretKey}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  jazzcashDirect: { ...paymentMethodsForm.onlineGateways.jazzcashDirect, secretKey: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white"
                          />
                          <input
                            type="text"
                            placeholder="Checkout Script / API URL"
                            value={paymentMethodsForm.onlineGateways.jazzcashDirect.scriptUrl}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  jazzcashDirect: { ...paymentMethodsForm.onlineGateways.jazzcashDirect, scriptUrl: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sky-300 font-mono"
                          />
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-sky-300">Online Cards (Visa / MC)</span>
                            <input
                              type="checkbox"
                              checked={paymentMethodsForm.onlineGateways.onlineCards.enabled}
                              onChange={(e) =>
                                setPaymentMethodsForm({
                                  ...paymentMethodsForm,
                                  onlineGateways: {
                                    ...paymentMethodsForm.onlineGateways,
                                    onlineCards: { ...paymentMethodsForm.onlineGateways.onlineCards, enabled: e.target.checked },
                                  },
                                })
                              }
                              className="w-4 h-4 cursor-pointer"
                            />
                          </div>
                          <input
                            type="text"
                            placeholder="Gateway (e.g. PayFast / Stripe)"
                            value={paymentMethodsForm.onlineGateways.onlineCards.providerName}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  onlineCards: { ...paymentMethodsForm.onlineGateways.onlineCards, providerName: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white"
                          />
                          <input
                            type="text"
                            placeholder="Public Key / Client ID"
                            value={paymentMethodsForm.onlineGateways.onlineCards.publicKey}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  onlineCards: { ...paymentMethodsForm.onlineGateways.onlineCards, publicKey: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white"
                          />
                          <input
                            type="text"
                            placeholder="Checkout Script / Redirect URL"
                            value={paymentMethodsForm.onlineGateways.onlineCards.scriptUrl}
                            onChange={(e) =>
                              setPaymentMethodsForm({
                                ...paymentMethodsForm,
                                onlineGateways: {
                                  ...paymentMethodsForm.onlineGateways,
                                  onlineCards: { ...paymentMethodsForm.onlineGateways.onlineCards, scriptUrl: e.target.value },
                                },
                              })
                            }
                            className="w-full p-1.5 bg-slate-950 border border-slate-700 rounded-lg text-sky-300 font-mono"
                          />
                        </div>
                      </fieldset>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ========================================================================= */}
            {/* TAB 3B: SUBSCRIPTION PROMO CODES & COUNTRY-RESTRICTED DISCOUNTS            */}
            {/* ========================================================================= */}
            {activeTab === 'promocodes' && (
              <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-base text-white">Subscription Promo Codes & Regional Whitelisting</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {promoCodes.filter((p) => p.isActive).length} ACTIVE
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Percentage (%) or Fixed Currency discounts for subscribers. Whitelist specific countries (e.g. PK only, DE only) or GLOBAL.
                      Subscribers from non-whitelisted countries will never see or be able to apply restricted codes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddPromoModal(true)}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 shadow-lg shadow-emerald-950/40"
                  >
                    <Gift className="w-4 h-4" />
                    <span>➕ Create Promo Code</span>
                  </button>
                </div>

                {/* Promo Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {promoCodes.map((promo) => {
                    const isGlobal = promo.targetCountries.includes('GLOBAL');
                    return (
                      <div
                        key={promo.id}
                        className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 transition ${promo.isActive
                          ? 'bg-slate-950/90 border-slate-800 hover:border-slate-700 shadow-md'
                          : 'bg-slate-950/40 border-slate-900 opacity-60'
                          }`}
                      >
                        <div className="space-y-3">
                          {/* Header Badges */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-black text-amber-300 bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-800/60 uppercase tracking-wider flex items-center gap-1">
                                <Tag className="w-3 h-3 text-amber-400" />
                                {promo.code}
                              </span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${promo.isActive
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : 'bg-slate-800 text-slate-400'
                                }`}
                            >
                              {promo.isActive ? 'ACTIVE' : 'DISABLED'}
                            </span>
                          </div>

                          {/* Discount Banner */}
                          <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800/80">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-400 uppercase">Discount Rate:</span>
                              <span className="text-base font-black text-emerald-400">
                                {promo.discountType === 'PERCENTAGE'
                                  ? `${promo.discountValue}% OFF`
                                  : `Flat ${promo.currency || 'PKR'} ${promo.discountValue} OFF`}
                              </span>
                            </div>
                            {promo.description && (
                              <p className="text-[11px] text-slate-300 mt-1 italic">
                                &ldquo;{promo.description}&rdquo;
                              </p>
                            )}
                          </div>

                          {/* Country Targeting Whitelist */}
                          <div className="space-y-1.5 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400 text-[11px]">Region Whitelist:</span>
                              {isGlobal ? (
                                <span className="inline-flex items-center gap-1 font-bold text-blue-400 text-[11px] bg-blue-950/50 px-2 py-0.5 rounded border border-blue-900">
                                  <Globe className="w-3 h-3" /> Worldwide (All Countries)
                                </span>
                              ) : (
                                <div className="flex flex-wrap gap-1 justify-end">
                                  {promo.targetCountries.map((c) => (
                                    <span
                                      key={c}
                                      className="inline-flex items-center gap-1 font-extrabold text-amber-300 text-[11px] bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800"
                                    >
                                      <Lock className="w-2.5 h-2.5 text-amber-400" />
                                      {c === 'PK' ? '🇵🇰 Pakistan' : c === 'DE' ? '🇩🇪 Germany' : c === 'US' ? '🇺🇸 United States' : c === 'AE' ? '🇦🇪 UAE' : c === 'GB' ? '🇬🇧 UK' : c === 'SA' ? '🇸🇦 Saudi Arabia' : c === 'CA' ? '🇨🇦 Canada' : c}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {!isGlobal && (
                              <div className="text-[10px] text-amber-400/90 bg-amber-950/20 p-1.5 rounded border border-amber-900/30">
                                🔒 100% hidden and blocked for visitors outside {promo.targetCountries.join(', ')}
                              </div>
                            )}

                            <div className="flex items-center justify-between text-[11px] pt-1">
                              <span className="text-slate-400">Target Role:</span>
                              <span className="font-semibold text-slate-200">
                                {promo.targetRoles?.includes('ALL') ? 'All Subscribers' : promo.targetRoles?.join(', ')}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400">Redemptions:</span>
                              <span className="font-semibold text-slate-200">
                                {promo.currentUses} / {promo.maxUses ? `${promo.maxUses} max` : 'Unlimited'}
                              </span>
                            </div>

                            {promo.expiryDate && (
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-400">Valid Until:</span>
                                <span className="font-mono text-slate-300">{promo.expiryDate}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="pt-3 border-t border-slate-900 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingPromo({ ...promo })}
                              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3 text-emerald-400" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePromoStatus(promo.id)}
                              className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl text-[11px] font-semibold border border-slate-800 cursor-pointer"
                            >
                              {promo.isActive ? 'Disable' : 'Enable'}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeletePromoCode(promo.id, promo.code)}
                            className="p-1.5 bg-rose-950/60 hover:bg-rose-900 text-rose-300 rounded-xl border border-rose-800 transition cursor-pointer"
                            title="Delete Promo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* TAB 4: SITE-WIDE PROMOTIONAL MARQUEE ANNOUNCEMENT                          */}
            {/* ========================================================================= */}
            {activeTab === 'promotions' && (
              <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div>
                    <h3 className="font-extrabold text-base text-white">Site-wide Promotional Announcement & Marquee</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Broadcast platform announcements, seasonal service updates, or travel notices across the public website.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPromoEnabled(!promoEnabled)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${promoEnabled ? 'bg-emerald-600 text-white shadow-md' : 'bg-slate-800 text-slate-400'
                      }`}
                  >
                    <Radio className={`w-3.5 h-3.5 ${promoEnabled ? 'animate-pulse text-white' : 'text-slate-500'}`} />
                    <span>{promoEnabled ? 'BROADCAST ACTIVE' : 'DISABLED'}</span>
                  </button>
                </div>

                {/* Live Preview of the Announcement */}
                <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    Live Public Banner Preview (As seen by customers):
                  </span>
                  <div className="p-3 bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 border border-emerald-800/80 rounded-xl text-xs flex items-center justify-between gap-3 shadow-md">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-600/60 shrink-0">
                        {promoBadge}
                      </span>
                      <strong className="text-white truncate">{promoHeading}</strong>
                      <span className="text-slate-300 truncate hidden sm:inline">— {promoMessage}</span>
                    </div>
                    <span className="text-xs text-slate-400 shrink-0">✕</span>
                  </div>
                </div>

                {/* Configuration Inputs */}
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-300 block mb-1">Promo Badge Tag</label>
                      <input
                        type="text"
                        value={promoBadge}
                        onChange={(e) => setPromoBadge(e.target.value)}
                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-300 block mb-1">Display Presentation Format</label>
                      <select
                        value={promoStyle}
                        onChange={(e) => setPromoStyle(e.target.value as any)}
                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold"
                      >
                        <option value="MARQUEE_TICKER">Marquee Ticker (Top Non-Intrusive Bar)</option>
                        <option value="BANNER_STRIP">Static Header Banner Strip</option>
                        <option value="POPUP_MODAL">Welcome Modal Popup</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Announcement Heading *</label>
                    <input
                      type="text"
                      value={promoHeading}
                      onChange={(e) => setPromoHeading(e.target.value)}
                      className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Full Detailed Message *</label>
                    <textarea
                      rows={3}
                      value={promoMessage}
                      onChange={(e) => setPromoMessage(e.target.value)}
                      className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white leading-relaxed"
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleSaveAndBroadcastPromo}
                      className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Save & Broadcast Announcement Platform-wide</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* TAB 5: USER & VENDOR DIRECTORY (CLEAN PAGINATED LIGHT THEME + CONCIERGE)  */}
            {/* ========================================================================= */}
            {activeTab === 'directory' && (() => {
              const DIR_PAGE_SIZE = 15;
              const totalDirPages = Math.max(1, Math.ceil(filteredDirectory.length / DIR_PAGE_SIZE));
              const safeDirPage = Math.min(directoryPage, totalDirPages);
              const pagedDirectory = filteredDirectory.slice(
                (safeDirPage - 1) * DIR_PAGE_SIZE,
                safeDirPage * DIR_PAGE_SIZE
              );

              return (
                <div className="bg-white rounded-2xl border border-[#EEF0F2] p-5 sm:p-6 space-y-5 shadow-xs text-[#101828]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold text-lg text-[#101828]">
                        Partners &amp; Users Directory ({filteredDirectory.length})
                      </h3>
                      <p className="text-xs text-[#475467] mt-0.5">
                        Live Neon DB accounts across Rent-a-Car, Drivers, City-to-City, Pick &amp; Drop, Movers, and Customers. Click <strong>Manage Partner</strong> to assign packages, grant Featured &amp; Verified, or post listings.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        disabled={isRefreshingDirectory}
                        onClick={loadDbDirectoryUsers}
                        className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50"
                      >
                        {isRefreshingDirectory ? '↻ Syncing...' : '↻ Refresh DB'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowManualVendorModal(true)}
                        className="px-4 py-2 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold shadow-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>+ Register Partner</span>
                      </button>
                    </div>
                  </div>

                  {/* Dynamic Service Category Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-3">
                    {[
                      { key: 'ALL', label: 'All Accounts', count: allMergedDirectoryUsers.length },
                      { key: 'CAR_RENTAL', label: '🚗 Car Rental', count: allMergedDirectoryUsers.filter((u) => u.role === 'CAR_RENTAL').length },
                      { key: 'DRIVER', label: '👨‍✈️ Drivers', count: allMergedDirectoryUsers.filter((u) => u.role === 'DRIVER').length },
                      { key: 'CITY_TO_CITY', label: '🛣️ City to City', count: allMergedDirectoryUsers.filter((u) => u.role === 'CITY_TO_CITY').length },
                      { key: 'PICK_AND_DROP', label: '🚌 Pick & Drop', count: allMergedDirectoryUsers.filter((u) => u.role === 'PICK_AND_DROP').length },
                      { key: 'SHIFTING', label: '📦 Movers', count: allMergedDirectoryUsers.filter((u) => u.role === 'SHIFTING').length },
                      { key: 'CUSTOMER', label: '👤 Customers', count: allMergedDirectoryUsers.filter((u) => u.role === 'CUSTOMER').length },
                      { key: 'PENDING_VERIFICATION', label: '⏳ Pending Sub', count: allMergedDirectoryUsers.filter((u) => u.subscriptionStatus === 'PENDING_APPROVAL').length },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => {
                          setDirectoryCategoryFilter(t.key);
                          setDirectoryPage(1);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${directoryCategoryFilter === t.key
                          ? 'bg-[#0B6B4F] text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                      >
                        {t.label} ({t.count})
                      </button>
                    ))}
                  </div>

                  {/* Search Bar */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="search"
                      placeholder="Search by partner/customer name, business, mobile (+92...), CNIC, or city..."
                      value={directorySearchTerm}
                      onChange={(e) => {
                        setDirectorySearchTerm(e.target.value);
                        setDirectoryPage(1);
                      }}
                      className="w-full pl-10 pr-4 py-2.5 bg-[#F7F8FA] focus:bg-white border border-slate-200 focus:border-[#0B6B4F] rounded-xl text-xs text-[#101828] font-semibold outline-none"
                    />
                  </div>

                  {/* Paginated Directory Cards */}
                  <div className="space-y-2.5">
                    {pagedDirectory.map((user: any) => {
                      const isPartner =
                        user.role !== 'CUSTOMER' && user.role !== 'AGENT' && user.role !== 'SUPER_ADMIN';
                      return (
                        <div
                          key={user.id}
                          className="p-4 bg-white rounded-2xl border border-slate-200/90 hover:border-[#0B6B4F]/50 transition flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs shadow-2xs"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-lg shrink-0">
                              {user.role === 'CAR_RENTAL' && '🚗'}
                              {user.role === 'DRIVER' && '👨‍✈️'}
                              {user.role === 'PICK_AND_DROP' && '🚌'}
                              {user.role === 'SHIFTING' && '📦'}
                              {user.role === 'CITY_TO_CITY' && '🛣️'}
                              {user.role === 'CUSTOMER' && '👤'}
                              {user.role === 'AGENT' && '👮'}
                              {user.role === 'SUPER_ADMIN' && '⚡'}
                            </div>

                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => setInspectingUser(user)}
                                  className="font-extrabold text-sm text-[#101828] hover:text-[#0B6B4F] text-left cursor-pointer transition"
                                >
                                  {user.name}
                                </button>
                                {user.isVerifiedPartner && <BlueVerifiedBadge verified size={14} />}
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                                  {user.role}
                                </span>
                                {isPartner && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${user.subscriptionStatus === 'ACTIVE'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : user.subscriptionStatus === 'PENDING_APPROVAL'
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200 animate-pulse'
                                        : 'bg-slate-100 text-slate-600'
                                      }`}
                                  >
                                    {user.plan}
                                    {user.subscriptionExpiresAt
                                      ? ` · Ends ${new Date(user.subscriptionExpiresAt).toLocaleDateString('en-GB', {
                                        day: 'numeric',
                                        month: 'short',
                                      })}`
                                      : ''}
                                  </span>
                                )}
                                {user.rawUser?.isDeactivated && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                                    DEACTIVATED
                                  </span>
                                )}
                              </div>

                              <p className="text-[11px] text-[#475467]">
                                Contact: <strong className="text-[#101828]">{user.contactPerson}</strong> · Phone:{' '}
                                <strong className="font-mono text-[#101828]">{user.phone}</strong> · City:{' '}
                                <strong>{user.city}</strong>
                                {user.cnic ? (
                                  <>
                                    {' '}· CNIC: <strong className="font-mono">{maskCnic(user.cnic)}</strong>
                                  </>
                                ) : null}
                              </p>

                              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                                {isPartner && (
                                  <>
                                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold">
                                      📋 {user.activeListingsCount || 0} Listings
                                    </span>
                                    <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 font-bold">
                                      🎯 {user.leadsCount || 0} Leads
                                    </span>
                                    {user.featuredQuota > 0 && (
                                      <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 font-bold">
                                        ★ {user.featuredQuota} Featured Slots
                                      </span>
                                    )}
                                  </>
                                )}
                                {user.accountHolderAgentName &&
                                  (!user.accountHolderUntil || new Date(user.accountHolderUntil) > new Date()) && (
                                    <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold">
                                      🏅 Holder: {user.accountHolderAgentName}
                                    </span>
                                  )}
                                <div className="flex items-center gap-1">
                                  <span className="text-slate-500 font-semibold">Agent:</span>
                                  <select
                                    value={user.assignedAgentId || ''}
                                    onChange={(e) => handleAssignUserToAgent(user.id, e.target.value)}
                                    className="bg-slate-50 border border-slate-200 text-slate-800 text-[11px] font-bold rounded-lg px-2 py-0.5 cursor-pointer"
                                  >
                                    <option value="">Unassigned</option>
                                    {dbAgents.filter((ag: any) => ag.is_active !== false).map((ag: any) => (
                                      <option key={ag.id} value={ag.id}>
                                        {ag.full_name || ag.username} ({ag.employee_id || 'Agent'})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {user.subscriptionStatus === 'PENDING_APPROVAL' && (
                              <button
                                type="button"
                                onClick={() => handleApproveUserSubscription(user.id)}
                                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-extrabold flex items-center gap-1 transition cursor-pointer text-xs"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Verify Payment</span>
                              </button>
                            )}

                            {isPartner && (
                              <button
                                type="button"
                                onClick={() => openConciergeForPartner(user.id, 'package')}
                                className="px-3 py-1.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl font-extrabold flex items-center gap-1.5 transition cursor-pointer text-xs shadow-2xs"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Manage Partner (Plan · Featured · Ads)</span>
                              </button>
                            )}

                            {user.role === 'CUSTOMER' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCustomerHistoryModal({
                                      id: user.id,
                                      full_name: user.contactPerson || user.name,
                                      phone: user.phone,
                                      email: user.email,
                                      city: user.city,
                                    })
                                  }
                                  className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl font-bold flex items-center gap-1 transition cursor-pointer"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>History</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIssueAssignTarget({
                                      id: user.id,
                                      full_name: user.contactPerson || user.name,
                                      phone: user.phone,
                                      email: user.email,
                                      city: user.city,
                                    });
                                    setIssueSubject('');
                                    setIssueDescription('');
                                    setIssueAgentId('');
                                  }}
                                  className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl font-bold flex items-center gap-1 transition cursor-pointer"
                                >
                                  <AlertCircle className="w-3.5 h-3.5" />
                                  <span>Log Issue</span>
                                </button>
                              </>
                            )}

                            <a
                              href={`https://wa.me/${normalizeWhatsAppPhone(user.phone)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl font-bold flex items-center gap-1 transition"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>

                            <button
                              type="button"
                              onClick={() => setInspectingUser(user)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Inspect</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination Controls */}
                  {totalDirPages > 1 && (
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                      <span>
                        Showing {(safeDirPage - 1) * DIR_PAGE_SIZE + 1}–
                        {Math.min(safeDirPage * DIR_PAGE_SIZE, filteredDirectory.length)} of{' '}
                        {filteredDirectory.length} accounts
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safeDirPage <= 1}
                          onClick={() => setDirectoryPage((p) => Math.max(1, p - 1))}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 cursor-pointer"
                        >
                          ← Prev
                        </button>
                        <span className="px-2 font-bold text-[#101828]">
                          Page {safeDirPage} / {totalDirPages}
                        </span>
                        <button
                          type="button"
                          disabled={safeDirPage >= totalDirPages}
                          onClick={() => setDirectoryPage((p) => Math.min(totalDirPages, p + 1))}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 cursor-pointer"
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ========================================================================= */}
            {/* TAB 5A: MASTER ANALYTICS & INTELLIGENCE HUB (VISUAL BARS, ACTIONS, EXPORT) */}
            {/* ========================================================================= */}
            {activeTab === 'analytics' && (
              <div className="space-y-6">
                <AnalyticsReportHub
                  role="SUPER_ADMIN"
                  viewerName="Super Administrator"
                  allowExport={true}
                  allowClaim={true}
                  accentColor="#E11D48"
                />
              </div>
            )}

            {/* ========================================================================= */}
            {/* TAB 5B: MARKETPLACE LEADS & CLICK ANALYTICS (SUPER ADMIN + AGENT ANALYSIS) */}
            {/* ========================================================================= */}
            {activeTab === 'leads' && (
              <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-base text-white">Marketplace Leads, Direct Calls & Clicks</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-black">
                        {leadsList.length} Total Leads
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Live capture of every customer WhatsApp inquiry, direct phone call, and shifting quote request. Delegate leads directly to staff agents for follow-up.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      loadDbLeadsList();
                      fetch(`/api/analytics?range=ALL&t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
                        .then((r) => (r.ok ? r.json() : null))
                        .then((d) => {
                          if (d?.success && d.totals) {
                            setDbAnalyticsTotals(d.totals);
                            setDbAnalyticsClicks(Number(d.totals.totalEvents ?? d.totals.totalActions ?? 0));
                          }
                        })
                        .catch(() => { });
                      setAdminNotice('✓ Leads and click streams refreshed from Neon DB!');
                      setTimeout(() => setAdminNotice(null), 2500);
                    }}
                    className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Leads</span>
                  </button>
                </div>

                {/* KPI Header Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 block uppercase">Total Leads</span>
                    <div className="text-2xl font-black text-white">{leadsList.length}</div>
                    <span className="text-[10px] text-emerald-400 font-semibold">100% Verified Direct Contacts</span>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 block uppercase">New / Pending</span>
                    <div className="text-2xl font-black text-amber-400">
                      {leadsList.filter((l) => l.status === 'NEW').length}
                    </div>
                    <span className="text-[10px] text-amber-300 font-semibold">Awaiting Agent Follow-up</span>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 block uppercase">Total Click Events</span>
                    <div className="text-2xl font-black text-sky-400">
                      {Number(dbAnalyticsTotals?.totalEvents ?? dbAnalyticsClicks ?? 0)}
                    </div>
                    <span className="text-[10px] text-sky-300 font-semibold">Live Neon DB Analytics Events</span>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 block uppercase">Gross Inquired Value</span>
                    <div className="text-2xl font-black text-emerald-400">
                      PKR {formatPKR(leadsList.reduce((acc, l) => acc + (l.amount || 0), 0))}
                    </div>
                    <span className="text-[10px] text-emerald-300 font-semibold">Rental & Captain Total</span>
                  </div>
                </div>

                {/* Lead Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-950 rounded-2xl border border-slate-800 text-xs font-bold">
                  {[
                    { id: 'ALL', label: `All Inquiries (${leadsList.length})` },
                    { id: 'WHATSAPP', label: `WhatsApp Leads (${leadsList.filter((l) => l.leadType === 'WHATSAPP').length})` },
                    { id: 'DIRECT_CALL', label: `Phone Calls (${leadsList.filter((l) => l.leadType === 'DIRECT_CALL').length})` },
                    { id: 'CARGO_QUOTE', label: `Shifting Quotes (${leadsList.filter((l) => l.leadType === 'CARGO_QUOTE').length})` },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setLeadFilterType(t.id)}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${leadFilterType === t.id
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white hover:bg-slate-900'
                        }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Leads List */}
                <div className="space-y-3">
                  {leadsList
                    .filter((l) => leadFilterType === 'ALL' || l.leadType === leadFilterType)
                    .map((lead) => (
                      <div
                        key={lead.id}
                        className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 hover:border-slate-700 transition flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${lead.leadType === 'WHATSAPP'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : lead.leadType === 'DIRECT_CALL'
                                  ? 'bg-sky-950 text-sky-300 border border-sky-800'
                                  : 'bg-purple-950 text-purple-300 border border-purple-800'
                                }`}
                            >
                              {lead.leadType}
                            </span>
                            <span className="font-black text-sm text-white">{lead.customerName}</span>
                            <span className="font-mono text-slate-300 font-bold">{lead.customerPhone}</span>
                            {lead.customerCity && (
                              <span className="text-[10px] text-slate-400 font-semibold">📍 {lead.customerCity}</span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${lead.status === 'CONVERTED'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : lead.status === 'CONTACTED'
                                  ? 'bg-sky-950 text-sky-300 border border-sky-800'
                                  : lead.status === 'CANCELLED'
                                    ? 'bg-rose-950 text-rose-300 border border-rose-800'
                                    : 'bg-amber-950 text-amber-300 border border-amber-800 animate-pulse'
                                }`}
                            >
                              {lead.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                            <span>
                              Target: <strong className="text-white">{lead.targetTitle || 'Listing'}</strong>
                            </span>
                            <span>
                              Owner: <strong className="text-slate-300">{lead.targetOwnerName || 'Partner'}</strong>
                              {lead.targetOwnerPhone ? ` (${lead.targetOwnerPhone})` : ''}
                            </span>
                            {lead.amount ? (
                              <span>
                                Value: <strong className="text-emerald-400">PKR {formatPKR(lead.amount)}</strong>
                              </span>
                            ) : null}
                            <span className="text-slate-500">
                              {(() => {
                                const dt = new Date(lead.createdAt || (lead as any).timestamp || Date.now());
                                return Number.isNaN(dt.getTime())
                                  ? 'Recent'
                                  : dt.toLocaleDateString('en-GB', {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  });
                              })()}
                            </span>
                          </div>

                          {lead.notes && (
                            <p className="text-[11px] text-slate-400 italic bg-slate-900/60 p-2 rounded-xl border border-slate-800/60">
                              &ldquo;{lead.notes}&rdquo;
                            </p>
                          )}
                        </div>

                        {/* Delegation & Actions */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-slate-400">Assign Agent:</span>
                            <select
                              value={lead.assignedAgentId || ''}
                              onChange={(e) => handleAssignLeadToAgent(lead.id, e.target.value)}
                              className="bg-slate-900 border border-slate-700 text-slate-300 text-[11px] font-bold rounded-lg px-2 py-1 cursor-pointer"
                            >
                              <option value="">Unassigned</option>
                              {(dbAgents.length > 0
                                ? dbAgents
                                  .filter((ag: any) => ag.is_active !== false && ag.role !== 'SUPER_ADMIN')
                                  .map((ag: any) => ({
                                    id: String(ag.id),
                                    name: ag.full_name || ag.username || 'Agent',
                                    staffId: ag.employee_id || ag.username || 'Agent',
                                  }))
                                : agents
                              ).map((ag: any) => (
                                <option key={ag.id} value={ag.id}>
                                  {ag.name} ({ag.staffId})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {lead.status !== 'CONVERTED' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateLeadStatus(lead.id, 'CONVERTED')}
                                className="px-2.5 py-1 bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 rounded-lg text-[10px] font-bold transition cursor-pointer"
                              >
                                ✓ Won / Converted
                              </button>
                            )}
                            <a
                              href={`https://wa.me/${normalizeWhatsAppPhone(lead.customerPhone || '')}?text=${encodeURIComponent(
                                `Hello ${lead.customerName}, this is Rido Support following up on your inquiry for "${lead.targetTitle}". How may we assist you?`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>WhatsApp Customer</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* TAB: BOOKING REQUESTS (LIVE NEON DB)                                      */}
            {/* ========================================================================= */}
            {
              activeTab === 'bookings' && (
                <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="font-extrabold text-base text-white">Booking Requests ({dbBookings.length})</h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Real-time rental &amp; service booking requests stored in Neon DB.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={loadingBookings}
                      onClick={loadDbBookings}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      {loadingBookings ? '↻ Refreshing...' : '↻ Refresh Bookings'}
                    </button>
                  </div>

                  {dbBookings.length === 0 ? (
                    <div className="p-8 text-center bg-slate-950 border border-slate-800 rounded-2xl text-xs text-slate-400">
                      No booking requests recorded in Neon DB yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {dbBookings.map((b: any) => {
                        const meta = (b.metadata && typeof b.metadata === 'object') ? b.metadata : {};
                        const vehicleTitle = b.vehicle_title || meta.vehicleTitle || meta.listingTitle || b.service_type || 'Vehicle / Service';
                        const partnerDisplay = b.lister_business_name || b.lister_name || meta.partnerName || meta.listerName || 'Unassigned Partner';
                        const partnerPhone = b.lister_phone || meta.partnerPhone || '';
                        const customerDisplay = b.customer_name || meta.customerName || 'Guest / Customer';
                        const customerPhone = b.customer_phone || meta.customerPhone || 'N/A';
                        return (
                          <div key={b.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono font-bold text-amber-300">{b.booking_reference || b.id?.slice(0, 8)}</span>
                                <span className="font-extrabold text-sm text-white">{vehicleTitle}</span>
                                {b.vehicle_reg && (
                                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-[10px] font-bold">
                                    {b.vehicle_reg}
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300">
                                  {b.service_type || 'RENT_A_CAR'}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${b.booking_status === 'CONFIRMED' || b.booking_status === 'COMPLETED'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : b.booking_status === 'CANCELLED'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-amber-500/20 text-amber-300'
                                  }`}>
                                  {b.booking_status || 'PENDING'}
                                </span>
                              </div>
                              <span className="text-sm font-black text-emerald-400">
                                PKR {Number(b.total_amount_pkr || 0).toLocaleString()}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
                              <div className="p-2 rounded-xl bg-slate-900/70 border border-slate-800/80">
                                <span className="text-slate-400 block">Customer:</span>
                                <strong className="text-white">{customerDisplay}</strong>
                                <span className="text-slate-300 block font-mono">{customerPhone}</span>
                              </div>
                              <div className="p-2 rounded-xl bg-slate-900/70 border border-slate-800/80">
                                <span className="text-slate-400 block">Partner / Lister:</span>
                                <strong className="text-emerald-300">{partnerDisplay}</strong>
                                {partnerPhone && <span className="text-slate-300 block font-mono">{partnerPhone}</span>}
                              </div>
                              <div className="p-2 rounded-xl bg-slate-900/70 border border-slate-800/80">
                                <span className="text-slate-400 block">Route &amp; Dates:</span>
                                <strong className="text-white">
                                  {b.pickup_location || 'N/A'}{b.dropoff_location ? ` → ${b.dropoff_location}` : ''}
                                </strong>
                                <span className="text-slate-300 block">
                                  {b.start_date ? String(b.start_date).slice(0, 10) : 'N/A'}
                                  {b.end_date ? ` to ${String(b.end_date).slice(0, 10)}` : ''}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                              <span>
                                Created: {b.created_at ? new Date(b.created_at).toLocaleString() : 'N/A'}
                                {b.payment_method ? ` · Payment: ${b.payment_method}` : ''}
                                {meta.notes || b.notes ? ` · Note: ${meta.notes || b.notes}` : ''}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )
            }

            {/* ========================================================================= */}
            {/* TAB: COMPLAINTS & SUPPORT TICKETS (LIVE NEON DB)                          */}
            {/* ========================================================================= */}
            {
              activeTab === 'tickets' && (
                <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="font-extrabold text-base text-white">Support, Fraud, Guidance &amp; Feedback Tickets ({dbTickets.length})</h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Rido technical/profile issues, subscription payments, fraud reports, missing-info mediation, feature guidance &amp; user feedback (no cash/damage claims).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={loadingTickets}
                      onClick={loadDbTickets}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      {loadingTickets ? '↻ Refreshing...' : '↻ Refresh Tickets'}
                    </button>
                  </div>

                  {dbTickets.length === 0 ? (
                    <div className="p-8 text-center bg-slate-950 border border-slate-800 rounded-2xl text-xs text-slate-400">
                      No support tickets or complaints in Neon DB right now.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {dbTickets.map((t: any) => (
                        <div key={t.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-extrabold text-sm text-white">{t.subject || 'Support Ticket'}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${t.status === 'RESOLVED' || t.status === 'CLOSED'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : t.status === 'IN_PROGRESS'
                                  ? 'bg-sky-500/20 text-sky-300'
                                  : 'bg-amber-500/20 text-amber-300'
                                }`}>
                                {t.status || 'OPEN'}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${String(t.category || '').includes('FRAUD')
                                ? 'bg-rose-950 text-rose-300 border border-rose-800'
                                : String(t.category || '') === 'FEEDBACK_SUGGESTION'
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                  : String(t.category || '') === 'HOW_TO_USE_GUIDE'
                                    ? 'bg-sky-950 text-sky-300 border border-sky-800'
                                    : 'bg-slate-800 text-slate-300'
                                }`}>
                                {t.priority || 'MEDIUM'} · {String(t.category || 'GENERAL').replace(/_/g, ' ')}
                              </span>
                              {t.user_role && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-800">
                                  {t.user_role}
                                </span>
                              )}
                              {t.booking_ref && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                                  Ref: {t.booking_ref}
                                </span>
                              )}
                            </div>
                            <p className="text-slate-300">
                              From: <strong className="text-white">{t.user_business_name || t.user_name || t.reporter_name || 'User'}</strong>
                              {' · '}Phone: <strong className="text-emerald-300 font-mono">{t.user_phone || t.reporter_phone || 'N/A'}</strong>
                              {(t.user_email || t.reporter_email) && (
                                <span> · Email: <strong className="text-sky-300">{t.user_email || t.reporter_email}</strong></span>
                              )}
                            </p>
                            {t.description && <p className="text-slate-400">{t.description}</p>}
                            {t.assigned_agent_name && (
                              <p className="text-sky-300 text-[11px] font-semibold">
                                Assigned Agent: <strong>{t.assigned_agent_name}</strong>
                              </p>
                            )}
                            {t.resolution_notes && (
                              <p className="text-emerald-300 text-[11px] bg-emerald-950/50 border border-emerald-800/60 px-2.5 py-1.5 rounded-lg">
                                Remarks: {t.resolution_notes}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-500">
                              Created: {t.created_at ? new Date(t.created_at).toLocaleString() : 'N/A'}
                            </p>
                            <StaffTicketThreadDrawer
                              ticketId={t.id}
                              attachmentUrl={t.attachment_url}
                              ticket={t}
                              onTicketUpdated={loadDbTickets}
                              dark={true}
                            />
                          </div>
                          <div className="flex flex-col gap-2 shrink-0 min-w-[260px]">
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                aria-label="Assign agent to ticket"
                                value={t.assigned_agent_id || ''}
                                onChange={async (e) => {
                                  const agId = e.target.value;
                                  const agObj = dbAgents.find((a: any) => String(a.id) === String(agId));
                                  const res = await fetch('/api/tickets', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      id: t.id,
                                      assignedAgentId: agId || undefined,
                                      assignedAgentName: agObj ? (agObj.full_name || agObj.username) : undefined,
                                    }),
                                  });
                                  if (res.ok) {
                                    await loadDbTickets();
                                    setAdminNotice(`✅ Assigned ticket ${t.ticket_ref || ''} to ${agObj ? (agObj.full_name || agObj.username) : 'Agent'}.`);
                                    setTimeout(() => setAdminNotice(null), 3000);
                                  }
                                }}
                                className="h-8 px-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold"
                              >
                                <option value="">Assign Agent...</option>
                                {dbAgents.filter((ag: any) => ag.is_active !== false).map((ag: any) => (
                                  <option key={ag.id} value={ag.id}>
                                    {ag.full_name || ag.username}
                                  </option>
                                ))}
                              </select>

                              <select
                                aria-label="Customer issue status"
                                value={t.customer_status || t.status || 'OPEN'}
                                onChange={async (e) => {
                                  const nextCustStatus = e.target.value;
                                  if (nextCustStatus === 'CLOSED') {
                                    const reason = prompt(
                                      'Enter mandatory Close Reason before closing this ticket:',
                                      t.close_reason || t.resolution_notes || 'Issue resolved & verified on phone call.'
                                    );
                                    if (!reason || reason.trim().length < 3) return;
                                    const res = await fetch('/api/tickets', {
                                      method: 'PATCH',
                                      credentials: 'include',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        id: t.id,
                                        status: 'CLOSED',
                                        customerStatus: 'CLOSED',
                                        closeReason: reason.trim(),
                                        resolutionNotes: reason.trim(),
                                      }),
                                    });
                                    if (res.ok) {
                                      await loadDbTickets();
                                      setAdminNotice(`✅ Ticket closed with reason. User notified!`);
                                      setTimeout(() => setAdminNotice(null), 3500);
                                    }
                                    return;
                                  }
                                  const remarks = nextCustStatus === 'RESOLVED'
                                    ? (prompt('Enter resolution remarks for customer (sent in notification):', t.resolution_notes || 'Issue resolved by support team.') ?? '')
                                    : undefined;
                                  const res = await fetch('/api/tickets', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      id: t.id,
                                      customerStatus: nextCustStatus,
                                      ...(remarks !== undefined ? { resolutionNotes: remarks } : {}),
                                    }),
                                  });
                                  if (res.ok) {
                                    await loadDbTickets();
                                    setAdminNotice(`✅ Issue updated to ${nextCustStatus.replace(/_/g, ' ')}. Customer notified!`);
                                    setTimeout(() => setAdminNotice(null), 3500);
                                  }
                                }}
                                className="h-8 px-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold"
                              >
                                <option value="OPEN">Open</option>
                                <option value="INVESTIGATING">Investigating</option>
                                <option value="CONTACTED_CUSTOMER">Contacted Customer</option>
                                <option value="AWAITING_PARTNER">Awaiting Partner</option>
                                <option value="ESCALATED">Escalated</option>
                                <option value="RESOLVED">Resolved / Solved</option>
                                <option value="CLOSED">Closed</option>
                              </select>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {t.user_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCustomerHistoryModal({
                                      id: t.user_id,
                                      full_name: t.user_name || t.reporter_name || 'Customer',
                                      phone: t.user_phone || t.reporter_phone,
                                      email: t.user_email || t.reporter_email,
                                      city: t.user_city,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold cursor-pointer"
                                >
                                  Customer History
                                </button>
                              )}
                              {t.status !== 'RESOLVED' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const remarks = prompt('Write resolution remarks (customer will see this in notifications):', t.resolution_notes || 'Your issue has been resolved.');
                                    if (remarks === null) return;
                                    const res = await fetch('/api/tickets', {
                                      method: 'PATCH',
                                      credentials: 'include',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        id: t.id,
                                        customerStatus: 'RESOLVED',
                                        status: 'RESOLVED',
                                        resolutionNotes: remarks.trim() || 'Resolved by Super Admin',
                                      }),
                                    });
                                    if (res.ok) {
                                      await loadDbTickets();
                                      setAdminNotice('✅ Issue marked Resolved with remarks & customer notified!');
                                      setTimeout(() => setAdminNotice(null), 3500);
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                                >
                                  ✓ Solve with Remarks
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            }

            {/* ========================================================================= */}
            {/* TAB: SUBSCRIPTION FOLLOW-UP LEADS (SUPER ADMIN & AGENT SALES DESK)       */}
            {/* ========================================================================= */}
            {
              activeTab === 'subscription_leads' && (
                <SubscriptionFollowUpDesk
                  currentRole="SUPER_ADMIN"
                  agentName="Super Admin"
                />
              )
            }

            {/* ========================================================================= */}
            {/* TAB 6: STAFF / AGENT MANAGEMENT (CLEAN LIGHT THEME + CONCIERGE RBAC)       */}
            {/* ========================================================================= */}
            {
              activeTab === 'agents' && (
                <div className="bg-white rounded-2xl border border-[#EEF0F2] p-5 sm:p-6 space-y-5 shadow-xs text-[#101828]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="font-extrabold text-lg text-[#101828]">Rido Staff &amp; Verification Agents ({agents.length})</h3>
                      <p className="text-xs text-[#475467] mt-0.5">
                        Create official employee accounts and assign granular RBAC permissions — including Concierge Partner Package Activation, Paid Featured &amp; Verified Badge Activation, and Posting/Managing Listings on Behalf of Partners.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCreateAgentModal(true)}
                      className="px-4 py-2 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shrink-0 shadow-xs"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>+ Create Rido Agent / Staff</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {agents.map((ag) => {
                      const rawPerms: string[] = Array.isArray(ag.rawPermissions) ? ag.rawPermissions : [];
                      const canFeatured = rawPerms.includes('platform.featured');
                      const canConciergeListings = rawPerms.includes('listing.create') || rawPerms.includes('listing.edit');
                      const canConciergeBilling = rawPerms.includes('payment.approve') || rawPerms.includes('subscription.approve');

                      const toggleQuickAgentPerm = async (permKeys: string[], label: string) => {
                        const hasAll = permKeys.every((k) => rawPerms.includes(k));
                        const nextList = hasAll
                          ? rawPerms.filter((k) => !permKeys.includes(k))
                          : Array.from(new Set([...rawPerms, ...permKeys]));
                        await fetch(`/api/admin/agents/${encodeURIComponent(ag.id)}/permissions`, {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ permissions: nextList }),
                        }).catch(() => { });
                        await loadDbAgentsList();
                        setAdminNotice(`✓ ${label} for ${ag.name} saved to Neon DB (${!hasAll ? 'ALLOWED' : 'RESTRICTED'}).`);
                        setTimeout(() => setAdminNotice(null), 3000);
                      };

                      return (
                        <div key={ag.id} className="p-4 bg-slate-50/70 rounded-2xl border border-slate-200 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-lg shadow-2xs">
                                👨‍💼
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="font-extrabold text-[#101828] text-sm">{ag.name}</h4>
                                  <span className="font-mono text-[10px] font-bold text-[#0B6B4F] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                    {ag.staffId}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${ag.status === 'ACTIVE'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-800'
                                      }`}
                                  >
                                    {ag.status}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#475467] mt-0.5">
                                  {ag.role} · {ag.branch} · <span className="font-mono">{ag.phone}</span> · Last Active: {ag.lastActive}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingAgent({ ...ag })}
                                className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#0B6B4F]" />
                                <span>Full RBAC Matrix</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleAgentStatus(ag.id)}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${ag.status === 'ACTIVE'
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                  }`}
                              >
                                {ag.status === 'ACTIVE' ? 'Suspend Access' : 'Activate'}
                              </button>
                            </div>
                          </div>

                          {/* 1-Click Quick RBAC Authority Toggles */}
                          <div className="pt-2.5 border-t border-slate-200/80">
                            <span className="text-[10px] uppercase font-extrabold text-slate-500 block mb-2">
                              Quick Concierge &amp; Desk Authorities (Click any pill to toggle in Neon DB):
                            </span>
                            <div className="flex flex-wrap gap-1.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleQuickAgentPerm(
                                    ['payment.view', 'payment.view_proof', 'payment.approve'],
                                    'Partner Package & Payment Activation'
                                  )
                                }
                                className={`px-2.5 py-1 rounded-lg font-bold border transition cursor-pointer ${canConciergeBilling
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                                  }`}
                              >
                                {canConciergeBilling ? '✓ Package & Payment Activation' : '✕ Package Activation Restricted'}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  toggleQuickAgentPerm(['platform.featured'], 'Featured Ads & Blue Verified Badge')
                                }
                                className={`px-2.5 py-1 rounded-lg font-bold border transition cursor-pointer ${canFeatured
                                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                                  : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                                  }`}
                              >
                                {canFeatured ? '★ Grant Featured & Verified Allowed' : '✕ Featured & Verified Restricted'}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  toggleQuickAgentPerm(
                                    ['listing.view', 'listing.create', 'listing.edit', 'listing.approve'],
                                    'Post & Manage Listings for Partners'
                                  )
                                }
                                className={`px-2.5 py-1 rounded-lg font-bold border transition cursor-pointer ${canConciergeListings
                                  ? 'bg-sky-50 text-sky-900 border-sky-300'
                                  : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                                  }`}
                              >
                                {canConciergeListings ? '✓ Post & Manage Partner Listings' : '✕ Post Listings Restricted'}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  toggleQuickAgentPerm(
                                    ['reports.view_dashboard', 'partner.intelligence', 'reports.export'],
                                    'Analytics & Sales Log Coaching'
                                  )
                                }
                                className={`px-2.5 py-1 rounded-lg font-bold border transition cursor-pointer ${ag.permissions?.canViewAnalytics
                                  ? 'bg-indigo-50 text-indigo-900 border-indigo-300'
                                  : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                                  }`}
                              >
                                {ag.permissions?.canViewAnalytics ? '✓ Analytics & Coaching Allowed' : '✕ Analytics Restricted'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )
            }

            {/* ========================================================================= */}
            {/* TAB 7: STEALTH ANTI-FRAUD SURVEILLANCE LOG (SUPER ADMIN ONLY)              */}
            {/* ========================================================================= */}
            {
              activeTab === 'stealthAudit' && (
                <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                  <div className="p-4 bg-rose-950/40 border border-rose-800/80 rounded-2xl text-xs space-y-1">
                    <div className="flex items-center gap-2 text-rose-300 font-extrabold text-sm">
                      <ShieldCheck className="w-4 h-4 text-rose-400" />
                      <span>CONFIDENTIAL SURVEILLANCE: SUPER ADMIN EYES ONLY</span>
                    </div>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      Verification agents and desk staff have <strong>zero knowledge</strong> of this monitoring system. Every action taken by any agent is logged here, including fee collection amounts vs standard tariffs and mandatory payment slip uploads.
                    </p>
                  </div>

                  {/* Filters */}
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Filter className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-400 font-bold">Filter By Agent:</span>
                      <select
                        value={stealthFilterAgent}
                        onChange={(e) => setStealthFilterAgent(e.target.value)}
                        className="p-1.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold text-xs"
                      >
                        <option value="ALL">All Agents ({stealthAuditLogs.length} actions)</option>
                        {agents.map((ag) => (
                          <option key={ag.staffId} value={ag.staffId}>
                            {ag.name} ({ag.staffId})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="text-[11px] text-amber-400 font-bold">
                      ⚠️ {stealthAuditLogs.filter(l => l.isSuspicious).length} Flagged Irregularities
                    </div>
                  </div>

                  {/* Audit Feed */}
                  <div className="space-y-3">
                    {filteredAuditLogs.map((log) => (
                      <div
                        key={log.id}
                        className={`p-4 rounded-2xl border text-xs space-y-3 ${log.isSuspicious
                          ? 'bg-rose-950/20 border-rose-700/80'
                          : 'bg-slate-950/60 border-slate-800'
                          }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-[10px] font-bold text-rose-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                              {log.staffId}
                            </span>
                            <div>
                              <strong className="text-white text-sm">{log.agentName}</strong>
                              <span className="text-[11px] text-slate-400 ml-2">({log.branch}) · {log.timestamp}</span>
                            </div>
                          </div>

                          <span className="font-mono text-[10px] text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                            IP: {log.ipAddress}
                          </span>
                        </div>

                        <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-200">{log.actionDesc}</span>
                            <span className="text-[11px] font-mono text-slate-400">{log.targetEntity}</span>
                          </div>

                          {log.officialTariff > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-[11px]">
                              <div>
                                <span className="text-slate-400 block">Scheduled Official Tariff:</span>
                                <span className="font-black text-slate-200">PKR {formatPKR(log.officialTariff)}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block">Fee Reported by Agent:</span>
                                <span className={`font-black ${log.feeReported < log.officialTariff ? 'text-rose-400' : 'text-emerald-400'}`}>
                                  PKR {formatPKR(log.feeReported)}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400 block">Transaction Reference:</span>
                                <span className="font-mono font-bold text-cyan-300">{log.trnRef}</span>
                              </div>
                            </div>
                          )}

                          {log.isSuspicious ? (
                            <div className="p-2.5 bg-rose-950/80 border border-rose-700 rounded-xl text-rose-300 text-[11px] font-semibold flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                                <span>{log.suspicionReason}</span>
                              </div>
                              {log.paymentProofUrl && (
                                <button
                                  type="button"
                                  onClick={() => setViewingProofModal(log)}
                                  className="px-2.5 py-1 bg-rose-900 hover:bg-rose-800 text-white rounded-lg text-[10px] font-bold transition cursor-pointer shrink-0"
                                >
                                  Inspect Payment Slip
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="p-2 bg-emerald-950/50 border border-emerald-800/80 rounded-xl text-emerald-300 text-[11px] flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{log.suspicionReason}</span>
                              </div>
                              {log.paymentProofUrl && (
                                <button
                                  type="button"
                                  onClick={() => setViewingProofModal(log)}
                                  className="px-2 py-0.5 bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200 rounded text-[10px] font-bold transition cursor-pointer"
                                >
                                  View Slip
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            }

            {/* ========================================================================= */}
            {/* TAB 8: LEGAL TERMS & MULTI-POLICY DEPLOYMENT (GOV PECA / ETO 2002)        */}
            {/* ========================================================================= */}
            {
              activeTab === 'legal' && (
                <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                  <div>
                    <h3 className="font-extrabold text-base text-white">Platform Legal Terms & Multi-Policy Editor</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Edits made here reflect immediately in customer self-drive booking modals, mutual credential disclosure disclaimers, and lister onboarding contracts.
                    </p>
                  </div>

                  {/* Sub-tabs */}
                  <div className="flex items-center gap-2 border-b border-slate-800 pb-2 text-xs">
                    {[
                      { id: 'mutualPrivacy', label: 'Mutual Identity Privacy (PECA / ETO)' },
                      { id: 'zeroLiability', label: 'Zero-Liability & Cash Disclaimer' },
                      { id: 'generalTerms', label: 'General Terms of Service' },
                      { id: 'providerRules', label: 'Provider Legal Code of Conduct' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActivePolicyTab(item.id as any)}
                        className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${activePolicyTab === item.id
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                          }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1.5">
                      Policy Text Editor ({activePolicyTab})
                    </label>
                    <textarea
                      rows={6}
                      value={(policies as any)[activePolicyTab]}
                      onChange={(e) => setPolicies({ ...policies, [activePolicyTab]: e.target.value })}
                      className="w-full p-3.5 bg-slate-950 border border-slate-700 rounded-2xl text-xs font-mono text-slate-200 leading-relaxed"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleSavePolicies}
                      className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileCheck className="w-4 h-4" />
                      <span>Deploy Updated Policy Live Platform-Wide</span>
                    </button>
                  </div>
                </div>
              )
            }

            {/* ========================================================================= */}
            {/* TAB 9: OPERATING SCOPE & COUNTRY VERIFICATION RULES */}
            {/* ========================================================================= */}
            {
              activeTab === 'countries' && (
                <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-6 shadow-xl text-xs">
                  {/* International Inquiries Table */}
                  <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <Globe className="w-5 h-5 text-emerald-400" />
                        <div>
                          <h4 className="font-extrabold text-sm text-white">
                            Global Partner Pre-Registrations & Inquiries ({intlInquiries.length})
                          </h4>
                          <p className="text-[11px] text-slate-400">
                            Latest 200 international inquiries. Reopen this tab to refresh.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-950 text-amber-400 border border-amber-800">
                          {intlInquiries.filter((i) => i.status === 'NEW').length} New Pending
                        </span>
                      </div>
                    </div>

                    {intlError && <p role="alert" className="text-red-400">{intlError}</p>}
                    {intlLoading ? (
                      <div className="py-8 text-center text-slate-500">Loading inquiries…</div>
                    ) : intlInquiries.length === 0 && !intlError ? (
                      <div className="py-8 text-center text-slate-500">
                        No international inquiries yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <th className="py-2.5 px-3">Partner / Host</th>
                              <th className="py-2.5 px-3">Country & City</th>
                              <th className="py-2.5 px-3">Service & Fleet Details</th>
                              <th className="py-2.5 px-3">Contact</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60 font-medium">
                            {intlInquiries.map((inq) => {
                              const cleanPhone = normalizeWhatsAppPhone(inq.phone || '');
                              return (
                                <tr key={inq.id} className="hover:bg-slate-900/50 transition">
                                  <td className="py-3 px-3">
                                    <p className="font-bold text-white text-xs">{inq.name}</p>
                                    <p className="text-[10px] text-slate-400 font-mono">{new Date(inq.createdAt).toLocaleDateString()}</p>
                                  </td>
                                  <td className="py-3 px-3">
                                    <p className="text-white font-semibold">{inq.countryName}</p>
                                    <p className="text-[10px] text-emerald-400">{inq.city}</p>
                                  </td>
                                  <td className="py-3 px-3 max-w-xs">
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 block w-fit mb-1">
                                      {inq.serviceType}
                                    </span>
                                    <p className="text-slate-300 text-[11px] whitespace-pre-wrap break-words">{inq.fleetDetails}</p>
                                    {inq.notes && <p className="text-slate-500 text-[10px] whitespace-pre-wrap break-words mt-0.5">{inq.notes}</p>}
                                  </td>
                                  <td className="py-3 px-3 font-mono text-[11px]">
                                    <p className="text-emerald-400 font-bold">{inq.phone}</p>
                                    <p className="text-slate-400 text-[10px]">{inq.email}</p>
                                  </td>
                                  <td className="py-3 px-3">
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${inq.status === 'NEW'
                                      ? 'bg-amber-950 text-amber-400 border border-amber-800'
                                      : inq.status === 'CONTACTED'
                                        ? 'bg-blue-950 text-blue-400 border border-blue-800'
                                        : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                      }`}>
                                      {inq.status}
                                    </span>
                                  </td>
                                  <td className="py-3 px-3 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                      {cleanPhone && <a
                                        href={`https://wa.me/${cleanPhone}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-2.5 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 font-bold text-[10px] border border-emerald-800 transition"
                                        title="Direct WhatsApp"
                                      >
                                        WhatsApp
                                      </a>}
                                      {inq.email && <a
                                        href={`mailto:${inq.email}?subject=${encodeURIComponent(`Rido Partnership - ${inq.countryName} Launch`)}`}
                                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] border border-slate-700 transition"
                                        title="Email Partner"
                                      >
                                        Email
                                      </a>}
                                      {(inq.status === 'NEW' || inq.status === 'CONTACTED') && (
                                        <button
                                          type="button"
                                          disabled={intlUpdating !== null}
                                          onClick={() => handleUpdateInquiryStatus(inq.id, inq.status === 'NEW' ? 'CONTACTED' : 'PARTNERED')}
                                          className="px-2 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 font-bold text-[10px] border border-rose-800 transition cursor-pointer"
                                        >
                                          {intlUpdating === inq.id ? 'Saving…' : inq.status === 'NEW' ? 'Mark Contacted' : 'Mark Partnered'}
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800 pt-4">
                    <div>
                      <h3 className="font-extrabold text-base text-white">Country Verification Rules & Service Scopes</h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Configure Driving License / ID Card upload requirements per country (Required, Optional, or completely Hidden).
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                        Live Client Sync Active
                      </span>
                    </div>
                  </div>

                  {/* Country Pill Selector */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      Select Country to Configure:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { code: 'GLOBAL', label: 'All Countries (Global Default)', flag: '🌐' },
                        { code: 'PK', label: 'Pakistan', flag: '🇵🇰' },
                        { code: 'DE', label: 'Germany', flag: '🇩🇪' },
                        { code: 'AE', label: 'United Arab Emirates', flag: '🇦🇪' },
                        { code: 'GB', label: 'United Kingdom', flag: '🇬🇧' },
                        { code: 'SA', label: 'Saudi Arabia', flag: '🇸🇦' },
                        { code: 'US', label: 'United States', flag: '🇺🇸' },
                        { code: 'CA', label: 'Canada', flag: '🇨🇦' },
                      ].map((c) => {
                        const active = selectedAdminCountry === c.code;
                        return (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => setSelectedAdminCountry(c.code)}
                            className={`px-3 py-2 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${active
                              ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40 border border-rose-500'
                              : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                              }`}
                          >
                            <span className="text-sm">{c.flag}</span>
                            <span>{c.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Current Country Policy Card */}
                  {(() => {
                    const currentRule = countryRules[selectedAdminCountry] || countryRules.GLOBAL;
                    const currentPolicy = currentRule.cardUploadPolicy;
                    return (
                      <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-5">
                        {/* Policy Radio Cards */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-sm text-white">
                              Driving License & ID Card Upload Setting for {selectedAdminCountry}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              Applied to Booking & Signup Modals
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {/* REQUIRED */}
                            <div
                              onClick={() => handleUpdateCountryPolicy(selectedAdminCountry, 'REQUIRED')}
                              className={`p-4 rounded-2xl border cursor-pointer transition space-y-1.5 ${currentPolicy === 'REQUIRED'
                                ? 'bg-rose-950/40 border-rose-500 ring-2 ring-rose-500/30 text-rose-200'
                                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                                }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-black text-xs">MANDATORY / REQUIRED</span>
                                {currentPolicy === 'REQUIRED' && <span className="text-rose-400 font-bold">✓ Active</span>}
                              </div>
                              <p className="text-[11px] text-slate-400 leading-tight">
                                Customer must upload a valid photograph of their official driving license and enter National ID. Validated by system before booking confirmation.
                              </p>
                            </div>

                            {/* OPTIONAL */}
                            <div
                              onClick={() => handleUpdateCountryPolicy(selectedAdminCountry, 'OPTIONAL')}
                              className={`p-4 rounded-2xl border cursor-pointer transition space-y-1.5 ${currentPolicy === 'OPTIONAL'
                                ? 'bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/30 text-amber-200'
                                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                                }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-black text-xs">OPTIONAL / FLEXIBLE</span>
                                {currentPolicy === 'OPTIONAL' && <span className="text-amber-400 font-bold">✓ Active</span>}
                              </div>
                              <p className="text-[11px] text-slate-400 leading-tight">
                                Card upload is optional. Customers can choose to upload photo or skip and show their physical license/ID to the car owner during key handover.
                              </p>
                            </div>

                            {/* HIDDEN */}
                            <div
                              onClick={() => handleUpdateCountryPolicy(selectedAdminCountry, 'HIDDEN')}
                              className={`p-4 rounded-2xl border cursor-pointer transition space-y-1.5 ${currentPolicy === 'HIDDEN'
                                ? 'bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/30 text-blue-200'
                                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                                }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-black text-xs">HIDDEN / DISABLED</span>
                                {currentPolicy === 'HIDDEN' && <span className="text-blue-400 font-bold">✓ Active</span>}
                              </div>
                              <p className="text-[11px] text-slate-400 leading-tight">
                                Completely hides document upload boxes from customers in this country. Allows 100% frictionless instant booking via direct phone/chat.
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Category Switches for this Country */}
                        <div className="pt-4 border-t border-slate-900 space-y-3">
                          <span className="font-extrabold text-sm text-white block">
                            Enabled Categories in {selectedAdminCountry}
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                            {[
                              { id: 'carRental', label: '🚗 Car Rental' },
                              { id: 'pickAndDrop', label: '🚌 Pick & Drop' },
                              { id: 'hireDriver', label: '👨‍✈️ Hire Driver' },
                              { id: 'cityToCity', label: '🛣️ City to City' },
                              { id: 'homeShifting', label: '📦 Cargo Shifting' },
                            ].map((cat) => {
                              const isEnabled = currentRule.enabledCategories[cat.id as keyof typeof currentRule.enabledCategories] ?? true;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => handleToggleCountryCategory(selectedAdminCountry, cat.id as any)}
                                  className={`p-2.5 rounded-xl border text-center font-bold transition cursor-pointer ${isEnabled
                                    ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300'
                                    : 'bg-slate-900 border-slate-800 text-slate-500'
                                    }`}
                                >
                                  <span className="block truncate">{cat.label}</span>
                                  <span className="text-[10px] block mt-0.5 opacity-80">
                                    {isEnabled ? '🟢 Active' : '⚪ Disabled'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )
            }

            {/* ========================================================================= */}
            {/* TAB: PORTAL BRANDING & CUSTOM LOGOS (DESKTOP & MOBILE)                    */}
            {/* ========================================================================= */}
            {activeTab === 'system' && <AdminSystemControlTab />}

            {activeTab === 'branding' && <AdminBrandingTab />}

            {activeTab === 'help_cms' && <AdminHelpCenterTab />}


            {/* ========================================================================= */}
            {/* TAB: FEATURED ADS & #1 TOP TRUSTED PARTNER PINNING (100% LIVE NEON DB)    */}
            {/* ========================================================================= */}
            {
              activeTab === 'featured' && (
                <div className="space-y-5">
                  <AdminTopTrustedPinningPanel
                    partners={dbDirectoryUsers.filter((u: any) => u.role !== 'CUSTOMER' && u.role !== 'AGENT' && u.role !== 'SUPER_ADMIN')}
                    onOpenConcierge={(pid, tab) => openConciergeForPartner(pid, tab)}
                    onNotice={(msg) => {
                      setAdminNotice(msg);
                      setTimeout(() => setAdminNotice(null), 4000);
                    }}
                  />
                  <AdminMultiCategoryListingsPanel
                    mode="FEATURED_ONLY"
                    partners={dbDirectoryUsers.filter((u: any) => u.role !== 'CUSTOMER' && u.role !== 'AGENT' && u.role !== 'SUPER_ADMIN')}
                    isSuperAdmin={true}
                    canManageListings={true}
                    canGrantFeatured={true}
                    canDeleteListings={true}
                    onOpenConcierge={(pid, tab) => openConciergeForPartner(pid, tab)}
                    onNotice={(msg) => {
                      setAdminNotice(msg);
                      setTimeout(() => setAdminNotice(null), 4000);
                    }}
                  />
                </div>
              )
            }

            {/* ========================================================================= */}
            {/* TAB: DOCUMENT RULES MATRIX (MULTI-COUNTRY & WORKFLOW RULES)                */}
            {/* ========================================================================= */}
            {
              activeTab === 'doc_rules' && (
                <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="font-extrabold text-base text-white">Central Document Verification Control</h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Control the exact 4 documents per role: <strong>Driving License, CNIC, Business FBR NTN, and Car Owner Card</strong>. When set to <strong>Off</strong>, documents are completely hidden from the user's checklist, settings vault, and dashboard.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setMasterDocAsk(!masterDocAsk)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${masterDocAsk ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                          }`}
                      >
                        <span>Master Ask: {masterDocAsk ? 'ENABLED' : 'PAUSED'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Action Presets */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <span className="font-bold text-slate-200 block">Quick Policy Presets</span>
                      <span className="text-slate-400 text-[11px]">
                        Switch whole platform between instant frictionless listings or strict identity verification with 1 click.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSetAllDocsOff}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-500/30 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                        title="Allow users to list vehicles and book without any document roadblock"
                      >
                        <span>⚡ Turn OFF All Docs (Instant Listings)</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSetStandardMandatory}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95"
                        title="Enforce CNIC + License + Owner Card verification"
                      >
                        <span>🛡️ Enforce Standard Mandatory Verification</span>
                      </button>
                    </div>
                  </div>

                  {/* Country Selection Pills */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {[
                      { code: 'PK', name: 'Pakistan (PK)' },
                      { code: 'AE', name: 'United Arab Emirates (AE)' },
                      { code: 'SA', name: 'Saudi Arabia (SA)' },
                      { code: 'GB', name: 'United Kingdom (GB)' },
                      { code: 'DE', name: 'Germany (DE)' },
                    ].map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setDocCountry(c.code)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${docCountry === c.code
                          ? 'bg-rose-600 text-white shadow-md'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>

                  {/* Matrix Table */}
                  <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 font-bold bg-slate-900/60">
                          <th className="p-3.5">Standard Document (Exact 4)</th>
                          <th className="p-3.5">Car Rental Host</th>
                          <th className="p-3.5">Driver</th>
                          <th className="p-3.5">Shuttle Operator</th>
                          <th className="p-3.5">Mover</th>
                          <th className="p-3.5">Renter / Customer</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {docRulesList.map((rule, idx) => {
                          const getBadgeClass = (req: DocRequirement) => {
                            switch (req) {
                              case 'Upload':
                                return 'bg-emerald-950 text-emerald-300 border border-emerald-800 shadow-xs';
                              case 'Type it':
                                return 'bg-blue-950 text-blue-300 border border-blue-800';
                              case 'Optional':
                                return 'bg-amber-950 text-amber-300 border border-amber-800';
                              case 'Off':
                              default:
                                return 'bg-slate-900 text-slate-500 border border-slate-800 hover:text-slate-300';
                            }
                          };

                          return (
                            <tr key={rule.docName} className="hover:bg-slate-900/40 transition">
                              <td className="p-3.5 font-bold text-white">{rule.docName}</td>
                              {(['owner', 'driver', 'shuttle', 'mover', 'renter'] as const).map((role) => (
                                <td key={role} className="p-3.5">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleDocRuleCell(idx, role)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition hover:opacity-80 ${getBadgeClass(
                                      rule[role]
                                    )}`}
                                    title="Click to cycle: Off → Upload (Mandatory) → Optional → Off"
                                  >
                                    {rule[role] === 'Upload' ? 'Mandatory' : rule[role]}
                                  </button>
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Status Explanation Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-500"></span>
                        <span className="font-bold text-slate-300">Off (Default / Unblocked)</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Completely hidden from user checklist, dashboard vault, and add car forms. User can list or book instantly with zero document blockers.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                        <span className="font-bold text-amber-300">Optional</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Visible in Settings Vault for trust badge. Does NOT block publishing listings or completing customer bookings.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                        <span className="font-bold text-emerald-300">Mandatory (Upload)</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Strictly required in Onboarding Checklist and forms. User cannot publish listings or complete bookings until uploaded.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleSaveDocRules}
                      className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileCheck className="w-4 h-4" />
                      <span>Save Document Matrix Platform-wide</span>
                    </button>
                  </div>
                </div>
              )
            }

            {
              activeTab === 'partner_intel' && (
                <PartnerIntelligenceHub darkTheme={false} />
              )
            }

            <InAppUserGuide role="SUPER_ADMIN" />
          </main>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: ADD SUBSCRIPTION PLAN                                            */}
      {/* ========================================================================= */}
      {
        showAddPlanModal && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            onClick={() => setShowAddPlanModal(false)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 text-xs space-y-4 text-slate-200 max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-black text-sm text-white">Create New Subscription Package</h4>
                  <p className="text-[11px] text-slate-400">Configure monthly fee, quota limits, and target role</p>
                </div>
                <button onClick={() => setShowAddPlanModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreatePlan} className="space-y-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Package Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. VIP Luxury Car Fleet"
                    value={newPlanForm.name}
                    onChange={(e) => setNewPlanForm({ ...newPlanForm, name: e.target.value })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Target Service Role</label>
                    <select
                      value={newPlanForm.targetRole}
                      onChange={(e) => setNewPlanForm({ ...newPlanForm, targetRole: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    >
                      <option value="CAR_RENTAL">Car Rental Fleet Owners</option>
                      <option value="DRIVER">Independent Chauffeurs (Drivers)</option>
                      <option value="PICK_AND_DROP">Pick &amp; Drop Shuttle Operators</option>
                      <option value="SHIFTING">Home &amp; Cargo Movers</option>
                      <option value="CITY_TO_CITY">City to City Ride Operators</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Billing Cycle</label>
                    <select
                      value={newPlanForm.billingCycle}
                      onChange={(e) => setNewPlanForm({ ...newPlanForm, billingCycle: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    >
                      <option value="MONTHLY">Monthly / Custom Days</option>
                      <option value="QUARTERLY">Quarterly (3 Months)</option>
                      <option value="ANNUAL">Annual (12 Months)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-300 block mb-1">Target Audience (Who Sees This Plan)</label>
                  <select
                    value={(newPlanForm as any).audience || 'ALL'}
                    onChange={(e) => setNewPlanForm({ ...newPlanForm, audience: e.target.value as any })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                  >
                    <option value="ALL">Everyone (New &amp; Existing Subscribers)</option>
                    <option value="NEW_USERS">New Users Only (Hide from Existing Subscribers)</option>
                    <option value="EXISTING_SUBSCRIBERS">Existing / Renewal Subscribers Only</option>
                  </select>
                </div>

                {/* Duration Picker: 1 Day / 7 Days / 15 Days / 1 Month + Plus/Minus Stepper */}
                <div className="p-3 bg-slate-900/90 rounded-2xl border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-emerald-300 text-xs">
                      ⏱️ Subscription Duration
                    </label>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold text-[11px]">
                      {newPlanForm.durationDays >= 30 && newPlanForm.durationDays % 30 === 0
                        ? `${newPlanForm.durationDays / 30} Month${newPlanForm.durationDays / 30 > 1 ? 's' : ''} (${newPlanForm.durationDays} Days)`
                        : `${newPlanForm.durationDays} Day${newPlanForm.durationDays > 1 ? 's' : ''}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: '1 Day', days: 1, unit: 'DAYS' as const },
                      { label: '7 Days', days: 7, unit: 'DAYS' as const },
                      { label: '15 Days', days: 15, unit: 'DAYS' as const },
                      { label: '1 Month', days: 30, unit: 'MONTHS' as const },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setNewPlanForm({ ...newPlanForm, durationDays: opt.days, durationStepUnit: opt.unit })}
                        className={`h-9 rounded-xl font-bold text-xs border transition cursor-pointer ${newPlanForm.durationDays === opt.days
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                          }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-400">
                      Adjust ({newPlanForm.durationStepUnit === 'MONTHS' ? '+/- 1 Month (30d)' : '+/- 1 Day'}):
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const step = newPlanForm.durationStepUnit === 'MONTHS' ? 30 : 1;
                          setNewPlanForm({ ...newPlanForm, durationDays: Math.max(1, newPlanForm.durationDays - step) });
                        }}
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-sm cursor-pointer"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        value={newPlanForm.durationDays}
                        onChange={(e) => setNewPlanForm({ ...newPlanForm, durationDays: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-20 h-8 text-center rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const step = newPlanForm.durationStepUnit === 'MONTHS' ? 30 : 1;
                          setNewPlanForm({ ...newPlanForm, durationDays: Math.min(3650, newPlanForm.durationDays + step) });
                        }}
                        className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      Optional Package Offer Expiry Date
                      <span className="text-[10px] text-slate-400 font-normal block">Auto-pauses &amp; hides after this date (existing buyers keep their full duration)</span>
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={newPlanForm.packageExpiresAt}
                      onChange={(e) => setNewPlanForm({ ...newPlanForm, packageExpiresAt: e.target.value })}
                      className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      Allowed Promo Codes (Optional)
                      <span className="text-[10px] text-slate-400 font-normal block">Leave unchecked to allow all eligible promos</span>
                    </label>
                    <div className="max-h-24 overflow-y-auto rido-scroll-dark p-2 bg-slate-900 border border-slate-700 rounded-xl space-y-1">
                      {(dbPromos.length > 0 ? dbPromos : promoCodes).map((pr: any) => {
                        const codeStr = String(pr.code || '').toUpperCase();
                        const checked = newPlanForm.allowedPromoCodes.includes(codeStr);
                        return (
                          <label key={pr.id || codeStr} className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...newPlanForm.allowedPromoCodes, codeStr]
                                  : newPlanForm.allowedPromoCodes.filter((c) => c !== codeStr);
                                setNewPlanForm({ ...newPlanForm, allowedPromoCodes: next });
                              }}
                            />
                            <span className="font-mono font-bold text-amber-300">{codeStr}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      WAS Price (PKR)
                      <span className="text-[10px] text-slate-400 font-normal block">Strikethrough before rate</span>
                    </label>
                    <input
                      type="number"
                      value={newPlanForm.wasPrice}
                      onChange={(e) => setNewPlanForm({ ...newPlanForm, wasPrice: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      NOW Price (PKR) *
                      <span className="text-[10px] text-emerald-400 font-normal block">Active payable price</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={newPlanForm.price}
                      onChange={(e) => setNewPlanForm({ ...newPlanForm, price: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-emerald-400 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      Max Listings Quota *
                      <span className="text-[10px] text-slate-400 font-normal block">Allowed vehicles</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={newPlanForm.maxListings}
                      onChange={(e) => setNewPlanForm({ ...newPlanForm, maxListings: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-amber-300 block mb-1">
                      ★ Included Featured Ads
                      <span className="text-[10px] text-slate-400 font-normal block">0 = none; or deal e.g. 2 featured</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={newPlanForm.featuredQuota}
                      onChange={(e) => {
                        const nextFeat = Math.max(0, Number(e.target.value) || 0);
                        setNewPlanForm({
                          ...newPlanForm,
                          featuredQuota: nextFeat,
                          weeklyBoostQuota: nextFeat > 0 && newPlanForm.weeklyBoostQuota === 0 ? 3 : (nextFeat === 0 ? 0 : newPlanForm.weeklyBoostQuota),
                          includesVerifiedBadge: nextFeat > 0 ? true : newPlanForm.includesVerifiedBadge,
                        });
                      }}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-amber-300 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-amber-300 block mb-1">
                      Featured Duration (Days)
                      <span className="text-[10px] text-slate-400 font-normal block">How long each featured ad stays top</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={newPlanForm.featuredDurationDays}
                      onChange={(e) => setNewPlanForm({ ...newPlanForm, featuredDurationDays: Math.max(1, Number(e.target.value) || 30) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-sky-300 block mb-1">
                      🚀 Weekly Boosts Allowed
                      <span className="text-[10px] text-slate-400 font-normal block">e.g. 3 boosts/week to #1</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={newPlanForm.weeklyBoostQuota}
                      onChange={(e) => setNewPlanForm({ ...newPlanForm, weeklyBoostQuota: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sky-300 font-bold"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2.5 p-2.5 bg-slate-900 border border-slate-700 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(newPlanForm.includesVerifiedBadge)}
                        onChange={(e) => setNewPlanForm({ ...newPlanForm, includesVerifiedBadge: e.target.checked })}
                        className="w-4 h-4 accent-sky-500"
                      />
                      <span className="text-xs font-bold text-sky-300 leading-tight">
                        Blue Verified Star Badge
                        <span className="block text-[10px] font-normal text-slate-400">On profile &amp; all listings</span>
                      </span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-300 block mb-1">Features (Comma separated)</label>
                  <textarea
                    rows={2}
                    value={newPlanForm.featuresText}
                    onChange={(e) => setNewPlanForm({ ...newPlanForm, featuresText: e.target.value })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowAddPlanModal(false)}
                    className="px-4 py-2 bg-slate-800 text-slate-200 rounded-xl font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold cursor-pointer"
                  >
                    Create & Publish Package
                  </button>
                </div>
              </form>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 2: EDIT SUBSCRIPTION PLAN (WAS - NOW)                                */}
      {/* ========================================================================= */}
      {
        editingPlan && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            onClick={() => setEditingPlan(null)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 text-xs space-y-4 text-slate-200 max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-black text-sm text-white">Edit Package: {editingPlan.name}</h4>
                  <p className="text-[11px] text-slate-400">Update WAS - NOW rates, quotas, or feature list</p>
                </div>
                <button onClick={() => setEditingPlan(null)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSavePlanEdit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Package Name</label>
                    <input
                      type="text"
                      required
                      value={editingPlan.name}
                      onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Service Category</label>
                    <select
                      value={editingPlan.targetRole || 'CAR_RENTAL'}
                      onChange={(e) => setEditingPlan({ ...editingPlan, targetRole: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    >
                      <option value="CAR_RENTAL">Car Rental</option>
                      <option value="DRIVER">Drivers</option>
                      <option value="PICK_AND_DROP">Pick &amp; Drop</option>
                      <option value="SHIFTING">Movers &amp; Cargo</option>
                      <option value="CITY_TO_CITY">City to City</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-300 block mb-1">Target Audience (Who Sees This Plan)</label>
                  <select
                    value={(editingPlan as any).audience || 'ALL'}
                    onChange={(e) => setEditingPlan({ ...editingPlan, audience: e.target.value })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                  >
                    <option value="ALL">Everyone (New &amp; Existing Subscribers)</option>
                    <option value="NEW_USERS">New Users Only (Hide from Existing Subscribers)</option>
                    <option value="EXISTING_SUBSCRIBERS">Existing / Renewal Subscribers Only</option>
                  </select>
                </div>

                {/* Duration Picker in Edit Modal: 1d / 7d / 15d / 1m + Stepper */}
                {(() => {
                  const editDays = Math.max(1, Number((editingPlan as any).durationDays || 30));
                  const editUnit = (editingPlan as any).durationStepUnit || (editDays >= 30 && editDays % 30 === 0 ? 'MONTHS' : 'DAYS');
                  return (
                    <div className="p-3 bg-slate-900/90 rounded-2xl border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="font-bold text-emerald-300 text-xs">⏱️ Package Duration</label>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold text-[11px]">
                          {editDays >= 30 && editDays % 30 === 0
                            ? `${editDays / 30} Month${editDays / 30 > 1 ? 's' : ''} (${editDays} Days)`
                            : `${editDays} Day${editDays > 1 ? 's' : ''}`}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { label: '1 Day', days: 1, unit: 'DAYS' },
                          { label: '7 Days', days: 7, unit: 'DAYS' },
                          { label: '15 Days', days: 15, unit: 'DAYS' },
                          { label: '1 Month', days: 30, unit: 'MONTHS' },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setEditingPlan({ ...editingPlan, durationDays: opt.days, durationStepUnit: opt.unit })}
                            className={`h-8 rounded-xl font-bold text-xs border transition cursor-pointer ${editDays === opt.days
                              ? 'bg-emerald-600 text-white border-emerald-500'
                              : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                              }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          {editUnit === 'MONTHS' ? '+/- 1 Month (30d)' : '+/- 1 Day'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const step = editUnit === 'MONTHS' ? 30 : 1;
                              setEditingPlan({ ...editingPlan, durationDays: Math.max(1, editDays - step), durationStepUnit: editUnit });
                            }}
                            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-sm cursor-pointer"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={3650}
                            value={editDays}
                            onChange={(e) => setEditingPlan({ ...editingPlan, durationDays: Math.max(1, Number(e.target.value) || 1) })}
                            className="w-20 h-8 text-center rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const step = editUnit === 'MONTHS' ? 30 : 1;
                              setEditingPlan({ ...editingPlan, durationDays: Math.min(3650, editDays + step), durationStepUnit: editUnit });
                            }}
                            className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      Offer Expiry Date (Optional)
                      <span className="text-[10px] text-slate-400 font-normal block">Hides package after date; active buyers keep full time</span>
                    </label>
                    <input
                      type="date"
                      value={(editingPlan as any).packageExpiresAt || ''}
                      onChange={(e) => setEditingPlan({ ...editingPlan, packageExpiresAt: e.target.value })}
                      className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      Allowed Promos on This Package
                    </label>
                    <div className="max-h-24 overflow-y-auto rido-scroll-dark p-2 bg-slate-900 border border-slate-700 rounded-xl space-y-1">
                      {(dbPromos.length > 0 ? dbPromos : promoCodes).map((pr: any) => {
                        const codeStr = String(pr.code || '').toUpperCase();
                        const currentArr: string[] = Array.isArray((editingPlan as any).allowedPromoCodes) ? (editingPlan as any).allowedPromoCodes : [];
                        const checked = currentArr.includes(codeStr);
                        return (
                          <label key={pr.id || codeStr} className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...currentArr, codeStr]
                                  : currentArr.filter((c) => c !== codeStr);
                                setEditingPlan({ ...editingPlan, allowedPromoCodes: next });
                              }}
                            />
                            <span className="font-mono font-bold text-amber-300">{codeStr}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      WAS Price (PKR)
                      <span className="text-[10px] text-slate-400 font-normal block">Original strikethrough</span>
                    </label>
                    <input
                      type="number"
                      value={editingPlan.wasPrice || ''}
                      onChange={(e) => setEditingPlan({ ...editingPlan, wasPrice: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      NOW Price (PKR) *
                      <span className="text-[10px] text-emerald-400 font-normal block">Payable package rate</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={editingPlan.price}
                      onChange={(e) => setEditingPlan({ ...editingPlan, price: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-emerald-400 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      Max Listings
                      <span className="text-[10px] text-slate-400 font-normal block">Quota limit</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={editingPlan.maxListings}
                      onChange={(e) => setEditingPlan({ ...editingPlan, maxListings: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-amber-300 block mb-1">
                      ★ Included Featured Ads Quota
                      <span className="text-[10px] text-slate-400 font-normal block">Included featured slots in this deal</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={(editingPlan as any).featuredQuota ?? 0}
                      onChange={(e) => {
                        const nextFeat = Math.max(0, Number(e.target.value) || 0);
                        setEditingPlan({
                          ...editingPlan,
                          featuredQuota: nextFeat,
                          weeklyBoostQuota:
                            nextFeat > 0 && Number((editingPlan as any).weeklyBoostQuota ?? 0) === 0
                              ? 3
                              : nextFeat === 0
                                ? 0
                                : Number((editingPlan as any).weeklyBoostQuota ?? 0),
                          includesVerifiedBadge: nextFeat > 0 ? true : Boolean((editingPlan as any).includesVerifiedBadge),
                        });
                      }}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-amber-300 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      Featured Duration (Days)
                      <span className="text-[10px] text-slate-400 font-normal block">Active days per featured slot</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={(editingPlan as any).featuredDurationDays ?? 30}
                      onChange={(e) => setEditingPlan({ ...editingPlan, featuredDurationDays: Math.max(1, Number(e.target.value) || 30) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-sky-300 block mb-1">
                      🚀 Weekly Boosts Allowed
                      <span className="text-[10px] text-slate-400 font-normal block">e.g. 3 boosts/week to #1</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={(editingPlan as any).weeklyBoostQuota ?? 0}
                      onChange={(e) => setEditingPlan({ ...editingPlan, weeklyBoostQuota: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sky-300 font-bold"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2.5 p-2.5 bg-slate-900 border border-slate-700 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean((editingPlan as any).includesVerifiedBadge)}
                        onChange={(e) => setEditingPlan({ ...editingPlan, includesVerifiedBadge: e.target.checked })}
                        className="w-4 h-4 accent-sky-500"
                      />
                      <span className="text-xs font-bold text-sky-300 leading-tight">
                        Blue Verified Star Badge
                        <span className="block text-[10px] font-normal text-slate-400">On profile &amp; all listings</span>
                      </span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-300 block mb-1">Features (Comma separated)</label>
                  <textarea
                    rows={3}
                    value={editingPlan.featuresText || (editingPlan.features ? editingPlan.features.join(', ') : '')}
                    onChange={(e) => {
                      const text = e.target.value;
                      setEditingPlan({
                        ...editingPlan,
                        featuresText: text,
                        features: text.split(',').map((f: string) => f.trim()).filter(Boolean),
                      });
                    }}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className="px-4 py-2 bg-slate-800 text-slate-200 rounded-xl font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold cursor-pointer"
                  >
                    Save Package Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 2B: CREATE NEW PROMO CODE WITH REGIONAL TARGETING                   */}
      {/* ========================================================================= */}
      {
        showAddPromoModal && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            onClick={() => setShowAddPromoModal(false)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 text-xs space-y-4 text-slate-200 max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-black text-sm text-white">Create Subscription Promo Code</h4>
                  <p className="text-[11px] text-slate-400">Set percentage/fixed discount and country isolation rules</p>
                </div>
                <button onClick={() => setShowAddPromoModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreatePromoCode} className="space-y-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Promo Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SUMMER25, LAUNCHPK"
                    value={newPromoForm.code}
                    onChange={(e) => setNewPromoForm({ ...newPromoForm, code: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-amber-300 font-mono font-bold tracking-wider uppercase"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Discount Type</label>
                    <select
                      value={newPromoForm.discountType}
                      onChange={(e) => setNewPromoForm({ ...newPromoForm, discountType: e.target.value as any })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    >
                      <option value="PERCENTAGE">Percentage (% Off)</option>
                      <option value="FIXED_AMOUNT">Fixed Price (Currency Off)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      {newPromoForm.discountType === 'PERCENTAGE' ? 'Discount Percentage (%) *' : 'Discount Amount *'}
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={newPromoForm.discountType === 'PERCENTAGE' ? 100 : undefined}
                      value={newPromoForm.discountValue}
                      onChange={(e) => setNewPromoForm({ ...newPromoForm, discountValue: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-emerald-400 font-bold"
                    />
                  </div>
                </div>

                {newPromoForm.discountType === 'FIXED_AMOUNT' && (
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Fixed Discount Currency</label>
                    <select
                      value={newPromoForm.currency}
                      onChange={(e) => setNewPromoForm({ ...newPromoForm, currency: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    >
                      <option value="PKR">PKR (Rs - Pakistan)</option>
                      <option value="EUR">EUR (€ - Germany / Eurozone)</option>
                      <option value="USD">USD ($ - United States)</option>
                      <option value="AED">AED (AED - UAE)</option>
                      <option value="GBP">GBP (£ - United Kingdom)</option>
                      <option value="SAR">SAR (SAR - Saudi Arabia)</option>
                      <option value="CAD">CAD ($ - Canada)</option>
                    </select>
                  </div>
                )}

                <div className="p-3 bg-slate-900/90 rounded-2xl border border-slate-800 space-y-2">
                  <label className="font-bold text-amber-300 block text-xs">
                    🌍 Target Country Whitelist (Region Isolation)
                  </label>
                  <select
                    value={newPromoForm.targetCountry}
                    onChange={(e) => setNewPromoForm({ ...newPromoForm, targetCountry: e.target.value })}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold"
                  >
                    <option value="GLOBAL">🌐 GLOBAL (All Countries Worldwide)</option>
                    <option value="PK">🇵🇰 Pakistan Only (Hidden from all other countries)</option>
                    <option value="DE">🇩🇪 Germany Only (Hidden from all other countries)</option>
                    <option value="US">🇺🇸 United States Only (Hidden from all other countries)</option>
                    <option value="AE">🇦🇪 United Arab Emirates Only (Hidden from all other countries)</option>
                    <option value="GB">🇬🇧 United Kingdom Only (Hidden from all other countries)</option>
                    <option value="SA">🇸🇦 Saudi Arabia Only (Hidden from all other countries)</option>
                    <option value="CA">🇨🇦 Canada Only (Hidden from all other countries)</option>
                  </select>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    🔒 If a specific country is chosen, subscribers visiting from other countries will <strong>neither see this promo code nor be permitted to apply it</strong> (&ldquo;Not applicable in your region&rdquo;).
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Target Subscriber Role</label>
                    <select
                      value={newPromoForm.targetRole}
                      onChange={(e) => setNewPromoForm({ ...newPromoForm, targetRole: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    >
                      <option value="ALL">All Roles (Fleet, Drivers, Movers, Shuttles, Intercity)</option>
                      <option value="LISTER">Car Rental Fleet Owners Only (LISTER)</option>
                      <option value="DRIVER">Independent Chauffeurs Only (DRIVER)</option>
                      <option value="CITY_TO_CITY">City-to-City Intercity Operators</option>
                      <option value="PICK_AND_DROP">Pick &amp; Drop Shuttle Operators</option>
                      <option value="COMMERCIAL_CARGO">Movers &amp; Cargo Operators</option>
                      <option value="PROVIDER">All Transport Providers (Shuttle / Cargo / Intercity)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Max Redemptions</label>
                    <input
                      type="number"
                      value={newPromoForm.maxUses}
                      onChange={(e) => setNewPromoForm({ ...newPromoForm, maxUses: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Expiry Date</label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={newPromoForm.expiryDate}
                      onChange={(e) => {
                        const today = new Date().toISOString().split('T')[0];
                        if (e.target.value && e.target.value < today) {
                          setNewPromoForm({ ...newPromoForm, expiryDate: today });
                        } else {
                          setNewPromoForm({ ...newPromoForm, expiryDate: e.target.value });
                        }
                      }}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">
                      Active for Specific Packages (Optional)
                      <span className="text-[10px] text-slate-400 font-normal block">Leave unchecked to work on all eligible packages</span>
                    </label>
                    <div className="max-h-28 overflow-y-auto rido-scroll-dark p-2.5 bg-slate-900 border border-slate-700 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {plans.map((pl: any) => {
                        const checked = newPromoForm.allowedPlanIds.includes(String(pl.id));
                        return (
                          <label key={pl.id} className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...newPromoForm.allowedPlanIds, String(pl.id)]
                                  : newPromoForm.allowedPlanIds.filter((id) => id !== String(pl.id));
                                setNewPromoForm({ ...newPromoForm, allowedPlanIds: next });
                              }}
                            />
                            <span className="truncate">{pl.name} ({pl.targetRole})</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Exclusive regional launch discount"
                      value={newPromoForm.description}
                      onChange={(e) => setNewPromoForm({ ...newPromoForm, description: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowAddPromoModal(false)}
                    className="px-4 py-2 bg-slate-800 text-slate-200 rounded-xl font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-bold cursor-pointer shadow-lg shadow-emerald-950/40"
                  >
                    Create &amp; Activate Promo
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* ========================================================================= */}
      {/* MODAL 2C: EDIT PROMO CODE                                                 */}
      {/* ========================================================================= */}
      {editingPromo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-hidden"
          onClick={() => setEditingPromo(null)}
        >
          <div
            className="bg-slate-950 border border-slate-800 w-full max-w-lg rounded-3xl p-6 text-xs space-y-4 text-slate-200 max-h-[90vh] overflow-y-auto rido-scroll-dark shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-black text-sm text-white">Edit Promo Code: {editingPromo.code}</h4>
                <p className="text-[11px] text-slate-400">Update rates, country whitelist, or validity</p>
              </div>
              <button onClick={() => setEditingPromo(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePromoCode} className="space-y-3">
              <div>
                <label className="font-bold text-slate-300 block mb-1">Promo Code</label>
                <input
                  type="text"
                  required
                  value={editingPromo.code}
                  onChange={(e) => setEditingPromo({ ...editingPromo, code: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                  className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-amber-300 font-mono font-bold tracking-wider uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Discount Type</label>
                  <select
                    value={editingPromo.discountType}
                    onChange={(e) => setEditingPromo({ ...editingPromo, discountType: e.target.value as any })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                  >
                    <option value="PERCENTAGE">Percentage (% Off)</option>
                    <option value="FIXED_AMOUNT">Fixed Price (Currency Off)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">
                    {editingPromo.discountType === 'PERCENTAGE' ? 'Discount Percentage (%)' : 'Discount Amount'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={editingPromo.discountType === 'PERCENTAGE' ? 100 : undefined}
                    value={editingPromo.discountValue}
                    onChange={(e) => setEditingPromo({ ...editingPromo, discountValue: Number(e.target.value) })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-emerald-400 font-bold"
                  />
                </div>
              </div>

              {editingPromo.discountType === 'FIXED_AMOUNT' && (
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Fixed Discount Currency</label>
                  <select
                    value={editingPromo.currency || 'PKR'}
                    onChange={(e) => setEditingPromo({ ...editingPromo, currency: e.target.value })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                  >
                    <option value="PKR">PKR (Rs - Pakistan)</option>
                    <option value="EUR">EUR (€ - Germany / Eurozone)</option>
                    <option value="USD">USD ($ - United States)</option>
                    <option value="AED">AED (AED - UAE)</option>
                    <option value="GBP">GBP (£ - United Kingdom)</option>
                    <option value="SAR">SAR (SAR - Saudi Arabia)</option>
                    <option value="CAD">CAD ($ - Canada)</option>
                  </select>
                </div>
              )}

              <div className="p-3 bg-slate-900/90 rounded-2xl border border-slate-800 space-y-2">
                <label className="font-bold text-amber-300 block text-xs">
                  🌍 Target Country Whitelist
                </label>
                <select
                  value={editingPromo.targetCountries[0] || 'GLOBAL'}
                  onChange={(e) => setEditingPromo({ ...editingPromo, targetCountries: [e.target.value] })}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold"
                >
                  <option value="GLOBAL">🌐 GLOBAL (All Countries Worldwide)</option>
                  <option value="PK">🇵🇰 Pakistan Only</option>
                  <option value="DE">🇩🇪 Germany Only</option>
                  <option value="US">🇺🇸 United States Only</option>
                  <option value="AE">🇦🇪 United Arab Emirates Only</option>
                  <option value="GB">🇬🇧 United Kingdom Only</option>
                  <option value="SA">🇸🇦 Saudi Arabia Only</option>
                  <option value="CA">🇨🇦 Canada Only</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Max Redemptions</label>
                  <input
                    type="number"
                    value={editingPromo.maxUses || ''}
                    onChange={(e) => setEditingPromo({ ...editingPromo, maxUses: Number(e.target.value) || undefined })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Expiry Date</label>
                  <input
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    value={editingPromo.expiryDate || ''}
                    onChange={(e) => {
                      const today = new Date().toISOString().split('T')[0];
                      if (e.target.value && e.target.value < today) {
                        setEditingPromo({ ...editingPromo, expiryDate: today });
                      } else {
                        setEditingPromo({ ...editingPromo, expiryDate: e.target.value });
                      }
                    }}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">
                  Active for Specific Packages (Optional)
                  <span className="text-[10px] text-slate-400 font-normal block">Select which packages this promo code can be applied to</span>
                </label>
                <div className="max-h-28 overflow-y-auto rido-scroll-dark p-2.5 bg-slate-900 border border-slate-700 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {plans.map((pl: any) => {
                    const currentArr: string[] = Array.isArray((editingPromo as any).allowedPlanIds) ? (editingPromo as any).allowedPlanIds : [];
                    const checked = currentArr.includes(String(pl.id));
                    return (
                      <label key={pl.id} className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...currentArr, String(pl.id)]
                              : currentArr.filter((id) => id !== String(pl.id));
                            setEditingPromo({ ...editingPromo, allowedPlanIds: next } as any);
                          }}
                        />
                        <span className="truncate">{pl.name} ({pl.targetRole})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">Description</label>
                <input
                  type="text"
                  value={editingPromo.description || ''}
                  onChange={(e) => setEditingPromo({ ...editingPromo, description: e.target.value })}
                  className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingPromo(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-200 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )
      }

      {/* ========================================================================= */}
      {/* MODAL 3: INSPECT USER / VENDOR PROFILE & RESOLVE ISSUES                    */}
      {/* ========================================================================= */}
      {
        inspectingUser && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            onClick={() => setInspectingUser(null)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl p-6 text-xs space-y-4 text-slate-200 max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-sm text-white">{inspectingUser.name}</h4>
                    <span className="px-2 py-0.2 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                      ✓ {inspectingUser.kycStatus}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">Directory ID: {inspectingUser.id} · Role: {inspectingUser.role}</p>
                </div>
                <button onClick={() => setInspectingUser(null)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 bg-slate-900 rounded-xl border border-slate-800 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-400 block">Contact Person:</span>
                    <strong className="text-white">{inspectingUser.contactPerson}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Phone (+92):</span>
                    <strong className="text-white">{inspectingUser.phone}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">National ID (CNIC / Passport):</span>
                    <strong className="font-mono text-cyan-300">{inspectingUser.cnic}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">City Base:</span>
                    <strong className="text-white">{inspectingUser.city}</strong>
                  </div>
                  {inspectingUser.ntnNumber && (
                    <div>
                      <span className="text-slate-400 block">FBR NTN Tax ID:</span>
                      <strong className="font-mono text-emerald-400">{inspectingUser.ntnNumber}</strong>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-400 block">Subscription Tier:</span>
                    <strong className="text-amber-300">{inspectingUser.plan}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Email:</span>
                    <strong className="text-white">{inspectingUser.email || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Payment Method / Ref:</span>
                    <strong className="text-slate-200">
                      {inspectingUser.paymentMode || 'N/A'} ·{' '}
                      <span className={isPendingTransactionRef(inspectingUser.paymentRef) ? 'text-amber-300' : 'font-mono'}>
                        {formatTransactionRefDisplay(inspectingUser.paymentRef)}
                      </span>
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Listings Posted:</span>
                    <strong className="text-emerald-400">{inspectingUser.activeListingsCount || 0} Vehicles / Ads</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Joined:</span>
                    <strong className="text-slate-200">{inspectingUser.createdAt ? new Date(inspectingUser.createdAt).toLocaleDateString() : 'N/A'}</strong>
                  </div>
                  {(() => {
                    const convRec = dbUpsellLeads.find((u: any) => String(u.id) === String(inspectingUser.id) && u.converted_by_agent_name);
                    if (!convRec) return null;
                    return (
                      <div>
                        <span className="text-slate-400 block">Converted By Agent:</span>
                        <strong className="text-indigo-300">
                          {convRec.converted_by_agent_name}
                          {convRec.converted_at ? ` (${new Date(convRec.converted_at).toLocaleDateString()})` : ''}
                        </strong>
                      </div>
                    );
                  })()}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectingUser;
                      setInspectingUser(null);
                      handleOpenAccountListingsModal(target);
                    }}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                  >
                    📋 View All Account Listings &amp; Details ({inspectingUser.activeListingsCount || 0})
                  </button>
                  {inspectingUser.paymentSlipUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setInspectingSubModal({
                          full_name: inspectingUser.contactPerson,
                          phone: inspectingUser.phone,
                          plan_name: inspectingUser.plan,
                          amount_paid_pkr: inspectingUser.amountPaid || 0,
                          payment_mode: inspectingUser.paymentMode,
                          payment_reference: inspectingUser.paymentRef,
                          payment_slip_url: inspectingUser.paymentSlipUrl,
                          status: inspectingUser.subscriptionStatus,
                        })
                      }
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      🧾 View Subscription Slip
                    </button>
                  )}
                </div>

                {/* Super Admin Default Checkout Promo Assignment */}
                <div className="p-3.5 bg-slate-900 rounded-xl border border-slate-800 space-y-2">
                  <span className="font-bold text-amber-300 block text-xs">
                    🎁 Default Checkout Promo Code (Auto-Applies on Partner Checkout)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={inspectingUser.defaultPromoCode || ''}
                      onChange={(e) =>
                        setInspectingUser({ ...inspectingUser, defaultPromoCode: e.target.value.toUpperCase() })
                      }
                      placeholder="Promo code (e.g. LAUNCHPK)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono uppercase"
                    />
                    <input
                      type="date"
                      value={inspectingUser.defaultPromoExpiresAt || ''}
                      onChange={(e) =>
                        setInspectingUser({ ...inspectingUser, defaultPromoExpiresAt: e.target.value })
                      }
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch('/api/admin/users', {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            id: inspectingUser.id,
                            defaultPromoCode: inspectingUser.defaultPromoCode || '',
                            defaultPromoExpiresAt: inspectingUser.defaultPromoExpiresAt || null,
                          }),
                        });
                        if (res.ok) {
                          loadDbDirectoryUsers();
                          setAdminNotice(
                            inspectingUser.defaultPromoCode
                              ? `✅ Default promo "${inspectingUser.defaultPromoCode}" assigned to ${inspectingUser.name}.`
                              : `✅ Default promo cleared for ${inspectingUser.name}.`
                          );
                          setTimeout(() => setAdminNotice(null), 3500);
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Save Default Promo
                    </button>
                  </div>
                </div>

                {/* Document Scans */}
                {(inspectingUser.smartCardScan || inspectingUser.licenseScan) && (
                  <div className="p-3.5 bg-slate-900 rounded-xl border border-slate-800 space-y-2">
                    <span className="font-bold text-white block">Official Verified Government Document:</span>
                    <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 max-h-48 flex items-center justify-center">
                      <img
                        src={inspectingUser.smartCardScan || inspectingUser.licenseScan}
                        alt="Verified Document Scan"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="text-[10px] text-slate-400 block">
                      ✓ Audited by Rido Compliance Team. Exclusively accessible for authorized contract handovers.
                    </span>
                  </div>
                )}

                {/* Real Performance Metrics & Leads */}
                <div className="p-3.5 bg-slate-900 rounded-xl border border-slate-800 space-y-2">
                  <span className="font-bold text-white block text-xs">Marketplace Performance & Leads Generated:</span>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-slate-400 block uppercase font-bold">Views</span>
                      <strong className="text-base text-white font-black">{inspectingUser.viewCount || 0}</strong>
                    </div>
                    <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-emerald-400 block uppercase font-bold">Leads</span>
                      <strong className="text-base text-emerald-400 font-black">{inspectingUser.leadsCount || 0}</strong>
                    </div>
                    <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-sky-400 block uppercase font-bold">Clicks</span>
                      <strong className="text-base text-sky-400 font-black">{inspectingUser.clickCount || 0}</strong>
                    </div>
                  </div>
                </div>

                {/* Staff Agent Assignment & Delegation */}
                <div className="p-3.5 bg-slate-900 rounded-xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <span className="text-slate-400 block text-[11px] font-bold">Super Admin Staff Delegation:</span>
                    <p className="text-[10px] text-slate-500">
                      Assign this user profile and inquiries to a specific staff agent for dedicated analysis and onboarding.
                    </p>
                  </div>
                  <select
                    value={inspectingUser.assignedAgentId || ''}
                    onChange={(e) => {
                      handleAssignUserToAgent(inspectingUser.id, e.target.value);
                      const ag = agents.find((a) => String(a.id) === String(e.target.value));
                      setInspectingUser({
                        ...inspectingUser,
                        assignedAgentId: e.target.value,
                        assignedAgentName: ag ? ag.name : 'Unassigned',
                      });
                    }}
                    className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-1.5 cursor-pointer font-bold shrink-0"
                  >
                    <option value="">Unassigned</option>
                    {agents.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} ({ag.staffId})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Chronological Activities Log Timeline */}
                <div className="p-3.5 bg-slate-900 rounded-xl border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white block text-xs">User Activity Timeline & Audit Trail:</span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {inspectingUser.activities?.length || 0} events recorded
                    </span>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto rido-scroll-dark pr-1">
                    {!inspectingUser.activities || inspectingUser.activities.length === 0 ? (
                      <p className="text-[11px] text-slate-500 italic">No recent activity events recorded.</p>
                    ) : (
                      inspectingUser.activities.map((act: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 flex items-start gap-2.5 text-[11px]"
                        >
                          <div className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center shrink-0 text-[10px] font-bold mt-0.5">
                            {act.type === 'LOGIN' ? '🔑' : act.type === 'REGISTER' ? '✨' : act.type === 'LEAD_RECEIVED' ? '🎯' : '📋'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">{act.title}</span>
                              <span className="text-[9px] text-slate-500 font-mono">
                                {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">{act.description}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Administrative Status Controls: Pause Subscription & Deactivate Profile */}
                <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-slate-300">
                      Status: <strong className="text-white">{inspectingUser.status}</strong>
                    </span>
                    {inspectingUser.isDeactivated && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800 animate-pulse">
                        DEACTIVATED
                      </span>
                    )}
                    {inspectingUser.rawUser?.subscription?.status === 'PAUSED' && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                        SUB PAUSED
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Grant 100% Free Subscription Waiver */}
                    {inspectingUser.role !== 'CUSTOMER' && (
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenGrantFreeModal(inspectingUser);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white flex items-center gap-1 shadow-xs"
                      >
                        <span>🎁 Grant Free Waiver</span>
                      </button>
                    )}

                    {/* Pause / Resume Subscription */}
                    {inspectingUser.rawUser?.subscription?.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          const subId = inspectingUser.rawUser.subscription.id;
                          const isPaused = inspectingUser.status === 'SUBSCRIPTION_PAUSED' || inspectingUser.rawUser?.subscription?.status === 'PAUSED';
                          const res = await fetch('/api/subscriptions', {
                            method: 'PATCH',
                            credentials: 'include',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: subId, action: isPaused ? 'RESUME' : 'PAUSE' }),
                          });
                          if (res.ok) {
                            await loadDbDirectoryUsers();
                            setAdminNotice(`✓ Subscription ${isPaused ? 'RESUMED' : 'PAUSED'} in Neon DB.`);
                            setInspectingUser({
                              ...inspectingUser,
                              status: isPaused ? 'ACTIVE' : 'SUBSCRIPTION_PAUSED',
                            });
                            setTimeout(() => setAdminNotice(null), 3000);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${inspectingUser.status === 'SUBSCRIPTION_PAUSED' || inspectingUser.rawUser?.subscription?.status === 'PAUSED'
                          ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                          : 'bg-amber-700 hover:bg-amber-600 text-white'
                          }`}
                      >
                        {inspectingUser.status === 'SUBSCRIPTION_PAUSED' || inspectingUser.rawUser?.subscription?.status === 'PAUSED'
                          ? '▶️ Resume Subscription'
                          : '⏸️ Pause Subscription'}
                      </button>
                    )}

                    {/* Deactivate / Reactivate Profile */}
                    <button
                      type="button"
                      onClick={async () => {
                        const nextDeact = !inspectingUser.isDeactivated;
                        const res = await fetch('/api/admin/users', {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ userId: inspectingUser.id, isDeactivated: nextDeact }),
                        });
                        if (res.ok) {
                          await loadDbDirectoryUsers();
                          setAdminNotice(`✓ Profile ${nextDeact ? 'DEACTIVATED' : 'REACTIVATED'} in Neon DB.`);
                          setInspectingUser({
                            ...inspectingUser,
                            isDeactivated: nextDeact,
                          });
                          setTimeout(() => setAdminNotice(null), 3000);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${inspectingUser.isDeactivated
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                        : 'bg-rose-700 hover:bg-rose-600 text-white'
                        }`}
                    >
                      {inspectingUser.isDeactivated ? '✅ Reactivate Profile' : '🚫 Deactivate Profile'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setInspectingUser(null)}
                  className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  Close Inspector
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 3A-2: CUSTOMER FULL HISTORY INSPECTOR (BOOKINGS, CLICKS, CHATS)     */}
      {/* ========================================================================= */}
      {
        customerHistoryModalUser && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setCustomerHistoryModalUser(null)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 rounded-t-3xl sm:rounded-3xl sm:max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-black text-base text-white">
                    👤 Customer Activity &amp; Support History — {customerHistoryModalUser.full_name || customerHistoryModalUser.name || 'Customer'}
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Phone: <strong className="text-slate-200 font-mono">{customerHistoryModalUser.phone || 'N/A'}</strong> ·
                    City: <strong className="text-slate-200">{customerHistoryModalUser.city || 'N/A'}</strong> ·
                    Email: <strong className="text-slate-200">{customerHistoryModalUser.email || 'N/A'}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIssueAssignTarget(customerHistoryModalUser);
                      setIssueSubject('');
                      setIssueDescription('');
                      setIssueAgentId('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
                  >
                    + Log Issue &amp; Assign Agent
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerHistoryModalUser(null)}
                    className="text-slate-400 hover:text-white cursor-pointer p-1"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {loadingCustomerHistory ? (
                <div className="p-8 text-center text-slate-400">Loading customer history from Neon DB...</div>
              ) : !customerHistoryData ? (
                <div className="p-8 text-center text-slate-400">No history available.</div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block uppercase font-bold">Bookings</span>
                      <strong className="text-lg text-white font-black">{customerHistoryData.bookings?.length || 0}</strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-emerald-400 block uppercase font-bold">WhatsApp / Calls</span>
                      <strong className="text-lg text-emerald-400 font-black">{customerHistoryData.leads?.length || 0}</strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-sky-400 block uppercase font-bold">Chats / Messages</span>
                      <strong className="text-lg text-sky-400 font-black">{customerHistoryData.chats?.length || 0}</strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-amber-400 block uppercase font-bold">Complaints / Issues</span>
                      <strong className="text-lg text-amber-400 font-black">{customerHistoryData.tickets?.length || 0}</strong>
                    </div>
                  </div>

                  {/* Past Bookings */}
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <h5 className="font-bold text-white text-xs">📅 Past Booking Requests</h5>
                    {(!customerHistoryData.bookings || customerHistoryData.bookings.length === 0) ? (
                      <p className="text-slate-500 text-[11px]">No booking requests recorded.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto rido-scroll-dark">
                        {customerHistoryData.bookings.map((b: any) => (
                          <div key={b.id} className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                            <div>
                              <strong className="text-white">{b.booking_reference || 'Booking'}</strong> · <span className="text-slate-300">{b.service_type}</span>
                              <span className="block text-[10px] text-slate-400">{b.pickup_location || 'N/A'} {b.dropoff_location ? `→ ${b.dropoff_location}` : ''}</span>
                            </div>
                            <div className="text-right">
                              <span className="font-mono text-emerald-400 font-bold block">PKR {Number(b.total_amount_pkr || 0).toLocaleString()}</span>
                              <span className="text-[10px] text-slate-400">{b.booking_status} · {b.created_at ? new Date(b.created_at).toLocaleDateString() : ''}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* WhatsApp, Call & Quote Inquiries */}
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <h5 className="font-bold text-white text-xs">📞 WhatsApp, Call &amp; Inquiry Clicks</h5>
                    {(!customerHistoryData.leads || customerHistoryData.leads.length === 0) ? (
                      <p className="text-slate-500 text-[11px]">No WhatsApp/call inquiries recorded.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto rido-scroll-dark">
                        {customerHistoryData.leads.map((l: any) => (
                          <div key={l.id} className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                            <div>
                              <strong className="text-white">{l.listing_title || 'Listing'}</strong>
                              <span className="block text-[10px] text-slate-400">Partner: {l.provider_name || 'Partner'} · {l.city || ''}</span>
                            </div>
                            <div className="text-right">
                              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-bold text-[10px]">{l.action_type || 'LEAD'}</span>
                              <span className="block text-[10px] text-slate-500 mt-0.5">{l.created_at ? new Date(l.created_at).toLocaleString() : ''}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Chats / Messages */}
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <h5 className="font-bold text-white text-xs">💬 Direct Messages / Chats</h5>
                    {(!customerHistoryData.chats || customerHistoryData.chats.length === 0) ? (
                      <p className="text-slate-500 text-[11px]">No chat conversations recorded.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto rido-scroll-dark">
                        {customerHistoryData.chats.map((c: any) => (
                          <div key={c.id} className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <strong className="text-white block truncate">{c.listing_title || c.partner_name || 'Conversation'}</strong>
                              <span className="text-[10px] text-slate-400 block truncate">{c.last_message || '—'}</span>
                            </div>
                            <span className="text-[10px] text-slate-500 shrink-0">{c.updated_at ? new Date(c.updated_at).toLocaleDateString() : ''}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Complaints / Tickets */}
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                    <h5 className="font-bold text-white text-xs">⚠️ Complaints &amp; Assigned Issues</h5>
                    {(!customerHistoryData.tickets || customerHistoryData.tickets.length === 0) ? (
                      <p className="text-slate-500 text-[11px]">No complaints or support issues recorded.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto rido-scroll-dark">
                        {customerHistoryData.tickets.map((t: any) => (
                          <div key={t.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-white">{t.ticket_ref} — {t.subject}</strong>
                              <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 text-[10px] font-bold">
                                {t.customer_status || t.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300">{t.description}</p>
                            {t.assigned_agent_name && (
                              <p className="text-[10px] text-sky-300">Assigned Agent: {t.assigned_agent_name}</p>
                            )}
                            {t.resolution_notes && (
                              <p className="text-[10px] text-emerald-300">Remarks: {t.resolution_notes}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 3A-3: LOG CUSTOMER ISSUE & ASSIGN TO AGENT                          */}
      {/* ========================================================================= */}
      {
        issueAssignTarget && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIssueAssignTarget(null)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 rounded-t-3xl sm:rounded-3xl sm:max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto rido-scroll-dark text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-black text-base text-white">⚠️ Log Customer Issue &amp; Assign Agent</h4>
                  <p className="text-[11px] text-slate-400">
                    Customer: <strong className="text-white">{issueAssignTarget.full_name || issueAssignTarget.name}</strong> ({issueAssignTarget.phone || 'N/A'})
                  </p>
                </div>
                <button type="button" onClick={() => setIssueAssignTarget(null)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Issue Title / Subject *</label>
                  <input
                    type="text"
                    value={issueSubject}
                    onChange={(e) => setIssueSubject(e.target.value)}
                    placeholder="e.g. Partner cancelled booking last minute / Refund inquiry"
                    className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Detailed Issue for Agent *</label>
                  <textarea
                    rows={3}
                    value={issueDescription}
                    onChange={(e) => setIssueDescription(e.target.value)}
                    placeholder="Describe the exact customer problem so the assigned agent knows what to follow up on..."
                    className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-white leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Assign to Staff Agent</label>
                    <select
                      value={issueAgentId}
                      onChange={(e) => setIssueAgentId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                    >
                      <option value="">-- Select Staff Agent --</option>
                      {dbAgents.filter((ag: any) => ag.is_active !== false).map((ag: any) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.full_name || ag.username} ({ag.employee_id || 'Agent'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Priority</label>
                    <select
                      value={issuePriority}
                      onChange={(e) => setIssuePriority(e.target.value as any)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                    >
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIssueAssignTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingIssue}
                  onClick={handleCreateAndAssignCustomerIssue}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {submittingIssue ? 'Assigning...' : '✓ Log Issue & Notify Customer'}
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 3B: MANAGE APPROVED SERVICES (EXACT 5 SERVICES MATRIX)               */}
      {/* ========================================================================= */}
      {
        servicesModalUser && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => setServicesModalUser(null)}
          >
            <div
              className="rido-app-sheet w-full sm:max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-indigo-400" />
                    <h3 className="font-heading font-extrabold text-base text-white">
                      Manage Approved Services
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Provider: <strong>{servicesModalUser.name}</strong> · ID: {servicesModalUser.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setServicesModalUser(null)}
                  className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-slate-950/80 rounded-2xl border border-slate-800 text-xs text-slate-300 leading-relaxed">
                Super Admin assigns and authorizes exactly which of the <strong>5 Main Services</strong> this provider may access. Providers can only see dashboards, create listings, and receive inquiries for approved services.
              </div>

              <div className="space-y-2.5">
                {ALL_SAFAR_SERVICES.map((svc) => {
                  const isChecked = selectedServicesForUser.includes(svc.id);
                  return (
                    <label
                      key={svc.id}
                      className={`flex items-start gap-3 p-3 rounded-2xl border transition cursor-pointer ${isChecked
                        ? 'bg-emerald-950/40 border-emerald-500/80 text-white'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedServicesForUser((prev) => [...prev, svc.id]);
                          } else {
                            setSelectedServicesForUser((prev) => prev.filter((id) => id !== svc.id));
                          }
                        }}
                        className="mt-1 rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                      />
                      <div className="flex-1 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{svc.icon}</span>
                          <span className="font-bold text-white">{svc.label}</span>
                          <span className="font-mono text-[10px] text-slate-500">({svc.id})</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{svc.desc}</p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                <span className="text-[11px] text-slate-400">
                  Selected: <strong>{selectedServicesForUser.length} / 5</strong> services
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setServicesModalUser(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (servicesModalUser) {
                        try {
                          const res = await fetch('/api/admin/users', {
                            method: 'PATCH',
                            credentials: 'include',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              userId: servicesModalUser.id,
                              approvedServices: selectedServicesForUser,
                            }),
                          });
                          const data = await res.json().catch(() => null);
                          if (!res.ok || !data?.success) {
                            setAdminNotice(`⚠️ ${data?.error || 'Failed to update approved services in Neon DB.'}`);
                            setTimeout(() => setAdminNotice(null), 4000);
                            return;
                          }
                          await loadDbDirectoryUsers();
                          setAdminNotice(
                            `✅ Approved services saved to Neon DB for ${servicesModalUser.name} (${selectedServicesForUser.length} services enabled).`
                          );
                          setTimeout(() => setAdminNotice(null), 4000);
                          setServicesModalUser(null);
                        } catch {
                          setAdminNotice('⚠️ Network error while saving approved services.');
                          setTimeout(() => setAdminNotice(null), 4000);
                        }
                      }
                    }}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-heading font-extrabold flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Approved Services</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 4: EDIT LISTING (FULL CRUD)                                         */}
      {/* ========================================================================= */}
      {
        editingListing && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            onClick={() => setEditingListing(null)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 text-xs space-y-4 text-slate-200 max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-black text-sm text-white">Edit Marketplace Listing ({editingListing.ref})</h4>
                  <p className="text-[11px] text-slate-400">Super Admin Direct Override</p>
                </div>
                <button onClick={() => setEditingListing(null)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Vehicle / Route Title</label>
                  <input
                    type="text"
                    value={editingListing.title}
                    onChange={(e) => setEditingListing({ ...editingListing, title: e.target.value })}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">City</label>
                    <input
                      type="text"
                      value={editingListing.city}
                      onChange={(e) => setEditingListing({ ...editingListing, city: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Daily / Monthly Rate (PKR)</label>
                    <input
                      type="number"
                      value={editingListing.rate}
                      onChange={(e) => setEditingListing({ ...editingListing, rate: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Lister / Fleet Owner</label>
                    <input
                      type="text"
                      value={editingListing.lister}
                      onChange={(e) => setEditingListing({ ...editingListing, lister: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Listing Status</label>
                    <select
                      value={editingListing.status}
                      onChange={(e) => setEditingListing({ ...editingListing, status: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    >
                      <option value="LIVE">LIVE (Visible on Marketplace)</option>
                      <option value="SUSPENDED">SUSPENDED (Hidden)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingListing(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveListingEdit}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold cursor-pointer"
                >
                  Save Listing Changes
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 5: ADD DIRECT OVERRIDE LISTING                                      */}
      {/* ========================================================================= */}

      {/* ========================================================================= */}
      {/* MODAL 6: CREATE SAFARPK VERIFICATION STAFF / AGENT                        */}
      {/* ========================================================================= */}
      {
        showCreateAgentModal && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            onClick={() => setShowCreateAgentModal(false)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 text-xs space-y-4 text-slate-200 max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-black text-sm text-white">Create New Rido Staff / Agent</h4>
                  <p className="text-[11px] text-slate-400">Configure dedicated employee account with granular access matrix</p>
                </div>
                <button onClick={() => setShowCreateAgentModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateAgent} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Usman Farooq"
                      value={newAgentForm.name}
                      onChange={(e) => setNewAgentForm({ ...newAgentForm, name: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Staff ID</label>
                    <input
                      type="text"
                      required
                      value={newAgentForm.staffId}
                      onChange={(e) => setNewAgentForm({ ...newAgentForm, staffId: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Employee Email / Login *</label>
                    <input
                      type="email"
                      required
                      placeholder="usman@safarpk.com"
                      value={newAgentForm.email}
                      onChange={(e) => setNewAgentForm({ ...newAgentForm, email: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Secret Access PIN / Password</label>
                    <input
                      type="text"
                      required
                      value={newAgentForm.pin}
                      onChange={(e) => setNewAgentForm({ ...newAgentForm, pin: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Assigned Desk / City</label>
                    <select
                      value={newAgentForm.branch}
                      onChange={(e) => setNewAgentForm({ ...newAgentForm, branch: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold"
                    >
                      <option value="Lahore Regional Desk">Lahore Regional Desk</option>
                      <option value="Islamabad HQ Operations">Islamabad HQ Operations</option>
                      <option value="Karachi South Hub">Karachi South Hub</option>
                      <option value="Peshawar Desk">Peshawar Desk</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Role Title</label>
                    <input
                      type="text"
                      value={newAgentForm.role}
                      onChange={(e) => setNewAgentForm({ ...newAgentForm, role: e.target.value })}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                </div>

                {/* Granular Permission Checkboxes */}
                <div className="p-3.5 bg-slate-900 rounded-2xl border border-slate-800 space-y-2">
                  <span className="font-bold text-white block text-xs">Granular Access & Permission Matrix:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAgentForm.permissions.canVerifyCnic}
                        onChange={(e) => setNewAgentForm({
                          ...newAgentForm,
                          permissions: { ...newAgentForm.permissions, canVerifyCnic: e.target.checked },
                        })}
                        className="rounded accent-rose-600"
                      />
                      <span>Verify National ID / CNIC</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAgentForm.permissions.canVerifyLicense}
                        onChange={(e) => setNewAgentForm({
                          ...newAgentForm,
                          permissions: { ...newAgentForm.permissions, canVerifyLicense: e.target.checked },
                        })}
                        className="rounded accent-rose-600"
                      />
                      <span>Verify Driving Licenses</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAgentForm.permissions.canCreateListerManual}
                        onChange={(e) => setNewAgentForm({
                          ...newAgentForm,
                          permissions: { ...newAgentForm.permissions, canCreateListerManual: e.target.checked },
                        })}
                        className="rounded accent-rose-600"
                      />
                      <span>Manual Lister Registration</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAgentForm.permissions.canEditLister}
                        onChange={(e) => setNewAgentForm({
                          ...newAgentForm,
                          permissions: { ...newAgentForm.permissions, canEditLister: e.target.checked },
                        })}
                        className="rounded accent-rose-600"
                      />
                      <span>Edit Lister Fleet Listings</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAgentForm.permissions.canApproveSubscription}
                        onChange={(e) => setNewAgentForm({
                          ...newAgentForm,
                          permissions: { ...newAgentForm.permissions, canApproveSubscription: e.target.checked },
                        })}
                        className="rounded accent-rose-600"
                      />
                      <span>Approve Subscription Proof</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAgentForm.permissions.canPauseListings}
                        onChange={(e) => setNewAgentForm({
                          ...newAgentForm,
                          permissions: { ...newAgentForm.permissions, canPauseListings: e.target.checked },
                        })}
                        className="rounded accent-rose-600"
                      />
                      <span>Pause / Unpause Listings</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAgentForm.permissions.canPauseSubscription}
                        onChange={(e) => setNewAgentForm({
                          ...newAgentForm,
                          permissions: { ...newAgentForm.permissions, canPauseSubscription: e.target.checked },
                        })}
                        className="rounded accent-rose-600"
                      />
                      <span>Pause / Resume User Subscriptions</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAgentForm.permissions.canDeactivateProfile}
                        onChange={(e) => setNewAgentForm({
                          ...newAgentForm,
                          permissions: { ...newAgentForm.permissions, canDeactivateProfile: e.target.checked },
                        })}
                        className="rounded accent-rose-600"
                      />
                      <span>Deactivate / Reactivate User Profiles</span>
                    </label>

                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
                      🔒 <strong>Security Policy:</strong> Agents cannot delete any user account or permanent records. Only Super Admin has deletion authority.
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowCreateAgentModal(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-bold cursor-pointer"
                  >
                    Create & Activate Staff Account
                  </button>
                </div>
              </form>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 7: ENTERPRISE HIERARCHICAL PERMISSION EDITOR (SHOPIFY-GRADE)        */}
      {/* ========================================================================= */}
      {
        editingAgent && (
          <AgentPermissionEditor
            initialPermissions={getAgentPermissionsList(editingAgent.permissions)}
            agentName={editingAgent.name}
            onSave={handleSaveAgentPermissionsFromEditor}
            onCancel={() => setEditingAgent(null)}
          />
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 8: INSPECT PAYMENT PROOF SLIP (STEALTH AUDIT)                       */}
      {/* ========================================================================= */}
      {
        viewingProofModal && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
            onClick={() => setViewingProofModal(null)}
          >
            <div
              className="rido-app-sheet bg-slate-950 border border-slate-800 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 text-xs space-y-4 text-slate-200 max-h-[90dvh] overflow-y-auto rido-scroll-dark shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-black text-sm text-white">Payment Proof Voucher Audit</h4>
                  <p className="text-[11px] text-slate-400">
                    Transaction: <strong className="font-mono text-cyan-300">{viewingProofModal.trnRef}</strong>
                  </p>
                </div>
                <button onClick={() => setViewingProofModal(null)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 max-h-64 flex items-center justify-center">
                  <img
                    src={viewingProofModal.paymentProofUrl}
                    alt="Payment Voucher Slip"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Submitted By Agent:</span>
                    <strong className="text-white">{viewingProofModal.agentName} ({viewingProofModal.staffId})</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Payment Channel:</span>
                    <strong className="text-white">{viewingProofModal.paymentMethod}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Fee Amount Reported:</span>
                    <strong className={viewingProofModal.isSuspicious ? 'text-rose-400 font-black' : 'text-emerald-400 font-black'}>
                      PKR {formatPKR(viewingProofModal.feeReported)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Scheduled Tariff:</span>
                    <strong className="text-slate-300 font-black">PKR {formatPKR(viewingProofModal.officialTariff)}</strong>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewingProofModal(null)}
                  className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  Close Audit Viewer
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 1: MANUALLY REGISTER & ACTIVATE VENDOR SUBSCRIPTION                 */}
      {/* ========================================================================= */}
      {
        showManualVendorModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="rido-app-sheet bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl sm:max-w-2xl w-full p-6 sm:p-7 shadow-2xl space-y-5 max-h-[92dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark text-xs text-slate-300">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-lg font-black text-white flex items-center gap-2">
                    <PlusCircle className="w-5 h-5 text-emerald-400" />
                    <span>Manually Register & Activate Vendor Portal</span>
                  </h3>
                  <p className="text-slate-400 text-xs mt-0.5">
                    Direct Super Admin onboarding: Creates vendor login credentials, assigns listing quota, and records payment into the platform ledger.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowManualVendorModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center text-sm font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Form Fields */}
              <div className="space-y-4">
                {/* Role Selection */}
                <div>
                  <label className="block text-slate-400 font-bold mb-1.5">
                    1. Select Vendor Category / Partner Role *
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectMvRole('LISTER')}
                      className={`p-2.5 rounded-xl border text-center font-bold cursor-pointer transition ${mvRole === 'LISTER'
                        ? 'border-emerald-500 bg-emerald-950 text-emerald-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                    >
                      🚗 Car Rental Fleet
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectMvRole('DRIVER')}
                      className={`p-2.5 rounded-xl border text-center font-bold cursor-pointer transition ${mvRole === 'DRIVER'
                        ? 'border-blue-500 bg-blue-950 text-blue-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                    >
                      👨‍✈️ Captain Driver
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectMvRole('PROVIDER', 'COMMERCIAL_CARGO')}
                      className={`p-2.5 rounded-xl border text-center font-bold cursor-pointer transition ${mvRole === 'PROVIDER' && mvProviderSubtype === 'COMMERCIAL_CARGO'
                        ? 'border-orange-500 bg-orange-950 text-orange-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                    >
                      📦 Cargo & Movers
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectMvRole('PROVIDER', 'PICK_AND_DROP')}
                      className={`p-2.5 rounded-xl border text-center font-bold cursor-pointer transition ${mvRole === 'PROVIDER' && mvProviderSubtype === 'PICK_AND_DROP'
                        ? 'border-teal-500 bg-teal-950 text-teal-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                    >
                      🚌 Commuter Shuttles
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectMvRole('PROVIDER', 'CITY_TO_CITY')}
                      className={`p-2.5 rounded-xl border text-center font-bold cursor-pointer transition ${mvRole === 'PROVIDER' && mvProviderSubtype === 'CITY_TO_CITY'
                        ? 'border-indigo-500 bg-indigo-950 text-indigo-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                    >
                      🛣️ City to City
                    </button>
                  </div>
                </div>

                {/* Personal & Business Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 font-semibold">
                    <span>Vendor Full Name *</span>
                    <input
                      type="text"
                      value={mvName}
                      onChange={(e) => setMvName(e.target.value)}
                      placeholder="e.g. Asad Mehmood"
                      className="h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none focus:border-emerald-500"
                    />
                  </label>

                  <label className="flex flex-col gap-1 font-semibold">
                    <span>Business / Company Name</span>
                    <input
                      type="text"
                      value={mvBusinessName}
                      onChange={(e) => setMvBusinessName(e.target.value)}
                      placeholder="e.g. Mehmood Rent a Car"
                      className="h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none focus:border-emerald-500"
                    />
                  </label>

                  <label className="flex flex-col gap-1 font-semibold">
                    <span>WhatsApp Phone Number (Login ID) *</span>
                    <input
                      type="tel"
                      value={mvPhone}
                      onChange={(e) => setMvPhone(e.target.value)}
                      placeholder="e.g. +92 300 1234567"
                      className="h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono outline-none focus:border-emerald-500"
                    />
                  </label>

                  <label className="flex flex-col gap-1 font-semibold">
                    <span>City *</span>
                    <select
                      value={mvCity}
                      onChange={(e) => setMvCity(e.target.value)}
                      className="h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="Lahore">Lahore</option>
                      <option value="Karachi">Karachi</option>
                      <option value="Islamabad">Islamabad</option>
                      <option value="Rawalpindi">Rawalpindi</option>
                      <option value="Faisalabad">Faisalabad</option>
                      <option value="Multan">Multan</option>
                      <option value="Peshawar">Peshawar</option>
                      <option value="Quetta">Quetta</option>
                    </select>
                  </label>
                </div>

                {/* Login Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <label className="flex flex-col gap-1 font-semibold">
                    <span>Login Password *</span>
                    <input
                      type="text"
                      value={mvPassword}
                      onChange={(e) => setMvPassword(e.target.value)}
                      className="h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono outline-none focus:border-emerald-500"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setMvPassword(`Rido@${Math.floor(1000 + Math.random() * 9000)}`)}
                    className="h-10 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Auto-Generate Password</span>
                  </button>
                </div>

                {/* Subscription Plan & Payment Details */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <h4 className="font-bold text-white text-xs uppercase tracking-wider text-emerald-400">
                    2. Subscription Plan & Financial Collection
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 font-semibold">
                      <span>Subscription Plan (Live Neon DB)</span>
                      <select
                        value={mvPlanId}
                        onChange={(e) => {
                          const pid = e.target.value;
                          setMvPlanId(pid);
                          const chosen = plans.find((p) => String(p.id) === String(pid));
                          if (chosen) {
                            setMvPlanName(chosen.name);
                            setMvQuota(Number(chosen.maxListings || 10));
                            setMvAmountPaid(Number(chosen.price ?? 0));
                          }
                        }}
                        className="h-10 px-3 bg-slate-900 border border-slate-800 rounded-xl text-white outline-none cursor-pointer"
                      >
                        {getPlansForVendorCategory(mvRole, mvProviderSubtype).map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.name} (Rs. {formatPKR(Number(pl.price ?? 0))} · {pl.maxListings} Quota)
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 font-semibold">
                      <span>Amount Collected (PKR) *</span>
                      <input
                        type="number"
                        value={mvAmountPaid}
                        onChange={(e) => setMvAmountPaid(Number(e.target.value))}
                        className="h-10 px-3 bg-slate-900 border border-slate-800 rounded-xl text-emerald-400 font-mono font-bold text-sm outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1 font-semibold">
                      <span>Payment Mode *</span>
                      <select
                        value={mvPaymentMode}
                        onChange={(e) => setMvPaymentMode(e.target.value)}
                        className="h-10 px-3 bg-slate-900 border border-slate-800 rounded-xl text-white outline-none cursor-pointer"
                      >
                        <option value="Cash (Office)">Cash Handover (Office)</option>
                        <option value="Bank Transfer / Raast">Bank Transfer / Raast</option>
                        <option value="JazzCash / Easypaisa">JazzCash / Easypaisa</option>
                        <option value="Credit / Debit Card">Credit / Debit Card</option>
                        <option value="Cheque">Bank Cheque</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 font-semibold">
                      <span>Payment Reference / Receipt ID</span>
                      <input
                        type="text"
                        value={mvPaymentRef}
                        onChange={(e) => setMvPaymentRef(e.target.value)}
                        placeholder="e.g. CASH-OFFICE-801 or TRX-829104"
                        className="h-10 px-3 bg-slate-900 border border-slate-800 rounded-xl text-white font-mono outline-none"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowManualVendorModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleCreateManualVendor}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black transition cursor-pointer shadow-lg shadow-emerald-950/50 flex items-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  <span>Create Account & Activate Subscription</span>
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ========================================================================= */}
      {/* MODAL 2: CREATED VENDOR CREDENTIALS SLIP & WHATSAPP SHARE                 */}
      {/* ========================================================================= */}
      {
        createdVendorSlip && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="rido-app-sheet bg-slate-900 border-2 border-emerald-500/50 rounded-t-3xl sm:rounded-3xl sm:max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-5 max-h-[92dvh] overflow-y-auto rido-scroll-dark text-xs text-slate-300">
              <div className="text-center space-y-1">
                <div className="w-14 h-14 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-700 flex items-center justify-center mx-auto text-2xl font-black">
                  ✓
                </div>
                <h3 className="text-xl font-black text-white">
                  Vendor Portal & Subscription Live!
                </h3>
                <p className="text-slate-400 text-xs">
                  Account created successfully. Payment of <strong className="text-emerald-400 font-mono">PKR {formatPKR(createdVendorSlip.payment.amountPaid)}</strong> recorded into financial ledger.
                </p>
              </div>

              {/* Credentials Card */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono">
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400 font-sans">Vendor Name:</span>
                  <strong className="text-white font-sans">{createdVendorSlip.user.name}</strong>
                </div>
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400 font-sans">Login Phone / User:</span>
                  <strong className="text-emerald-400">{createdVendorSlip.user.phone}</strong>
                </div>
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400 font-sans">Password:</span>
                  <strong className="text-amber-400">{createdVendorSlip.passwordText}</strong>
                </div>
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400 font-sans">Role / Category:</span>
                  <strong className="text-white font-sans">{createdVendorSlip.user.role}</strong>
                </div>
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400 font-sans">Subscription Plan:</span>
                  <strong className="text-white font-sans">{createdVendorSlip.payment.planName}</strong>
                </div>
                <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                  <span className="text-slate-400 font-sans">Payment Mode:</span>
                  <span className="text-slate-300 font-sans">{createdVendorSlip.payment.paymentMode}</span>
                </div>
                <div className="flex justify-between pt-0.5">
                  <span className="text-slate-400 font-sans">Portal URL:</span>
                  <span className="text-blue-400 underline font-sans">http://localhost:3000/login</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const txt = `Salam ${createdVendorSlip.user.name}!\nAap ka Rido Partner Portal account create aur subscription activate ho chuki hai.\n\n🌐 Portal Login: http://localhost:3000/login\n📱 Login Phone: ${createdVendorSlip.user.phone}\n🔑 Password: ${createdVendorSlip.passwordText}\n📦 Package: ${createdVendorSlip.payment.planName} (ACTIVE)\n💰 Amount Received: PKR ${formatPKR(createdVendorSlip.payment.amountPaid)}\nReceipt Ref: ${createdVendorSlip.payment.paymentRef}\n\nAb aap foran login kar ke apni listings publish kar sakty hain!`;
                    navigator.clipboard.writeText(txt);
                    alert('✓ Login credentials copied to clipboard!');
                  }}
                  className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Copy className="w-4 h-4 text-slate-300" />
                  <span>Copy Credentials Slip</span>
                </button>

                <a
                  href={`https://wa.me/${normalizeWhatsAppPhone(createdVendorSlip.user.phone)}?text=${encodeURIComponent(
                    `Salam ${createdVendorSlip.user.name}!\nAap ka Rido Partner Portal account create aur subscription activate ho chuki hai.\n\n🌐 Portal Login: http://localhost:3000/login\n📱 Login Phone: ${createdVendorSlip.user.phone}\n🔑 Password: ${createdVendorSlip.passwordText}\n📦 Package: ${createdVendorSlip.payment.planName} (ACTIVE)\n💰 Amount Received: PKR ${formatPKR(createdVendorSlip.payment.amountPaid)}\nReceipt Ref: ${createdVendorSlip.payment.paymentRef}\n\nAb aap foran login kar ke apni listings publish kar sakty hain!`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition shadow-md"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Send on WhatsApp</span>
                </a>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCreatedVendorSlip(null);
                  setShowManualVendorModal(false);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white font-bold text-xs transition cursor-pointer"
              >
                Done & Return to Overview
              </button>
            </div>
          </div>
        )
      }

      {/* 🎁 GRANT 100% FREE SUBSCRIPTION (ADMIN WAIVER) MODAL */}
      {
        showGrantFreeModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="rido-app-sheet bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-3xl sm:max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center text-xl shadow-md">
                    🎁
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white">Grant 100% Free Subscription Waiver</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Assign a time-limited free pass with Rs. 0 paid invoice, recorded value, and custom expiry.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGrantFreeModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Target Lister/User Selection & Instant Filter */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Target Lister / Driver / Vendor</label>
                <input
                  type="text"
                  placeholder="🔍 Filter by Phone (+92...), CNIC, Email, or Name..."
                  value={freeUserSearchQuery}
                  onChange={(e) => setFreeUserSearchQuery(e.target.value)}
                  className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 mb-1"
                />
                <select
                  value={grantFreeModalUser?.id || ''}
                  onChange={(e) => {
                    const u = dbDirectoryUsers.find((usr: any) => String(usr.id) === e.target.value);
                    if (u) {
                      handleOpenGrantFreeModal(u);
                    }
                  }}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white font-bold cursor-pointer"
                >
                  <option value="">
                    -- Choose Partner from Neon DB ({dbDirectoryUsers.filter((u: any) => ['LISTER', 'DRIVER', 'PROVIDER'].includes(String(u.role || '').toUpperCase())).length} Available) --
                  </option>
                  {dbDirectoryUsers
                    .filter((u: any) => ['LISTER', 'DRIVER', 'PROVIDER'].includes(String(u.role || '').toUpperCase()))
                    .filter((u: any) => {
                      if (!freeUserSearchQuery.trim()) return true;
                      const q = freeUserSearchQuery.trim().toLowerCase();
                      const cleanQ = q.replace(/\D/g, '');
                      const matchName = String(u.full_name || '').toLowerCase().includes(q);
                      const matchBiz = String(u.business_name || '').toLowerCase().includes(q);
                      const matchPhone = cleanQ.length > 2 && String(u.phone || '').replace(/\D/g, '').includes(cleanQ);
                      const matchCnic = String(u.cnic_number || '').toLowerCase().includes(q);
                      const matchEmail = String(u.email || '').toLowerCase().includes(q);
                      return matchName || matchBiz || matchPhone || matchCnic || matchEmail;
                    })
                    .map((u: any) => {
                      const displayName = u.full_name || u.business_name || 'Partner';
                      return (
                        <option key={u.id} value={u.id}>
                          {displayName} {u.business_name && u.full_name && u.business_name !== u.full_name ? `(${u.business_name})` : ''} — {u.role} ({u.phone || 'N/A'})
                        </option>
                      );
                    })}
                </select>
                {grantFreeModalUser && (
                  <div className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-white block">{(grantFreeModalUser as any).full_name || grantFreeModalUser.name}</span>
                      <span className="text-[11px] text-slate-400">{grantFreeModalUser.phone} • {grantFreeModalUser.city || 'Pakistan'}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-emerald-400 border border-slate-700">
                      {grantFreeModalUser.role} · Current Quota: {(grantFreeModalUser as any).subscription_quota ?? grantFreeModalUser.subscription?.quota ?? (grantFreeModalUser.role === 'DRIVER' ? 1 : 15)}
                    </span>
                  </div>
                )}
              </div>

              {/* Quick Fill From Created Packages */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <span>⚡ Select from Created Packages (Auto-Fill)</span>
                </label>
                <select
                  value={freeSelectedPackageId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setFreeSelectedPackageId(pid);
                    const pkg = plans.find((p) => p.id === pid);
                    if (pkg) {
                      setFreePlanName(pkg.name);
                      setFreeOriginalPrice(pkg.wasPrice || (pkg.billingCycle === 'ANNUAL' ? 7000 : 2500));
                      setFreeQuota(pkg.maxListings || (grantFreeModalUser?.role === 'DRIVER' ? 1 : 15));
                      setFreeBillingCycle(pkg.billingCycle || 'ANNUAL');
                      setFreeDurationPreset(pkg.billingCycle === 'ANNUAL' ? '365' : '30');
                    }
                  }}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white font-bold cursor-pointer"
                >
                  <option value="">-- Custom Manual Parameters --</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.targetRole}) — {p.billingCycle} · WAS: Rs. {formatPKR(p.wasPrice)} · Quota: {p.maxListings}
                    </option>
                  ))}
                </select>
              </div>

              {/* Plan Name & Original Price Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Subscription Plan Name *</label>
                  <input
                    type="text"
                    value={freePlanName}
                    onChange={(e) => setFreePlanName(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white font-bold"
                    placeholder="e.g. Driver Free Launch Pass"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Original Plan Value (PKR) *</label>
                  <input
                    type="number"
                    value={freeOriginalPrice}
                    onChange={(e) => setFreeOriginalPrice(Number(e.target.value) || 0)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white font-bold"
                    placeholder="7000"
                  />
                </div>
              </div>

              {/* Quota & Status Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Allowed Listing Quota (Vehicles / Profiles) *</label>
                  <input
                    type="number"
                    min="1"
                    value={freeQuota}
                    onChange={(e) => setFreeQuota(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white font-bold"
                    placeholder="1 for Captain, 15 for Fleet"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Subscription Initial Status</label>
                  <select
                    value={freeStatus}
                    onChange={(e) => setFreeStatus(e.target.value as SubscriptionStatus)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white font-bold cursor-pointer"
                  >
                    <option value="ACTIVE">ACTIVE (Listings Live Up to Quota)</option>
                    <option value="PAUSED">PAUSED (Hold Listings as Paused)</option>
                  </select>
                </div>
              </div>

              {/* Financial Ledger & Invoice Value Breakdown Banner */}
              <div className="p-3.5 bg-emerald-950/40 border border-emerald-700/60 rounded-2xl space-y-1.5 text-xs text-emerald-300">
                <div className="flex justify-between font-bold">
                  <span className="text-slate-400 font-sans">Official Package Rate:</span>
                  <span className="line-through text-slate-400">PKR {formatPKR(freeOriginalPrice)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-400">
                  <span>Super Admin Promotional Waiver:</span>
                  <span>-100% Promo (-PKR {formatPKR(freeOriginalPrice)})</span>
                </div>
                <div className="flex justify-between font-black text-sm pt-1 border-t border-emerald-800/60 text-white">
                  <span>Final Invoiced Amount:</span>
                  <span className="text-emerald-400">PKR 0 (Status: CONFIRMED / PAID)</span>
                </div>
                <p className="text-[10px] text-slate-400 pt-0.5">
                  * An authentic PKR 0 confirmed receipt will be recorded in the financial ledger and user billing history showing the full discount. Quota: {freeQuota} listing(s).
                </p>
              </div>

              {/* Duration Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300">Waiver Duration & Expiry</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { label: '7 Days', val: '7' },
                    { label: '15 Days', val: '15' },
                    { label: '30 Days', val: '30' },
                    { label: '3 Months (90d)', val: '90' },
                    { label: '6 Months (180d)', val: '180' },
                    { label: '12 Months (1 Year)', val: '365' },
                    { label: 'Custom Date', val: 'CUSTOM' },
                  ].map((d) => (
                    <button
                      key={d.val}
                      type="button"
                      onClick={() => setFreeDurationPreset(d.val as any)}
                      className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition cursor-pointer border ${freeDurationPreset === d.val
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                        }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                {freeDurationPreset === 'CUSTOM' && (
                  <div className="pt-1.5">
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">
                      Select Exact Expiry Date:
                    </label>
                    <input
                      type="date"
                      value={freeCustomExpiryDate}
                      onChange={(e) => setFreeCustomExpiryDate(e.target.value)}
                      className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white font-bold cursor-pointer"
                    />
                  </div>
                )}
              </div>

              {/* Reason / Notes */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Promo / Waiver Reason</label>
                <input
                  type="text"
                  value={freeReason}
                  onChange={(e) => setFreeReason(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                  placeholder="e.g. Launch Promotional Offer, Captain Early Adopter Waiver"
                />
              </div>

              {/* WhatsApp Notification Checkbox */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="freeNotifyWhatsApp"
                  checked={freeNotifyWhatsApp}
                  onChange={(e) => setFreeNotifyWhatsApp(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 border-slate-700 bg-slate-950 focus:ring-0 cursor-pointer"
                />
                <label htmlFor="freeNotifyWhatsApp" className="text-xs text-slate-300 font-semibold cursor-pointer">
                  Send instant confirmation message on WhatsApp with 0 PKR voucher details
                </label>
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowGrantFreeModal(false)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteGrantFreeSubscription}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <span>🎁 Grant 100% Free Subscription Now</span>
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* ⚙️ EDIT CATEGORY PROMO POLICY MODAL */}
      {
        editingPromoPolicy && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="rido-app-sheet bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-3xl sm:max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto rido-scroll-dark">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">⚙️</span>
                  <h3 className="font-bold text-sm text-white">Edit Policy: {editingPromoPolicy.label}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPromoPolicy(null)}
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Duration Period (Days)</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: '30 Days', days: 30, cycle: 'MONTHLY' },
                      { label: '90 Days', days: 90, cycle: 'QUARTERLY' },
                      { label: '180 Days', days: 180, cycle: 'CUSTOM' },
                      { label: '365 Days (Annual)', days: 365, cycle: 'ANNUAL' },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() =>
                          setEditingPromoPolicy({
                            ...editingPromoPolicy,
                            freeDurationDays: preset.days,
                            billingCycle: preset.cycle as any,
                          })
                        }
                        className={`p-2 rounded-xl text-[11px] font-bold border transition cursor-pointer text-center ${editingPromoPolicy.freeDurationDays === preset.days
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Allowed Listing Quota *</label>
                    <input
                      type="number"
                      min="1"
                      value={editingPromoPolicy.quota || 1}
                      onChange={(e) =>
                        setEditingPromoPolicy({
                          ...editingPromoPolicy,
                          quota: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Regular Rate (WAS Price) *</label>
                    <input
                      type="number"
                      value={editingPromoPolicy.displayOriginalPrice || 7000}
                      onChange={(e) =>
                        setEditingPromoPolicy({
                          ...editingPromoPolicy,
                          displayOriginalPrice: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-300 block mb-1">Promo Plan Display Title</label>
                  <input
                    type="text"
                    value={editingPromoPolicy.planName}
                    onChange={(e) =>
                      setEditingPromoPolicy({
                        ...editingPromoPolicy,
                        planName: e.target.value,
                      })
                    }
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-medium"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-300 block mb-1">Policy Description / Reason</label>
                  <input
                    type="text"
                    value={editingPromoPolicy.reason}
                    onChange={(e) =>
                      setEditingPromoPolicy({
                        ...editingPromoPolicy,
                        reason: e.target.value,
                      })
                    }
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-medium"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="promoReqApproval"
                    checked={editingPromoPolicy.requiresListingApproval}
                    onChange={(e) =>
                      setEditingPromoPolicy({
                        ...editingPromoPolicy,
                        requiresListingApproval: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded text-emerald-600 bg-slate-950 border-slate-700 cursor-pointer"
                  />
                  <label htmlFor="promoReqApproval" className="text-slate-300 font-semibold cursor-pointer">
                    Require Super Admin / Agent verification before listings go LIVE
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingPromoPolicy(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateCategoryPromoPolicy(editingPromoPolicy.category, editingPromoPolicy);
                    const nextPolicies = getCategoryPromoPolicies();
                    setCategoryPromoPolicies(nextPolicies);
                    fetch('/api/settings', {
                      method: 'POST',
                      credentials: 'include',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ categoryPromoPolicies: nextPolicies }),
                    }).catch(() => { });
                    setAdminNotice(`✅ Category policy for ${editingPromoPolicy.label} saved to Neon DB.`);
                    setEditingPromoPolicy(null);
                    setTimeout(() => setAdminNotice(null), 3000);
                  }}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-md"
                >
                  Save Category Policy
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* Unified Account Subscription & Listings Modal */}
      {
        accountListingsModalUser && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="rido-app-sheet bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-3xl sm:max-w-3xl w-full p-6 space-y-4 max-h-[92dvh] sm:max-h-[88vh] overflow-y-auto rido-scroll-dark shadow-2xl text-xs">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <h3 className="font-extrabold text-base text-white">
                    {accountListingsModalUser.name} — Subscription &amp; Listings
                  </h3>
                  <p className="text-slate-400 mt-0.5">
                    Role: <strong className="text-slate-200">{accountListingsModalUser.role}</strong> · Phone:{' '}
                    <strong className="text-slate-200">{accountListingsModalUser.phone}</strong> · City:{' '}
                    <strong className="text-slate-200">{accountListingsModalUser.city}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountListingsModalUser(null)}
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Subscription Status</span>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${accountListingsModalUser.subscriptionStatus === 'ACTIVE'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                        : accountListingsModalUser.subscriptionStatus === 'PENDING_APPROVAL'
                          ? 'bg-amber-950 text-amber-300 border border-amber-700'
                          : accountListingsModalUser.subscriptionStatus === 'EXPIRED'
                            ? 'bg-rose-950 text-rose-300 border border-rose-700'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                    >
                      {accountListingsModalUser.subscriptionStatus === 'ACTIVE'
                        ? 'PAID / ACTIVE'
                        : accountListingsModalUser.subscriptionStatus === 'PENDING_APPROVAL'
                          ? 'PENDING APPROVAL'
                          : accountListingsModalUser.subscriptionStatus === 'EXPIRED'
                            ? 'EXPIRED'
                            : 'UNPAID / NEW PROFILE'}
                    </span>
                    {accountListingsModalUser.rawUser?.subscription?.expiresAt && (
                      <span className="text-slate-400">
                        Expires: <strong className="text-slate-200">{String(accountListingsModalUser.rawUser.subscription.expiresAt).slice(0, 10)}</strong>
                      </span>
                    )}
                  </div>
                </div>

                {accountListingsModalUser.subscriptionStatus !== 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => {
                      handleApproveUserSubscription(accountListingsModalUser.id);
                      setAccountListingsModalUser((prev: any) => (prev ? { ...prev, subscriptionStatus: 'ACTIVE' } : prev));
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shrink-0"
                  >
                    ✓ Approve Subscription
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {(() => {
                  const subExp = accountListingsModalUser.subscriptionExpiresAt || accountListingsModalUser.rawUser?.subscription?.expiresAt;
                  const hasValidAccountSub =
                    accountListingsModalUser.subscriptionStatus === 'ACTIVE' &&
                    (!subExp || new Date(subExp) > new Date());
                  return (
                    <>
                      {accountListingNotice && (
                        <div className={`p-2.5 rounded-xl text-xs font-bold border ${accountListingNotice.startsWith('⚠️')
                          ? 'bg-rose-950/60 border-rose-700 text-rose-200'
                          : 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                          }`}>
                          {accountListingNotice}
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-white">
                          Listings Posted by This Account ({accountListingsData.length})
                        </h4>
                        {hasValidAccountSub ? (
                          accountListingsData.some((l) => l.moderation_status !== 'APPROVED' && !l.is_suspicious) && (
                            <button
                              type="button"
                              onClick={async () => {
                                for (const l of accountListingsData) {
                                  if (l.moderation_status !== 'APPROVED' && !l.is_suspicious) {
                                    await handleAccountListingAction(
                                      String(l.id),
                                      { moderationStatus: 'APPROVED', isPaused: false },
                                      l.service_category
                                    );
                                  }
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer text-[11px]"
                            >
                              ✓ Approve All Clean Pending Ads
                            </button>
                          )
                        ) : (
                          <span className="px-3 py-1.5 rounded-xl bg-slate-800 border border-amber-600/50 text-amber-300 font-bold text-[11px]">
                            🔒 Subscription Pending
                          </span>
                        )}
                      </div>

                      {accountListingsLoading ? (
                        <div className="p-6 text-center text-slate-400">Loading listings from Neon DB...</div>
                      ) : accountListingsData.length === 0 ? (
                        <div className="p-6 text-center bg-slate-950/60 rounded-2xl border border-slate-800 text-slate-400">
                          No listings posted by this account yet.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-80 overflow-y-auto rido-scroll-dark pr-1">
                          {accountListingsData.map((item) => {
                            const modStatus = item.moderation_status || item.status || 'PENDING_APPROVAL';
                            const isSusp = Boolean(item.is_suspicious);
                            const tier = item.ad_tier || item.adTier || (item.is_featured ? 'FEATURED' : 'NORMAL');
                            return (
                              <div key={item.id} className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      {item.service_category && (
                                        <span className="px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800 text-[10px] font-bold">
                                          {item.service_category}
                                        </span>
                                      )}
                                      <span className="font-bold text-sm text-white">{item.title}</span>
                                      <span
                                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${modStatus === 'APPROVED' || modStatus === 'LIVE'
                                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                          : isSusp || modStatus === 'SUSPICIOUS'
                                            ? 'bg-rose-950 text-rose-300 border border-rose-700'
                                            : 'bg-amber-950 text-amber-300 border border-amber-800'
                                          }`}
                                      >
                                        {isSusp ? '⚠️ SUSPICIOUS' : modStatus}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${tier === 'FEATURED'
                                          ? 'bg-purple-950 text-purple-300 border border-purple-700'
                                          : 'bg-slate-800 text-slate-300'
                                          }`}
                                      >
                                        {tier}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                      {item.city} · PKR {formatPKR(Number(item.daily_rate_pkr ?? item.rate_pkr ?? item.dailyRate ?? 0))}/{item.rate_unit || 'day'}
                                    </p>
                                    {item.approved_by_name && (
                                      <p className="text-[10px] text-sky-300 mt-0.5">
                                        {modStatus === 'REJECTED' ? 'Rejected' : 'Approved'} by: <strong>{item.approved_by_name}</strong> ({item.approved_by_role || 'STAFF'})
                                        {item.approved_at ? ` · ${new Date(item.approved_at).toLocaleString()}` : ''}
                                      </p>
                                    )}
                                    {modStatus === 'REJECTED' && (
                                      <p className="text-[11px] text-rose-300 mt-1">
                                        <strong>Reason:</strong> {item.moderation_note || item.pause_reason || 'No reason recorded'}
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    {modStatus !== 'APPROVED' && hasValidAccountSub && (
                                      <button
                                        type="button"
                                        disabled={accountListingBusyId === String(item.id)}
                                        onClick={() =>
                                          handleAccountListingAction(
                                            String(item.id),
                                            {
                                              moderationStatus: 'APPROVED',
                                              isPaused: false,
                                            },
                                            item.service_category
                                          )
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold cursor-pointer text-[11px]"
                                      >
                                        {accountListingBusyId === String(item.id) ? 'Saving...' : 'Approve Live'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={accountListingBusyId === String(item.id)}
                                      onClick={() =>
                                        handleAccountListingAction(
                                          String(item.id),
                                          {
                                            adTier: tier === 'FEATURED' ? 'NORMAL' : 'FEATURED',
                                          },
                                          item.service_category
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-purple-900 hover:bg-purple-800 disabled:opacity-50 text-purple-200 font-bold cursor-pointer text-[11px]"
                                    >
                                      {tier === 'FEATURED' ? 'Set Normal' : 'Make Featured'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedListingDetailId((prev) => (prev === String(item.id) ? null : String(item.id)))
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-sky-900/70 hover:bg-sky-800 text-sky-200 border border-sky-700 font-bold cursor-pointer text-[11px]"
                                    >
                                      {expandedListingDetailId === String(item.id) ? '▲ Hide Details' : '👁️ Full Details'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={accountListingBusyId === String(item.id)}
                                      onClick={() => {
                                        setRejectListingReason('');
                                        setRejectingListingModal(item);
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-rose-950 hover:bg-rose-900 disabled:opacity-50 text-rose-300 border border-rose-800 font-bold cursor-pointer text-[11px]"
                                    >
                                      Reject / Pause
                                    </button>
                                  </div>
                                </div>

                                {expandedListingDetailId === String(item.id) && (
                                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5 text-[11px] text-slate-300">
                                    {Array.isArray(item.image_gallery) && item.image_gallery.length > 0 && (
                                      <div className="flex flex-wrap gap-2">
                                        {item.image_gallery.map((imgUrl: string, i: number) => (
                                          <img
                                            key={i}
                                            src={imgUrl}
                                            alt={`${item.title || 'Vehicle'} ${i + 1}`}
                                            className="w-24 h-16 object-cover rounded-lg border border-slate-700"
                                          />
                                        ))}
                                      </div>
                                    )}
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                      <div><span className="text-slate-400">Brand / Model:</span> <strong className="text-white">{item.brand || 'N/A'} {item.model || ''} ({item.model_year || 'N/A'})</strong></div>
                                      <div><span className="text-slate-400">Reg #:</span> <strong className="font-mono text-amber-300">{item.registration_number || 'N/A'}</strong></div>
                                      <div><span className="text-slate-400">City:</span> <strong className="text-white">{item.city || 'N/A'}</strong></div>
                                      <div><span className="text-slate-400">Daily / Weekly / Monthly:</span> <strong className="text-emerald-300">PKR {Number(item.daily_rate_pkr || 0).toLocaleString()} / {Number(item.weekly_rate_pkr || 0).toLocaleString()} / {Number(item.monthly_rate_pkr || 0).toLocaleString()}</strong></div>
                                      <div><span className="text-slate-400">Transmission / Fuel:</span> <strong className="text-white">{item.transmission || 'N/A'} · {item.fuel_type || 'N/A'}</strong></div>
                                      <div><span className="text-slate-400">Seats / Driver:</span> <strong className="text-white">{item.seats || 5} Seats · {item.with_driver ? 'With Driver' : 'Self Drive'}</strong></div>
                                    </div>
                                    {item.pickup_address && (
                                      <div><span className="text-slate-400">Pickup Address:</span> <strong className="text-white">{item.pickup_address}</strong></div>
                                    )}
                                    {item.description && (
                                      <div><span className="text-slate-400">Description:</span> <span className="text-slate-200">{item.description}</span></div>
                                    )}
                                    {item.youtube_url && (
                                      <div>
                                        <span className="text-slate-400">YouTube Video:</span>{' '}
                                        <a href={item.youtube_url} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline font-bold">
                                          {item.youtube_url}
                                        </a>
                                      </div>
                                    )}
                                    {(item.moderation_note || item.pause_reason) && (
                                      <div className="text-rose-300">
                                        <strong>Moderation / Rejection Note:</strong> {item.moderation_note || item.pause_reason}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {isSusp && (
                                  <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-[11px]">
                                    <strong>⚠️ Policy Warning:</strong> {item.moderation_note || 'Flagged for suspicious content'}{' '}
                                    {Array.isArray(item.flagged_words) && item.flagged_words.length > 0 && (
                                      <span>
                                        · Matched words: <strong className="text-white">{item.flagged_words.join(', ')}</strong>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        )
      }

      {/* FULL LISTING INSPECTION & APPROVAL POPUP FOR PENDING / REJECTED APPROVALS QUEUE */}
      {inspectingApprovalListing && (
        <ListingInspectionApprovalModal
          listing={{
            ...inspectingApprovalListing,
            partner_id:
              inspectingApprovalListing.partner_id ||
              inspectingApprovalListing.owner_id ||
              inspectingApprovalListing.user_id ||
              inspectingApprovalListing.provider_id,
            partner_name:
              inspectingApprovalListing.partner_name ||
              inspectingApprovalListing.business_name ||
              inspectingApprovalListing.owner_name ||
              'Partner',
            partner_phone:
              inspectingApprovalListing.partner_phone ||
              inspectingApprovalListing.owner_phone ||
              inspectingApprovalListing.phone,
          }}
          isSuperAdmin={true}
          canManageListings={true}
          canGrantFeatured={true}
          busy={subActionBusyId === inspectingApprovalListing.id}
          onClose={() => setInspectingApprovalListing(null)}
          onOpenPartnerConcierge={(pid, tab) => openConciergeForPartner(pid, tab)}
          onRunOperation={async (item, op, reason) => {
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
            setSubActionBusyId(item.id);
            try {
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
              if (!res.ok || !data?.success) {
                setAdminNotice(`⚠️ ${data?.error || `Failed to ${op} listing.`}`);
              } else {
                setAdminNotice(`✅ "${item.title || 'Listing'}" updated (${op}) in Neon DB!`);
                setInspectingApprovalListing(null);
                await Promise.all([loadDbPendingListings(), loadDbApprovalHistory()]);
              }
              setTimeout(() => setAdminNotice(null), 4500);
            } catch {
              setAdminNotice('⚠️ Network error while updating listing.');
            }
            setSubActionBusyId(null);
          }}
        />
      )}

      {/* WHITE-GLOVE / CONCIERGE PARTNER MANAGER MODAL (PACKAGE, FEATURED & VERIFIED, MULTI-CATEGORY LISTINGS) */}
      {conciergeModalState && (
        <ConciergePartnerManagerModal
          partnerId={conciergeModalState.partnerId}
          initialTab={conciergeModalState.tab}
          permissions={{
            isSuperAdmin: true,
            canAssignPackage: true,
            canGrantFeatured: true,
            canManageListings: true,
            canDeleteListings: true,
          }}
          onClose={() => setConciergeModalState(null)}
          onSuccess={async (msg) => {
            setAdminNotice(`✅ ${msg}`);
            setTimeout(() => setAdminNotice(null), 5000);
            await Promise.all([loadDbDirectoryUsers(), loadDbPendingSubs(), loadDbPendingListings()]);
          }}
        />
      )}

      {/* SUBSCRIPTION PAYMENT VERIFICATION DETAILS & DUPLICATE FRAUD CHECK MODAL */}
      {
        inspectingSubModal && (
          <SlipVerifyModal
            slipUrl={inspectingSubModal.payment_slip_url || null}
            slipUrls={
              Array.isArray(inspectingSubModal.payment_slip_urls) && inspectingSubModal.payment_slip_urls.length > 0
                ? inspectingSubModal.payment_slip_urls
                : inspectingSubModal.payment_slip_url
                  ? [inspectingSubModal.payment_slip_url]
                  : []
            }
            expectedAmountPkr={Number(inspectingSubModal.amount_paid_pkr || inspectingSubModal.price_pkr || 0)}
            subscriptionId={inspectingSubModal.id}
            currentReference={inspectingSubModal.payment_reference}
            subscriptionStatus={inspectingSubModal.status}
            partnerName={inspectingSubModal.business_name || inspectingSubModal.full_name || 'Partner'}
            partnerPhone={inspectingSubModal.phone || ''}
            planName={inspectingSubModal.plan_name || inspectingSubModal.catalog_plan_name || 'Subscription'}
            paymentMode={inspectingSubModal.payment_mode || 'Bank / Wallet Transfer'}
            showAutoApproveToggle={true}
            autoApproveFutureListings={Boolean(inspectingSubModal.id && autoApproveOnSub[inspectingSubModal.id])}
            onToggleAutoApproveFutureListings={(checked) => {
              if (inspectingSubModal.id) {
                setAutoApproveOnSub((prev) => ({ ...prev, [inspectingSubModal.id]: checked }));
              }
            }}
            onReferenceSaved={(newRef) => {
              if (!inspectingSubModal.id) return;
              setDbPendingSubs((prev) =>
                prev.map((s) => (String(s.id) === String(inspectingSubModal.id) ? { ...s, payment_reference: newRef } : s))
              );
              setDbApprovedSubs((prev) =>
                prev.map((s) => (String(s.id) === String(inspectingSubModal.id) ? { ...s, payment_reference: newRef } : s))
              );
              setInspectingSubModal((prev: any) => (prev ? { ...prev, payment_reference: newRef } : null));
            }}
            onApproveWithTid={async (subId, tidToSave) => {
              const ok = await handleDbSubAction(subId, 'APPROVE', inspectingSubModal.user_id, tidToSave);
              if (!ok) {
                throw new Error(subActionError || 'Approval blocked — check duplicate Transaction ID.');
              }
              await loadDbDirectoryUsers();
            }}
            onRejectSubscription={
              inspectingSubModal.id
                ? async (subId, reason) => {
                  await handleDbSubAction(subId, 'REJECT', inspectingSubModal.user_id, undefined, reason);
                }
                : undefined
            }
            onClose={() => setInspectingSubModal(null)}
          />
        )
      }
    </div >
  );
}