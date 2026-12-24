import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BarChart3,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  FileText,
  GanttChart,
  Globe,
  Link2,
  List,
  Paperclip,
  Plus,
  Rocket,
  Target,
} from 'lucide-react';
import {
  TYPE,
  SURFACE,
  STATUS,
  PRIORITY_STYLE,
  labelChip,
} from './scrumUI';
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  TASK_STATUSES,
  type Board,
  type BoardColumn,
  type Card,
  type TaskStatus,
} from './scrumApi';
import { WorkTypeBadge } from './ScrumWorkTypes';
import {
  resolveWorkType,
  type BoardViewId,
  type WorkTypeItem,
} from './scrumBoardHelpers';

interface BoardViewMeta {
  id: BoardViewId;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const BOARD_VIEWS: BoardViewMeta[] = [
  {
    id: 'summary',
    label: 'Summary',
    description: 'High-level snapshot of sprint progress, status breakdown, work types, and team workload.',
    icon: <Globe size={15} aria-hidden="true" />,
  },
  {
    id: 'list',
    label: 'List',
    description: 'Compact, scannable table of all work items with inline status updates and sorting.',
    icon: <List size={15} aria-hidden="true" />,
  },
  {
    id: 'board',
    label: 'Board',
    description: 'Kanban & Scrum columns with drag-and-drop, inline quick-create, and swimlane grouping.',
    icon: <Columns3 size={15} aria-hidden="true" />,
  },
  {
    id: 'timeline',
    label: 'Timeline',
    description: 'Schedule view of work items mapped across their due dates and column ageing.',
    icon: <GanttChart size={15} aria-hidden="true" />,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    description: 'Monthly calendar plotting every work item with a due date.',
    icon: <Calendar size={15} aria-hidden="true" />,
  },
  {
    id: 'reports',
    label: 'Reports',
    description: 'Distribution of cards and story points across statuses, priorities, and assignees.',
    icon: <BarChart3 size={15} aria-hidden="true" />,
  },
  {
    id: 'archived',
    label: 'Archived work items',
    description: 'View all completed and archived work items in this space here.',
    icon: <Archive size={15} aria-hidden="true" />,
  },
  {
    id: 'attachments',
    label: 'Attachments',
    description: 'Quickly browse work items that have sub-tasks, descriptions, or attached specs.',
    icon: <Paperclip size={15} aria-hidden="true" />,
  },
  {
    id: 'goals',
    label: 'Goals',
    description: 'Track sprint goals, story-point completion rate, and delivery health.',
    icon: <Target size={15} aria-hidden="true" />,
  },
  {
    id: 'releases',
    label: 'Releases',
    description: 'Release readiness checklist for the current sprint and completed deliverables.',
    icon: <Rocket size={15} aria-hidden="true" />,
  },
  {
    id: 'shortcuts',
    label: 'Shortcuts',
    description: 'Quick actions, board tips, and keyboard shortcuts for faster triage.',
    icon: <Link2 size={15} aria-hidden="true" />,
  },
];

/**
 * Horizontal navigation bar with pinned views + "+" Views menu popover (matching Image 2).
 */
export const BoardViewsBar: React.FC<{
  activeView: BoardViewId;
  pinnedViews: BoardViewId[];
  onSelectView: (view: BoardViewId) => void;
  onTogglePinView: (view: BoardViewId) => void;
}> = ({ activeView, pinnedViews, onSelectView, onTogglePinView }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredView, setHoveredView] = useState<BoardViewId>('archived');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const visibleTabs = useMemo(() => {
    const set = new Set<BoardViewId>(pinnedViews);
    set.add(activeView);
    return BOARD_VIEWS.filter((v) => set.has(v.id));
  }, [pinnedViews, activeView]);

  const previewMeta = BOARD_VIEWS.find((v) => v.id === hoveredView) ?? BOARD_VIEWS[0];
  const isPinned = pinnedViews.includes(previewMeta.id);

