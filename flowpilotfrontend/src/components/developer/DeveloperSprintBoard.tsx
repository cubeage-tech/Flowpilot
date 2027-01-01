import React, { useEffect, useMemo, useState } from 'react';
import { FiCheck, FiLayers, FiRefreshCw, FiSearch, FiUser } from 'react-icons/fi';
import { apiUrl } from '../../config/api';
import { SprintBoardCard, type SprintCard } from './SprintBoardCard';

interface SprintColumn {
  title: string;
  count: number;
  cards: SprintCard[];
}

interface SprintBoardResponse {
  sprintName?: string;
  projectName?: string;
  myTasksTotal?: number;
  myTasksCompleted?: number;
  myTasksInProgress?: number;
  myTasksToDo?: number;
  myTasksPoints?: number;
  myTasksCompletedPoints?: number;
  myProgressPercent?: number;
  columns: SprintColumn[];
}

const API_URL = apiUrl('/api/developer/sprint-board');
const ACTIVE_STATUSES = ['In Progress', 'Code Review', 'Testing'];
const COLUMN_THEMES: Record<string, string> = {
  'In Progress': 'border-amber-200 bg-amber-50/30 text-amber-600',
  'Code Review': 'border-violet-200 bg-violet-50/30 text-violet-600',
  Testing: 'border-cyan-200 bg-cyan-50/30 text-cyan-600',
  Done: 'border-emerald-200 bg-emerald-50/30 text-emerald-600',
};

