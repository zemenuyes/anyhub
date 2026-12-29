'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Search, Bell, Plus, Menu, ShieldCheck, Monitor, Terminal, ExternalLink, X, RefreshCw, Sun, Moon } from 'lucide-react';
import { GlobalSearchModal } from './GlobalSearchModal';
import { NotificationDrawer } from './NotificationDrawer';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { api } from '@/lib/api';

interface AdminHeaderTopBarProps {
  onOpenWizard: () => void;
  onToggleMobileSidebar?: () => void;
}

interface SecurityTelemetry {
  admin_id: number;
  admin_name?: string;
  name?: string;
  admin_role: string;
  client_ip?: string;
  ip_address?: string;
  device_name?: string;
  is_trusted_device?: boolean;
  is_trusted?: boolean;
  shift_code?: string;
  workstation_code?: string;
  session_id?: number;
  security_zones?: Array<{ zone_code: string; zone_name: string; granted_at?: string }>;
}

export function AdminHeaderTopBar({
  onOpenWizard,
  onToggleMobileSidebar,
}: AdminHeaderTopBarProps) {
  const { user, hasAdminPermission } = useAuth();
  const { adminTheme, toggleAdminTheme } = useTheme();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isTelemetryOpen, setIsTelemetryOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<SecurityTelemetry | null>(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const telemetryDropdownRef = useRef<HTMLDivElement>(null);
  const canOpenSecurityConsole = hasAdminPermission('trust_safety') || hasAdminPermission('logs');

  const fetchTelemetry = async () => {
    if (!user?.token) return;
    setLoadingTelemetry(true);
    try {
      const data = await api.adminGetSecurityTelemetryMe(user.token);
      setTelemetry(data && typeof data === 'object' ? data : null);
    } catch {
      setTelemetry(null);
    } finally {
      setLoadingTelemetry(false);
    }
  };

  useEffect(() => {
    void fetchTelemetry();
    const interval = setInterval(() => void fetchTelemetry(), 30000);
    return () => clearInterval(interval);
  }, [user?.token]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (telemetryDropdownRef.current && !telemetryDropdownRef.current.contains(event.target as Node)) {
        setIsTelemetryOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
      <header className="adm-topbar sticky top-0 z-30 w-full border-b px-3 sm:px-6 lg:px-8 py-2.5 transition-all">
        <div className="flex items-center justify-between gap-3">

          {/* Mobile navigation */}
          <div className="flex items-center gap-2 sm:gap-3">
            {onToggleMobileSidebar && (
              <button
                type="button"
                onClick={onToggleMobileSidebar}
                className="lg:hidden p-2 rounded-xl border border-slate-800 bg-[#0E1B33] text-slate-300 hover:text-white hover:bg-slate-800 transition-colors tap-bounce active:scale-95"
                aria-label="Toggle navigation menu"
              >
                <Menu size={18} />
              </button>
            )}

          </div>

          {/* Center: Command Palette Global Search Trigger */}
          <div className="flex-1 max-w-md hidden md:block">
            <button
              onClick={() => setIsSearchOpen(true)}
              className="w-full flex items-center justify-between px-4 py-2 bg-[#0E1B33]/80 hover:bg-[#0E1B33] border border-slate-800/80 rounded-xl text-slate-400 text-xs font-medium transition-all group"
            >
              <div className="flex items-center gap-2.5">
                <Search size={15} className="text-slate-400 group-hover:text-[#38A5FF] transition-colors" />
                <span>Search Products, Properties, Users, Audit...</span>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="px-2 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-800 border border-slate-700 rounded-md">
                  ⌘K
                </kbd>
              </div>
            </button>
          </div>

          {/* Right: Security Telemetry Badge + Quick Action + Notifications */}
          <div className="flex items-center gap-2 sm:gap-3">

            {/* Current admin session details */}
            <div className="relative" ref={telemetryDropdownRef}>
              <button
                type="button"
                onClick={() => setIsTelemetryOpen(!isTelemetryOpen)}
                className="flex items-center gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 bg-[#071324] hover:bg-[#0b1d38] border border-cyan-500/30 hover:border-cyan-400/50 rounded-xl text-xs transition-all shadow-sm group"
                title="Current admin session details"
              >
                <div className="relative flex items-center justify-center">
                  <span className={`w-2 h-2 rounded-full relative ${telemetry ? 'bg-emerald-500' : 'bg-zinc-500'}`} />
                </div>
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono">
                  <span className="text-cyan-400 font-bold">#{telemetry?.admin_id ?? user?.id ?? '—'}</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-amber-400 font-semibold uppercase text-[10px] tracking-wide">
                    {telemetry?.admin_role ?? user?.adminRole ?? 'Role unavailable'}
                  </span>
                  <span className="text-slate-600 hidden md:inline">•</span>
                  <span className="text-indigo-300 font-mono hidden md:inline text-[10px]">
                    {telemetry?.shift_code || 'Not reported'}
                  </span>
                  <span className="text-slate-600 hidden xl:inline">•</span>
                  <span className="text-emerald-400 hidden xl:inline text-[10px]">
                    {telemetry?.workstation_code || 'Not reported'}
                  </span>
                </div>
                <ShieldCheck size={14} className="text-cyan-400 shrink-0 ml-0.5 group-hover:scale-110 transition-transform" />
              </button>

              {/* Telemetry Details Popover */}
              {isTelemetryOpen && (
                <div className="absolute top-full right-0 mt-2 w-80 sm:w-96 bg-[#0a1628] border border-cyan-500/40 rounded-2xl shadow-2xl p-4 z-50 animate-in fade-in slide-in-from-top-2">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <ShieldCheck size={16} className="text-cyan-400" />
                      <span className="text-xs font-bold text-white uppercase tracking-wider">
                        Admin Session Details
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={fetchTelemetry}
                        className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
                        title="Refresh Telemetry"
                      >
                        <RefreshCw size={13} className={loadingTelemetry ? 'animate-spin' : ''} />
                      </button>
                      <button
                        onClick={() => setIsTelemetryOpen(false)}
                        className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Identity Tuple Matrix */}
                  <div className="mt-3 space-y-2 font-mono text-xs">
                    <div className="p-2.5 bg-[#050e1c] rounded-xl border border-slate-800/80 flex items-center justify-between">
                      <span className="text-slate-400 text-[11px]">Administrator</span>
                      <span className="text-cyan-300 font-bold">
                        #{telemetry?.admin_id ?? user?.id} ({telemetry?.name ?? telemetry?.admin_name ?? user?.name ?? 'Admin'})
                      </span>
                    </div>

                    <div className="p-2.5 bg-[#050e1c] rounded-xl border border-slate-800/80 flex items-center justify-between">
                      <span className="text-slate-400 text-[11px]">Governance Role</span>
                      <span className="text-amber-400 font-bold uppercase text-[11px]">
                        {telemetry?.admin_role ?? user?.adminRole}
                      </span>
                    </div>

                    <div className="p-2.5 bg-[#050e1c] rounded-xl border border-slate-800/80 flex items-center justify-between">
                      <span className="text-slate-400 text-[11px]">Operational Shift</span>
                      <span className="text-indigo-400 font-bold uppercase text-[11px] px-2 py-0.5 rounded bg-indigo-950/60 border border-indigo-500/30">
                        {telemetry?.shift_code ?? 'Not reported'}
                      </span>
                    </div>

                    <div className="p-2.5 bg-[#050e1c] rounded-xl border border-slate-800/80 flex items-center justify-between">
                      <span className="text-slate-400 text-[11px]">Terminal Workstation</span>
                      <div className="flex items-center gap-1.5">
                        <Terminal size={12} className="text-emerald-400" />
                        <span className="text-emerald-400 font-bold text-[11px]">
                          {telemetry?.workstation_code ?? 'Not reported'}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 bg-[#050e1c] rounded-xl border border-slate-800/80 flex items-center justify-between">
                      <span className="text-slate-400 text-[11px]">Client IP Address</span>
                      <span className="text-emerald-400 font-bold">
                        {telemetry?.ip_address ?? telemetry?.client_ip ?? 'Not reported'}
                      </span>
                    </div>

                    <div className="p-2.5 bg-[#050e1c] rounded-xl border border-slate-800/80 flex items-center justify-between">
                      <span className="text-slate-400 text-[11px]">Device Hardware</span>
                      <div className="flex items-center gap-1.5">
                        <Monitor size={12} className={telemetry?.is_trusted_device || telemetry?.is_trusted ? 'text-emerald-400' : 'text-amber-400'} />
                        <span className={`text-[10px] font-bold ${telemetry?.is_trusted_device || telemetry?.is_trusted ? 'text-emerald-300' : 'text-slate-300'}`}>
                          {telemetry?.device_name || (telemetry?.is_trusted_device === undefined && telemetry?.is_trusted === undefined
                            ? 'Not reported'
                            : telemetry.is_trusted_device || telemetry.is_trusted ? 'Trusted device' : 'Untrusted device')}
                        </span>
                      </div>
                    </div>

                    {/* Active Sub-Security Zones */}
                    <div className="p-2.5 bg-[#050e1c] rounded-xl border border-slate-800/80">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-slate-400 text-[11px]">Delegated Sub-Security Zones</span>
                        <span className="text-[10px] text-cyan-400 font-bold">
                          {telemetry?.security_zones?.length ?? 0} Active
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {telemetry?.security_zones && telemetry.security_zones.length > 0 ? (
                          telemetry.security_zones.map((z) => (
                            <span
                              key={z.zone_code}
                              className="px-2 py-0.5 bg-cyan-950/80 border border-cyan-500/40 rounded-lg text-[10px] text-cyan-300 font-bold"
                            >
                              {z.zone_code}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-slate-500 italic">{telemetry ? 'No sub-security zones assigned' : 'Session data unavailable'}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer link to full security console */}
                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 font-mono">
                      Session: #{telemetry?.session_id ?? 'Not reported'}
                    </span>
                    {canOpenSecurityConsole && <Link
                      href="/admin/security"
                      onClick={() => setIsTelemetryOpen(false)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-400 hover:text-cyan-300"
                    >
                      Security Console
                      <ExternalLink size={11} />
                    </Link>}
                  </div>
                </div>
              )}
            </div>

            {/* Search Trigger for Mobile */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="md:hidden p-2 bg-[#0E1B33] hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl"
              aria-label="Search"
            >
              <Search size={18} />
            </button>

            {/* Quick Action Button */}
            <button
              onClick={onOpenWizard}
              className="flex items-center gap-2 px-3 py-2 bg-[#1769E0] hover:bg-[#1055BD] text-white rounded-xl text-xs font-extrabold shadow-sm shadow-[#1769E0]/25 transition-all tap-bounce active:scale-95"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">New Listing</span>
            </button>

            {/* Independent Admin Light/Dark Appearance Switch */}
            <button
              type="button"
              onClick={toggleAdminTheme}
              className="p-2 bg-[#0E1B33] hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-white rounded-xl transition-colors tap-bounce"
              aria-label={`Switch admin to ${adminTheme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Admin Appearance: ${adminTheme === 'dark' ? 'Dark' : 'Light'}`}
            >
              {adminTheme === 'dark' ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-sky-300" />}
            </button>

            {/* Notification Drawer Bell */}
            <button
              onClick={() => setIsNotifOpen(true)}
              className="relative p-2 bg-[#0E1B33] hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl transition-all"
              title="Notifications & Queue"
            >
              <Bell size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Global Modals */}
      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      <NotificationDrawer isOpen={isNotifOpen} onClose={() => setIsNotifOpen(false)} />
    </>
  );
}
