import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { apiUrl } from '../../config/api';

interface PMProject {
  id?: number | null;
  projectId?: number | null;
  name?: string | null;
  projectName?: string | null;
  description?: string | null;
  status?: string | null;
}

interface ScrumCard {
  id: number | null;
  projectId?: number | null;
  taskKey?: string | null;
  taskCode?: string | null;
  title?: string | null;
  description?: string | null;
  who?: string | null;
  assigneeName?: string | null;
  assigneeId?: number | null;
  priority?: string | null;
  storyPoints?: number | null;
  points?: number | null;
  status?: string | null;
  columnStatus?: string | null;
  labels?: string[] | null;
  ageDays?: number | null;
  daysInColumn?: number | null;
  isStuck?: boolean;
  stuck?: boolean;
}

interface ScrumColumn {
  status?: string | null;
  label?: string | null;
  taskCount?: number | null;
  totalPoints?: number | null;
  wipLimit?: number | null;
  wipExceeded?: boolean;
  hiddenCount?: number | null;
  cards?: ScrumCard[] | null;
}

interface ScrumBoardResponse {
  projectId?: number | null;
  projectName?: string | null;
  sprintId?: number | null;
  sprintName?: string | null;
  sprintStatus?: string | null;
  totalTasks?: number | null;
  totalPoints?: number | null;
  availableLabels?: string[] | null;
  columns?: ScrumColumn[] | null;
}

const BOARD_API_URL = apiUrl('/api/scrummaster/board');
const PROJECTS_API_URL = apiUrl('/api/pm/projects');
const COLUMN_ORDER = ['BACKLOG', 'SPRINT_READY', 'TODO', 'IN_PROGRESS', 'CODE_REVIEW', 'TESTING', 'DONE', 'BLOCKED'];
const FILTERS = ['All', 'Blocked'];

const COLUMN_STYLES: Record<string, { text: string; badge: string; dot: string; label: string }> = {
  BACKLOG: { text: 'text-slate-500', badge: 'bg-slate-200 text-slate-600', dot: 'bg-slate-400', label: 'Backlog' },
  SPRINT_READY: { text: 'text-blue-500', badge: 'bg-blue-100 text-blue-600', dot: 'bg-blue-400', label: 'Sprint ready' },
  TODO: { text: 'text-slate-500', badge: 'bg-slate-200 text-slate-600', dot: 'bg-slate-400', label: 'To do' },
  IN_PROGRESS: { text: 'text-amber-500', badge: 'bg-amber-100 text-amber-600', dot: 'bg-amber-400', label: 'In progress' },
  CODE_REVIEW: { text: 'text-violet-500', badge: 'bg-violet-100 text-violet-600', dot: 'bg-violet-400', label: 'Review' },
  TESTING: { text: 'text-cyan-500', badge: 'bg-cyan-100 text-cyan-600', dot: 'bg-cyan-400', label: 'Testing' },
  DONE: { text: 'text-emerald-500', badge: 'bg-emerald-100 text-emerald-600', dot: 'bg-emerald-400', label: 'Done' },
  BLOCKED: { text: 'text-rose-500', badge: 'bg-rose-100 text-rose-600', dot: 'bg-rose-400', label: 'Blocked' },
};

const PRIORITY_CLS: Record<string, string> = {
  HIGH: 'bg-rose-50 text-rose-500',
  MEDIUM: 'bg-amber-50 text-amber-500',
  LOW: 'bg-emerald-50 text-emerald-500',
};

const getAuthToken = () =>
  localStorage.getItem('token') || localStorage.getItem('accessToken') || localStorage.getItem('jwtToken') || localStorage.getItem('authToken');

