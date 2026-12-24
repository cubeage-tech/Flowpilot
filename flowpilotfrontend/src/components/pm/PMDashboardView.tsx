import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { apiUrl } from '../../config/api';

interface ProjectDto {
  id: number;
  projectCode?: string;
  projectName?: string;
  sprint?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status?: string | null;
  progress?: number | null;
}

interface SprintDto {
  id: number;
  name?: string;
  sprintName?: string;
  status?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  projectId?: number | null;
}

interface AnalyticsTaskDto {
  id: number;
  title?: string;
  status?: string | null;
  storyPoints?: number | null;
}

function getAuthHeaders() {
  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('accessToken') ||
    localStorage.getItem('jwtToken') ||
    localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function daysBetweenToday(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const PMDashboardView: React.FC = () => {
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [sprints, setSprints] = useState<SprintDto[]>([]);
  const [tasks, setTasks] = useState<AnalyticsTaskDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const headers = getAuthHeaders();

    Promise.all([
      axios.get<ProjectDto[]>(apiUrl('/api/pm/projects'), { headers }),
      axios.get<SprintDto[]>(apiUrl('/api/pm/sprints'), { headers }).catch(() => ({ data: [] as SprintDto[] })),
      axios.get<AnalyticsTaskDto[]>(apiUrl('/api/pm/analytics/tasks'), { headers }).catch(() => ({ data: [] as AnalyticsTaskDto[] })),
    ])
      .then(([projRes, sprintRes, taskRes]) => {
        if (!active) return;
        setProjects(Array.isArray(projRes.data) ? projRes.data : []);
        setSprints(Array.isArray(sprintRes.data) ? sprintRes.data : []);
        setTasks(Array.isArray(taskRes.data) ? taskRes.data : []);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to load PM dashboard metrics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const onSchedule = projects.filter(
      (p) => (p.status || '').toUpperCase() === 'ACTIVE' || (p.progress ?? 0) >= 50
    ).length;

    const activeSprint =
      sprints.find((s) => (s.status || '').toUpperCase() === 'ACTIVE') || sprints[0] || null;
    const activeSprintName = activeSprint?.name || activeSprint?.sprintName || projects[0]?.sprint || 'No Active Sprint';
    const daysLeft = daysBetweenToday(activeSprint?.endDate || projects[0]?.endDate);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => {
      const s = (t.status || '').toUpperCase();
      return s === 'DONE' || s === 'COMPLETED' || s === 'CLOSED';
    }).length;
    const completionPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const totalSp = tasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);
    const completedSp = tasks
      .filter((t) => {
        const s = (t.status || '').toUpperCase();
        return s === 'DONE' || s === 'COMPLETED' || s === 'CLOSED';
      })
      .reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);

    return {
      projectCount: projects.length,
      onSchedule,
      activeSprintName,
      daysLeft,
      totalTasks,
      completedTasks,
      completionPct,
      totalSp,
      completedSp,
    };
  }, [projects, sprints, tasks]);

  const milestones = useMemo(() => {
    const items = projects
      .filter((p) => p.endDate)
      .map((p) => {
        const diff = daysBetweenToday(p.endDate);
        return {
          title: p.projectName || p.projectCode || 'Project Milestone',
          date: p.endDate || '',
          diff: diff ?? 999,
          daysLabel: diff === null ? '—' : diff >= 0 ? `${diff}d` : `${Math.abs(diff)}d ago`,
          color:
            diff !== null && diff < 0
              ? 'text-rose-500'
              : diff !== null && diff <= 7
              ? 'text-amber-500'
              : 'text-emerald-500',
        };
      })
      .sort((a, b) => a.diff - b.diff)
      .slice(0, 4);

    return items;
  }, [projects]);

  // Simple 4-point burndown curve scaled to 400x150 viewBox
  const actualYEnd = Math.max(15, Math.min(135, 130 - Math.round(stats.completionPct * 1.1)));

  return (
    <>
      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="text-[12px] font-bold tracking-wider text-slate-500 uppercase mb-3">MY PROJECTS</div>
          <div className="text-2xl font-black text-slate-900 leading-none mb-2">
            {loading ? '—' : stats.projectCount}
          </div>
          <div className="text-xs font-semibold text-purple-600">{stats.onSchedule} on schedule</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="text-[12px] font-bold tracking-wider text-slate-500 uppercase mb-3">ACTIVE SPRINT</div>
          <div className="text-2xl font-black text-slate-900 leading-none mb-2 truncate">
            {loading ? '—' : stats.activeSprintName}
          </div>
          <div className="text-xs font-semibold text-emerald-600">
            {stats.totalTasks} tasks · {stats.daysLeft !== null ? `${Math.max(0, stats.daysLeft)} days left` : 'No end date'}
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="text-[12px] font-bold tracking-wider text-slate-500 uppercase mb-3">COMPLETED TASKS</div>
          <div className="text-2xl font-black text-slate-900 leading-none mb-2">
            {loading ? '—' : `${stats.completionPct}%`}
          </div>
          <div className="text-xs font-semibold text-emerald-600">
            {stats.completedTasks} / {stats.totalTasks} completed
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="text-[12px] font-bold tracking-wider text-slate-500 uppercase mb-3">TEAM VELOCITY</div>
          <div className="text-2xl font-black text-slate-900 leading-none mb-2">
            {loading ? '—' : `${stats.completedSp} SP`}
          </div>
          <div className="text-xs font-semibold text-emerald-600">of {stats.totalSp} SP planned</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-6">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">{stats.activeSprintName} Progress</h3>
            <span className="bg-emerald-50 text-emerald-600 border border-emerald-100 text-[10px] font-bold px-2 py-1 rounded-full uppercase">
              {stats.completionPct >= 50 ? 'On Track' : 'In Progress'}
            </span>
          </div>
          <div className="relative pt-1 pb-1">
            <svg viewBox="0 0 400 150" className="w-full h-44">
              <line x1="0" y1="20" x2="400" y2="130" stroke="#cbd5e1" strokeDasharray="5 5" strokeWidth="2" />
              <line x1="280" y1="10" x2="280" y2="140" stroke="#afa6b7" strokeDasharray="3 3" strokeWidth="1.5" />
              <text x="280" y="10" fill="#64748b" fontSize="10" fontWeight="bold" textAnchor="middle">Today</text>
              <path d={`M0 20 L 100 45 L 200 65 L 280 ${actualYEnd}`} fill="none" stroke="#a855f7" strokeWidth="3" />
              <path d={`M0 20 L 100 45 L 200 65 L 280 ${actualYEnd} L 280 140 L 0 140 Z`} fill="url(#gradPurple)" opacity="0.15" />
              <defs>
                <linearGradient id="gradPurple" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>
            <div className="flex items-center justify-end gap-6 mt-1 text-xs font-semibold text-slate-500">
              <div className="flex items-center gap-2">
                <span className="w-3 h-0.5 bg-slate-300"></span> Ideal
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-0.5 bg-purple-500"></span> Actual
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900 mb-5">Upcoming Milestones</h3>
          {milestones.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">No project milestones scheduled yet.</div>
          ) : (
            <div className="space-y-4">
              {milestones.map((m, i) => (
                <div key={i} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className={`w-2.5 h-2.5 rounded-full ${m.color.replace('text-', 'bg-')}`}></span>
                    <div>
                      <div className="text-[14px] font-semibold text-slate-900">{m.title}</div>
                      <div className="text-[12px] text-slate-400">{m.date}</div>
                    </div>
                  </div>
                  <span className={`text-xs font-bold ${m.color}`}>{m.daysLabel}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
