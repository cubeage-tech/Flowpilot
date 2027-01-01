import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Search, Layers, CheckCircle2, Clock, Zap, Calendar } from 'lucide-react';
import { apiUrl } from '../../config/api';
import { authHeaders, ViewerError, ViewerLiveBanner, ViewerLoading } from './viewerShared';

interface SprintItem {
  id: number; projectId?: number; project: string; sprint: string; sprintNumber?: number; status: string;
  done: number; inProgress: number; todo: number; totalTasks: number; completion: number;
  committedPoints: number; completedPoints: number; pointsCompletion: number;
  startDate?: string | null; endDate?: string | null; daysRemaining: number; health: string;
}

interface SprintStatusOverview {
  activeSprintsCount: number; totalTasksCompleted: number; totalTasksRemaining: number; totalTasks: number;
  overallCompletionRate: number; totalStoryPointsCommitted: number; totalStoryPointsCompleted: number;
  sprints: SprintItem[];
}

const API_URL = apiUrl('/api/viewer/sprint-status');

const statusBadge = (status: string) => {
  const s = status.toLowerCase();
  if (s.includes('active')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (s.includes('complete') || s.includes('done')) return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

const healthBadge = (health: string) => {
  const h = health.toLowerCase();
  if (h.includes('track') || h.includes('complete')) return 'bg-emerald-50 text-emerald-600 border-emerald-200';
  if (h.includes('progress')) return 'bg-teal-50 text-teal-600 border-teal-200';
  if (h.includes('risk') || h.includes('attention')) return 'bg-amber-50 text-amber-600 border-amber-200';
  return 'bg-slate-100 text-slate-600 border-slate-200';
};

const barColor = (c: number) => (c >= 70 ? 'bg-emerald-500' : c >= 40 ? 'bg-amber-500' : 'bg-indigo-500');

export const ViewerSprintStatus: React.FC = () => {
  const [data, setData] = useState<SprintStatusOverview | null>(null);
  const hasDataRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastSync, setLastSync] = useState<Date>(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PLANNED' | 'COMPLETED'>('ALL');

  const loadSprintStatus = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      setError('');
      const res = await fetch(API_URL, { method: 'GET', headers: authHeaders() });
      if (!res.ok) throw new Error(`Failed to load sprint status (${res.status})`);
      hasDataRef.current = true;
      setData(await res.json());
      setLastSync(new Date());
    } catch (err) {
      if (!hasDataRef.current) setError(err instanceof Error ? err.message : 'Failed to load sprint status');
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => {
    void loadSprintStatus();
    const id = setInterval(() => void loadSprintStatus(), 8000);
    return () => clearInterval(id);
  }, [loadSprintStatus]);

  const sprints = data?.sprints ?? [];
  const filteredSprints = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return sprints.filter((s) => {
      if (!(s.project.toLowerCase().includes(q) || s.sprint.toLowerCase().includes(q))) return false;
      const st = s.status.toLowerCase();
      if (statusFilter === 'ACTIVE') return st.includes('active');
      if (statusFilter === 'PLANNED') return st.includes('plan');
      if (statusFilter === 'COMPLETED') return st.includes('complete') || st.includes('done');
      return true;
    });
  }, [sprints, searchQuery, statusFilter]);

  if (loading && !data) return <ViewerLoading label="Loading Real-time Sprint Analytics..." />;

  const kpis = [
    { label: 'Active Sprints', icon: <Layers size={17} className="text-indigo-500" />, val: data?.activeSprintsCount ?? 0, valCls: 'text-indigo-600', sub: `/ ${sprints.length} total`, foot: 'Live development iterations' },
    { label: 'Tasks Delivered', icon: <CheckCircle2 size={17} className="text-emerald-500" />, val: data?.totalTasksCompleted ?? 0, valCls: 'text-emerald-600', sub: `/ ${data?.totalTasks ?? 0}`, foot: `${data?.totalTasksRemaining ?? 0} tasks remaining in progress` },
    { label: 'Points Burned', icon: <Zap size={17} className="text-amber-500" />, val: data?.totalStoryPointsCompleted ?? 0, valCls: 'text-slate-900', sub: `/ ${data?.totalStoryPointsCommitted ?? 0} pts`, foot: 'Sprint capacity utilization' },
  ];

  const tabs: ['ALL' | 'ACTIVE' | 'PLANNED' | 'COMPLETED', string][] = [
    ['ALL', `All Sprints (${sprints.length})`],
    ['ACTIVE', `Active (${sprints.filter((s) => s.status.toLowerCase().includes('active')).length})`],
    ['PLANNED', `Planned (${sprints.filter((s) => s.status.toLowerCase().includes('plan')).length})`],
    ['COMPLETED', `Completed (${sprints.filter((s) => /complete|done/i.test(s.status)).length})`],
  ];

  return (
    <div className="w-full min-w-0 space-y-5">
      <ViewerLiveBanner icon={<Layers size={16} />} iconBg="bg-indigo-50 text-indigo-600" title="Sprint Delivery & Health Tracker" badge="EXECUTIVE VIEW"
        subtitle="Real-time sprint progress, task burnup, and delivery velocity" lastSync={lastSync} refreshing={refreshing} onRefresh={() => void loadSprintStatus(true)} />
      {error && <ViewerError message={error} />}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider">{k.label}</span>{k.icon}
            </div>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl sm:text-3xl font-black ${k.valCls}`}>{k.val}</span>
              <span className="text-[11px] font-medium text-slate-400">{k.sub}</span>
            </div>
            <p className="mt-3 text-[10px] font-medium text-slate-500">{k.foot}</p>
          </div>
        ))}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-sm transition hover:shadow-md">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Overall Rate</span>
            <Clock size={17} className="text-teal-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-teal-600">{data?.overallCompletionRate ?? 0}%</span>
            <span className="text-[11px] font-bold text-slate-500">Iteration Velocity</span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-teal-500 transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, data?.overallCompletionRate ?? 0))}%` }} />
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setStatusFilter(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${statusFilter === id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[240px] flex-1 sm:flex-initial">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" placeholder="Search sprint, project..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500" />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {filteredSprints.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center">
            <Layers size={32} className="text-slate-300 mb-2" />
            <p className="text-sm font-bold text-slate-700">No sprints match current filter</p>
            <p className="text-xs text-slate-400 max-w-sm mt-0.5">Try selecting "All Sprints" or modifying your search</p>
          </div>
        ) : filteredSprints.map((s) => {
          const stats = [
            ['Done', s.done, 'bg-emerald-50/60 border-emerald-100', 'text-emerald-600', 'text-emerald-700'],
            ['In Progress', s.inProgress, 'bg-amber-50/60 border-amber-100', 'text-amber-600', 'text-amber-700'],
            ['To Do', s.todo, 'bg-slate-50 border-slate-200/60', 'text-slate-500', 'text-slate-600'],
            [`/ ${s.committedPoints} pts`, s.completedPoints, 'bg-indigo-50/60 border-indigo-100', 'text-indigo-600', 'text-indigo-700'],
          ] as const;
          return (
            <article key={`${s.project}-${s.sprint}-${s.id}`} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md sm:p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="min-w-0 flex-1">
                  <p className="mb-0.5 text-xs font-semibold text-slate-400 truncate">{s.project}</p>
                  <h3 className="text-lg font-black text-slate-900 group-hover:text-indigo-600 transition-colors">{s.sprint}</h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-extrabold ${statusBadge(s.status)}`}>{s.status}</span>
                  <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold ${healthBadge(s.health)}`}>{s.health}</span>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:gap-2.5 mb-5">
                {stats.map(([lbl, val, bg, vc, lc]) => (
                  <div key={lbl} className={`flex flex-col items-center justify-center rounded-xl border py-2.5 px-1 ${bg}`}>
                    <span className={`text-xl font-black ${vc}`}>{val}</span>
                    <span className={`text-[10px] font-bold mt-0.5 ${lc}`}>{lbl}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-500">Live Task Completion</span><span className="font-black text-slate-900">{s.completion}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 p-0.5">
                  <div className={`h-full rounded-full transition-all duration-700 ${barColor(s.completion)}`} style={{ width: `${Math.min(100, Math.max(0, s.completion))}%` }} />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Calendar size={13} className="text-slate-400" />
                  <span>{s.startDate && s.endDate ? `${s.startDate} → ${s.endDate}` : 'Sprint Iteration Active'}</span>
                </div>
                <div>
                  {s.status.toLowerCase().includes('complete') ? <span className="font-bold text-blue-600">Iteration Completed</span>
                    : s.daysRemaining > 0 ? <span className="font-bold text-slate-700">⏳ {s.daysRemaining} days remaining</span>
                    : <span className="font-bold text-amber-600">Sprint ending soon</span>}
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};

export default ViewerSprintStatus;
