import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { getAuthToken } from '../../utils/auth';

export const authHeaders = (): Record<string, string> => {
  const token = getAuthToken();
  return token ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } : { 'Content-Type': 'application/json' };
};

export const ViewerLoading: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex w-full flex-col items-center justify-center py-24">
    <div className="h-9 w-9 animate-spin rounded-full border-3 border-emerald-500 border-t-transparent mb-3" />
    <p className="text-xs font-semibold text-slate-500">{label}</p>
  </div>
);

export const ViewerError: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
    <AlertTriangle size={15} /><span>{message}</span>
  </div>
);

export const ViewerLiveBanner: React.FC<{
  icon: React.ReactNode;
  iconBg?: string;
  title: string;
  badge: string;
  subtitle: string;
  lastSync: Date;
  refreshing: boolean;
  onRefresh: () => void;
}> = ({ icon, iconBg = 'bg-slate-100 text-slate-600', title, badge, subtitle, lastSync, refreshing, onRefresh }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
    <div className="flex items-center gap-3">
      <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconBg}`}>{icon}</div>
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold text-slate-900">{title}</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600">{badge}</span>
        </div>
        <p className="text-[11px] text-slate-400">{subtitle}</p>
      </div>
    </div>
    <div className="flex items-center gap-3">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <span>Live Sync • {lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
      </div>
      <button type="button" onClick={onRefresh} disabled={refreshing}
        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 cursor-pointer">
        <RefreshCw size={13} className={refreshing ? 'animate-spin text-emerald-600' : ''} />
        <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
      </button>
    </div>
  </div>
);
