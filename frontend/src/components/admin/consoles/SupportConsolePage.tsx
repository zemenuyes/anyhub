'use client';

import React, { useCallback, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Spinner } from '@/components/ui/Spinner';
import {
  CheckCircle2, ExternalLink, Eye, HelpCircle, RefreshCw, Sparkles,
} from 'lucide-react';
import { HuntiqLogo } from '@/components/ui/HuntiqLogo';
import { ADMIN_CONSOLES } from '@/lib/admin/consoles';

export default function SupportConsolePage() {
  const router = useRouter();
  const { user, loading: authLoading, logout, hasAdminPermission } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'refunds' | 'appeals'>('all');

  const [refundRequests, setRefundRequests] = useState<any[]>([]);
  const [accountAppeals, setAccountAppeals] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataErrors, setDataErrors] = useState<string[]>([]);
  const canEnter = ADMIN_CONSOLES.support.permissions.some(hasAdminPermission);
  const canViewRefunds = hasAdminPermission('refunds');
  const canViewAppeals = hasAdminPermission('appeals');
  const canViewTransactions = hasAdminPermission('transactions');
  const canViewSellers = hasAdminPermission('sellers');

  useEffect(() => {
    if (!authLoading) {
      if (!user) router.replace('/admin/auth/support');
      else if (!canEnter) router.replace('/admin/dashboard');
    }
  }, [user, authLoading, canEnter, router]);

  const fetchLiveSupportData = useCallback(async () => {
    if (!user?.token) return;
    try {
      setLoadingData(true);
      const results = await Promise.allSettled([
        canViewRefunds ? api.adminGetRefundRequests('all', user.token) : Promise.resolve([]),
        canViewAppeals ? api.adminGetAccountAppeals('all', user.token) : Promise.resolve([]),
      ]);
      const labels = ['Refund requests', 'Account appeals'];
      const errors: string[] = [];
      const getRows = (index: number) => {
        const result = results[index];
        if (result.status === 'rejected') {
          errors.push(`${labels[index]}: ${result.reason instanceof Error ? result.reason.message : 'request failed'}`);
          return [];
        }
        const value = result.value as any;
        const rows = Array.isArray(value) ? value : value?.data;
        return Array.isArray(rows) ? rows : [];
      };
      setRefundRequests(getRows(0));
      setAccountAppeals(getRows(1));
      setDataErrors(errors);
    } catch (err) {
      setDataErrors([err instanceof Error ? err.message : 'Support records could not be loaded.']);
    } finally {
      setLoadingData(false);
      setIsRefreshing(false);
    }
  }, [user?.token, canViewRefunds, canViewAppeals]);

  useEffect(() => {
    void fetchLiveSupportData();
  }, [fetchLiveSupportData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    void fetchLiveSupportData();
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const totalRecords = refundRequests.length + accountAppeals.length;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans selection:bg-blue-500/30 selection:text-blue-200">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-zinc-950/90 backdrop-blur-xl border-b border-zinc-800/80 px-4 lg:px-8 py-3.5">
        <div className="max-w-[1720px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HuntiqLogo size="sm" href="/admin/support" />
            <div className="h-6 w-px bg-zinc-800 hidden sm:block" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-blue-950/60 border border-blue-500/40 text-blue-400">
                  Customer Support & Concierge
                </span>
                <span className="text-xs font-bold text-zinc-400 font-mono">Console</span>
              </div>
              <h1 className="text-base font-bold text-white tracking-tight mt-0.5">
                Customer Support & VIP Concierge Desk
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end md:self-auto">
            <button
              onClick={handleRefresh}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 hover:text-white hover:border-zinc-700 transition-all shadow-sm"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin text-blue-400' : ''} />
              <span>Refresh Desk</span>
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-zinc-400 font-medium truncate max-w-[150px]">
                #{user?.id} {user?.name || 'Support Agent'}
              </span>
            </div>
            <button
              onClick={() => logout()}
              className="px-3 py-1.5 rounded-xl bg-red-950/30 border border-red-800/40 text-red-400 text-xs font-bold hover:bg-red-900/40 transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-[1720px] w-full mx-auto px-4 lg:px-8 py-8 space-y-8">
        
        {dataErrors.length > 0 && (
          <div role="alert" className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-4 text-sm text-amber-200">
            <p className="font-semibold">Some support records are unavailable</p>
            <ul className="mt-2 list-inside list-disc space-y-1">{dataErrors.map((error) => <li key={error}>{error}</li>)}</ul>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {canViewRefunds && <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between text-zinc-400 text-xs font-bold uppercase tracking-wider mb-2">
              <span>Dispute Refund Requests</span>
              <HelpCircle size={16} className="text-rose-400" />
            </div>
            <div className="text-3xl font-black text-white">{refundRequests.length}</div>
            <div className="text-xs text-rose-400 mt-1 font-medium">Refund requests returned by the admin API</div>
          </div>}

          {canViewAppeals && <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between text-zinc-400 text-xs font-bold uppercase tracking-wider mb-2">
              <span>Active Customer Appeals</span>
              <HelpCircle size={16} className="text-amber-400" />
            </div>
            <div className="text-3xl font-black text-white">{accountAppeals.length}</div>
            <div className="text-xs text-amber-400 mt-1 font-medium">Account status appeal reviews</div>
          </div>}

          <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between text-zinc-400 text-xs font-bold uppercase tracking-wider mb-2">
              <span>All listed records</span>
              <CheckCircle2 size={16} className="text-emerald-400" />
            </div>
            <div className="text-3xl font-black text-white">{totalRecords}</div>
            <div className="text-xs text-emerald-400 mt-1 font-medium">Across queues available to this account</div>
          </div>
        </div>

        {/* Live Support Streams */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-zinc-900/70 border border-zinc-800/80 rounded-3xl p-6 shadow-xl space-y-4">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
              <div>
                <h2 className="text-lg font-black text-white tracking-tight">Authorized support case queues</h2>
                <p className="text-xs text-zinc-400">Appeal and refund records appear only when this account has the corresponding permission. Dedicated support tickets and customer messaging are not implemented.</p>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-xs font-bold">
                {(canViewRefunds || canViewAppeals) && <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3 py-1 rounded-lg transition-colors ${activeTab === 'all' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                  All ({totalRecords})
                </button>}
                {canViewRefunds && <button
                  onClick={() => setActiveTab('refunds')}
                  className={`px-3 py-1 rounded-lg transition-colors ${activeTab === 'refunds' ? 'bg-rose-950/80 text-rose-300' : 'text-zinc-400 hover:text-white'}`}
                >
                  Refunds ({refundRequests.length})
                </button>}
                {canViewAppeals && <button
                  onClick={() => setActiveTab('appeals')}
                  className={`px-3 py-1 rounded-lg transition-colors ${activeTab === 'appeals' ? 'bg-amber-950/80 text-amber-300' : 'text-zinc-400 hover:text-white'}`}
                >
                  Appeals ({accountAppeals.length})
                </button>}
              </div>
            </div>

            {loadingData && (
              <div className="py-8 flex justify-center"><Spinner /></div>
            )}

            {!loadingData && totalRecords === 0 && dataErrors.length === 0 && (
              <div className="py-12 text-center text-zinc-500 text-xs">
                No records were returned for the queues available to this account. Support ticket assignment is not available.
              </div>
            )}

            <div className="divide-y divide-zinc-800/60 text-xs">
              
              {/* Refunds Stream */}
              {(activeTab === 'all' || activeTab === 'refunds') && refundRequests.map((r) => (
                <div key={`ref-${r.id}`} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 font-mono text-[10px] uppercase font-bold border border-rose-500/20">
                        Refund Request #{r.id}
                      </span>
                      <span className="text-zinc-500 font-mono text-[10px]">User #{r.requester_id}</span>
                    </div>
                    <div className="text-white font-bold text-sm truncate">
                      {r.reason} • <span className="text-emerald-400">{Number(r.amount).toLocaleString()} ETB</span>
                    </div>
                    <div className="text-zinc-400 text-xs truncate max-w-lg">
                      {r.description}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href="/admin/operations/finance/refunds"
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-bold flex items-center gap-1 transition-all border border-zinc-700"
                    >
                      <Eye size={13} /> Assist Customer
                    </Link>
                  </div>
                </div>
              ))}

              {/* Appeals Stream */}
              {(activeTab === 'all' || activeTab === 'appeals') && accountAppeals.map((a) => (
                <div key={`app-${a.id}`} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 font-mono text-[10px] uppercase font-bold border border-amber-500/20">
                        Appeal Hearing #{a.id}
                      </span>
                      <span className="text-zinc-500 font-mono text-[10px]">User #{a.user_id}</span>
                    </div>
                    <div className="text-white font-bold text-sm truncate">
                      {a.appeal_type}
                    </div>
                    <div className="text-zinc-400 text-xs truncate max-w-lg">
                      {a.reason}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href="/admin/moderation/appeals"
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-bold flex items-center gap-1 transition-all border border-zinc-700"
                    >
                      <Eye size={13} /> Review Case
                    </Link>
                  </div>
                </div>
              ))}

            </div>
          </div>

          {/* Side Shortcuts */}
          <div className="space-y-6">
            <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-3xl p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-black text-white tracking-tight">Support Tools</h2>
              <div className="space-y-2">
                {canViewTransactions && <Link
                  href="/admin/operations/transactions"
                  className="flex items-center justify-between p-3 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 hover:border-emerald-500/40 hover:bg-zinc-800/40 transition-all text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-emerald-400" />
                    <span className="font-bold text-white">Operational Transactions</span>
                  </div>
                  <ExternalLink size={14} className="text-zinc-500" />
                </Link>}

                {canViewSellers && <Link
                  href="/admin/operations/sellers"
                  className="flex items-center justify-between p-3 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 hover:border-amber-500/40 hover:bg-zinc-800/40 transition-all text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <Sparkles size={16} className="text-amber-400" />
                    <span className="font-bold text-white">Merchant Vetting & Tiers</span>
                  </div>
                  <ExternalLink size={14} className="text-zinc-500" />
                </Link>}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
