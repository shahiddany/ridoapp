'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AlertCircle, CheckCircle2, WifiOff, Wifi, RefreshCw } from 'lucide-react';

export interface AuthConnectivityState {
  isConnected: boolean;
  justRestored: boolean;
  checkingConnection: boolean;
  markNetworkFailure: () => void;
  recheckNow: () => Promise<boolean>;
}

/**
 * Monitors both browser online/offline state AND real server reachability
 * (catches "almost disconnected" / dead Wi-Fi / packet-drop situations).
 * Automatically recovers as soon as internet stabilizes.
 */
export function useAuthConnectivity(): AuthConnectivityState {
  // Always initialize to `true` so initial client hydration matches SSR 100%;
  // `useEffect` immediately syncs `navigator.onLine` and probes `/api/auth/register` after mount.
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [justRestored, setJustRestored] = useState<boolean>(false);
  const [checkingConnection, setCheckingConnection] = useState<boolean>(false);
  const wasDisconnectedRef = useRef<boolean>(false);
  const restoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markConnected = useCallback(() => {
    setIsConnected(true);
    if (wasDisconnectedRef.current) {
      wasDisconnectedRef.current = false;
      setJustRestored(true);
      if (restoreTimerRef.current) clearTimeout(restoreTimerRef.current);
      restoreTimerRef.current = setTimeout(() => {
        setJustRestored(false);
      }, 3500);
    }
  }, []);

  const markNetworkFailure = useCallback(() => {
    wasDisconnectedRef.current = true;
    setJustRestored(false);
    setIsConnected(false);
  }, []);

  const probeServer = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined') return true;
    if (!navigator.onLine) {
      markNetworkFailure();
      return false;
    }

    setCheckingConnection(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    try {
      const res = await fetch(`/api/auth/register?ping=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok || res.status < 500) {
        markConnected();
        return true;
      }
      markNetworkFailure();
      return false;
    } catch {
      clearTimeout(timeoutId);
      markNetworkFailure();
      return false;
    } finally {
      setCheckingConnection(false);
    }
  }, [markConnected, markNetworkFailure]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!navigator.onLine) {
      markNetworkFailure();
    } else {
      probeServer();
    }

    const handleOnline = () => {
      probeServer();
    };

    const handleOffline = () => {
      markNetworkFailure();
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        probeServer();
      }
    };

    const navConn = (navigator as any)?.connection;
    const handleConnectionChange = () => {
      if (!navigator.onLine || (navConn && navConn.downlink === 0)) {
        probeServer();
      } else {
        probeServer();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    if (navConn && typeof navConn.addEventListener === 'function') {
      navConn.addEventListener('change', handleConnectionChange);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (navConn && typeof navConn.removeEventListener === 'function') {
        navConn.removeEventListener('change', handleConnectionChange);
      }
      if (restoreTimerRef.current) clearTimeout(restoreTimerRef.current);
    };
  }, [markNetworkFailure, probeServer]);

  // Fast auto-recovery polling (every 3s) while disconnected; gentle check (every 15s) while visible & connected
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const intervalMs = isConnected ? 15000 : 3000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible' && isConnected) {
        return;
      }
      probeServer();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isConnected, probeServer]);

  return {
    isConnected,
    justRestored,
    checkingConnection,
    markNetworkFailure,
    recheckNow: probeServer,
  };
}

interface AuthBottomFeedbackProps {
  error: string | null;
  notice?: string | null;
  isConnected: boolean;
  justRestored: boolean;
  checkingConnection: boolean;
  onRetryConnection: () => void;
  children: React.ReactNode; // The Login or Register submit button
}

/**
 * Renders form errors, notices, and live internet status directly at the bottom
 * right next to the Submit button — and hides the Submit button whenever
 * internet is disconnected or unreachable.
 */
export function AuthBottomFeedback({
  error,
  notice,
  isConnected,
  justRestored,
  checkingConnection,
  onRetryConnection,
  children,
}: AuthBottomFeedbackProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if ((error || !isConnected) && containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [error, isConnected]);

  return (
    <div ref={containerRef} className="flex flex-col gap-3">
      {notice && isConnected && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {justRestored && isConnected && (
        <div
          role="status"
          className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-[#0B6B4F] text-xs font-bold flex items-center gap-2 animate-in fade-in duration-200"
        >
          <Wifi className="w-4 h-4 text-[#0B6B4F] shrink-0" />
          <span>Internet connection restored — You can continue now.</span>
        </div>
      )}

      {error && isConnected && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2.5 animate-in fade-in duration-200"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span className="leading-snug">{error}</span>
        </div>
      )}

      {!isConnected ? (
        <div
          role="alert"
          data-testid="auth-no-internet-box"
          className="p-4 rounded-2xl bg-[#0F172A] border border-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md animate-in fade-in duration-200"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5">
              <WifiOff className="w-4 h-4 text-amber-400 animate-pulse" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-extrabold text-amber-300">
                No internet connection
              </p>
              <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                Your internet is disconnected or too weak. Please check Wi-Fi or mobile data — the button will appear automatically once connected.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={checkingConnection}
            onClick={onRetryConnection}
            className="h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingConnection ? 'animate-spin' : ''}`} />
            <span>{checkingConnection ? 'Checking...' : 'Retry'}</span>
          </button>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

