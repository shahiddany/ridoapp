'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  UserCheck,
  Search,
  Calendar,
  MapPin,
  Phone,
  MessageCircle,
  MessageSquare,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Send,
  RefreshCw,
} from 'lucide-react';
import { getActiveUser } from '@/data/userAuth';
import { startOrOpenConversation } from '@/data/chatEngine';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';

export interface PartnerHireRidoDriverHubProps {
  partnerUser?: any;
  partnerRole: 'LISTER' | 'PROVIDER';
  partnerServiceLabel: string;
  partnerBusinessName: string;
  partnerCity?: string;
  /** Strictly controls visibility: ONLY true when the partner's service includes a driver option */
  serviceIncludesDriverOption: boolean;
  /** Partner's own vehicles/routes so they can pick which fleet asset needs a driver */
  fleetOptions?: Array<{ id: string; label: string }>;
  accentColor?: 'emerald' | 'teal' | 'violet' | 'orange';
}

interface RidoListedDriver {
  id: string;
  user_id: string;
  name: string;
  city: string;
  experience_years: number;
  duty_status: string;
  daily_12h_rate_pkr: number;
  outstation_daily_rate_pkr: number;
  monthly_rate_pkr: number;
  driver_phone: string;
  cnic_number?: string | null;
  license_number?: string | null;
  license_category?: string | null;
  vehicle_expertise?: string[];
  languages?: string[];
  is_verified_partner?: boolean;
  is_featured?: boolean;
}

