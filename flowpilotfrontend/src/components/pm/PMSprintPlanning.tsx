import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { apiUrl } from '../../config/api';

interface Project {
  id: number;
  projectCode: string;
  projectName: string;
  sprint: string | null;
  budget: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string | null;
  progress: number | null;
}

interface BacklogItem {
  id: number;
  title: string;
  category: string;
  points: number;
  priority: 'Low' | 'Medium' | 'High';
}

interface AnalyticsTask {
  id: number;
  title?: string;
  status?: string;
  storyPoints?: number | null;
  sprintId?: number | null;
}

const API_URL = apiUrl('/api/pm/projects');
const TASKS_API_URL = apiUrl('/api/pm/analytics/tasks');
const CARD_CLS = 'min-h-[220px] rounded-xl border border-slate-200 bg-white p-4 shadow-sm';
const PRIORITY_CLS = {
  Low: 'bg-emerald-100 text-emerald-600',
  Medium: 'bg-amber-100 text-amber-600',
  High: 'bg-rose-100 text-rose-600',
};

const getAuthToken = () =>
  localStorage.getItem('token') || localStorage.getItem('accessToken') || localStorage.getItem('jwtToken') || localStorage.getItem('authToken');

const calculateDaysLeft = (endDate: string | null) => {
  if (!endDate) return 'N/A';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(end.getTime())) return 'N/A';
  const days = Math.ceil((end.getTime() - today.getTime()) / 86400000);
  if (days < 0) return `${Math.abs(days)} overdue`;
  if (days === 0) return 'Due today';
  return days === 1 ? '1 day' : `${days} days`;
};

const getStatusStyle = (status: string | null) => {
  const s = status?.toLowerCase();
  if (s === 'delayed') return 'border-red-200 bg-red-50 text-red-500';
  if (s === 'at risk') return 'border-amber-200 bg-amber-50 text-amber-600';
  return 'border-emerald-200 bg-emerald-50 text-emerald-600';
};