const authHeaders = () => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const normalizeStatus = (s?: string | null) => String(s || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
const getProjectId = (p: PMProject) => (typeof p.id === 'number' && !Number.isNaN(p.id) ? p.id : typeof p.projectId === 'number' && !Number.isNaN(p.projectId) ? p.projectId : null);
const getProjectName = (p: PMProject) => p.name || p.projectName || `Project ${getProjectId(p) ?? ''}`;
const getTaskKey = (t: ScrumCard) => t.taskKey || t.taskCode || (t.id != null ? `T-${String(t.id).padStart(3, '0')}` : 'TASK');
const getPoints = (t: ScrumCard) => (typeof t.storyPoints === 'number' && !Number.isNaN(t.storyPoints) ? t.storyPoints : typeof t.points === 'number' && !Number.isNaN(t.points) ? t.points : 0);

const TaskCard = ({ task }: { task: ScrumCard }) => {
  const key = getTaskKey(task);
  const priority = task.priority || '';
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
      <p className="mb-1 text-[10px] text-slate-400">{key}</p>
      <p className="mb-2 text-xs font-semibold leading-snug text-slate-800">{task.title || 'Untitled task'}</p>
      {task.description && <p className="mb-2 line-clamp-2 text-[10px] text-slate-400">{task.description}</p>}
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[10px] text-slate-400">{task.assigneeName || task.who || 'Unassigned'}</span>
        <div className="flex shrink-0 items-center gap-1">
          {priority && (
            <span className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${PRIORITY_CLS[priority.trim().toUpperCase()] || 'bg-slate-100 text-slate-500'}`}>
              {priority}
            </span>
          )}
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500">{getPoints(task)} SP</span>
        </div>
      </div>
      {Array.isArray(task.labels) && task.labels.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.labels.slice(0, 3).map((label, i) => (
            <span key={`${key}-lbl-${label}-${i}`} className="rounded bg-slate-50 px-1.5 py-0.5 text-[9px] text-slate-400">{label}</span>
          ))}
        </div>
      )}
      {(task.isStuck || task.stuck) && (
        <div className="mt-2"><span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-medium text-rose-500">Stuck</span></div>
      )}
    </div>
  );
};

const BoardColumn = ({ column, colIndex }: { column: ScrumColumn; colIndex: number }) => {
  const status = normalizeStatus(column.status);
  const style = COLUMN_STYLES[status] || COLUMN_STYLES.BACKLOG;
  const cards = Array.isArray(column.cards) ? column.cards : [];
  const count = typeof column.taskCount === 'number' ? column.taskCount : cards.length;
  const title = column.label?.trim() || style.label || column.status || 'Unknown';

  return (
    <div className="flex min-w-0 flex-col rounded-xl bg-slate-50 p-2">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
          <h3 className={`truncate text-[11px] font-semibold ${style.text}`}>{title}</h3>
        </div>
        <span className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[9px] font-semibold ${style.badge}`}>{count}</span>
      </div>
      {column.wipLimit != null && (
        <p className={`mb-2 px-1 text-[9px] ${column.wipExceeded ? 'font-medium text-rose-500' : 'text-slate-400'}`}>
          WIP {count}/{column.wipLimit}
        </p>
      )}
      <div className="flex min-h-0 flex-col gap-2">
        {cards.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-white px-2 py-4 text-center text-[9px] text-slate-400">No tasks</div>
        ) : cards.map((task, idx) => (
          <TaskCard key={task.id != null ? `t-${task.id}` : task.taskKey || task.taskCode || `t-${colIndex}-${idx}`} task={task} />
        ))}
      </div>
      <div className="mt-2 border-t border-slate-200 px-1 pt-1.5 text-[9px] text-slate-400">{column.totalPoints ?? 0} SP</div>
    </div>
  );
};

const ProjectSelector = ({
  projects, selectedId, onChange, loading,
}: { projects: PMProject[]; selectedId: number | null; onChange: (id: number) => void; loading: boolean }) => (
  <div className="flex items-center gap-2">
    <label htmlFor="pm-task-board-project" className="whitespace-nowrap text-[10px] font-medium text-slate-500">Project</label>
    <select
      id="pm-task-board-project"
      value={selectedId !== null ? String(selectedId) : ''}
      onChange={(e) => { const v = Number(e.target.value); if (!Number.isNaN(v)) onChange(v); }}
      disabled={loading || projects.length === 0}
      className="min-w-[180px] rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-50"
    >
      {projects.length === 0 ? <option value="">No projects available</option> : projects.map((p, i) => {
        const id = getProjectId(p);
        return id === null ? null : <option key={`p-${id}-${i}`} value={String(id)}>{getProjectName(p)}</option>;
      })}
    </select>
  </div>
);