export function PartnerHireRidoDriverHub({
  partnerRole,
  partnerServiceLabel,
  partnerBusinessName,
  partnerCity = 'Karachi',
  serviceIncludesDriverOption,
  fleetOptions = [],
  accentColor = 'emerald',
}: PartnerHireRidoDriverHubProps) {
  const router = useRouter();
  const [drivers, setDrivers] = useState<RidoListedDriver[]>([]);
  const [myHireRequests, setMyHireRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [cityFilter, setCityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedDriver, setSelectedDriver] = useState<RidoListedDriver | null>(null);
  const [selectedFleetLabel, setSelectedFleetLabel] = useState<string>('');
  const [dutyType, setDutyType] = useState<'LOCAL_12H' | 'OUTSTATION' | 'MONTHLY_DEDICATED'>('LOCAL_12H');
  const [startDate, setStartDate] = useState<string>('');
  const [durationDays, setDurationDays] = useState<number>(1);

  useEffect(() => {
    setStartDate(new Date().toISOString().slice(0, 10));
  }, []);
  const [hireReason, setHireReason] = useState<string>('');
  const [offeredAmount, setOfferedAmount] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = async () => {
    if (!serviceIncludesDriverOption) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [drvRes, bkgRes] = await Promise.all([
        fetch(`/api/drivers?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) =>
          r.ok ? r.json() : null
        ),
        fetch(`/api/bookings?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' }).then((r) =>
          r.ok ? r.json() : null
        ),
      ]);
      if (drvRes?.success && Array.isArray(drvRes.drivers)) {
        setDrivers(drvRes.drivers);
      }
      const user = getActiveUser();
      if (bkgRes?.success && Array.isArray(bkgRes.bookings) && user) {
        setMyHireRequests(
          bkgRes.bookings.filter(
            (b: any) =>
              String(b.service_type || '').toUpperCase() === 'HIRE_A_DRIVER' &&
              String(b.customer_id || '') === String(user.id)
          )
        );
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [serviceIncludesDriverOption]);

  useEffect(() => {
    if (fleetOptions.length > 0 && !selectedFleetLabel) {
      setSelectedFleetLabel(fleetOptions[0].label);
    }
  }, [fleetOptions, selectedFleetLabel]);

  // Strict privacy & business rule: hide GoRido driver details & hiring if this partner's service does NOT include a driver option!
  if (!serviceIncludesDriverOption) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-800 block font-bold">
            GoRido Driver Directory Hidden (Self-Drive Only Fleet)
          </strong>
          <p className="mt-0.5 text-[11px] text-slate-500">
            GoRido-listed Independent Captain details and direct hiring are available exclusively when your fleet includes at least one vehicle offering &ldquo;With Driver&rdquo; or &ldquo;Both (With &amp; Without Driver)&rdquo; service.
          </p>
        </div>
      </div>
    );
  }

  const cities = useMemo(() => {
    const s = new Set<string>();
    drivers.forEach((d) => {
      if (d.city) s.add(d.city);
    });
    return ['ALL', ...Array.from(s)];
  }, [drivers]);

  const filteredDrivers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return drivers.filter((d) => {
      if (d.duty_status === 'OFFLINE') return false;
      if (cityFilter !== 'ALL' && (d.city || '').toLowerCase() !== cityFilter.toLowerCase()) return false;
      if (!q) return true;
      return (
        (d.name || '').toLowerCase().includes(q) ||
        (d.city || '').toLowerCase().includes(q) ||
        (d.license_category || '').toLowerCase().includes(q) ||
        (Array.isArray(d.vehicle_expertise) && d.vehicle_expertise.some((v) => v.toLowerCase().includes(q)))
      );
    });
  }, [drivers, cityFilter, searchQuery]);

  const accentBtn =
    accentColor === 'teal'
      ? 'bg-teal-700 hover:bg-teal-800'
      : accentColor === 'violet'
      ? 'bg-violet-700 hover:bg-violet-800'
      : accentColor === 'orange'
      ? 'bg-orange-700 hover:bg-orange-800'
      : 'bg-emerald-700 hover:bg-emerald-800';

  const handleOpenHireForm = (drv: RidoListedDriver) => {
    setSelectedDriver(drv);
    setDutyType('LOCAL_12H');
    setDurationDays(1);
    setOfferedAmount(String(Math.round(Number(drv.daily_12h_rate_pkr || 3000))));
    setHireReason(
      `Need verified captain for ${selectedFleetLabel || partnerServiceLabel} duty (${partnerBusinessName})`
    );
  };

  const handleDutyTypeChange = (nextType: 'LOCAL_12H' | 'OUTSTATION' | 'MONTHLY_DEDICATED') => {
    setDutyType(nextType);
    if (!selectedDriver) return;
    if (nextType === 'LOCAL_12H') {
      setDurationDays(1);
      setOfferedAmount(String(Math.round(Number(selectedDriver.daily_12h_rate_pkr || 3000))));
    } else if (nextType === 'OUTSTATION') {
      setDurationDays(2);
      setOfferedAmount(String(Math.round(Number(selectedDriver.outstation_daily_rate_pkr || 4000) * 2)));
    } else {
      setDurationDays(30);
      setOfferedAmount(String(Math.round(Number(selectedDriver.monthly_rate_pkr || 45000))));
    }
  };

  const handleSubmitHireRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDriver) return;
    if (!hireReason.trim()) {
      alert('Please specify why / for which duty you are hiring this GoRido driver.');
      return;
    }
    setSubmitting(true);
    const startDt = startDate || new Date().toISOString().slice(0, 10);
    const endObj = new Date(startDt);
    endObj.setDate(endObj.getDate() + Math.max(0, durationDays - 1));
    const endDt = endObj.toISOString().slice(0, 10);
    const amountPkr = Math.max(0, Number(offeredAmount) || Number(selectedDriver.daily_12h_rate_pkr || 3000));

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          driverId: selectedDriver.user_id,
          listerId: selectedDriver.user_id,
          listingId: selectedDriver.id,
          listingTitle: `Captain: ${selectedDriver.name}`,
          serviceType: 'HIRE_A_DRIVER',
          startDate: startDt,
          endDate: endDt,
          pickupLocation: partnerCity || selectedDriver.city,
          dropoffLocation: `${partnerServiceLabel}: ${selectedFleetLabel || partnerCity}`,
          totalAmountPkr: amountPkr,
          dutyType,
          vehicleProvided: selectedFleetLabel || `${partnerBusinessName} Fleet Vehicle`,
          specialRequests: `[${partnerBusinessName} · ${partnerServiceLabel}] ${hireReason.trim()}`,
          metadata: {
            hiredByPartner: true,
            partnerRole,
            partnerServiceLabel,
            partnerBusinessName,
            assignedFleetAsset: selectedFleetLabel || null,
            hireReason: hireReason.trim(),
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        alert(data?.error || 'Could not send hire request to GoRido driver.');
        setSubmitting(false);
        return;
      }
      setNotice(
        `✅ Hire request (${data.booking?.booking_reference}) sent to ${selectedDriver.name}! They see your business name & duty details and can Accept, Decline, or Reply.`
      );
      setSelectedDriver(null);
      await loadData();
      setTimeout(() => setNotice(null), 5000);
    } catch {
      alert('Network error while sending driver hire request.');
    }
    setSubmitting(false);
  };

  const handleOpenChatWithDriver = (drvUserId: string, drvName: string, drvPhone: string, ref?: string) => {
    const user = getActiveUser();
    if (!user) return;
    const convId = startOrOpenConversation({
      currentUser: user,
      partnerId: drvUserId,
      partnerName: drvName,
      partnerRole: 'DRIVER',
      partnerPhone: drvPhone || '',
      about: `Partner Driver Hire (${partnerBusinessName})${ref ? ` · ${ref}` : ''}`,
      bookingRef: ref,
      initialGreeting: `Assalam-o-Alaikum ${drvName}! This is ${partnerBusinessName} (${partnerServiceLabel}) on GoRido regarding hiring you for a driving duty.`,
    });
    router.push(`/inbox?conv=${convId}`);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-5 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-extrabold uppercase mb-1">
            <UserCheck className="w-3 h-3" /> GoRido Verified Independent Captains Marketplace
          </div>
          <h3 className="font-extrabold text-base text-slate-900">
            Hire GoRido-Listed Drivers for Your {partnerServiceLabel} Fleet
          </h3>
          <p className="text-slate-500 mt-0.5">
            Send a formal duty request to any live GoRido Independent Driver. The driver sees <strong>who</strong> requested ({partnerBusinessName}) and <strong>why</strong>, and can accept, decline, or message you back.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer self-start shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Drivers</span>
        </button>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
          {notice}
        </div>
      )}

      {/* Active Partner -> Driver Requests Status Strip */}
      {myHireRequests.length > 0 && (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
          <h4 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">
            Your Sent Driver Hire Requests &amp; Driver Responses ({myHireRequests.length})
          </h4>
          <div className="space-y-2">
            {myHireRequests.map((req) => {
              const st = String(req.booking_status || 'PENDING').toUpperCase();
              const isAccepted = st === 'CONFIRMED' || st === 'ACTIVE' || st === 'COMPLETED';
              const isDeclined = st === 'DECLINED' || st === 'CANCELLED';
              return (
                <div
                  key={req.id}
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    isAccepted
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : isDeclined
                      ? 'bg-rose-50/60 border-rose-200'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[11px] bg-white px-2 py-0.5 rounded border border-slate-200">
                        {req.booking_reference}
                      </span>
                      <strong className="text-slate-900 text-xs">
                        {req.driver_user_name || req.listing_title || 'GoRido Captain'}
                      </strong>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isAccepted
                            ? 'bg-emerald-600 text-white'
                            : isDeclined
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {isAccepted ? '✓ ACCEPTED BY DRIVER' : isDeclined ? '✕ DECLINED' : '⏳ AWAITING DRIVER RESPONSE'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Duty: <strong>{req.vehicle_provided || 'Fleet Vehicle'}</strong> · {String(req.start_date || '').slice(0, 10)} ({req.days || 1}d) · PKR {Number(req.total_amount_pkr || 0).toLocaleString()}
                    </p>
                    {req.driver_response_note && (
                      <p className="text-[11px] text-indigo-800 font-semibold">
                        Driver Response: &ldquo;{req.driver_response_note}&rdquo;
                      </p>
                    )}
                    {isAccepted && req.driver_user_phone && (
                      <p className="text-[11px] text-emerald-800 font-bold">
                        Direct Driver Phone Unlocked: <span className="font-mono">{req.driver_user_phone}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {req.driver_id && (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenChatWithDriver(
                            String(req.driver_id),
                            req.driver_user_name || req.listing_title || 'Driver',
                            req.driver_user_phone || '',
                            req.booking_reference
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message</span>
                      </button>
                    )}
                    {req.driver_user_phone && (
                      <a
                        href={`https://wa.me/${String(req.driver_user_phone).replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & City Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input suppressHydrationWarning
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search GoRido drivers by name, city, licence (LTV/HTV/PSV), or vehicle expertise..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
          />
        </div>
        <select suppressHydrationWarning
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="p-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800"
        >
          {cities.map((c) => (
            <option key={c} value={c}>
              {c === 'ALL' ? 'All Cities' : c}
            </option>
          ))}
        </select>
      </div>

      {/* Inline Hire Form when a driver is chosen */}
      {selectedDriver && (
        <form suppressHydrationWarning
          onSubmit={handleSubmitHireRequest}
          className="p-4 sm:p-5 rounded-2xl bg-sky-50/70 border-2 border-sky-300 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-black uppercase text-sky-800">
                Send Official Partner Duty Request
              </span>
              <h4 className="font-extrabold text-sm text-slate-900">
                Hiring {selectedDriver.name} ({selectedDriver.city}) — requested by {partnerBusinessName}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDriver(null)}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Duty Scope</label>
              <select suppressHydrationWarning
                value={dutyType}
                onChange={(e) => handleDutyTypeChange(e.target.value as any)}
                className="w-full p-2.5 rounded-xl bg-white border border-slate-300 font-bold text-slate-900"
              >
                <option value="LOCAL_12H">City Duty (12-Hour Shift)</option>
                <option value="OUTSTATION">Outstation / Highway Trip</option>
                <option value="MONTHLY_DEDICATED">Monthly Contract Driver</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Fleet Vehicle / Route</label>
              {fleetOptions.length > 0 ? (
                <select suppressHydrationWarning
                  value={selectedFleetLabel}
                  onChange={(e) => setSelectedFleetLabel(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-white border border-slate-300 font-bold text-slate-900"
                >
                  {fleetOptions.map((opt) => (
                    <option key={opt.id} value={opt.label}>
                      {opt.label}
                    </option>
                  ))}
                  <option value={`${partnerBusinessName} Pool Vehicle`}>Other Pool Vehicle</option>
                </select>
              ) : (
                <input suppressHydrationWarning
                  type="text"
                  value={selectedFleetLabel}
                  onChange={(e) => setSelectedFleetLabel(e.target.value)}
                  placeholder="e.g. Honda Civic / Hiace Van"
                  className="w-full p-2.5 rounded-xl bg-white border border-slate-300 text-slate-900"
                />
              )}
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Start Date &amp; Days</label>
              <div className="flex items-center gap-1.5">
                <input suppressHydrationWarning
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="flex-1 p-2 rounded-xl bg-white border border-slate-300 text-slate-900"
                />
                <input suppressHydrationWarning
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value) || 1))}
                  className="w-16 p-2 rounded-xl bg-white border border-slate-300 font-bold text-center text-slate-900"
                  title="Days"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">
                Why / Duty Instructions (Shown Directly to Driver) *
              </label>
              <input suppressHydrationWarning
                type="text"
                required
                value={hireReason}
                onChange={(e) => setHireReason(e.target.value)}
                placeholder="e.g. Need experienced chauffeur for corporate client booking in Lahore (9 AM reporting)"
                className="w-full p-2.5 rounded-xl bg-white border border-slate-300 text-slate-900"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Offered Payout (PKR) *</label>
              <input suppressHydrationWarning
                type="number"
                min={500}
                required
                value={offeredAmount}
                onChange={(e) => setOfferedAmount(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-white border border-slate-300 font-mono font-bold text-emerald-800"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2.5 rounded-xl text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${accentBtn}`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Sending Request...' : 'Send Official Hire Request to Driver'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Live GoRido Drivers Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2].map((i) => (
            <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 animate-pulse space-y-2">
              <div className="h-4 w-40 bg-slate-200 rounded" />
              <div className="h-3 w-64 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : filteredDrivers.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-slate-500">
          No active GoRido-listed independent drivers match your filter right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredDrivers.map((drv) => (
            <div
              key={drv.id}
              className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <strong className="text-sm font-extrabold text-slate-900">{drv.name}</strong>
                    {drv.is_verified_partner && <BlueVerifiedBadge verified size={14} showText={false} />}
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-mono font-bold text-[10px] text-slate-700">
                      {drv.license_category || 'LTV'}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      drv.duty_status === 'BUSY'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {drv.duty_status === 'BUSY' ? 'On Trip' : 'Available'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-0.5 font-semibold">
                    <MapPin className="w-3 h-3 text-slate-400" /> {drv.city || 'Pakistan'}
                  </span>
                  <span>· {drv.experience_years || 5} yrs exp</span>
                  {drv.driver_phone && (
                    <span>
                      · Phone: <strong className="font-mono text-slate-800">{drv.driver_phone}</strong>
                    </span>
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-[11px] pt-1">
                  <span className="px-2 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-800">
                    12h City: PKR {Number(drv.daily_12h_rate_pkr || 3000).toLocaleString()}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-800">
                    Outstation: PKR {Number(drv.outstation_daily_rate_pkr || 4000).toLocaleString()}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-800">
                    Monthly: PKR {Number(drv.monthly_rate_pkr || 45000).toLocaleString()}
                  </span>
                </div>

                {(drv.cnic_number || drv.license_number) && (
                  <p className="text-[10px] text-slate-500 font-mono">
                    ID: {drv.cnic_number || '****'} · Licence: {drv.license_number || '****'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => handleOpenHireForm(drv)}
                  className={`flex-1 py-2 px-3 rounded-xl text-white font-extrabold text-xs cursor-pointer ${accentBtn}`}
                >
                  + Send Official Duty Request
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenChatWithDriver(drv.user_id, drv.name, drv.driver_phone)}
                  className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Chat</span>
                </button>
                {drv.driver_phone && (
                  <a
                    href={`tel:${drv.driver_phone.replace(/[^0-9+]/g, '')}`}
                    className="py-2 px-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold inline-flex items-center"
                    title="Call Driver"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
