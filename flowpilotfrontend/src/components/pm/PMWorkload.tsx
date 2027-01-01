import { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '../../config/api';

const COLOR_THEMES = {
  teal: { avatarBg: 'bg-teal-100', avatarText: 'text-teal-600', filled: 'bg-teal-400', empty: 'bg-teal-50' },
  violet: { avatarBg: 'bg-violet-100', avatarText: 'text-violet-600', filled: 'bg-violet-400', empty: 'bg-violet-50' },
  amber: { avatarBg: 'bg-amber-100', avatarText: 'text-amber-600', filled: 'bg-amber-500', empty: 'bg-amber-50' },
  green: { avatarBg: 'bg-green-100', avatarText: 'text-green-600', filled: 'bg-green-500', empty: 'bg-green-50' },
  red: { avatarBg: 'bg-rose-100', avatarText: 'text-rose-600', filled: 'bg-rose-500', empty: 'bg-rose-50' },
};

type ThemeKey = keyof typeof COLOR_THEMES;
const THEME_KEYS = Object.keys(COLOR_THEMES) as ThemeKey[];

interface Task {
  id: number;
  taskKey: string;
  title: string;
  status: string;
  storyPoints: number;
  sprintId: number | null;
  assigneeId: number | null;
  assigneeName: string | null;
  assigneeRole: string | null;
}

interface TeamMember {
  id: number;
  initials: string;
  name: string;
  role: string;
  done: number;
  assigned: number;
  theme: ThemeKey;
}

const API_URL = apiUrl('/api/pm/analytics/tasks');

const getInitials = (name: string) => {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  return parts.length === 1 ? parts[0].substring(0, 2).toUpperCase() : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const PMWorkload = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTasks = async () => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('jwt') || localStorage.getItem('accessToken');
      const res = await fetch(API_URL, {
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (!res.ok) throw new Error(`Backend returned ${res.status}`);
      setTasks(await res.json());
      setError('');
    } catch (err) {
      console.error('Failed to fetch workload:', err);
      setError('Unable to load team workload. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
    const interval = setInterval(fetchTasks, 10000);
    return () => clearInterval(interval);
  }, []);

  const currentSprintId = useMemo(() => {
    const ids = tasks.map((t) => t.sprintId).filter((id): id is number => id !== null);
    return ids.length > 0 ? Math.max(...ids) : null;
  }, [tasks]);

  const team = useMemo<TeamMember[]>(() => {
    if (currentSprintId === null) return [];
    const map = new Map<number, TeamMember>();
    tasks
      .filter((t) => t.sprintId === currentSprintId && t.assigneeId !== null)
      .forEach((t) => {
        const id = t.assigneeId!;
        if (!map.has(id)) {
          const name = t.assigneeName || `User #${id}`;
          map.set(id, {
            id,
            initials: getInitials(name),
            name,
            role: t.assigneeRole || 'Team Member',
            done: 0,
            assigned: 0,
            theme: THEME_KEYS[map.size % THEME_KEYS.length],
          });
        }
        const member = map.get(id)!;
        member.assigned += 1;
        if (t.status.toUpperCase() === 'DONE') member.done += 1;
      });
    return Array.from(map.values());
  }, [tasks, currentSprintId]);

  return (
    <div className="w-full min-w-0 bg-slate-50 p-4 sm:p-6 lg:p-8">
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        <h2 className="mb-2 text-base font-bold text-slate-900 sm:text-lg">
          Team Workload — {currentSprintId !== null ? `Sprint ${currentSprintId}` : 'No Sprint'}
        </h2>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-400">Loading team workload...</div>
        ) : team.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">No assigned tasks found for this sprint.</div>
        ) : (
          <div className="min-w-0 divide-y divide-slate-50">
            {team.map((m) => {
              const theme = COLOR_THEMES[m.theme];
              const percent = m.assigned > 0 ? Math.round((m.done / m.assigned) * 100) : 0;
              return (
                <div key={m.id} className="flex min-w-0 flex-col gap-6 py-5 sm:flex-row sm:items-center sm:gap-4">
                  <div className="flex min-w-0 items-center gap-4 sm:w-50 sm:shrink-0">
                    <div className={`flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${theme.avatarBg} ${theme.avatarText}`}>
                      {m.initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-slate-900">{m.name}</p>
                      <p className="truncate text-xs text-slate-400">{m.role}</p>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex w-full min-w-0 gap-1">
                      {Array.from({ length: Math.max(m.assigned, 1) }, (_, i) => (
                        <div key={i} className={`h-5 min-w-0 flex-1 rounded-full ${i < m.done ? theme.filled : theme.empty}`} />
                      ))}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">{m.done} done / {m.assigned} assigned</p>
                  </div>

                  <div className="text-right sm:w-24 sm:shrink-0">
                    <p className="text-lg font-bold text-slate-900">{percent}%</p>
                    <p className="text-xs text-slate-400">complete</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default PMWorkload;