export function PMTaskBoard() {
  const [projects, setProjects] = useState<PMProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [board, setBoard] = useState<ScrumBoardResponse | null>(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchProjects = async () => {
    try {
      setProjectsLoading(true);
      setError('');
      const res = await axios.get<PMProject[]>(PROJECTS_API_URL, { headers: authHeaders() });
      const valid = (Array.isArray(res.data) ? res.data : []).filter((p) => getProjectId(p) !== null);
      setProjects(valid);
      if (valid.length > 0 && (selectedProjectId === null || !valid.some((p) => getProjectId(p) === selectedProjectId))) {
        setSelectedProjectId(getProjectId(valid[0]));
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Failed to load PM projects.');
    } finally {
      setProjectsLoading(false);
    }
  };

  const fetchScrumBoard = async (projectId: number) => {
    try {
      setLoading(true);
      setError('');
      const res = await axios.get<ScrumBoardResponse>(BOARD_API_URL, { params: { projectId }, headers: authHeaders() });
      setBoard(res.data);
    } catch (err: any) {
      setBoard(null);
      setError(err.response?.data?.message || err.response?.data?.error || 'Failed to load Scrum Master task board.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);
  useEffect(() => { if (selectedProjectId !== null) fetchScrumBoard(selectedProjectId); }, [selectedProjectId]);

  const handleProjectChange = (id: number) => { setSelectedProjectId(id); setActiveFilter('All'); };

  const selectedProjectName = useMemo(() => {
    if (selectedProjectId === null) return '';
    const match = projects.find((p) => getProjectId(p) === selectedProjectId);
    return match ? getProjectName(match) : board?.projectName || `Project ${selectedProjectId}`;
  }, [projects, selectedProjectId, board?.projectName]);

  const columns = useMemo(() => {
    if (!board?.columns) return [];
    const sorted = [...board.columns].sort((a, b) => {
      const ai = COLUMN_ORDER.indexOf(normalizeStatus(a.status));
      const bi = COLUMN_ORDER.indexOf(normalizeStatus(b.status));
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
    return activeFilter === 'Blocked' ? sorted.filter((c) => normalizeStatus(c.status) === 'BLOCKED') : sorted;
  }, [board, activeFilter]);

  if (projectsLoading) {
    return <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-500">Loading projects...</div>;
  }

  if (projects.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm font-semibold text-slate-800">No projects available</p>
        <p className="mt-1 text-[11px] text-slate-400">Create a project from PM Projects first.</p>
        {error && <p className="mt-2 text-[11px] text-red-500">{error}</p>}
        <button type="button" onClick={fetchProjects} className="mt-3 rounded-md bg-violet-500 px-3 py-1.5 text-[10px] font-medium text-white hover:bg-violet-600">Retry</button>
      </div>
    );
  }

  if (!board) {
    return (
      <div className={`rounded-xl border p-5 ${error ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white'}`}>
        <div className="mb-4"><ProjectSelector projects={projects} selectedId={selectedProjectId} onChange={handleProjectChange} loading={projectsLoading} /></div>
        {loading ? (
          <p className="text-xs text-slate-500">Loading task board for <span className="font-semibold">{selectedProjectName}</span>...</p>
        ) : error ? (
          <>
            <p className="text-xs font-semibold text-red-600">Failed to load Task Board</p>
            <p className="mt-1 text-[11px] text-red-500">{error}</p>
            <button type="button" onClick={() => selectedProjectId !== null && fetchScrumBoard(selectedProjectId)} className="mt-3 rounded-md bg-red-500 px-3 py-1.5 text-[10px] font-medium text-white hover:bg-red-600">Retry</button>
          </>
        ) : (
          <p className="text-xs text-slate-400">No Scrum Master board data available.</p>
        )}
      </div>
    );
  }

  return (
    <div className="w-full overflow-hidden">
      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Team Task Board</h2>
          <p className="mt-0.5 text-[10px] text-slate-400">Scrum Master task board · View only</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <ProjectSelector projects={projects} selectedId={selectedProjectId} onChange={handleProjectChange} loading={projectsLoading || loading} />
          <div className="flex items-center gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setActiveFilter(f)}
                className={`rounded-md border px-2.5 py-1 text-[10px] font-medium transition ${
                  activeFilter === f ? 'border-violet-200 bg-violet-100 text-violet-600' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-100 bg-violet-50 px-3 py-2">
        <div>
          <p className="text-[9px] text-violet-400">Selected Project</p>
          <p className="text-[12px] font-bold text-violet-700">{selectedProjectName || board.projectName || 'Project'}</p>
        </div>
        {loading && <span className="rounded bg-white px-2 py-1 text-[9px] font-medium text-violet-500">Loading...</span>}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
        <div>
          <p className="text-[9px] text-slate-400">Sprint</p>
          <p className="text-[11px] font-semibold text-slate-800">{board.sprintName || 'Current Sprint'}</p>
        </div>
        {board.sprintStatus && <span className="rounded bg-emerald-50 px-2 py-1 text-[9px] font-medium text-emerald-500">{board.sprintStatus}</span>}
        <div className="ml-auto flex items-center gap-3">
          <div><span className="text-[9px] text-slate-400">Tasks </span><span className="text-[10px] font-semibold text-slate-700">{board.totalTasks ?? 0}</span></div>
          <div><span className="text-[9px] text-slate-400">Points </span><span className="text-[10px] font-semibold text-slate-700">{board.totalPoints ?? 0} SP</span></div>
        </div>
      </div>

      <div className="grid w-full grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">
        {columns.map((col, i) => (
          <BoardColumn key={`col-${normalizeStatus(col.status) || 'unknown'}-${i}`} column={col} colIndex={i} />
        ))}
      </div>

      {columns.length === 0 && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-5 text-center text-xs text-slate-400">No columns available.</div>
      )}

      {Array.isArray(board.availableLabels) && board.availableLabels.length > 0 && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
          <p className="mb-1 text-[9px] font-medium text-slate-400">Labels</p>
          <div className="flex flex-wrap gap-1">
            {board.availableLabels.map((lbl, i) => (
              <span key={`lbl-${lbl}-${i}`} className="rounded bg-slate-50 px-1.5 py-0.5 text-[9px] text-slate-500">{lbl}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
