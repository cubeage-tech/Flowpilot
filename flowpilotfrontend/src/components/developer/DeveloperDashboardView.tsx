import React, { useEffect, useMemo, useState } from 'react';
import { FiClock, FiLayers, FiMessageSquare, FiRefreshCw, FiZap } from 'react-icons/fi';
import { API_BASE_URL } from '../../config/api';
import DeveloperMentions from './DeveloperMentions';
import DeveloperSprintBoard from './DeveloperSprintBoard';
import DeveloperTimeLog from './DeveloperTimeLog';

interface DeveloperDashboardViewProps {
  activePage?: string;
}

interface SprintCard {
  databaseId: number;
  id: string;
  title: string;
  member: string;
  assigneeName?: string;
  points: number;
  status?: string;
  priority?: string;
  isMyTask?: boolean;
  completed?: boolean;
}

interface SprintBoardData {
  sprintName?: string;
  projectName?: string;
  myTasksTotal?: number;
  myTasksCompleted?: number;
  myTasksInProgress?: number;
  myTasksToDo?: number;
  myTasksPoints?: number;
  myTasksCompletedPoints?: number;
  myProgressPercent?: number;
  columns: Array<{ title: string; count: number; cards: SprintCard[] }>;
}

interface TimeLogResponse {
  entries: Array<{ id: number; task: string; hours: number; notes: string; logDate: string }>;
  weeklyTotal: number;
}

const CARD_CLS = 'rounded-2xl border border-slate-200 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)]';
const IN_PROGRESS_STATUSES = ['In Progress', 'Code Review', 'Testing'];

const getToken = () => localStorage.getItem('token') || localStorage.getItem('jwt') || localStorage.getItem('accessToken');