const ActiveSprintCard = ({ project, tasks }: { project: Project | null; tasks: AnalyticsTask[] }) => {
  if (!project) {
    return (
      <div className={CARD_CLS}>
        <h2 className="text-lg font-bold text-slate-900">No Project Selected</h2>
        <p className="mt-1 text-sm text-slate-400">Select a project to view sprint planning details.</p>
      </div>
    );
  }

  const progress = Math.min(100, Math.max(0, project.progress ?? 0));
  const totalSp = tasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);
  const completedSp = tasks
    .filter((t) => ['DONE', 'COMPLETED', 'CLOSED'].includes(String(t.status || '').toUpperCase()))
    .reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);
  const sprintIds = new Set(tasks.map((t) => t.sprintId).filter((id) => id != null));
  const avgVelocity = sprintIds.size > 0 ? Math.round(completedSp / sprintIds.size) : completedSp;

  const stats = [
    { label: 'Story Points', value: `${completedSp} / ${totalSp} SP` },
    { label: 'Tasks', value: `${tasks.length} tasks` },
    { label: 'Days Left', value: calculateDaysLeft(project.endDate) },
    { label: 'Velocity', value: `${avgVelocity} SP/sprint` },
  ];

  return (
    <div className={CARD_CLS}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-400">{project.projectCode}</p>
          <h2 className="mt-0.5 truncate text-xl font-bold text-slate-900">{project.projectName}</h2>
        </div>
        <span className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-bold ${getStatusStyle(project.status)}`}>
          {project.status || 'Active'}
        </span>
      </div>

      <h2 className="mb-3 text-xl font-bold text-slate-900">Active Sprint — {project.sprint || 'No Sprint'}</h2>

      <div className="grid grid-cols-2 gap-2.5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-400">{s.label}</p>
            <p className="mt-1 text-xl font-bold leading-tight text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-sm font-medium text-slate-400">Project Progress</p>
          <p className="text-sm font-bold text-violet-600">{progress}%</p>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-violet-500 transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <button type="button" className="mt-4 w-full rounded-lg border border-red-200 bg-red-50 py-2.5 text-sm font-bold text-rose-500 transition hover:bg-red-100">
        Close {project.sprint || 'Sprint'}
      </button>
    </div>
  );
};

const ProductBacklogCard = ({ items }: { items: BacklogItem[] }) => (
  <div className={CARD_CLS}>
    <h2 className="mb-1 text-xl font-bold text-slate-900">Product Backlog</h2>
    {items.length === 0 ? (
      <div className="py-8 text-center text-sm text-slate-400">No backlog items found.</div>
    ) : (
      <div className="divide-y divide-slate-100">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{item.title}</p>
              <p className="mt-0.5 text-xs text-slate-400">{item.category} · {item.points} SP</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className={`rounded-md px-2 py-1 text-xs font-bold ${PRIORITY_CLS[item.priority]}`}>{item.priority}</span>
              <button type="button" className="rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-bold text-violet-600 transition hover:bg-violet-100">
                Add to Sprint
              </button>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export function PMSprintPlanning() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [backlogItems, setBacklogItems] = useState<BacklogItem[]>([]);
  const [allTasks, setAllTasks] = useState<AnalyticsTask[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchProjects = async () => {
    try {
      setLoading(true);
      setError('');
      const token = getAuthToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await axios.get(API_URL, { headers });
      const projectData: Project[] = Array.isArray(res.data) ? res.data : Array.isArray(res.data?.data) ? res.data.data : [];
      setProjects(projectData);

      try {
        const tasksRes = await axios.get(TASKS_API_URL, { headers });
        const raw = Array.isArray(tasksRes.data) ? tasksRes.data : [];
        setAllTasks(raw);
        setBacklogItems(
          raw
            .filter((t: any) => ['TODO', 'BACKLOG', 'OPEN', ''].includes(String(t.status || '').toUpperCase()))
            .map((t: any) => {
              const p = String(t.priority || 'Medium').toLowerCase();
              const priority: BacklogItem['priority'] = p === 'high' || p === 'critical' ? 'High' : p === 'low' ? 'Low' : 'Medium';
              return { id: Number(t.id), title: t.title || t.taskKey || 'Untitled Task', category: t.projectName || t.status || 'Backlog', points: Number(t.storyPoints ?? 0), priority };
            })
        );
      } catch {
        setBacklogItems([]);
      }

      if (projectData.length > 0) setSelectedProjectId(projectData[0].id);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load PM project data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  const selectedProject = useMemo(
    () => (selectedProjectId === null ? null : projects.find((p) => p.id === selectedProjectId) || null),
    [projects, selectedProjectId]
  );

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={CARD_CLS}><p className="text-sm text-slate-500">Loading PM project...</p></div>
        <div className={CARD_CLS}><p className="text-sm text-slate-500">Loading product backlog...</p></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4">
        <h2 className="text-base font-bold text-red-600">Failed to load Sprint Planning</h2>
        <p className="mt-1 text-sm text-red-500">{error}</p>
        <button type="button" onClick={fetchProjects} className="mt-3 rounded-lg bg-red-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-600">
          Retry
        </button>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 text-center">
        <h2 className="text-lg font-bold text-slate-900">No PM Projects Found</h2>
        <p className="mt-1 text-sm text-slate-400">Create a project in PM Project first.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-base font-bold text-slate-900">Select Project</p>
            <p className="mt-0.5 text-xs text-slate-400">Select a project to view its sprint planning record.</p>
          </div>
          <select
            value={selectedProjectId ?? ''}
            onChange={(e) => setSelectedProjectId(e.target.value ? Number(e.target.value) : null)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-100 sm:w-[340px]"
          >
            <option value="">Select Project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.projectName}{p.projectCode ? ` (${p.projectCode})` : ''}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ActiveSprintCard project={selectedProject} tasks={allTasks} />
        <ProductBacklogCard items={backlogItems} />
      </div>
    </div>
  );
}

export default PMSprintPlanning;