  return (
    <div className="relative border-b border-slate-200/80 flex items-center gap-1 overflow-visible">
      <nav aria-label="Board views" className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {visibleTabs.map((view) => {
          const active = view.id === activeView;
          return (
            <button
              key={view.id}
              type="button"
              onClick={() => onSelectView(view.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'text-blue-600'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 rounded-t-lg'
              }`}
            >
              <span className={active ? 'text-blue-600' : 'text-slate-500'}>{view.icon}</span>
              <span>{view.label}</span>
              {active && (
                <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-blue-600" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </nav>

      {/* "+" Add / browse views button */}
      <div ref={popoverRef} className="relative ml-1 shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          aria-label="More views"
          title="Add or switch views"
          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border cursor-pointer transition-colors ${
            menuOpen
              ? 'border-blue-500 bg-blue-50 text-blue-600'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Plus size={14} aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="dialog"
            aria-label="Views"
            className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-50 w-[min(92vw,540px)] rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12"
          >
            {/* Left column: Views list */}
            <div className="sm:col-span-6 border-b sm:border-b-0 sm:border-r border-slate-200/80 py-2 max-h-80 overflow-y-auto">
              <p className="px-3.5 py-1.5 text-xs font-semibold text-slate-500">Views</p>
              <ul className="space-y-0.5 px-1.5">
                {BOARD_VIEWS.map((view) => {
                  const selected = previewMeta.id === view.id;
                  const pinned = pinnedViews.includes(view.id);
                  return (
                    <li key={view.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setHoveredView(view.id)}
                        onFocus={() => setHoveredView(view.id)}
                        onClick={() => {
                          onSelectView(view.id);
                          setMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-sm cursor-pointer transition-colors ${
                          selected
                            ? 'bg-blue-50 text-blue-700 font-medium'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className={selected ? 'text-blue-600' : 'text-slate-500'}>
                            {view.icon}
                          </span>
                          <span className="truncate">{view.label}</span>
                        </span>
                        {pinned && (
                          <Check size={13} className="text-blue-600 shrink-0" aria-label="Pinned to navigation" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Right column: Preview + Add to navigation */}
            <div className="sm:col-span-6 p-4 flex flex-col justify-between bg-slate-50/60">
              <div>
                <div className="h-24 rounded-xl border border-slate-200/80 bg-white p-3 flex flex-col justify-center gap-1.5 mb-3 shadow-2xs">
                  <div className="flex items-center gap-2 text-blue-600">
                    {previewMeta.icon}
                    <span className="text-xs font-semibold">{previewMeta.label}</span>
                  </div>
                  <div className="h-2 w-3/4 rounded bg-slate-100" />
                  <div className="h-2 w-1/2 rounded bg-slate-100" />
                </div>
                <h4 className="text-sm font-semibold text-slate-900">{previewMeta.label}</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {previewMeta.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    if (!isPinned) {
                      onTogglePinView(previewMeta.id);
                    }
                    onSelectView(previewMeta.id);
                    setMenuOpen(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  {isPinned ? 'Open view' : 'Add to navigation'}
                </button>

                {isPinned && previewMeta.id !== 'board' && (
                  <button
                    type="button"
                    onClick={() => onTogglePinView(previewMeta.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-medium cursor-pointer transition-colors"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// VIEW RENDERERS
// ============================================

export const BoardListView: React.FC<{
  cards: Card[];
  workTypes: WorkTypeItem[];
  onDetailOpen: (id: number) => void;
  onMove: (card: Card, status: TaskStatus) => Promise<void>;
}> = ({ cards, workTypes, onDetailOpen, onMove }) => {
  if (cards.length === 0) {
    return (
      <div className={`${SURFACE.card} p-10 text-center`}>
        <p className={`${TYPE.body} font-medium text-slate-700`}>No work items match the current filters.</p>
        <p className={`${TYPE.meta} text-slate-500 mt-1`}>Switch to Board view or clear filters to create one.</p>
      </div>
    );
  }

  return (
    <div className={`${SURFACE.card} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 px-3">Type</th>
              <th className="py-2.5 px-3">Key</th>
              <th className="py-2.5 px-3">Summary</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Priority</th>
              <th className="py-2.5 px-3">Assignee</th>
              <th className="py-2.5 px-3">Due date</th>
              <th className="py-2.5 px-3 text-right">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {cards.map((card) => {
              const priorityStyle = PRIORITY_STYLE[card.priority];
              return (
                <tr key={card.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <WorkTypeBadge workType={card.workType} workTypes={workTypes} showLabel />
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className={`${TYPE.code} text-slate-500`}>{card.taskKey}</span>
                  </td>
                  <td className="py-2.5 px-3 max-w-md">
                    <button
                      type="button"
                      onClick={() => onDetailOpen(card.id)}
                      className="text-left font-medium text-slate-900 hover:text-blue-600 cursor-pointer line-clamp-1"
                    >
                      {card.title}
                    </button>
                    {card.labels.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {card.labels.map((l) => (
                          <span key={l} className={`text-[10px] ${labelChip(l)}`}>{l}</span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <select
                      aria-label={`Status for ${card.taskKey}`}
                      value={card.status}
                      onChange={(e) => void onMove(card, e.target.value as TaskStatus)}
                      className="text-xs font-medium rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700 cursor-pointer"
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs border ${priorityStyle.chip}`}>
                      {priorityStyle.mark} {PRIORITY_LABEL[card.priority]}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-xs text-slate-700">
                    {card.assigneeName ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-semibold grid place-items-center text-[10px]">
                          {card.assigneeInitials}
                        </span>
                        {card.assigneeName}
                      </span>
                    ) : (
                      <span className="text-slate-400">Unassigned</span>
                    )}
                  </td>
                  <td className={`py-2.5 px-3 whitespace-nowrap text-xs ${card.overdue ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>
                    {card.dueDate ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-right text-xs font-semibold tabular-nums text-slate-700">
                    {card.storyPoints}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const BoardSummaryView: React.FC<{
  board: Board;
  columns: BoardColumn[];
  cards: Card[];
  workTypes: WorkTypeItem[];
}> = ({ board, columns, cards, workTypes }) => {
  const doneCount = cards.filter((c) => c.status === 'DONE').length;
  const inProgressCount = cards.filter((c) => c.status === 'IN_PROGRESS' || c.status === 'CODE_REVIEW' || c.status === 'TESTING').length;
  const blockedOrOverdue = cards.filter((c) => c.status === 'BLOCKED' || c.overdue).length;

  const byWorkType = useMemo(() => {
    const counts = new Map<string, number>();
    cards.forEach((c) => {
      const resolved = resolveWorkType(c.workType, workTypes);
      counts.set(resolved.id, (counts.get(resolved.id) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([id, count]) => ({
      meta: resolveWorkType(id, workTypes),
      count,
    }));
  }, [cards, workTypes]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`${SURFACE.card} ${SURFACE.padTight}`}>
          <p className={`${TYPE.eyebrow} text-slate-400`}>Total work items</p>
          <p className={`${TYPE.metric} text-slate-900 mt-1`}>{cards.length}</p>
          <p className={`${TYPE.meta} text-slate-500 mt-0.5`}>{board.totalPoints} story points</p>
        </div>
        <div className={`${SURFACE.card} ${SURFACE.padTight}`}>
          <p className={`${TYPE.eyebrow} text-emerald-600`}>Completed</p>
          <p className={`${TYPE.metric} text-emerald-600 mt-1`}>{doneCount}</p>
          <p className={`${TYPE.meta} text-slate-500 mt-0.5`}>
            {cards.length > 0 ? `${Math.round((doneCount / cards.length) * 100)}% of board` : '0%'}
          </p>
        </div>
        <div className={`${SURFACE.card} ${SURFACE.padTight}`}>
          <p className={`${TYPE.eyebrow} text-amber-600`}>In flight</p>
          <p className={`${TYPE.metric} text-amber-600 mt-1`}>{inProgressCount}</p>
          <p className={`${TYPE.meta} text-slate-500 mt-0.5`}>Active across stages</p>
        </div>
        <div className={`${SURFACE.card} ${SURFACE.padTight}`}>
          <p className={`${TYPE.eyebrow} text-rose-600`}>Blocked / Overdue</p>
          <p className={`${TYPE.metric} text-rose-600 mt-1`}>{blockedOrOverdue}</p>
          <p className={`${TYPE.meta} text-slate-500 mt-0.5`}>Needs attention</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${SURFACE.card} ${SURFACE.pad}`}>
          <h3 className={`${TYPE.title} text-slate-900 mb-3`}>Status overview</h3>
          <div className="space-y-2.5">
            {columns.map((col) => {
              const pct = cards.length > 0 ? Math.round((col.cards.length / cards.length) * 100) : 0;
              return (
                <div key={col.status}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{col.label}</span>
                    <span className="text-slate-500 tabular-nums">{col.cards.length} ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`${SURFACE.card} ${SURFACE.pad}`}>
          <h3 className={`${TYPE.title} text-slate-900 mb-3`}>Types of work</h3>
          {byWorkType.length === 0 ? (
            <p className={`${TYPE.meta} text-slate-500`}>No work items yet.</p>
          ) : (
            <div className="space-y-2.5">
              {byWorkType.map(({ meta, count }) => {
                const pct = cards.length > 0 ? Math.round((count / cards.length) * 100) : 0;
                return (
                  <div key={meta.id} className="flex items-center gap-3">
                    <WorkTypeBadge workType={meta.id} workTypes={workTypes} showLabel />
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-slate-600 w-10 text-right">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const BoardCalendarView: React.FC<{
  cards: Card[];
  workTypes: WorkTypeItem[];
  onDetailOpen: (id: number) => void;
}> = ({ cards, workTypes, onDetailOpen }) => {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cardsByDate = useMemo(() => {
    const map = new Map<string, Card[]>();
    cards.forEach((c) => {
      if (!c.dueDate) return;
      const list = map.get(c.dueDate) ?? [];
      list.push(c);
      map.set(c.dueDate, list);
    });
    return map;
  }, [cards]);

  const unscheduled = cards.filter((c) => !c.dueDate);
  const cells = Array.from({ length: firstDay + daysInMonth }, (_, idx) =>
    idx < firstDay ? null : idx - firstDay + 1
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className={`${SURFACE.card} ${SURFACE.pad} lg:col-span-9`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className={`${TYPE.title} text-slate-900`}>
            {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              aria-label="Previous month"
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              aria-label="Next month"
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-1">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className="min-h-[82px] rounded-lg bg-slate-50/50" />;
            }
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayCards = cardsByDate.get(iso) ?? [];
            return (
              <div key={iso} className="min-h-[82px] rounded-lg border border-slate-200/70 bg-white p-1.5 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-500">{day}</span>
                {dayCards.slice(0, 2).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onDetailOpen(c.id)}
                    className="w-full flex items-center gap-1 rounded bg-blue-50 hover:bg-blue-100 px-1 py-0.5 text-left text-[10px] font-medium text-blue-800 truncate cursor-pointer"
                  >
                    <WorkTypeBadge workType={c.workType} workTypes={workTypes} />
                    <span className="truncate">{c.taskKey} {c.title}</span>
                  </button>
                ))}
                {dayCards.length > 2 && (
                  <span className="text-[10px] text-slate-400 px-1">+{dayCards.length - 2} more</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className={`${SURFACE.card} ${SURFACE.padTight} lg:col-span-3`}>
        <h4 className={`${TYPE.eyebrow} text-slate-500 mb-2`}>Unscheduled ({unscheduled.length})</h4>
        <ul className="space-y-1.5 max-h-[420px] overflow-y-auto">
          {unscheduled.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onDetailOpen(c.id)}
                className="w-full flex items-center gap-1.5 rounded-lg border border-slate-200/70 p-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
              >
                <WorkTypeBadge workType={c.workType} workTypes={workTypes} />
                <span className="font-mono text-[11px] text-slate-400 shrink-0">{c.taskKey}</span>
                <span className="truncate text-slate-700 font-medium">{c.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export const BoardTimelineView: React.FC<{
  cards: Card[];
  workTypes: WorkTypeItem[];
  onDetailOpen: (id: number) => void;
}> = ({ cards, workTypes, onDetailOpen }) => {
  const sorted = useMemo(
    () =>
      [...cards].sort((a, b) => {
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return b.daysInColumn - a.daysInColumn;
      }),
    [cards]
  );

  return (
    <div className={`${SURFACE.card} ${SURFACE.pad}`}>
      <h3 className={`${TYPE.title} text-slate-900 mb-3`}>Timeline</h3>
      {sorted.length === 0 ? (
        <p className={`${TYPE.meta} text-slate-500`}>No work items to display.</p>
      ) : (
        <div className="space-y-2">
          {sorted.map((card) => {
            const widthPct = Math.min(100, Math.max(18, (card.storyPoints || 2) * 12));
            return (
              <div key={card.id} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 py-1.5 border-b border-slate-100 last:border-b-0">
                <button
                  type="button"
                  onClick={() => onDetailOpen(card.id)}
                  className="sm:col-span-5 flex items-center gap-2 text-left min-w-0 cursor-pointer hover:text-blue-600"
                >
                  <WorkTypeBadge workType={card.workType} workTypes={workTypes} />
                  <span className={`${TYPE.code} text-slate-400 shrink-0`}>{card.taskKey}</span>
                  <span className="text-xs font-medium text-slate-800 truncate">{card.title}</span>
                </button>
                <div className="sm:col-span-5 h-5 rounded-full bg-slate-100 relative overflow-hidden flex items-center px-1">
                  <div
                    className={`h-3 rounded-full ${
                      card.status === 'DONE'
                        ? 'bg-emerald-500'
                        : card.status === 'BLOCKED'
                        ? 'bg-rose-500'
                        : 'bg-blue-500'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className="sm:col-span-2 text-right text-[11px] text-slate-500 tabular-nums">
                  {card.dueDate ? `Due ${card.dueDate}` : `${card.daysInColumn}d in stage`}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const BoardSecondaryView: React.FC<{
  viewId: BoardViewId;
  board: Board;
  columns: BoardColumn[];
  cards: Card[];
  workTypes: WorkTypeItem[];
  onDetailOpen: (id: number) => void;
  onBackToBoard: () => void;
}> = ({ viewId, board, columns, cards, workTypes, onDetailOpen, onBackToBoard }) => {
  if (viewId === 'archived') {
    const doneCards = cards.filter((c) => c.status === 'DONE');
    return (
      <div className={`${SURFACE.card} ${SURFACE.pad} space-y-3`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className={`${TYPE.title} text-slate-900`}>Archived & Completed Work Items</h3>
            <p className={`${TYPE.meta} text-slate-500`}>Completed items from {board.sprintName}.</p>
          </div>
          <button type="button" onClick={onBackToBoard} className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer">
            Back to Board
          </button>
        </div>
        {doneCards.length === 0 ? (
          <p className={`${TYPE.meta} text-slate-500 py-6 text-center`}>No completed work items yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {doneCards.map((c) => (
              <li key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                <button type="button" onClick={() => onDetailOpen(c.id)} className="flex items-center gap-2 text-left cursor-pointer hover:text-blue-600 min-w-0">
                  <WorkTypeBadge workType={c.workType} workTypes={workTypes} />
                  <span className={`${TYPE.code} text-slate-400`}>{c.taskKey}</span>
                  <span className="text-sm font-medium text-slate-800 truncate">{c.title}</span>
                </button>
                <span className="text-xs text-emerald-600 font-medium shrink-0">Done</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (viewId === 'attachments') {
    const withDetails = cards.filter((c) => (c.subtaskCount ?? 0) > 0 || Boolean(c.description));
    return (
      <div className={`${SURFACE.card} ${SURFACE.pad} space-y-3`}>
        <h3 className={`${TYPE.title} text-slate-900`}>Work Items with Specs & Sub-tasks</h3>
        {withDetails.length === 0 ? (
          <p className={`${TYPE.meta} text-slate-500 py-6 text-center`}>No items with descriptions or sub-tasks yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {withDetails.map((c) => (
              <li key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                <button type="button" onClick={() => onDetailOpen(c.id)} className="flex items-center gap-2 text-left cursor-pointer hover:text-blue-600 min-w-0">
                  <FileText size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
                  <span className={`${TYPE.code} text-slate-400`}>{c.taskKey}</span>
                  <span className="text-sm font-medium text-slate-800 truncate">{c.title}</span>
                </button>
                <span className="text-xs text-slate-500 shrink-0">
                  {c.subtaskCount ? `${c.completedSubtaskCount ?? 0}/${c.subtaskCount} subtasks` : 'Has description'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (viewId === 'goals' || viewId === 'releases') {
    const totalPoints = cards.reduce((sum, c) => sum + c.storyPoints, 0);
    const donePoints = cards.filter((c) => c.status === 'DONE').reduce((sum, c) => sum + c.storyPoints, 0);
    const pct = totalPoints > 0 ? Math.round((donePoints / totalPoints) * 100) : 0;
    return (
      <div className={`${SURFACE.card} ${SURFACE.pad} space-y-4`}>
        <h3 className={`${TYPE.title} text-slate-900`}>
          {viewId === 'goals' ? `${board.sprintName} Goals` : `${board.sprintName} Release Readiness`}
        </h3>
        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <span>Story points completed</span>
            <span>{donePoints} / {totalPoints} pts ({pct}%)</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {columns.map((col) => (
            <div key={col.status} className="rounded-xl border border-slate-200/80 p-3">
              <p className="font-semibold text-slate-700">{col.label}</p>
              <p className="text-slate-500 mt-0.5">{col.cards.length} items · {col.totalPoints} pts</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (viewId === 'shortcuts') {
    return (
      <div className={`${SURFACE.card} ${SURFACE.pad} space-y-3`}>
        <h3 className={`${TYPE.title} text-slate-900`}>Board Shortcuts</h3>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
          <li className="rounded-xl border border-slate-200/80 p-3 flex justify-between">
            <span>Submit inline quick-create</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-slate-700">Enter</kbd>
          </li>
          <li className="rounded-xl border border-slate-200/80 p-3 flex justify-between">
            <span>Cancel inline quick-create / close menu</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-slate-700">Esc</kbd>
          </li>
          <li className="rounded-xl border border-slate-200/80 p-3 flex justify-between">
            <span>Click any card title</span>
            <span className="font-medium text-slate-700">Open details, subtasks & comments</span>
          </li>
          <li className="rounded-xl border border-slate-200/80 p-3 flex justify-between">
            <span>Click + in any column</span>
            <span className="font-medium text-slate-700">Quick-create in that status</span>
          </li>
        </ul>
      </div>
    );
  }

  // 'reports'
  return (
    <div className={`${SURFACE.card} ${SURFACE.pad} space-y-3`}>
      <h3 className={`${TYPE.title} text-slate-900`}>Sprint Distribution Report</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {columns.map((col) => (
          <div key={col.status} className={`rounded-xl border p-3 ${STATUS.idle.ring} bg-slate-50/50`}>
            <p className="text-xs font-semibold text-slate-700">{col.label}</p>
            <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">{col.cards.length}</p>
            <p className="text-[11px] text-slate-500">{col.totalPoints} story points</p>
          </div>
        ))}
      </div>
    </div>
  );
};
