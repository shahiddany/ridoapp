'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Eye,
  Edit3,
  EyeOff,
  Check,
  X,
  RefreshCw,
  KeyRound,
  Globe,
  Briefcase,
  Layers,
  Lock,
  Sparkles,
  Copy,
} from 'lucide-react';
import {
  AccessTier,
  buildPermissionsFromTierMap,
  GRANULAR_ACCESS_GROUPS,
  inferTierMapFromStaffRecord,
  STAFF_ROLE_PRESETS,
  StaffWorkspaceMode,
} from '@/data/staffPermissionsMatrix';

interface StaffRecordRow {
  id: string;
  username: string;
  email: string;
  phone: string;
  role: string;
  full_name: string;
  permissions: unknown;
  ui_permissions: unknown;
  is_active: boolean;
  employee_id: string;
  desk: string;
  city: string;
  last_login_at?: string;
  created_at?: string;
}

interface StaffUserAccessManagerProps {
  onNotice?: (msg: string) => void;
  onStaffChanged?: () => void;
}

export function StaffUserAccessManager({ onNotice, onStaffChanged }: StaffUserAccessManagerProps) {
  const [staffList, setStaffList] = useState<StaffRecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  // Modal state: null = closed, 'CREATE' = creating new user, StaffRecordRow = editing existing user
  const [modalMode, setModalMode] = useState<'CLOSED' | 'CREATE' | 'EDIT'>('CLOSED');
  const [editingStaff, setEditingStaff] = useState<StaffRecordRow | null>(null);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('0300');
  const [password, setPassword] = useState('GoRido@2026');
  const [newPasswordReset, setNewPasswordReset] = useState('');
  const [desk, setDesk] = useState('Website Management Desk');
  const [city, setCity] = useState('Lahore');
  const [employeeId, setEmployeeId] = useState('WM-101');
  const [workspaceMode, setWorkspaceMode] = useState<StaffWorkspaceMode>('WEBSITE_ONLY');
  const [tiers, setTiers] = useState<Record<string, AccessTier>>(() => ({
    ...STAFF_ROLE_PRESETS[0].tiers,
  }));
  const [selectedPresetId, setSelectedPresetId] = useState<string>('WEBSITE_MANAGER_ONLY');
  const [createdCredentialsSlip, setCreatedCredentialsSlip] = useState<{
    name: string;
    email: string;
    phone: string;
    password: string;
    workspaceLabel: string;
  } | null>(null);

  const notify = (msg: string) => {
    setLocalNotice(msg);
    onNotice?.(msg);
    setTimeout(() => setLocalNotice(null), 5000);
  };

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/agents?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.agents)) {
        setStaffList(data.agents.filter((a: StaffRecordRow) => a.role !== 'SUPER_ADMIN'));
      }
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const applyPreset = (presetId: string) => {
    const preset = STAFF_ROLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setWorkspaceMode(preset.workspaceMode);
    const nextTiers: Record<string, AccessTier> = {};
    for (const g of GRANULAR_ACCESS_GROUPS) {
      for (const item of g.items) {
        nextTiers[item.id] = preset.tiers[item.id] || 'NONE';
      }
    }
    setTiers(nextTiers);
    if (preset.workspaceMode === 'WEBSITE_ONLY') {
      setDesk('Website Management Desk');
    } else if (preset.workspaceMode === 'OPERATIONS_ONLY') {
      setDesk('Marketplace Operations Desk');
    } else {
      setDesk('Hybrid Management Desk');
    }
  };

  const openCreateModal = (defaultPreset = 'WEBSITE_MANAGER_ONLY') => {
    setEditingStaff(null);
    setFullName('');
    setEmail('');
    setPhone('0300');
    setPassword(`GoRido@${Math.floor(1000 + Math.random() * 8999)}`);
    setNewPasswordReset('');
    setCity('Lahore');
    setEmployeeId(`STF-${Math.floor(101 + Math.random() * 890)}`);
    applyPreset(defaultPreset);
    setModalMode('CREATE');
  };

  const openEditModal = (row: StaffRecordRow) => {
    setEditingStaff(row);
    setFullName(row.full_name || '');
    setEmail(row.email || '');
    setPhone(row.phone || '');
    setDesk(row.desk || 'Operations Desk');
    setCity(row.city || 'Lahore');
    setEmployeeId(row.employee_id || '');
    setNewPasswordReset('');
    const inferred = inferTierMapFromStaffRecord(row.permissions, row.ui_permissions);
    setWorkspaceMode(inferred.workspaceMode);
    setTiers(inferred.tiers);
    setSelectedPresetId('CUSTOM');
    setModalMode('EDIT');
  };

  const setItemTier = (itemId: string, tier: AccessTier) => {
    setSelectedPresetId('CUSTOM');
    setTiers((prev) => ({ ...prev, [itemId]: tier }));
  };

  const setDomainBulkTier = (domain: 'WEBSITE' | 'OPERATIONS', tier: AccessTier) => {
    setSelectedPresetId('CUSTOM');
    const grp = GRANULAR_ACCESS_GROUPS.find((g) => g.domain === domain);
    if (!grp) return;
    setTiers((prev) => {
      const next = { ...prev };
      for (const item of grp.items) {
        next[item.id] = tier;
      }
      return next;
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const built = buildPermissionsFromTierMap(tiers, workspaceMode);

    try {
      if (modalMode === 'CREATE') {
        const res = await fetch('/api/admin/agents', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password: password.trim(),
            employeeId: employeeId.trim(),
            desk: desk.trim(),
            city: city.trim(),
            permissions: built.permissions,
            uiPermissions: built.uiPermissions,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          notify(`⚠️ ${data?.error || 'Could not create team user.'}`);
          setSaving(false);
          return;
        }
        await loadStaff();
        onStaffChanged?.();
        setModalMode('CLOSED');
        setCreatedCredentialsSlip({
          name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password: password.trim(),
          workspaceLabel:
            workspaceMode === 'WEBSITE_ONLY'
              ? 'Website Management Only (Agent Operations Hidden)'
              : workspaceMode === 'OPERATIONS_ONLY'
              ? 'Operations Desk Only (Website Management Hidden)'
              : 'Custom Hybrid Access',
        });
        notify(`✅ Team User "${fullName.trim()}" created with granular access permissions!`);
      } else if (modalMode === 'EDIT' && editingStaff) {
        const payload: Record<string, unknown> = {
          id: editingStaff.id,
          fullName: fullName.trim(),
          desk: desk.trim(),
          city: city.trim(),
          permissions: built.permissions,
          uiPermissions: built.uiPermissions,
        };
        if (newPasswordReset.trim()) {
          payload.newPassword = newPasswordReset.trim();
        }
        const res = await fetch('/api/admin/agents', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          notify(`⚠️ ${data?.error || 'Could not update team user permissions.'}`);
          setSaving(false);
          return;
        }
        await loadStaff();
        onStaffChanged?.();
        setModalMode('CLOSED');
        notify(`✅ Updated granular access & workspace scope for "${fullName.trim()}"!`);
      }
    } catch {
      notify('⚠️ Network error while saving team user.');
    }
    setSaving(false);
  };

  const handleToggleActive = async (row: StaffRecordRow) => {
    try {
      const res = await fetch('/api/admin/agents', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, isActive: !row.is_active }),
      });
      if (res.ok) {
        await loadStaff();
        onStaffChanged?.();
        notify(
          `✅ ${row.full_name} is now ${!row.is_active ? 'ACTIVE' : 'SUSPENDED'}.`
        );
      }
    } catch {}
  };

  const visibleGroupsForMode = GRANULAR_ACCESS_GROUPS.filter((g) => {
    if (workspaceMode === 'WEBSITE_ONLY') return g.domain === 'WEBSITE';
    if (workspaceMode === 'OPERATIONS_ONLY') return g.domain === 'OPERATIONS';
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="rido-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--mint)] text-[var(--a)] text-[11px] font-heading font-extrabold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>USER CREATE &amp; GRANULAR ACCESS MATRIX</span>
          </div>
          <h3 className="font-heading font-extrabold text-lg sm:text-xl text-[var(--ink)]">
            Create Team Users &amp; Delegate Website or Operations Access
          </h3>
          <p className="text-xs sm:text-sm text-[var(--mut)] max-w-2xl">
            Create dedicated <strong>Website Managers</strong> (who ONLY see Website Management and never see agent leads/customers), <strong>Operations Agents</strong>, or <strong>View-Only</strong> reviewers with per-module <strong>Hidden / View Only / View &amp; Edit</strong> control.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openCreateModal('WEBSITE_MANAGER_ONLY')}
            className="min-h-[44px] px-4 rounded-2xl bg-[var(--a)] hover:opacity-95 text-white font-heading font-bold text-xs inline-flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <Globe className="w-4 h-4" />
            <span>+ Create Website User</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('OPERATIONS_AGENT')}
            className="min-h-[44px] px-4 rounded-2xl bg-[var(--card)] hover:border-[var(--a)] border border-[var(--line)] text-[var(--ink)] font-heading font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[var(--a)]" />
            <span>+ Create Operations Agent</span>
          </button>
        </div>
      </div>

      {localNotice && (
        <div className="p-3.5 rounded-2xl bg-[var(--mint)] border border-[var(--a)]/30 text-xs font-bold text-[var(--ink)] flex items-center justify-between">
          <span>{localNotice}</span>
          <button type="button" onClick={() => setLocalNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Created User Credentials Slip */}
      {createdCredentialsSlip && (
        <div className="rounded-[24px] bg-[var(--card)] border-2 border-[var(--a)] p-5 space-y-3 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[var(--a)]" />
              <h4 className="font-heading font-extrabold text-sm text-[var(--ink)]">
                New Team User Created — Ready to Login at <code className="text-[var(--a)]">/agent</code> or <code className="text-[var(--a)]">/login</code>
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setCreatedCredentialsSlip(null)}
              className="text-xs font-bold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
              <span className="text-[10px] uppercase text-[var(--mut)] font-bold block">Name</span>
              <strong className="text-[var(--ink)]">{createdCredentialsSlip.name}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
              <span className="text-[10px] uppercase text-[var(--mut)] font-bold block">Login Email</span>
              <strong className="text-[var(--ink)] break-all">{createdCredentialsSlip.email}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
              <span className="text-[10px] uppercase text-[var(--mut)] font-bold block">Temporary Password</span>
              <strong className="font-mono text-[var(--a)]">{createdCredentialsSlip.password}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
              <span className="text-[10px] uppercase text-[var(--mut)] font-bold block">Workspace Isolation</span>
              <strong className="text-[var(--ink)]">{createdCredentialsSlip.workspaceLabel}</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator?.clipboard?.writeText(
                `GoRido Team Access\nLogin URL: ${window.location.origin}/agent\nEmail: ${createdCredentialsSlip.email}\nPassword: ${createdCredentialsSlip.password}\nScope: ${createdCredentialsSlip.workspaceLabel}`
              );
              notify('✓ Login credentials copied to clipboard!');
            }}
            className="h-9 px-3.5 rounded-xl bg-[var(--mint)] text-[var(--a)] font-heading font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Login Credentials</span>
          </button>
        </div>
      )}

      {/* Team Directory Table / Cards */}
      <div className="rido-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-heading font-bold text-sm text-[var(--ink)]">
            Active &amp; Delegated Team Accounts ({staffList.length})
          </h4>
          <button
            type="button"
            onClick={() => void loadStaff()}
            className="h-8 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-[var(--mut)] py-6 text-center">Loading team users from PostgreSQL...</p>
        ) : staffList.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--bg)] border border-[var(--line)] text-center space-y-2">
            <p className="font-heading font-bold text-sm text-[var(--ink)]">No delegated team users yet</p>
            <p className="text-xs text-[var(--mut)]">
              Click <strong>+ Create Website User</strong> or <strong>+ Create Operations Agent</strong> above to assign exact View or Edit modules.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {staffList.map((row) => {
              const inferred = inferTierMapFromStaffRecord(row.permissions, row.ui_permissions);
              const editCount = Object.values(inferred.tiers).filter((t) => t === 'EDIT').length;
              const viewCount = Object.values(inferred.tiers).filter((t) => t === 'VIEW').length;

              const modeBadge =
                inferred.workspaceMode === 'WEBSITE_ONLY'
                  ? { label: 'Website Management Only', cls: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30' }
                  : inferred.workspaceMode === 'OPERATIONS_ONLY'
                  ? { label: 'Operations Agent Only', cls: 'bg-sky-500/15 text-sky-700 border-sky-500/30' }
                  : { label: 'Hybrid Custom Access', cls: 'bg-violet-500/15 text-violet-700 border-violet-500/30' };

              return (
                <div
                  key={row.id}
                  className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-heading font-extrabold text-sm text-[var(--ink)]">
                            {row.full_name}
                          </span>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[var(--card)] border border-[var(--line)] text-[var(--mut)]">
                            {row.employee_id || 'STAFF'}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--mut)] mt-0.5">
                          {row.email} · {row.phone}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          row.is_active
                            ? 'bg-emerald-500/15 text-emerald-700'
                            : 'bg-rose-500/15 text-rose-700'
                        }`}
                      >
                        {row.is_active ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${modeBadge.cls}`}>
                        {modeBadge.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-[var(--card)] border border-[var(--line)] text-[var(--ink)]">
                        {editCount} Edit · {viewCount} View-Only
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
                    <span className="text-[11px] text-[var(--mut)] truncate">{row.desk || row.city}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(row)}
                        className="h-8 px-3 rounded-xl bg-[var(--card)] hover:border-[var(--a)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[var(--a)]" />
                        <span>Edit Access</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(row)}
                        className="h-8 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {row.is_active ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CREATE / EDIT USER & GRANULAR PERMISSION MODAL */}
      {modalMode !== 'CLOSED' && (
        <div
          className="fixed inset-0 z-[1200] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalMode('CLOSED')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="rido-app-sheet bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] rounded-t-3xl sm:rounded-3xl w-full sm:max-w-4xl max-h-[92dvh] overflow-y-auto rido-scroll p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--line)]">
              <div>
                <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
                  {modalMode === 'CREATE'
                    ? 'Create Team User & Assign Granular Permissions'
                    : `Configure Access & Permissions — ${editingStaff?.full_name}`}
                </h3>
                <p className="text-xs text-[var(--mut)] mt-0.5">
                  Choose Workspace Isolation first, then set <strong>Hidden</strong>, <strong>View Only</strong>, or <strong>View &amp; Edit</strong> for every individual option and sub-option.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode('CLOSED')}
                className="w-9 h-9 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-5">
              {/* Step 1: Account Credentials */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-[var(--ink)] block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Bilal Ahmed"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[var(--ink)] block mb-1">Login Email *</label>
                  <input
                    type="email"
                    required
                    disabled={modalMode === 'EDIT'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="website@gorido.co"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)] disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[var(--ink)] block mb-1">Phone Number *</label>
                  <input
                    type="text"
                    required
                    disabled={modalMode === 'EDIT'}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="03001234567"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)] disabled:opacity-60"
                  />
                </div>
                {modalMode === 'CREATE' ? (
                  <div>
                    <label className="text-xs font-bold text-[var(--ink)] block mb-1">
                      Login Password * (min 8 chars, letter + digit)
                    </label>
                    <input
                      type="text"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-mono font-bold text-[var(--a)]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-bold text-[var(--ink)] block mb-1">
                      Reset Password (Optional)
                    </label>
                    <input
                      type="text"
                      value={newPasswordReset}
                      onChange={(e) => setNewPasswordReset(e.target.value)}
                      placeholder="Leave blank to keep current"
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-mono text-[var(--ink)]"
                    />
                  </div>
                )}
                <div>
                  <label className="text-xs font-bold text-[var(--ink)] block mb-1">Department / Desk Label</label>
                  <input
                    type="text"
                    value={desk}
                    onChange={(e) => setDesk(e.target.value)}
                    placeholder="Website Management Desk"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[var(--ink)] block mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Lahore"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)]"
                  />
                </div>
              </div>

              {/* Step 2: 1-Click Role Presets */}
              <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-heading font-bold text-[var(--ink)]">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--a)]" />
                  <span>Quick Role Presets (Click to Pre-Fill, then Customize Below):</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {STAFF_ROLE_PRESETS.map((preset) => {
                    const active = selectedPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--ink)]'
                            : 'bg-[var(--card)] border-[var(--line)] hover:border-[var(--a)]/50 text-[var(--ink)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-heading font-extrabold text-xs">{preset.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[var(--a)] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[var(--mut)] mt-1 leading-snug line-clamp-2">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Strict Workspace Isolation Switch */}
              <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-2.5">
                <label className="text-xs font-heading font-extrabold text-[var(--ink)] block">
                  Workspace Isolation Scope (What This User Sees After Login)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      id: 'WEBSITE_ONLY' as StaffWorkspaceMode,
                      title: 'Website Management ONLY',
                      sub: 'Hides all agent leads, tickets, customers & approvals',
                      icon: Globe,
                    },
                    {
                      id: 'OPERATIONS_ONLY' as StaffWorkspaceMode,
                      title: 'Operations Agent ONLY',
                      sub: 'Hides Website Management CMS completely',
                      icon: Briefcase,
                    },
                    {
                      id: 'HYBRID_CUSTOM' as StaffWorkspaceMode,
                      title: 'Custom Hybrid (Both)',
                      sub: 'Mix exact Website + Operations sub-modules below',
                      icon: Layers,
                    },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = workspaceMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setWorkspaceMode(m.id);
                          setSelectedPresetId('CUSTOM');
                        }}
                        className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition cursor-pointer ${
                          active
                            ? 'bg-[var(--a)] text-white border-[var(--a)]'
                            : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)]'
                        }`}
                      >
                        <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                        <div>
                          <span className="font-heading font-bold text-xs block">{m.title}</span>
                          <span className={`text-[11px] block mt-0.5 ${active ? 'text-white/85' : 'text-[var(--mut)]'}`}>
                            {m.sub}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 4: Deep Sub-Option Matrix (Hidden vs View Only vs View & Edit) */}
              <div className="space-y-4">
                {visibleGroupsForMode.map((grp) => (
                  <div
                    key={grp.id}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] overflow-hidden"
                  >
                    <div className="p-4 bg-[var(--card)] border-b border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="font-heading font-extrabold text-sm text-[var(--ink)]">{grp.title}</h4>
                        <p className="text-[11px] text-[var(--mut)]">{grp.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDomainBulkTier(grp.domain, 'EDIT')}
                          className="px-2.5 py-1 rounded-lg bg-[var(--mint)] text-[var(--a)] text-[11px] font-bold cursor-pointer"
                        >
                          All Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDomainBulkTier(grp.domain, 'VIEW')}
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)] text-[11px] font-bold cursor-pointer"
                        >
                          All View-Only
                        </button>
                        <button
                          type="button"
                          onClick={() => setDomainBulkTier(grp.domain, 'NONE')}
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[var(--mut)] text-[11px] font-bold cursor-pointer"
                        >
                          Hide All
                        </button>
                      </div>
                    </div>

                    <div className="divide-y divide-[var(--line)]">
                      {grp.items.map((item) => {
                        const currentTier = tiers[item.id] || 'NONE';
                        return (
                          <div
                            key={item.id}
                            className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <span className="font-heading font-bold text-xs text-[var(--ink)] block">
                                {item.title}
                              </span>
                              <span className="text-[11px] text-[var(--mut)] block mt-0.5">
                                {item.description}
                              </span>
                            </div>

                            {/* 3-State Segmented Control: Hidden | View Only | View & Edit */}
                            <div className="inline-flex items-center p-1 rounded-xl bg-[var(--card)] border border-[var(--line)] shrink-0 self-start md:self-center">
                              {(
                                [
                                  { id: 'NONE' as AccessTier, label: 'Hidden', icon: EyeOff },
                                  { id: 'VIEW' as AccessTier, label: 'View Only', icon: Eye },
                                  { id: 'EDIT' as AccessTier, label: 'View & Edit', icon: Edit3 },
                                ] as const
                              ).map((opt) => {
                                const OptIcon = opt.icon;
                                const active = currentTier === opt.id;
                                const activeCls =
                                  opt.id === 'EDIT'
                                    ? 'bg-[var(--a)] text-white'
                                    : opt.id === 'VIEW'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-slate-600 text-white';
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setItemTier(item.id, opt.id)}
                                    className={`h-8 px-2.5 rounded-lg text-[11px] font-heading font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                                      active ? activeCls : 'text-[var(--mut)] hover:text-[var(--ink)]'
                                    }`}
                                  >
                                    <OptIcon className="w-3 h-3" />
                                    <span>{opt.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Sticky Submit Footer */}
              <div className="sticky bottom-0 bg-[var(--card)] pt-3 border-t border-[var(--line)] flex items-center justify-between gap-3">
                <div className="text-xs text-[var(--mut)] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--a)]" />
                  <span>Enforced live on UI navigation AND server API endpoints.</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalMode('CLOSED')}
                    className="h-10 px-4 rounded-xl border border-[var(--line)] text-xs font-bold text-[var(--mut)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 px-5 rounded-xl bg-[var(--a)] hover:opacity-95 text-white font-heading font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {saving
                        ? 'Saving...'
                        : modalMode === 'CREATE'
                        ? 'Create User & Activate Access'
                        : 'Save Access Permissions'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