const getTaskTone = (status?: string) => {
  if (status === 'Done') return { dot: 'bg-emerald-500', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
  if (status && IN_PROGRESS_STATUSES.includes(status)) return { dot: 'bg-amber-500', badge: 'border-amber-200 bg-amber-50 text-amber-700' };
  return { dot: 'bg-slate-300', badge: 'border-slate-200 bg-slate-50 text-slate-500' };
};

export const DeveloperDashboardView: React.FC<DeveloperDashboardViewProps> = ({ activePage = 'dashboard' }) => {
  const [boardData, setBoardData] = useState<SprintBoardData | null>(null);
  const [timeLogData, setTimeLogData] = useState<TimeLogResponse | null>(null);
  const [mentions, setMentions] = useState<Array<{ id: number; unread: boolean }>>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState('');

  const fetchDashboardData = async (isManual = false) => {
    try {
      if (isManual) setIsRefreshing(true);
      const token = getToken();
      const headers: HeadersInit = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
      const params = new URLSearchParams();
      const projectId = localStorage.getItem('projectId');
      const developerName = localStorage.getItem('name') || localStorage.getItem('developerName') || '';
      if (projectId) params.append('projectId', projectId);
      if (developerName) params.append('developerName', developerName);

      const [boardRes, timeRes, mentionRes] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/developer/sprint-board?${params.toString()}`, { headers }),
        fetch(`${API_BASE_URL}/api/developer/time-logs`, { headers }),
        fetch(`${API_BASE_URL}/api/developer/mentions`, { headers }),
      ]);

      if (boardRes.status === 'fulfilled' && boardRes.value.ok) setBoardData(await boardRes.value.json());
      if (timeRes.status === 'fulfilled' && timeRes.value.ok) setTimeLogData(await timeRes.value.json());
      if (mentionRes.status === 'fulfilled' && mentionRes.value.ok) {
        const data = await mentionRes.value.json();
        setMentions(Array.isArray(data) ? data : []);
      }
      setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (err) {
      console.error('Dashboard real-time sync failed:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(() => fetchDashboardData(), 8000);
    return () => clearInterval(interval);
  }, []);

  const myAssignedTasks = useMemo(
    () => (boardData?.columns || []).flatMap((col) => col.cards.filter((c) => c.isMyTask).map((c) => ({ ...c, status: col.title }))),
    [boardData]
  );

  const dailyHours = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((name) => ({ name, hours: 0 }));
    for (const entry of timeLogData?.entries || []) {
      if (!entry.logDate) continue;
      const idx = new Date(entry.logDate).getDay();
      if (idx >= 1 && idx <= 5) days[idx - 1].hours += Number(entry.hours) || 0;
    }
    return days;
  }, [timeLogData]);

  const maxDailyHour = useMemo(() => Math.max(...dailyHours.map((d) => d.hours), 8), [dailyHours]);
  const unreadMentionsCount = useMemo(() => mentions.filter((m) => m.unread).length, [mentions]);

  const myTasksTotal = boardData?.myTasksTotal ?? myAssignedTasks.length;
  const myTasksCompleted = boardData?.myTasksCompleted ?? myAssignedTasks.filter((t) => t.status === 'Done').length;
  const myTasksInProgress =
    boardData?.myTasksInProgress ?? myAssignedTasks.filter((t) => t.status && IN_PROGRESS_STATUSES.includes(t.status)).length;
  const myTasksPoints = boardData?.myTasksPoints ?? myAssignedTasks.reduce((s, t) => s + (t.points || 0), 0);
  const myTasksCompletedPoints =
    boardData?.myTasksCompletedPoints ?? myAssignedTasks.filter((t) => t.status === 'Done').reduce((s, t) => s + (t.points || 0), 0);
  const weeklyHoursTotal = Number(timeLogData?.weeklyTotal) || dailyHours.reduce((s, d) => s + d.hours, 0);

  if (activePage === 'sprint-board') return <DeveloperSprintBoard />;
  if (activePage === 'time-log') return <DeveloperTimeLog />;
  if (activePage === 'mentions') return <DeveloperMentions />;

  const stats = [
    {
      label: 'TASKS THIS SPRINT', value: myTasksTotal, sub: `${myTasksCompleted} done · ${myTasksInProgress} in progress`,
      icon: <FiLayers className="h-3.5 w-3.5" />, iconCls: 'bg-teal-50 text-teal-600', subCls: 'text-teal-600', bold: 'font-black',
    },
    {
      label: 'STORY POINTS', value: `${myTasksPoints} SP`, sub: `${myTasksCompletedPoints} SP completed`,
      icon: <FiZap className="h-3.5 w-3.5" />, iconCls: 'bg-cyan-50 text-cyan-600', subCls: 'text-cyan-600', bold: 'font-bold',
    },
    {
      label: 'HOURS THIS WEEK', value: `${weeklyHoursTotal.toFixed(1)}h`, sub: `across ${timeLogData?.entries?.length || 0} time entries`,
      icon: <FiClock className="h-3.5 w-3.5" />, iconCls: 'bg-emerald-50 text-emerald-600', subCls: 'text-emerald-600', bold: 'font-bold',
    },
    {
      label: 'UNREAD MENTIONS', value: unreadMentionsCount, sub: unreadMentionsCount > 0 ? 'Needs your attention' : 'All caught up',
      icon: <FiMessageSquare className="h-3.5 w-3.5" />, iconCls: 'bg-violet-50 text-violet-600', subCls: 'text-violet-500', bold: 'font-bold',
    },
  ];

  return (
    <div className="w-full space-y-5">
      {/* Real-Time Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <span className="text-xs font-semibold text-slate-700">Real-Time Sync Active</span>
          {lastSyncTime && <span className="hidden text-[11px] text-slate-400 sm:inline">• Last updated {lastSyncTime}</span>}
        </div>
        <button
          type="button"
          onClick={() => fetchDashboardData(true)}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
        >
          <FiRefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin text-teal-600' : ''}`} />
          <span>{isRefreshing ? 'Syncing...' : 'Sync Now'}</span>
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`${CARD_CLS} p-4 transition-all hover:shadow-md sm:p-5`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-slate-400">{s.label}</span>
              <span className={`rounded-md p-1 ${s.iconCls}`}>{s.icon}</span>
            </div>
            <div className={`mb-2 text-[26px] leading-none text-slate-900 ${s.bold}`}>{loading ? '...' : s.value}</div>
            <div className={`text-[12px] font-medium ${s.subCls}`}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Lower Section */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.3fr_1fr]">
        {/* My Sprint Tasks */}
        <div className={`${CARD_CLS} flex flex-col p-5`}>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-[14px] font-bold text-slate-900">My Sprint Tasks</h3>
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                {myAssignedTasks.length} Assigned
              </span>
            </div>
            {boardData?.sprintName && <span className="text-[11px] font-semibold text-slate-400">{boardData.sprintName}</span>}
          </div>

          <div className="max-h-[320px] flex-1 space-y-2.5 overflow-y-auto pr-1">
            {myAssignedTasks.length === 0 ? (
              <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-xs font-medium text-slate-400">
                {loading ? 'Loading tasks...' : 'No tasks assigned to you in this sprint.'}
              </div>
            ) : (
              myAssignedTasks.map((task) => {
                const tone = getTaskTone(task.status);
                return (
                  <div
                    key={task.databaseId ?? task.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 p-3 transition-all hover:border-slate-200 hover:shadow-sm"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${tone.dot}`} />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-slate-900">{task.title}</div>
                        <div className="text-[11px] font-medium text-slate-400">
                          {task.id} · {task.points ?? 0} SP{task.priority ? ` · ${task.priority}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className={`ml-3 shrink-0 rounded-lg border px-2.5 py-1 text-[10px] font-bold ${tone.badge}`}>{task.status}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Daily Hours Chart */}
        <div className={`${CARD_CLS} flex flex-col justify-between p-5`}>
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-slate-900">Daily Hours (This Week)</h3>
              <span className="text-xs font-semibold text-teal-600">Total: {weeklyHoursTotal.toFixed(1)}h</span>
            </div>
            <div className="flex h-[160px] items-end justify-center pt-3">
              <div className="flex h-[155px] w-full max-w-[330px] items-end justify-between gap-2 px-3">
                {dailyHours.map((day) => {
                  const barHeight = maxDailyHour > 0 ? Math.max(12, Math.round((day.hours / maxDailyHour) * 110)) : 12;
                  return (
                    <div key={day.name} className="flex h-full flex-1 flex-col items-center justify-end">
                      <span className="mb-1.5 text-[10px] font-bold text-slate-600">{day.hours > 0 ? `${day.hours}h` : '0h'}</span>
                      <div
                        className={`w-full max-w-[38px] rounded-t-lg transition-all duration-500 ${
                          day.hours > 0 ? 'bg-gradient-to-t from-teal-500 to-teal-400 shadow-sm' : 'bg-slate-100'
                        }`}
                        style={{ height: `${barHeight}px` }}
                      />
                      <span className="mt-2 text-[10px] font-bold uppercase text-slate-400">{day.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
            <span className="text-[12px] font-semibold text-slate-500">Week Total Logged</span>
            <span className="text-[16px] font-extrabold text-teal-600">{weeklyHoursTotal.toFixed(1)}h</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeveloperDashboardView;