const authHeaders = () => {
  const token = localStorage.getItem('token') || localStorage.getItem('jwt') || localStorage.getItem('accessToken');
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

const computeMyMetrics = (columns: SprintColumn[]) => {
  let myTasksTotal = 0, myTasksCompleted = 0, myTasksInProgress = 0, myTasksToDo = 0;
  let myTasksPoints = 0, myTasksCompletedPoints = 0;
  for (const col of columns) {
    for (const c of col.cards) {
      if (!c.isMyTask) continue;
      myTasksTotal++;
      const pts = c.points || 0;
      myTasksPoints += pts;
      if (col.title === 'Done') { myTasksCompleted++; myTasksCompletedPoints += pts; }
      else if (ACTIVE_STATUSES.includes(col.title)) myTasksInProgress++;
      else myTasksToDo++;
    }
  }
  return {
    myTasksTotal, myTasksCompleted, myTasksInProgress, myTasksToDo, myTasksPoints, myTasksCompletedPoints,
    myProgressPercent: myTasksTotal > 0 ? Math.round((myTasksCompleted / myTasksTotal) * 100) : 0,
  };
};

export const DeveloperSprintBoard: React.FC = () => {
  const [boardData, setBoardData] = useState<SprintBoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'myTasks'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draggingCardId, setDraggingCardId] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [movingTaskId, setMovingTaskId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const flashError = (msg: string, ms = 3000) => { setError(msg); setTimeout(() => setError(''), ms); };

  const fetchSprintBoard = async () => {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      const projectId = localStorage.getItem('projectId');
      const devName = localStorage.getItem('name') || localStorage.getItem('developerName') || '';
      if (projectId) params.append('projectId', projectId);
      if (devName) params.append('developerName', devName);
      const qs = params.toString();
      const res = await fetch(`${API_URL}${qs ? `?${qs}` : ''}`, { headers: authHeaders() });
      if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'Session expired. Please log in again.' : `Failed to load sprint board (${res.status})`);
      setBoardData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sprint board.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSprintBoard(); }, []);

  const handleMoveTask = async (taskId: number, targetStatus: string) => {
    if (!boardData) return;
    let found: SprintCard | null = null;
    let source = '';
    for (const col of boardData.columns) {
      const c = col.cards.find((x) => x.databaseId === taskId);
      if (c) { found = c; source = col.title; break; }
    }
    if (!found || source === targetStatus) return;
    if (!found.isMyTask) return flashError('You can only change the status of tasks assigned to you.');

    const prev = boardData;
    const columns = boardData.columns.map((col) => {
      if (col.title === source) {
        const cards = col.cards.filter((c) => c.databaseId !== taskId);
        return { ...col, count: cards.length, cards };
      }
      if (col.title === targetStatus) {
        const cards = [...col.cards, { ...found!, status: targetStatus, completed: targetStatus === 'Done' }];
        return { ...col, count: cards.length, cards };
      }
      return col;
    });
    setBoardData({ ...boardData, ...computeMyMetrics(columns), columns });
    setMovingTaskId(taskId);
    setStatusMessage(`Moved ${found.id} to ${targetStatus}`);
    setTimeout(() => setStatusMessage(null), 3000);

    try {
      const res = await fetch(`${API_URL}/tasks/${taskId}/status`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ status: targetStatus }) });
      if (!res.ok) throw new Error(`Status ${res.status}`);
    } catch {
      setBoardData(prev);
      flashError('Failed to update task status. Reverting changes.', 4000);
    } finally {
      setMovingTaskId(null);
    }
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, card: SprintCard) => {
    if (!card.isMyTask) return e.preventDefault();
    setDraggingCardId(card.databaseId);
    e.dataTransfer.setData('text/plain', String(card.databaseId));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, target: string) => {
    e.preventDefault();
    setDragOverColumn(null);
    const id = Number(e.dataTransfer.getData('text/plain')) || draggingCardId;
    if (id) handleMoveTask(id, target);
    setDraggingCardId(null);
  };

  const totalCards = useMemo(() => (boardData?.columns || []).reduce((s, c) => s + (c.cards?.length || 0), 0), [boardData]);
  const myCount = boardData?.myTasksTotal ?? (boardData?.columns || []).reduce((s, c) => s + (c.cards?.filter((x) => x.isMyTask).length || 0), 0);
  const displayedColumns = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (boardData?.columns || []).map((col) => {
      const cards = (col.cards || []).filter((c) => (filterMode !== 'myTasks' || c.isMyTask) && (!q || c.title.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.assigneeName?.toLowerCase().includes(q)));
      return { ...col, count: cards.length, cards };
    });
  }, [boardData, filterMode, searchQuery]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-sm">
        <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
        <p className="text-sm font-medium text-slate-500">Loading your task board from Scrum Master...</p>
      </div>
    );
  }

  if (error && !boardData) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-8 text-center shadow-sm">
        <p className="text-sm font-semibold text-red-600">{error}</p>
        <button type="button" onClick={fetchSprintBoard} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700">
          <FiRefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    );
  }

  const progress = boardData?.myProgressPercent ?? 0;
  const heroStats = [
    { label: 'Total', value: boardData?.myTasksTotal ?? 0, lCls: 'text-slate-400', vCls: 'text-white' },
    { label: 'Done', value: boardData?.myTasksCompleted ?? 0, lCls: 'text-emerald-400', vCls: 'text-emerald-400' },
    { label: 'Active', value: boardData?.myTasksInProgress ?? 0, lCls: 'text-amber-400', vCls: 'text-amber-400' },
    { label: 'To Do', value: boardData?.myTasksToDo ?? 0, lCls: 'text-slate-300', vCls: 'text-slate-200' },
    { label: 'SP', value: `${boardData?.myTasksCompletedPoints ?? 0}/${boardData?.myTasksPoints ?? 0}`, lCls: 'text-cyan-400', vCls: 'text-cyan-300' },
  ];

  return (
    <div className="w-full space-y-4">
      {statusMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex animate-bounce items-center gap-2 rounded-xl border border-teal-500/30 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-teal-300 shadow-xl">
          <FiCheck className="h-4 w-4 text-teal-400" /> {statusMessage}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-5 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-500/30 bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                <FiLayers className="h-3 w-3" /> {boardData?.sprintName || 'Active Sprint'}
              </span>
              {boardData?.projectName && <span className="text-xs font-medium text-slate-300">• {boardData.projectName}</span>}
            </div>
            <h2 className="text-lg font-bold tracking-tight">Interactive Sprint Board</h2>
            <p className="text-xs text-slate-400">Drag and drop your tasks across columns to update their progress live.</p>
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/5 p-3.5 sm:min-w-[350px]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">My Tasks Progress</span>
              <span className="font-bold text-teal-400">{progress}% Completed</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-700">
              <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all duration-500" style={{ width: `${Math.min(100, progress)}%` }} />
            </div>
            <div className="grid grid-cols-5 gap-1.5 pt-1 text-center">
              {heroStats.map((s) => (
                <div key={s.label} className="rounded-lg bg-white/5 p-1">
                  <div className={`text-[10px] uppercase ${s.lCls}`}>{s.label}</div>
                  <div className={`text-xs font-bold ${s.vCls}`}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button type="button" onClick={() => setFilterMode('all')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${filterMode === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
              <FiLayers className="h-3.5 w-3.5" /> All Team Tasks ({totalCards})
            </button>
            <button type="button" onClick={() => setFilterMode('myTasks')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${filterMode === 'myTasks' ? 'bg-teal-500 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
              <FiUser className="h-3.5 w-3.5" /> Only My Tasks ({myCount})
            </button>
          </div>
          <span className="hidden text-xs text-slate-400 md:inline">✋ Drag cards to change status</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <FiSearch className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input type="text" placeholder="Search cards..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none" />
          </div>
          <button type="button" onClick={fetchSprintBoard} title="Refresh Board" className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-teal-300 hover:text-teal-600">
            <FiRefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-3">
        <div className="grid min-w-[1100px] grid-cols-5 gap-3">
          {displayedColumns.map((col) => {
            const isDrop = dragOverColumn === col.title;
            return (
              <div
                key={col.title}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (dragOverColumn !== col.title) setDragOverColumn(col.title); }}
                onDragLeave={(e) => { const r = e.currentTarget.getBoundingClientRect(); if ((e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom) && isDrop) setDragOverColumn(null); }}
                onDrop={(e) => handleDrop(e, col.title)}
                className={`flex min-h-[480px] flex-col rounded-2xl border p-3 transition-all duration-200 ${isDrop ? 'border-2 border-dashed border-teal-500 bg-teal-50/40 ring-4 ring-teal-500/15' : 'border-slate-200/80 bg-slate-50/40'}`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold text-slate-800">{col.title}</h3>
                    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${COLUMN_THEMES[col.title] || 'border-slate-200 bg-slate-50/50 text-slate-700'}`}>{col.count}</span>
                  </div>
                  {isDrop && <span className="animate-pulse text-[10px] font-bold text-teal-600">Drop here</span>}
                </div>
                <div className="flex-1 space-y-2.5">
                  {col.cards.length === 0 ? (
                    <div className={`flex h-36 flex-col items-center justify-center rounded-xl border border-dashed p-4 text-center text-xs font-medium text-slate-400 ${isDrop ? 'border-teal-400 bg-teal-50/60' : 'border-slate-200 bg-white/70'}`}>
                      {isDrop ? `Drop task here to set ${col.title}` : filterMode === 'myTasks' ? 'No assigned tasks here' : 'No tasks in this column'}
                    </div>
                  ) : col.cards.map((card) => (
                    <SprintBoardCard
                      key={card.databaseId ?? card.id}
                      card={card}
                      columnTitle={col.title}
                      isDragging={draggingCardId === card.databaseId}
                      isSaving={movingTaskId === card.databaseId}
                      onDragStart={handleDragStart}
                      onDragEnd={() => { setDraggingCardId(null); setDragOverColumn(null); }}
                      onMove={handleMoveTask}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default DeveloperSprintBoard;
