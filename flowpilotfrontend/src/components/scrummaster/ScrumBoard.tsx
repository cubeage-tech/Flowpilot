import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FiAlertTriangle,
  FiClock,
  FiCopy,
  FiEdit2,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiSliders,
  FiTrash2,
  FiX,
  FiCalendar,
  FiChevronDown,
  FiCheckSquare
} from 'react-icons/fi';
import { Check, GripVertical, Inbox, Layers, PanelBottom, RotateCcw, Settings2 } from 'lucide-react';
import { TYPE, SURFACE, STATUS, COLUMN_TONE, PRIORITY_STYLE, labelChip, FIELD } from './scrumUI';
import { ScrumTaskDetail } from './ScrumTaskDetail';
import {
  CreateIssueModal,
  InlineColumnCreateCard,
  ManageWorkTypesDialog,
  WorkTypeBadge,
  WorkTypeIcon,
} from './ScrumWorkTypes';
import {
  BoardCalendarView,
  BoardListView,
  BoardSecondaryView,
  BoardSummaryView,
  BoardTimelineView,
  BoardViewsBar,
} from './ScrumBoardViews';
import {
  DEFAULT_BOARD_COLUMNS,
  WORK_TYPE_CARD_ACCENT,
  loadBoardColumnsConfig,
  loadCardWorkTypeMap,
  loadCustomCardColumnMap,
  loadPinnedViews,
  loadWorkTypes,
  resolveWorkType,
  saveBoardColumnsConfig,
  saveCardWorkTypeMap,
  saveCustomCardColumnMap,
  savePinnedViews,
  saveWorkTypes,
  type BoardColumnConfig,
  type BoardViewId,
  type ColumnToneKey,
  type WorkTypeItem,
} from './scrumBoardHelpers';
import {
  fetchBacklog,
  fetchBoard,
  fetchSprints,
  fetchProjects,
  isNoActiveSprint,
  moveTask,
  setWipLimit,
  createTask,
  updateTask,
  cloneTask,
  deleteTask,
  TASK_STATUSES,
  PRIORITIES,
  STATUS_LABEL,
  PRIORITY_LABEL,
  type Board,
  type BoardColumn,
  type BoardFilters,
  type Card,
  type Member,
  type Priority,
  type Project,
  type Sprint,
  type TaskInput,
  type TaskStatus
} from './scrumApi';

/**
 * Where the chosen project is remembered. Per-viewer convenience only: the
 * board is always correct without it, it just opens on "All projects".
 */
const PROJECT_KEY = 'scrum.board.projectId';
const COLUMN_NAMES_KEY = 'scrum.board.customColumnLabels';

/**
 * HTML5 drag and drop has no touch implementation, and a card that cannot be
 * picked up reads as a broken board. So dragging is offered only to a real
 * pointer on a wide screen, and the per-card move <select> stays visible
 * everywhere — it is the only path keyboard and touch users have.
 */
const POINTER_QUERY = '(hover: hover) and (pointer: fine) and (min-width: 1024px)';

const useDragEnabled = (): boolean => {
  const [enabled, setEnabled] = useState(() => window.matchMedia(POINTER_QUERY).matches);

  useEffect(() => {
    const query = window.matchMedia(POINTER_QUERY);
    const sync = () => setEnabled(query.matches);

    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  return enabled;
};

/**
 * There is no separate `blocked` flag on a card: a card is blocked when it sits
 * in the BLOCKED column or still carries the reason it was blocked for.
 */
/** Numbers live in the draft as strings so a half-typed field is not NaN. */
interface TaskDraft {
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  workType: string;
  storyPoints: string;
  assigneeId: string;
  dueDate: string;
  labels: string;
  estimatedHours: string;
}

const emptyDraft = (): TaskDraft => ({
  title: '',
  description: '',
  priority: 'MEDIUM',
  status: 'TODO',
  workType: 'TASK',
  storyPoints: '3',
  assigneeId: '',
  dueDate: '',
  labels: '',
  estimatedHours: ''
});

const draftFromCard = (card: Card): TaskDraft => ({
  title: card.title,
  description: card.description ?? '',
  priority: card.priority,
  status: card.status,
  workType: card.workType ?? 'TASK',
  storyPoints: String(card.storyPoints),
  assigneeId: card.assigneeId === null ? '' : String(card.assigneeId),
  dueDate: card.dueDate ?? '',
  labels: card.labels.join(', '),
  estimatedHours: card.estimatedHours === null ? '' : String(card.estimatedHours)
});

/** The fields both create and edit share; assignee differs and is added by the caller. */
const draftToInput = (draft: TaskDraft): TaskInput => ({
  title: draft.title.trim(),
  description: draft.description.trim() || null,
  priority: draft.priority,
  workType: draft.workType || 'TASK',
  storyPoints: Number(draft.storyPoints) || 0,
  estimatedHours: draft.estimatedHours.trim() === '' ? null : Number(draft.estimatedHours),
  dueDate: draft.dueDate || null,
  labels: draft.labels
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean)
});

/**
 * On edit an emptied field must be cleared explicitly: the API treats a null
 * as "leave unchanged", so without these flags blanking a due date would come
 * back still set after the refetch.
 */
const draftToEdit = (draft: TaskDraft): TaskInput => ({
  ...draftToInput(draft),
  clearDescription: draft.description.trim() === '',
  clearDueDate: draft.dueDate === '',
  clearEstimatedHours: draft.estimatedHours.trim() === '',
  clearLabels: draft.labels.trim() === ''
});


/**
 * Due dates are shown short — "Sep 15" rather than the raw ISO date, which is
 * three times the width for no extra meaning on a card this size. Parsed at
 * local midnight so it does not slip a day west of Greenwich.
 */
const formatDue = (iso: string): string => {
  const date = new Date(`${iso}T00:00:00`);

  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};



export const ScrumBoard: React.FC = () => {
  const [board, setBoard] = useState<Board | null>(null);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [wipBusy, setWipBusy] = useState<TaskStatus | null>(null);

  /**
   * Project scope.
   *
   * A scrum master works one project at a time, so the choice is remembered
   * across reloads: coming back and landing on someone else's project is a
   * quiet way to plan the wrong sprint. Read lazily rather than in an effect,
   * so the very first render is already scoped correctly.
   */
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<number | ''>(() => {
    try {
      const stored = window.localStorage.getItem(PROJECT_KEY);
      return stored === null || stored === '' ? '' : Number(stored) || '';
    } catch {
      // Private windows and blocked site data both throw on access
      return '';
    }
  });

  // Filters
  const [sprintId, setSprintId] = useState<number | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [assigneeId, setAssigneeId] = useState<number | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [label, setLabel] = useState('');
  const [unassigned, setUnassigned] = useState(false);
  const [workTypeFilter, setWorkTypeFilter] = useState<string>('');
  const [groupBy, setGroupBy] = useState<'none' | 'assignee' | 'priority' | 'workType'>('none');
  const [openToolbarMenu, setOpenToolbarMenu] = useState<'filter' | 'group' | null>(null);
  const toolbarMenuRef = useRef<HTMLDivElement>(null);

  // Views & Work types
  const [activeView, setActiveView] = useState<BoardViewId>('board');
  const [pinnedViews, setPinnedViews] = useState<BoardViewId[]>(() => loadPinnedViews());
  const [workTypes, setWorkTypes] = useState<WorkTypeItem[]>(() => loadWorkTypes());
  const [manageWorkTypesOpen, setManageWorkTypesOpen] = useState(false);
  const [inlineCreateStatus, setInlineCreateStatus] = useState<TaskStatus | null>(null);
  const [createIssueInitial, setCreateIssueInitial] = useState<{
    workType: string;
    status: TaskStatus;
    title: string;
    dueDate: string;
    assigneeId: number | null;
  } | null>(null);

  // Forms & Modals
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [settingsColumn, setSettingsColumn] = useState<(BoardColumn & { id: string; custom?: boolean }) | null>(null);
  const [saving, setSaving] = useState(false);

  /** Custom WIP limits for newly added custom columns */
  const [customWipLimits, setCustomWipLimits] = useState<Record<string, number | null>>(() => {
    try {
      const stored = window.localStorage.getItem('scrum.board.customWipLimits');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  /** Custom status display names set by Scrum Master */
  const [customLabels, setCustomLabels] = useState<Record<string, string>>(() => {
    try {
      const stored = window.localStorage.getItem(COLUMN_NAMES_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Drag and drop
  const dragEnabled = useDragEnabled();
  const [dragCardId, setDragCardId] = useState<number | null>(null);
  const [dragBacklogCard, setDragBacklogCard] = useState<Card | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [backlogDropActive, setBacklogDropActive] = useState(false);

  // Dynamic Columns (Add, Delete, Reorder via Drag & Drop)
  const [columnConfigs, setColumnConfigs] = useState<BoardColumnConfig[]>(() =>
    loadBoardColumnsConfig()
  );
  const [cardColumnMap, setCardColumnMap] = useState<Record<number, string>>(() =>
    loadCustomCardColumnMap()
  );
  const [cardWorkTypeMap, setCardWorkTypeMap] = useState<Record<number, string>>(() =>
    loadCardWorkTypeMap()
  );
  const [dragColumnId, setDragColumnId] = useState<string | null>(null);
  const [columnDropTargetId, setColumnDropTargetId] = useState<string | null>(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState('');
  const [newColumnStatus, setNewColumnStatus] = useState<TaskStatus>('IN_PROGRESS');
  const [newColumnTone, setNewColumnTone] = useState<ColumnToneKey>('plan');

  // Split-screen Backlog drawer under the board
  const [showBacklogSplit, setShowBacklogSplit] = useState(true);
  const [backlogItems, setBacklogItems] = useState<Card[]>([]);
  const [backlogSearch, setBacklogSearch] = useState('');

  // Typing must not fire a request per keystroke; the board query is not cheap.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!openToolbarMenu) return;
    const handleOutside = (event: MouseEvent) => {
      if (toolbarMenuRef.current && !toolbarMenuRef.current.contains(event.target as Node)) {
        setOpenToolbarMenu(null);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenToolbarMenu(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openToolbarMenu]);

  const filters = useMemo<BoardFilters>(
    () => ({
      projectId: projectId === '' ? undefined : projectId,
      sprintId: sprintId === '' ? undefined : sprintId,
      assigneeId: unassigned ? undefined : (assigneeId === '' ? undefined : assigneeId),
      priority: priority === '' ? undefined : priority,
      label: label || undefined,
      search: search || undefined,
      unassigned: unassigned ? true : undefined
    }),
    [projectId, sprintId, assigneeId, priority, label, search, unassigned]
  );

  const load = useCallback(async () => {
    setError('');
    setRefreshing(true);

    try {
      const [boardRes, backlogRes] = await Promise.all([
        fetchBoard(filters),
        fetchBacklog().catch(() => [] as Card[])
      ]);
      setBoard(boardRes);
      setBacklogItems(backlogRes);
    } catch (err) {
      setBoard(null);
      setError(err instanceof Error ? err.message : 'Could not load the board');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  // The sprint list follows the project but not the other filters, so it is
  // refetched when the project changes rather than on every keystroke. A
  // failure here still leaves a usable board.
  useEffect(() => {
    void (async () => {
      try {
        setSprints(await fetchSprints(projectId === '' ? undefined : projectId));
      } catch {
        setSprints([]);
      }
    })();
  }, [projectId]);

  // The project list belongs to the PM module and is read-only here, so a
  // project renamed there is renamed here. Losing it must not take the board
  // down with it — the board is still usable unscoped.
  useEffect(() => {
    void (async () => {
      try {
        setProjects(await fetchProjects());
      } catch {
        setProjects([]);
      }
    })();
  }, []);

  /**
   * Switching project clears the chosen sprint.
   *
   * Keeping it would send project A's sprint alongside project B's id, which
   * the backend rejects outright. Falling back to "this project's current
   * sprint" is better than an error the user did not cause.
   */
  const handleProjectChange = (next: number | '') => {
    setProjectId(next);
    setSprintId('');

    try {
      if (next === '') {
        window.localStorage.removeItem(PROJECT_KEY);
      } else {
        window.localStorage.setItem(PROJECT_KEY, String(next));
      }
    } catch {
      // Remembering the choice is a convenience, never a requirement
    }
  };

  /**
   * Six active sprint columns, in BOARD_COLUMNS order (Backlog has its own dedicated page).
   *
   * Review has no column of its own — see BOARD_COLUMNS — so its cards are
   * carried into Testing rather than dropped: a missing column reads as lost
   * work. Such a card still shows "Review" in its own move dropdown, so its
   * real status stays visible even though it sits under Testing.
   */
  const columns = useMemo<(BoardColumn & { id: string; tone: ColumnToneKey; custom?: boolean })[]>(() => {
    const byStatus = new Map(board?.columns.map((column) => [column.status, column]) ?? []);
    const allBoardCards = board?.columns.flatMap((c) => c.cards) ?? [];
    const activeCustomIds = new Set(columnConfigs.filter((c) => c.custom).map((c) => c.id));
    const hasReviewColumn = columnConfigs.some((c) => c.status === 'CODE_REVIEW');

    return columnConfigs.map((cfg) => {
      const baseColumn = byStatus.get(cfg.status);
      const customName = customLabels[cfg.id] || customLabels[cfg.status];
      const label = customName || cfg.label || baseColumn?.label || STATUS_LABEL[cfg.status];

      let rawCards: Card[];
      if (cfg.custom) {
        rawCards = allBoardCards.filter((c) => cardColumnMap[c.id] === cfg.id);
      } else {
        const baseCards = baseColumn?.cards ?? [];
        const reviewCards =
          cfg.status === 'TESTING' && !hasReviewColumn
            ? (byStatus.get('CODE_REVIEW')?.cards ?? [])
            : [];
        const combined = [...reviewCards, ...baseCards];
        rawCards = combined.filter((c) => {
          const assignedCustom = cardColumnMap[c.id];
          return !assignedCustom || !activeCustomIds.has(assignedCustom);
        });
      }

      const mergedCards = rawCards.map((c) => {
        const mappedType = cardWorkTypeMap[c.id];
        return mappedType && mappedType !== c.workType ? { ...c, workType: mappedType } : c;
      });

      const visibleCards = workTypeFilter
        ? mergedCards.filter(
            (c) =>
              (c.workType ?? 'TASK').toUpperCase() === workTypeFilter.toUpperCase()
          )
        : mergedCards;

      const wipLimit = cfg.custom
        ? (customWipLimits[cfg.id] ?? null)
        : (baseColumn?.wipLimit ?? null);
      const taskCount = visibleCards.length;

      return {
        id: cfg.id,
        tone: cfg.tone,
        custom: cfg.custom,
        status: cfg.status,
        label,
        taskCount,
        totalPoints: visibleCards.reduce((sum, c) => sum + c.storyPoints, 0),
        wipLimit,
        wipExceeded: wipLimit !== null && taskCount > wipLimit,
        cards: visibleCards,
      };
    });
  }, [board, columnConfigs, cardColumnMap, cardWorkTypeMap, customLabels, customWipLimits, workTypeFilter]);

  /** Every card on the board, for the dependency picker in the detail panel. */
  const allCards = useMemo(
    () => columns.flatMap((column) => column.cards),
    [columns]
  );

  const cardById = useMemo(() => {
    const map = new Map<number, Card>();
    columns.forEach((column) => column.cards.forEach((card) => map.set(card.id, card)));
    return map;
  }, [columns]);

  const filterActive =
    searchInput.trim() !== '' ||
    assigneeId !== '' ||
    priority !== '' ||
    label !== '' ||
    workTypeFilter !== '' ||
    unassigned;

  const clearFilters = () => {
    setSearchInput('');
    setAssigneeId('');
    setPriority('');
    setLabel('');
    setWorkTypeFilter('');
    setUnassigned(false);
  };

  const handleTogglePinView = (viewId: BoardViewId) => {
    setPinnedViews((prev) => {
      const next = prev.includes(viewId)
        ? prev.filter((id) => id !== viewId || id === 'board')
        : [...prev, viewId];
      savePinnedViews(next);
      return next;
    });
  };

  const handleSaveWorkTypes = (next: WorkTypeItem[]) => {
    setWorkTypes(next);
    saveWorkTypes(next);
  };

  const handleInlineCreate = async (payload: {
    title: string;
    workType: string;
    status: TaskStatus;
    dueDate: string;
    assigneeId: number | null;
  }) => {
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const created = await createTask({
        title: payload.title,
        workType: payload.workType,
        status: payload.status,
        priority: 'MEDIUM',
        storyPoints: 0,
        dueDate: payload.dueDate || null,
        assigneeId: payload.assigneeId,
        sprintId: activeSprintId ?? null,
      });
      if (payload.workType) {
        const nextMap = { ...cardWorkTypeMap, [created.id]: payload.workType };
        setCardWorkTypeMap(nextMap);
        saveCardWorkTypeMap(nextMap);
      }
      setInlineCreateStatus(null);
      setNotice(`${created.taskKey} created`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the task');
    } finally {
      setSaving(false);
    }
  };

  const swimlanes = useMemo(() => {
    if (groupBy === 'none') return null;

    if (groupBy === 'priority') {
      return PRIORITIES.map((p) => ({
        key: p,
        label: PRIORITY_LABEL[p],
        cardsByCol: new Map(
          columns.map((col) => [col.status, col.cards.filter((c) => c.priority === p)])
        ),
      })).filter((lane) =>
        Array.from(lane.cardsByCol.values()).some((list) => list.length > 0)
      );
    }

    if (groupBy === 'workType') {
      const keys = Array.from(
        new Set(allCards.map((c) => resolveWorkType(c.workType, workTypes).id))
      );
      return keys.map((wtId) => ({
        key: wtId,
        label: resolveWorkType(wtId, workTypes).label,
        cardsByCol: new Map(
          columns.map((col) => [
            col.status,
            col.cards.filter((c) => resolveWorkType(c.workType, workTypes).id === wtId),
          ])
        ),
      }));
    }

    // groupBy === 'assignee'
    const lanes: { key: string; label: string; cardsByCol: Map<TaskStatus, Card[]> }[] = [];
    const memberIds = Array.from(
      new Set(allCards.map((c) => c.assigneeId).filter((id): id is number => id !== null))
    );
    memberIds.forEach((id) => {
      const sample = allCards.find((c) => c.assigneeId === id);
      lanes.push({
        key: `member-${id}`,
        label: sample?.assigneeName ?? `Member ${id}`,
        cardsByCol: new Map(
          columns.map((col) => [col.status, col.cards.filter((c) => c.assigneeId === id)])
        ),
      });
    });
    if (allCards.some((c) => c.assigneeId === null)) {
      lanes.push({
        key: 'unassigned',
        label: 'Unassigned',
        cardsByCol: new Map(
          columns.map((col) => [col.status, col.cards.filter((c) => c.assigneeId === null)])
        ),
      });
    }
    return lanes;
  }, [groupBy, columns, allCards, workTypes]);

  const runOnCard = async (id: number, action: () => Promise<unknown>, message: string) => {
    setBusyId(id);
    setError('');
    setNotice('');

    try {
      await action();
      setNotice(message);
      // The backend derives counts, ageing and WIP state, so a local patch would drift.
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (card: Card, status: TaskStatus) => {
    if (status === card.status) {
      return;
    }

    let blockedReason: string | undefined;

    if (status === 'BLOCKED') {
      // The backend rejects a blocked move with no reason, so asking first
      // avoids spending a request on a guaranteed 400.
      const answer = window.prompt(`Why is ${card.taskKey} blocked?`, card.blockedReason ?? '');

      if (answer === null) {
        return;
      }

      if (!answer.trim()) {
        setError('A card can only be blocked with a reason.');
        return;
      }

      blockedReason = answer.trim();
    }

    await runOnCard(
      card.id,
      () => moveTask(card.id, status, blockedReason),
      `${card.taskKey} moved to ${STATUS_LABEL[status]}`
    );
  };

  const handleClone = (card: Card) =>
    runOnCard(card.id, () => cloneTask(card.id), `${card.taskKey} cloned`);

  const handleQuickUpdateCard = (card: Card, patch: TaskInput, message: string) => {
    if (patch.workType) {
      const nextMap = { ...cardWorkTypeMap, [card.id]: patch.workType };
      setCardWorkTypeMap(nextMap);
      saveCardWorkTypeMap(nextMap);
    }
    return runOnCard(card.id, () => updateTask(card.id, patch), message);
  };

  const handleDelete = async (card: Card) => {
    if (!window.confirm(`Delete ${card.taskKey} — ${card.title}? This cannot be undone.`)) {
      return;
    }

    await runOnCard(card.id, () => deleteTask(card.id), `${card.taskKey} deleted`);
  };

  const handleSaveColumnSettings = async (
    col: BoardColumn & { id: string; custom?: boolean },
    newLabel: string,
    limit: number | null
  ) => {
    if (col.custom) {
      const trimmedName = newLabel.trim() || col.label;
      const nextCols = columnConfigs.map((c) =>
        c.id === col.id ? { ...c, label: trimmedName } : c
      );
      setColumnConfigs(nextCols);
      saveBoardColumnsConfig(nextCols);

      const nextWips = { ...customWipLimits };
      if (limit === null) {
        delete nextWips[col.id];
      } else {
        nextWips[col.id] = limit;
      }
      setCustomWipLimits(nextWips);
      try {
        window.localStorage.setItem('scrum.board.customWipLimits', JSON.stringify(nextWips));
      } catch {
        // storage quota
      }

      setNotice(
        limit === null
          ? `Column settings updated for ${trimmedName}`
          : `${trimmedName} limited to ${limit} cards`
      );
      return;
    }

    const columnStatus = col.status;
    const updated = { ...customLabels };
    if (newLabel && newLabel !== STATUS_LABEL[columnStatus]) {
      updated[columnStatus] = newLabel;
    } else {
      delete updated[columnStatus];
    }
    setCustomLabels(updated);
    try {
      window.localStorage.setItem(COLUMN_NAMES_KEY, JSON.stringify(updated));
    } catch {
      // storage quota or private windows
    }

    setWipBusy(columnStatus);
    setError('');
    setNotice('');

    try {
      await setWipLimit(columnStatus, limit, {
        projectId: projectId === '' ? undefined : projectId,
        sprintId: activeSprintId ?? undefined
      });
      const displayLabel = updated[columnStatus] || STATUS_LABEL[columnStatus];
      setNotice(
        limit === null
          ? `Column settings updated for ${displayLabel}`
          : `${displayLabel} limited to ${limit} cards`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save column settings');
    } finally {
      setWipBusy(null);
    }
  };

  const handleResetColumnLabel = (col: BoardColumn & { id: string; custom?: boolean }) => {
    if (col.custom) return;
    const updated = { ...customLabels };
    delete updated[col.status];
    setCustomLabels(updated);
    try {
      window.localStorage.setItem(COLUMN_NAMES_KEY, JSON.stringify(updated));
    } catch {
      // storage quota
    }
  };

  const activeSprintId = sprintId === '' ? board?.sprintId : sprintId;

  // Resolved from the board's own cards, so the dialog closes by itself if a
  // refresh removes the card underneath it rather than editing a stale copy
  const editingCard = editingId === null ? null : cardById.get(editingId) ?? null;
  const detailCard = detailId === null ? null : cardById.get(detailId) ?? null;

  const handleCreate = async (draft: TaskDraft) => {
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const created = await createTask({
        ...draftToInput(draft),
        status: draft.status,
        assigneeId: draft.assigneeId === '' ? null : Number(draft.assigneeId),
        // Without the sprint the card lands in the backlog and the board looks unchanged.
        sprintId: activeSprintId ?? null
      });

      setCreating(false);
      setNotice(`${created.taskKey} created`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the task');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (card: Card, draft: TaskDraft) => {
    setSaving(true);
    setError('');
    setNotice('');

    try {
      await updateTask(card.id, {
        ...draftToEdit(draft),
        // draftToInput leaves status out, so the dialog's status field has to
        // be sent here or changing it would report success and change nothing
        status: draft.status,
        assigneeId: draft.assigneeId === '' ? null : Number(draft.assigneeId),
        // PATCH treats a null assignee as "unchanged", so clearing needs the flag.
        unassign: draft.assigneeId === ''
      });

      setEditingId(null);
      setNotice(`${card.taskKey} saved`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the task');
    } finally {
      setSaving(false);
    }
  };

  const filteredBacklog = useMemo(() => {
    const q = backlogSearch.trim().toLowerCase();
    return backlogItems.filter((item) => {
      if (projectId !== '' && item.projectId != null && item.projectId !== projectId) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.taskKey.toLowerCase().includes(q) ||
        (item.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [backlogItems, backlogSearch, projectId]);

  const handleMoveBacklogToBoard = async (backlogCard: Card, targetStatus: TaskStatus) => {
    if (!activeSprintId) {
      setError('Select or start a sprint before adding backlog items to the board.');
      return;
    }
    if (targetStatus === 'BLOCKED') {
      const answer = window.prompt(`Why is ${backlogCard.taskKey} blocked?`, backlogCard.blockedReason ?? '');
      if (answer === null) return;
      if (!answer.trim()) {
        setError('A card can only be blocked with a reason.');
        return;
      }
      await runOnCard(
        backlogCard.id,
        () =>
          updateTask(backlogCard.id, {
            sprintId: activeSprintId,
            status: targetStatus,
            blockedReason: answer.trim(),
          }),
        `${backlogCard.taskKey} added to ${STATUS_LABEL[targetStatus]}`
      );
      return;
    }

    await runOnCard(
      backlogCard.id,
      () =>
        updateTask(backlogCard.id, {
          sprintId: activeSprintId,
          status: targetStatus,
        }),
      `${backlogCard.taskKey} added to ${STATUS_LABEL[targetStatus]}`
    );
  };

  const handleDropToBacklog = async () => {
    setBacklogDropActive(false);
    if (dragCardId === null) return;
    const card = cardById.get(dragCardId);
    setDragCardId(null);
    if (!card || card.id < 0) return;

    await runOnCard(
      card.id,
      () => updateTask(card.id, { removeFromSprint: true, status: 'BACKLOG' }),
      `${card.taskKey} moved back to Backlog`
    );
  };

  const handleAddColumn = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newColumnName.trim();
    if (!trimmed) return;
    const id = `CUSTOM_${Date.now()}`;
    const next: BoardColumnConfig[] = [
      ...columnConfigs,
      {
        id,
        status: newColumnStatus,
        label: trimmed,
        tone: newColumnTone,
        custom: true,
      },
    ];
    setColumnConfigs(next);
    saveBoardColumnsConfig(next);
    setNewColumnName('');
    setAddingColumn(false);
    setNotice(`Column "${trimmed}" added`);
  };

  const handleDeleteColumn = (colId: string, colLabel: string, cardCount: number) => {
    if (columnConfigs.length <= 1) {
      setError('At least one column must remain on the board.');
      return;
    }
    if (
      cardCount > 0 &&
      !window.confirm(`Remove column "${colLabel}"? Its ${cardCount} card(s) will remain in their underlying status.`)
    ) {
      return;
    }
    const nextCols = columnConfigs.filter((c) => c.id !== colId);
    setColumnConfigs(nextCols);
    saveBoardColumnsConfig(nextCols);

    const nextMap = { ...cardColumnMap };
    let changed = false;
    Object.entries(nextMap).forEach(([cardId, mappedColId]) => {
      if (mappedColId === colId) {
        delete nextMap[Number(cardId)];
        changed = true;
      }
    });
    if (changed) {
      setCardColumnMap(nextMap);
      saveCustomCardColumnMap(nextMap);
    }
    setNotice(`Column "${colLabel}" removed`);
  };

  const handleResetColumns = () => {
    setColumnConfigs(DEFAULT_BOARD_COLUMNS);
    saveBoardColumnsConfig(DEFAULT_BOARD_COLUMNS);
    setCardColumnMap({});
    saveCustomCardColumnMap({});
    setNotice('Board columns reset to defaults');
  };

  const handleReorderColumn = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const fromIdx = columnConfigs.findIndex((c) => c.id === sourceId);
    const toIdx = columnConfigs.findIndex((c) => c.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...columnConfigs];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setColumnConfigs(next);
    saveBoardColumnsConfig(next);
    setNotice(`Moved "${moved.label}" column`);
  };

  const handleCardMoveToTarget = async (c: Card, target: string) => {
    const matchedCol = columnConfigs.find((col) => col.id === target);
    const nextMap = { ...cardColumnMap };
    if (matchedCol?.custom) {
      nextMap[c.id] = matchedCol.id;
      setCardColumnMap(nextMap);
      saveCustomCardColumnMap(nextMap);
      if (c.status !== matchedCol.status) {
        await handleMove(c, matchedCol.status);
      } else {
        setNotice(`${c.taskKey} moved to ${matchedCol.label}`);
      }
    } else {
      delete nextMap[c.id];
      setCardColumnMap(nextMap);
      saveCustomCardColumnMap(nextMap);
      await handleMove(c, target as TaskStatus);
    }
  };

  const handleDrop = (targetStatus: TaskStatus, targetColId?: string, isCustomCol?: boolean) => {
    setDropTarget(null);

    if (dragBacklogCard !== null) {
      const item = dragBacklogCard;
      setDragBacklogCard(null);
      if (targetColId && isCustomCol) {
        const nextMap = { ...cardColumnMap, [item.id]: targetColId };
        setCardColumnMap(nextMap);
        saveCustomCardColumnMap(nextMap);
      }
      void handleMoveBacklogToBoard(item, targetStatus);
      return;
    }

    if (dragCardId === null) {
      return;
    }

    const card = cardById.get(dragCardId);
    setDragCardId(null);

    if (card) {
      const nextMap = { ...cardColumnMap };
      if (targetColId && isCustomCol) {
        nextMap[card.id] = targetColId;
      } else {
        delete nextMap[card.id];
      }
      setCardColumnMap(nextMap);
      saveCustomCardColumnMap(nextMap);

      if (card.status !== targetStatus) {
        void handleMove(card, targetStatus);
      } else if (isCustomCol) {
        setNotice(`${card.taskKey} moved`);
      }
    }
  };

  if (loading) {
    return (
      <div className={`${SURFACE.card} ${SURFACE.pad} ${TYPE.body} text-slate-500`}>
        Loading the board…
      </div>
    );
  }

  // No running sprint is the expected state for a new team/project, not a failure
  if (error && isNoActiveSprint(error)) {
    return (
      <div className="space-y-4">
        {/* Header with project picker so the user can easily switch to another project */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className={`${TYPE.title} text-slate-900`}>Scrum Board</h2>
            <p className={`${TYPE.meta} text-slate-500`}>
              {projectId !== ''
                ? (projects.find((p) => p.id === projectId)?.name ?? `Project ${projectId}`)
                : 'All projects'}
              {refreshing && <span className="text-slate-400"> · updating…</span>}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="board-project">Project</label>
            <select
              id="board-project"
              value={projectId}
              onChange={(event) =>
                handleProjectChange(
                  event.target.value === '' ? '' : Number(event.target.value)
                )}
              className={`${TYPE.meta} ${FIELD.select} max-w-[14rem] truncate`}
            >
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name ?? project.code ?? `Project ${project.id}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void load()}
              className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}
            >
              <FiRefreshCw size={13} className={refreshing ? 'animate-spin' : undefined} aria-hidden="true" /> Refresh
            </button>
          </div>
        </div>

        <div className={`${SURFACE.card} ${SURFACE.pad} max-w-2xl`}>
          <div className="flex items-center gap-2">
            <FiCalendar size={16} className="text-slate-400 shrink-0" aria-hidden="true" />
            <h2 className={`${TYPE.title} text-slate-900`}>No sprint is running</h2>
          </div>
          <p className={`${TYPE.body} text-slate-600 mt-3 leading-relaxed`}>
            {projectId !== ''
              ? 'This project has no sprint yet. Open Sprint Cycles to create and start a sprint for this project, or select a different project above.'
              : 'Open Sprint Cycles, create a sprint, pull in the work the team is committing to, then press Start. The board fills in from that moment.'}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <button
              type="button"
              onClick={() => void load()}
              className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}
            >
              <FiRefreshCw size={13} className={refreshing ? 'animate-spin' : undefined} aria-hidden="true" /> Check again
            </button>
            {projectId !== '' && (
              <button
                type="button"
                onClick={() => handleProjectChange('')}
                className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}
              >
                View all projects
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (error && !board) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className={`${TYPE.title} text-slate-900`}>Scrum Board</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="board-project-err">Project</label>
            <select
              id="board-project-err"
              value={projectId}
              onChange={(event) =>
                handleProjectChange(
                  event.target.value === '' ? '' : Number(event.target.value)
                )}
              className={`${TYPE.meta} ${FIELD.select} max-w-[14rem] truncate`}
            >
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name ?? project.code ?? `Project ${project.id}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void load()}
              className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}
            >
              <FiRefreshCw size={13} className={refreshing ? 'animate-spin' : undefined} aria-hidden="true" /> Refresh
            </button>
          </div>
        </div>

        <div className={`${SURFACE.card} ${SURFACE.pad} border-rose-500/20`}>
          <p className={`${TYPE.body} text-rose-600`} role="alert">{error}</p>
          <button
            type="button"
            onClick={() => setShowBacklogSplit((open) => !open)}
            aria-expanded={showBacklogSplit}
            className={`${TYPE.meta} ${FIELD.button} ${
              showBacklogSplit ? 'border-blue-500 bg-blue-50 text-blue-700' : FIELD.secondary
            }`}
          >
            <PanelBottom size={13} aria-hidden="true" />
            <span>Backlog</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-200/80 text-slate-700 text-[10px] font-bold tabular-nums">
              {filteredBacklog.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void load()}
            className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary} mt-3`}
          >
            <FiRefreshCw size={13} className={refreshing ? 'animate-spin' : undefined} aria-hidden="true" /> Try again
          </button>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className={`${SURFACE.card} ${SURFACE.pad} ${TYPE.body} text-slate-500`}>
        No board available yet. Create a sprint to get started.
      </div>
    );
  }

  const selectedSprint = activeSprintId ?? board.sprintId;
  const sprintListed = sprints.some((sprint) => sprint.id === board.sprintId);

  return (
    <div className="space-y-4">
      {/* Sprint header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={`${TYPE.title} text-slate-900`}>{board.sprintName} board</h2>
          <p className={`${TYPE.meta} text-slate-500`}>
            {/* Naming the project makes the scope visible, so nobody plans
                the right sprint under the wrong project by accident */}
            {board.projectName !== null && (
              <span className="text-slate-600 font-medium">{board.projectName} · </span>
            )}
            {board.totalTasks} cards · {board.totalPoints} points ·{' '}
            {board.sprintStatus && (
              <>
                {' · '}
                <span className="capitalize">{board.sprintStatus.toLowerCase()}</span>
              </>
            )}
            {refreshing && <span className="text-slate-400"> · updating…</span>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Project comes first: it is the scope everything else sits inside */}
          <label className="sr-only" htmlFor="board-project">Project</label>
          <select
            id="board-project"
            value={projectId}
            onChange={(event) =>
              handleProjectChange(
                event.target.value === '' ? '' : Number(event.target.value)
              )}
            className={`${TYPE.meta} ${FIELD.select} max-w-[14rem] truncate`}
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name ?? project.code ?? `Project ${project.id}`}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="board-sprint">Sprint</label>
          <select
            id="board-sprint"
            value={selectedSprint}
            onChange={(event) => setSprintId(Number(event.target.value))}
            className={`${TYPE.meta} ${FIELD.select}`}
          >
            {/* The board can be showing a sprint the list has not returned */}
            {!sprintListed && (
              <option value={board.sprintId}>{board.sprintName}</option>
            )}
            {sprints.map((sprint) => (
              <option key={sprint.id} value={sprint.id}>
                {sprint.name}{sprint.status ? ` · ${sprint.status.toLowerCase()}` : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowBacklogSplit((open) => !open)}
            aria-expanded={showBacklogSplit}
            className={`${TYPE.meta} ${FIELD.button} ${
              showBacklogSplit ? 'border-blue-500 bg-blue-50 text-blue-700' : FIELD.secondary
            }`}
          >
            <PanelBottom size={13} aria-hidden="true" />
            <span>Backlog</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-200/80 text-slate-700 text-[10px] font-bold tabular-nums">
              {filteredBacklog.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void load()}
            className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}
          >
            <FiRefreshCw size={13} aria-hidden="true" /> Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setCreating((open) => !open);
              setEditingId(null);
            }}
            aria-expanded={creating}
            className={`${TYPE.meta} ${FIELD.button} ${FIELD.primary}`}
          >
            <FiPlus size={13} aria-hidden="true" /> New task
          </button>
        </div>
      </div>

      {/* Space Views Bar (Summary, List, Board, Timeline, + More Views) */}
      <BoardViewsBar
        activeView={activeView}
        pinnedViews={pinnedViews}
        onSelectView={setActiveView}
        onTogglePinView={handleTogglePinView}
      />

      {/* Filters — SRS Module 5 */}
      <div ref={toolbarMenuRef} className={`${SURFACE.card} ${SURFACE.padTight}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">

          <div>
            <label className="sr-only" htmlFor="board-assignee">Assignee</label>
            <select
              id="board-assignee"
              value={unassigned ? '' : assigneeId}
              disabled={unassigned}
              onChange={(event) => {
                const val = event.target.value === '' ? '' : Number(event.target.value);
                setAssigneeId(val);
                if (val !== '') {
                  setUnassigned(false);
                }
              }}
              className={`${TYPE.body} ${FIELD.select} w-full py-2 disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              <option value="">{unassigned ? 'Unassigned only selected' : 'Any assignee'}</option>
              {board.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name ?? member.email} • {member.department || 'General'} ({member.role || 'Member'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="sr-only" htmlFor="board-priority">Priority</label>
            <select
              id="board-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as Priority | '')}
              className={`${TYPE.body} ${FIELD.select} w-full py-2`}
            >
              <option value="">Any priority</option>
              {PRIORITIES.map((option) => (
                <option key={option} value={option}>
                  {PRIORITY_LABEL[option]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="sr-only" htmlFor="board-label">Label</label>
            <select
              id="board-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              className={`${TYPE.body} ${FIELD.select} w-full py-2`}
            >
              <option value="">Any label</option>
              {board.availableLabels.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="sr-only" htmlFor="board-worktype-filter">Work type</label>
            <select
              id="board-worktype-filter"
              value={workTypeFilter}
              onChange={(event) => setWorkTypeFilter(event.target.value)}
              className={`${TYPE.body} ${FIELD.select} w-full py-2`}
            >
              <option value="">All work types</option>
              {workTypes.filter((w) => w.enabled).map((wt) => (
                <option key={wt.id} value={wt.id}>
                  {wt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-2.5">
          <label className={`${TYPE.meta} inline-flex items-center gap-2 text-slate-600 cursor-pointer`}>
            <input
              type="checkbox"
              checked={unassigned}
              onChange={(event) => {
                const checked = event.target.checked;
                setUnassigned(checked);
                if (checked) {
                  setAssigneeId('');
                }
              }}
              className="w-4 h-4 rounded border-slate-300 accent-emerald-600
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            />
            Unassigned only
          </label>

          {/* Group Popover Button */}
          {activeView === 'board' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenToolbarMenu((m) => (m === 'group' ? null : 'group'))}
                aria-expanded={openToolbarMenu === 'group'}
                className={`${TYPE.meta} ${FIELD.button} ${
                  groupBy !== 'none' || openToolbarMenu === 'group'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : FIELD.secondary
                } py-1.5`}
              >
                <Layers size={13} aria-hidden="true" />
                <span>Group{groupBy !== 'none' ? `: ${groupBy === 'workType' ? 'Work type' : groupBy}` : ''}</span>
              </button>

              {openToolbarMenu === 'group' && (
                <div className="absolute left-0 top-full mt-1.5 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                  {(
                    [
                      { id: 'none', label: 'None (Columns)' },
                      { id: 'assignee', label: 'Assignee' },
                      { id: 'priority', label: 'Priority' },
                      { id: 'workType', label: 'Work type' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setGroupBy(opt.id);
                        setOpenToolbarMenu(null);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs cursor-pointer ${
                        groupBy === opt.id
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveView('board');
              setGroupBy('none');
              setInlineCreateStatus((prev) => (prev ? null : 'TODO'));
            }}
            aria-expanded={inlineCreateStatus !== null}
            className={`${TYPE.meta} ${FIELD.button} ${
              inlineCreateStatus !== null
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : FIELD.primary
            } py-1.5`}
          >
            <FiPlus size={13} aria-hidden="true" /> Create
          </button>

          {activeView === 'board' && (
            <button
              type="button"
              onClick={() => {
                setGroupBy('none');
                setAddingColumn((open) => !open);
              }}
              aria-expanded={addingColumn}
              className={`${TYPE.meta} ${FIELD.button} ${
                addingColumn
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : FIELD.secondary
              } py-1.5`}
            >
              <FiPlus size={13} aria-hidden="true" /> Add column
            </button>
          )}

          {columnConfigs.length !== DEFAULT_BOARD_COLUMNS.length ||
          columnConfigs.some((c, i) => c.id !== DEFAULT_BOARD_COLUMNS[i]?.id) ? (
            <button
              type="button"
              onClick={handleResetColumns}
              className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary} py-1.5`}
              title="Restore default 5 columns"
            >
              <RotateCcw size={12} aria-hidden="true" /> Reset columns
            </button>
          ) : null}

          {filterActive && (
            <button
              type="button"
              onClick={clearFilters}
              className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary} py-1.5`}
            >
              <FiX size={13} aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Add Column inline bar (right below toolbar) */}
      {activeView === 'board' && addingColumn && (
        <form
          onSubmit={handleAddColumn}
          className={`${SURFACE.card} p-3 flex flex-wrap lg:flex-nowrap items-center gap-2.5 border-blue-300 bg-blue-50/30`}
        >
          <span className="text-xs font-bold text-slate-800 whitespace-nowrap shrink-0">New column:</span>
          <input
            type="text"
            required
            autoFocus
            value={newColumnName}
            onChange={(e) => setNewColumnName(e.target.value)}
            placeholder="Column name (e.g. Code Review, UAT)"
            className={`${TYPE.meta} ${FIELD.input} !w-auto flex-1 min-w-[200px]`}
          />
          <select
            aria-label="Backing status"
            value={newColumnStatus}
            onChange={(e) => setNewColumnStatus(e.target.value as TaskStatus)}
            className={`${TYPE.meta} ${FIELD.select} py-1.5 shrink-0`}
          >
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
          <select
            aria-label="Column color"
            value={newColumnTone}
            onChange={(e) => setNewColumnTone(e.target.value as ColumnToneKey)}
            className={`${TYPE.meta} ${FIELD.select} py-1.5 shrink-0`}
          >
            <option value="idle">Slate</option>
            <option value="active">Amber</option>
            <option value="plan">Violet</option>
            <option value="test">Teal</option>
            <option value="done">Emerald</option>
            <option value="blocked">Rose</option>
          </select>
          <button type="submit" className={`${TYPE.meta} ${FIELD.button} ${FIELD.primary} py-1.5 shrink-0`}>
            Add
          </button>
          <button
            type="button"
            onClick={() => setAddingColumn(false)}
            className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary} py-1.5 shrink-0`}
          >
            Cancel
          </button>
        </form>
      )}

      {error && board && (
        <p
          role="alert"
          className={`${SURFACE.card} ${SURFACE.padTight} ${TYPE.body} text-rose-600 border-rose-500/20`}
        >
          {error}
        </p>
      )}

      <p aria-live="polite" className={`${TYPE.meta} ${STATUS.done.text} font-medium ${notice ? '' : 'sr-only'}`}>
        {notice}
      </p>

      {creating && (
        <section className={`${SURFACE.card} ${SURFACE.pad}`}>
          <h3 className={`${TYPE.title} text-slate-900 mb-3`}>New task</h3>
          <TaskForm
            idPrefix="create"
            initial={emptyDraft()}
            members={board.members}
            workTypes={workTypes}
            showStatus
            saving={saving}
            submitLabel="Create task"
            onCancel={() => setCreating(false)}
            onSubmit={handleCreate}
          />
        </section>
      )}

      {activeView === 'summary' && (
        <BoardSummaryView board={board} columns={columns} cards={allCards} workTypes={workTypes} />
      )}

      {activeView === 'list' && (
        <BoardListView
          cards={allCards}
          workTypes={workTypes}
          onDetailOpen={(id) => setDetailId(id)}
          onMove={handleMove}
        />
      )}

      {activeView === 'calendar' && (
        <BoardCalendarView
          cards={allCards}
          workTypes={workTypes}
          onDetailOpen={(id) => setDetailId(id)}
        />
      )}

      {activeView === 'timeline' && (
        <BoardTimelineView
          cards={allCards}
          workTypes={workTypes}
          onDetailOpen={(id) => setDetailId(id)}
        />
      )}

      {activeView !== 'board' &&
        activeView !== 'summary' &&
        activeView !== 'list' &&
        activeView !== 'calendar' &&
        activeView !== 'timeline' && (
          <BoardSecondaryView
            viewId={activeView}
            board={board}
            columns={columns}
            cards={allCards}
            workTypes={workTypes}
            onDetailOpen={(id) => setDetailId(id)}
            onBackToBoard={() => setActiveView('board')}
          />
        )}

      {/* Swimlane-grouped Board View */}
      {activeView === 'board' && swimlanes !== null && (
        <div className="space-y-4">
          {swimlanes.length === 0 ? (
            <div className={`${SURFACE.card} p-8 text-center text-sm text-slate-500`}>
              No work items to group.
            </div>
          ) : (
            swimlanes.map((lane) => (
              <div key={lane.key} className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">{lane.label}</h3>
                  <span className="text-xs text-slate-400">
                    {Array.from(lane.cardsByCol.values()).reduce((sum, list) => sum + list.length, 0)}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5 w-full items-start">
                  {columns.map((column) => {
                    const laneCards = lane.cardsByCol.get(column.status) ?? [];
                    const tone = STATUS[COLUMN_TONE[column.status]];
                    return (
                      <section
                        key={`${lane.key}-${column.status}`}
                        className="w-full min-w-0 flex flex-col rounded-2xl bg-slate-50/80 border border-slate-200/80 p-2.5"
                      >
                        <div className={`flex items-center justify-between px-2 py-1.5 rounded-lg border ${tone.soft} ${tone.ring} mb-2`}>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">{column.label}</span>
                          <span className="text-[11px] font-semibold text-slate-600">{laneCards.length}</span>
                        </div>
                        <ul className="space-y-2 min-h-[60px]">
                          {laneCards.map((card) => (
                            <BoardCard
                              key={card.id}
                              card={{ ...card, workType: cardWorkTypeMap[card.id] ?? card.workType }}
                              workTypes={workTypes}
                              members={board.members}
                              siblings={allCards}
                              boardColumns={columnConfigs}
                              currentColumnId={cardColumnMap[card.id] || card.status}
                              busy={busyId === card.id}
                              editing={editingId === card.id}
                              dragEnabled={dragEnabled}
                              dragging={dragCardId === card.id}
                              onDragStart={(event) => {
                                event.dataTransfer.setData('text/plain', String(card.id));
                                event.dataTransfer.effectAllowed = 'move';
                                setDragCardId(card.id);
                              }}
                              onDragEnd={() => {
                                setDragCardId(null);
                                setDropTarget(null);
                              }}
                              onMove={handleCardMoveToTarget}
                              onClone={handleClone}
                              onDelete={handleDelete}
                              onEditOpen={() => {
                                setEditingId(card.id);
                                setCreating(false);
                              }}
                              onDetailOpen={() => setDetailId(card.id)}
                              onQuickUpdate={handleQuickUpdateCard}
                              onOpenManageWorkTypes={() => setManageWorkTypesOpen(true)}
                              onRefresh={() => void load()}
                            />
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Dynamic Columns Grid/Row: supports Add, Delete, and Direct Column Drag-and-Drop */}
      {activeView === 'board' && swimlanes === null && (
        <div
          className={
            columns.length <= 5
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5 w-full items-stretch'
              : 'flex gap-3.5 w-full overflow-x-auto pb-2 items-stretch'
          }
        >
          {columns.map((column) => {
            const tone = STATUS[column.tone ?? COLUMN_TONE[column.status]];
            const dropping = dropTarget === column.id;
            const colDropping = columnDropTargetId === column.id && dragColumnId !== column.id;

            return (
              <section
                key={column.id}
                aria-labelledby={`column-${column.id}`}
                onDragOver={(event) => {
                  if (dragColumnId && dragColumnId !== column.id) {
                    event.preventDefault();
                    setColumnDropTargetId(column.id);
                  }
                }}
                onDragLeave={() => {
                  setColumnDropTargetId((curr) => (curr === column.id ? null : curr));
                }}
                onDrop={(event) => {
                  if (dragColumnId) {
                    event.preventDefault();
                    const src = dragColumnId;
                    setDragColumnId(null);
                    setColumnDropTargetId(null);
                    handleReorderColumn(src, column.id);
                  }
                }}
                className={`${columns.length > 5 ? 'w-[250px] shrink-0' : 'w-full min-w-0'} flex flex-col rounded-2xl bg-slate-50/80 border p-2.5 shadow-xs transition-all ${
                  colDropping
                    ? 'border-blue-500 ring-2 ring-blue-500/40 bg-blue-50/30'
                    : 'border-slate-200/80'
                } ${dragColumnId === column.id ? 'opacity-60' : ''}`}
              >
                <div
                  draggable={dragEnabled}
                  onDragStart={(event) => {
                    if (!dragEnabled) return;
                    event.dataTransfer.setData('text/plain', `col:${column.id}`);
                    event.dataTransfer.effectAllowed = 'move';
                    setDragColumnId(column.id);
                  }}
                  onDragEnd={() => {
                    setDragColumnId(null);
                    setColumnDropTargetId(null);
                  }}
                  className={`flex items-center gap-1 px-2 py-2 rounded-xl border transition-colors shadow-2xs
                  ${dragEnabled ? 'cursor-grab active:cursor-grabbing' : ''}
                  ${column.wipExceeded
                      ? `${STATUS.blocked.soft} ${STATUS.blocked.ring}`
                      : `${tone.soft} ${tone.ring}`}`}
                >
                  {dragEnabled && (
                    <GripVertical
                      size={12}
                      className="text-slate-400 shrink-0 -ml-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <span className={`w-2 h-2 rounded-full shrink-0 ${tone.rail}`} aria-hidden="true" />
                  <h3
                    id={`column-${column.id}`}
                    className={`text-[11px] font-bold uppercase tracking-wider truncate
                    ${column.wipExceeded ? STATUS.blocked.text : 'text-slate-700'}`}
                  >
                    {column.label}
                  </h3>
                  <span
                    className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md ml-auto shrink-0 border
                    ${column.wipExceeded ? `${STATUS.blocked.text} bg-rose-50 border-rose-200` : 'text-slate-600 bg-white/90 border-slate-200/70'}`}
                  >
                    {column.wipLimit === null
                      ? column.taskCount
                      : `${column.taskCount} / ${column.wipLimit}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsColumn(column)}
                    disabled={!column.custom && wipBusy === column.status}
                    aria-label={`Configure status name and WIP limit for ${column.label}`}
                    title="Status name & WIP limit settings"
                    className="shrink-0 p-1 rounded-md cursor-pointer text-slate-400 hover:text-slate-700 hover:bg-black/5
                    focus-visible:outline-2 focus-visible:outline-offset-2
                    focus-visible:outline-emerald-500 disabled:cursor-wait transition-colors"
                  >
                    <FiSliders size={11} aria-hidden="true" />
                  </button>
                  {columnConfigs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteColumn(column.id, column.label, column.cards.length)}
                      aria-label={`Delete ${column.label} column`}
                      title={`Delete ${column.label} column`}
                      className="shrink-0 p-1 rounded-md cursor-pointer text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                    >
                      <FiTrash2 size={11} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between px-1.5 mt-1.5 mb-1 text-[11px] text-slate-400 tabular-nums">
                  <span>{column.totalPoints} points</span>
                  <div className="flex items-center gap-2">
                    {column.wipExceeded && (
                      <span className={`${STATUS.blocked.text} font-semibold`}>over WIP limit</span>
                    )}
                    {column.status !== 'BLOCKED' && (
                      <button
                        type="button"
                        onClick={() =>
                          setInlineCreateStatus((prev) =>
                            prev === column.status ? null : column.status
                          )
                        }
                        aria-label={`Quick add work item in ${column.label}`}
                        title={`Add work item in ${column.label}`}
                        className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer transition-colors"
                      >
                        <FiPlus size={11} aria-hidden="true" /> Add
                      </button>
                    )}
                  </div>
                </div>

                <div
                  onDragOver={(event) => {
                    if (!dragEnabled || (dragCardId === null && dragBacklogCard === null)) return;
                    event.preventDefault();
                    setDropTarget(column.id);
                  }}
                  onDragLeave={() => setDropTarget((current) => (current === column.id ? null : current))}
                  onDrop={(event) => {
                    if (dragColumnId) return;
                    event.preventDefault();
                    handleDrop(column.status, column.id, column.custom);
                  }}
                  className={`mt-1 flex-1 flex flex-col space-y-2 rounded-xl min-h-[240px] p-1 transition-colors
                  ${dropping ? 'bg-emerald-500/10 ring-2 ring-emerald-500/40' : ''}`}
                >
                  {column.status !== 'BLOCKED' && inlineCreateStatus === column.status && (
                    <InlineColumnCreateCard
                      status={column.status}
                      columnLabel={column.label}
                      members={board.members}
                      workTypes={workTypes}
                      saving={saving}
                      onSubmit={handleInlineCreate}
                      onCancel={() => setInlineCreateStatus(null)}
                      onOpenManageWorkTypes={() => setManageWorkTypesOpen(true)}
                      onOpenFullCreate={(initial) => {
                        setInlineCreateStatus(null);
                        setCreateIssueInitial(initial);
                      }}
                    />
                  )}

                  {column.cards.length === 0 ? (
                    filterActive ? (
                      <div className="flex-1 flex items-center justify-center p-4 rounded-xl border border-dashed border-slate-200/60 text-center min-h-[120px]">
                        <p className="text-xs font-medium text-slate-400">No matching cards</p>
                      </div>
                    ) : inlineCreateStatus !== column.status ? (
                      <div className="flex-1 flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-slate-200/60 text-center min-h-[140px]">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-400 grid place-items-center mb-2">
                          <Inbox size={16} aria-hidden="true" />
                        </div>
                        <p className="text-xs font-semibold text-slate-700">No work items</p>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                          Create a work item to get started. Work will appear here.
                        </p>
                      </div>
                    ) : null
                  ) : (
                    <ul className="space-y-2">
                      {column.cards.map((card) => (
                        <BoardCard
                          key={card.id}
                          card={{ ...card, workType: cardWorkTypeMap[card.id] ?? card.workType }}
                          workTypes={workTypes}
                          members={board.members}
                          siblings={allCards}
                          boardColumns={columnConfigs}
                          currentColumnId={cardColumnMap[card.id] || card.status}
                          busy={busyId === card.id}
                          editing={editingId === card.id}
                          dragEnabled={dragEnabled}
                          dragging={dragCardId === card.id}
                          onDragStart={(event) => {
                            // text/plain keeps Firefox happy; the id in state is what we read back
                            event.dataTransfer.setData('text/plain', String(card.id));
                            event.dataTransfer.effectAllowed = 'move';
                            setDragCardId(card.id);
                          }}
                          onDragEnd={() => {
                            setDragCardId(null);
                            setDropTarget(null);
                          }}
                          onMove={handleCardMoveToTarget}
                          onClone={handleClone}
                          onDelete={handleDelete}
                          onEditOpen={() => {
                            setEditingId(card.id);
                            setCreating(false);
                          }}
                          onDetailOpen={() => setDetailId(card.id)}
                          onQuickUpdate={handleQuickUpdateCard}
                          onOpenManageWorkTypes={() => setManageWorkTypesOpen(true)}
                          onRefresh={() => void load()}
                        />
                      ))}
                    </ul>
                  )}

                  {/* Bottom "+" button */}
                  {column.status !== 'BLOCKED' && inlineCreateStatus !== column.status && (
                    <button
                      type="button"
                      onClick={() => setInlineCreateStatus(column.status)}
                      aria-label={`Create work item in ${column.label}`}
                      className="w-full py-1.5 rounded-xl border border-dashed border-slate-300/80 text-slate-400 hover:text-slate-700 hover:border-slate-400 hover:bg-white/80 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <FiPlus size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Manage work types modal */}
      {manageWorkTypesOpen && (
        <ManageWorkTypesDialog
          workTypes={workTypes}
          onSave={handleSaveWorkTypes}
          onClose={() => setManageWorkTypesOpen(false)}
        />
      )}

      {/* Jira-style Create Issue modal (opens when selecting Bug or full create) */}
      {createIssueInitial && (
        <CreateIssueModal
          projects={projects}
          defaultProjectId={projectId}
          members={board.members}
          workTypes={workTypes}
          initialWorkType={createIssueInitial.workType}
          initialStatus={createIssueInitial.status}
          initialTitle={createIssueInitial.title}
          initialDueDate={createIssueInitial.dueDate}
          initialAssigneeId={createIssueInitial.assigneeId}
          saving={saving}
          onClose={() => setCreateIssueInitial(null)}
          onCreate={async (payload) => {
            setSaving(true);
            setError('');
            setNotice('');
            try {
              const created = await createTask({
                title: payload.title,
                description: payload.description || null,
                workType: payload.workType,
                status: payload.status,
                priority: payload.priority,
                storyPoints: payload.storyPoints,
                assigneeId: payload.assigneeId,
                dueDate: payload.dueDate || null,
                labels: payload.labels,
                userStoryId: payload.userStoryId || null,
                sprintId: activeSprintId ?? null,
                projectId: payload.projectId === '' ? null : payload.projectId,
              });
              setNotice(`${created.taskKey} created`);
              if (!payload.createAnother) {
                setCreateIssueInitial(null);
              }
              await load();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not create the issue');
            } finally {
              setSaving(false);
            }
          }}
        />
      )}

      {/* Split-screen Product Backlog panel under the board */}
      {activeView === 'board' && showBacklogSplit && (
        <section
          aria-label="Product Backlog Split Panel"
          onDragOver={(event) => {
            if (!dragEnabled || dragCardId === null) return;
            const dragged = cardById.get(dragCardId);
            if (!dragged || dragged.id < 0) return;
            event.preventDefault();
            setBacklogDropActive(true);
          }}
          onDragLeave={() => setBacklogDropActive(false)}
          onDrop={(event) => {
            event.preventDefault();
            void handleDropToBacklog();
          }}
          className={`sticky bottom-3 z-20 ${SURFACE.card} p-3.5 sm:p-4 shadow-lg border-slate-300/80 transition-all ${
            backlogDropActive ? 'ring-2 ring-blue-500/40 bg-blue-50/40' : 'bg-white/95 backdrop-blur-sm'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
            <div className="flex items-center gap-2">
              <h3 className={`${TYPE.title} text-slate-900`}>Backlog</h3>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold tabular-nums">
                {filteredBacklog.length} items
              </span>
              <span className={`${TYPE.meta} text-slate-400 hidden sm:inline`}>
                · Drag any backlog task onto a board column to add it to {board.sprintName}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-48 sm:w-60">
                <label className="sr-only" htmlFor="backlog-split-search">Search backlog</label>
                <FiSearch
                  size={13}
                  aria-hidden="true"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  id="backlog-split-search"
                  type="search"
                  value={backlogSearch}
                  onChange={(e) => setBacklogSearch(e.target.value)}
                  placeholder="Search backlog…"
                  className={`${TYPE.meta} ${FIELD.input} pl-8 py-1.5`}
                />
              </div>

              <button
                type="button"
                onClick={() => setShowBacklogSplit(false)}
                aria-label="Hide backlog split panel"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <FiX size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          {filteredBacklog.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
              <p className={`${TYPE.meta} text-slate-500`}>
                {backlogItems.length === 0
                  ? 'No backlog items found. Create tasks in Backlogs or drop a board card here.'
                  : 'No backlog items match your search.'}
              </p>
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto pr-1 space-y-1.5">
              {filteredBacklog.map((item) => {
                const priorityStyle = PRIORITY_STYLE[item.priority];
                const isBusy = busyId === item.id;
                return (
                  <div
                    key={item.id}
                    draggable={dragEnabled && !isBusy}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', `backlog:${item.id}`);
                      event.dataTransfer.effectAllowed = 'move';
                      setDragBacklogCard(item);
                      setDragCardId(null);
                    }}
                    onDragEnd={() => {
                      setDragBacklogCard(null);
                      setDropTarget(null);
                    }}
                    className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 hover:border-blue-300 hover:shadow-2xs transition-all ${
                      dragEnabled && !isBusy ? 'cursor-grab active:cursor-grabbing' : ''
                    } ${isBusy ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <WorkTypeBadge workType={item.workType} workTypes={workTypes} />
                      <span
                        title={`Priority: ${PRIORITY_LABEL[item.priority]}`}
                        className={`${TYPE.meta} font-bold shrink-0 ${priorityStyle.text}`}
                      >
                        {priorityStyle.mark}
                      </span>
                      <span className={`${TYPE.code} text-slate-400 shrink-0`}>{item.taskKey}</span>
                      <span className="text-sm font-medium text-slate-800 truncate">{item.title}</span>
                      {item.labels.slice(0, 2).map((chip) => (
                        <span key={chip} className={`hidden md:inline-block text-[10px] ${labelChip(chip)}`}>
                          {chip}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      <span className={`${TYPE.meta} text-slate-500 tabular-nums`}>
                        {item.storyPoints}p
                      </span>

                      <span
                        title={item.assigneeName ?? 'Unassigned'}
                        className={`w-6 h-6 rounded-full grid place-items-center ${TYPE.code} font-semibold ${
                          item.assigneeId === null
                            ? 'bg-slate-50 text-slate-400 border border-dashed border-slate-300'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.assigneeId === null ? '?' : item.assigneeInitials}
                      </span>

                      <label className="sr-only" htmlFor={`backlog-move-${item.id}`}>
                        Add {item.taskKey} to board column
                      </label>
                      <select
                        id={`backlog-move-${item.id}`}
                        value=""
                        disabled={isBusy}
                        onChange={(e) => {
                          const targetId = e.target.value;
                          if (!targetId) return;
                          const targetCol = columns.find((col) => col.id === targetId);
                          if (!targetCol) return;
                          if (targetCol.custom) {
                            const nextMap = { ...cardColumnMap, [item.id]: targetCol.id };
                            setCardColumnMap(nextMap);
                            saveCustomCardColumnMap(nextMap);
                          }
                          void handleMoveBacklogToBoard(item, targetCol.status);
                        }}
                        className={`${TYPE.meta} rounded-lg border border-slate-200 bg-slate-50 hover:bg-white px-2 py-1 text-slate-700 cursor-pointer`}
                      >
                        <option value="">+ Add to board…</option>
                        {columns.map((col) => (
                          <option key={col.id} value={col.id}>
                            {col.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Editing lives in a modal */}
      {editingCard !== null && (
        <TaskEditDialog
          card={editingCard}
          members={board.members}
          workTypes={workTypes}
          saving={saving}
          onCancel={() => setEditingId(null)}
          onSubmit={(draft) => handleEdit(editingCard, draft)}
        />
      )}

      {/* Details (Sub-tasks, dependencies, attachments, discussion) lives in a spacious modal */}
      {detailCard !== null && (
        <TaskDetailDialog
          card={detailCard}
          members={board.members}
          siblings={allCards}
          onClose={() => setDetailId(null)}
          onRefresh={() => void load()}
        />
      )}

      {/* Column settings modal (Rename status display name & WIP limit) */}
      {settingsColumn !== null && (
        <ColumnSettingsDialog
          column={settingsColumn}
          currentLabel={
            settingsColumn.custom
              ? settingsColumn.label
              : (customLabels[settingsColumn.status] || STATUS_LABEL[settingsColumn.status])
          }
          wipBusy={!settingsColumn.custom && wipBusy === settingsColumn.status}
          onCancel={() => setSettingsColumn(null)}
          onResetLabel={() => handleResetColumnLabel(settingsColumn)}
          onSave={(newLabel, limit) => handleSaveColumnSettings(settingsColumn, newLabel, limit)}
        />
      )}
    </div>
  );
};

/**
 * Editing a card happens in a modal rather than inside the card.
 *
 * A board column is around 200px wide, and the inline form this replaced had
 * to fit eight fields into that, pushing the rest of the column out of view
 * while it was open. The native <dialog> is deliberate: showModal() brings
 * Escape-to-close, a focus trap and an inert background, none of which a
 * hand-rolled overlay gets for free.
 */
const TaskEditDialog: React.FC<{
  card: Card;
  members: Member[];
  workTypes: WorkTypeItem[];
  saving: boolean;
  onCancel: () => void;
  onSubmit: (draft: TaskDraft) => Promise<void>;
}> = ({ card, members, workTypes, saving, onCancel, onSubmit }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = `edit-dialog-${card.id}-title`;

  useEffect(() => {
    const dialog = ref.current;

    if (dialog !== null && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Escape fires 'cancel'; routing it through the board's own close keeps
      // editingId and the dialog's open state from drifting apart
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      // Only a click on the backdrop itself closes: the panel is a child, so
      // clicks inside the form never reach this handler as the target
      onClick={(event) => {
        if (event.target === ref.current) {
          onCancel();
        }
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-slate-200
        bg-white p-0 shadow-lg backdrop:bg-slate-900/40"
    >
      <div className={SURFACE.pad}>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h3 id={titleId} className={`${TYPE.title} text-slate-900`}>
              Edit task
            </h3>
            <p className={`${TYPE.meta} text-slate-500 truncate`}>
              <span className={`${TYPE.code} text-slate-400`}>{card.taskKey}</span>
              {' · '}
              {card.title}
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close without saving"
            className="shrink-0 p-1 rounded cursor-pointer text-slate-400 hover:text-slate-600
              focus-visible:outline-2 focus-visible:outline-offset-2
              focus-visible:outline-emerald-500"
          >
            <FiX size={16} aria-hidden="true" />
          </button>
        </div>

        <TaskForm
          idPrefix={`edit-${card.id}`}
          initial={draftFromCard(card)}
          members={members}
          workTypes={workTypes}
          showStatus
          saving={saving}
          submitLabel="Save"
          onCancel={onCancel}
          onSubmit={onSubmit}
        />
      </div>
    </dialog>
  );
};

/**
 * Task details (sub-tasks, dependencies, attachments, discussion) open in a spacious
 * modal dialog so cards on the board stay compact, readable, and uniform.
 */
const TaskDetailDialog: React.FC<{
  card: Card;
  members: Member[];
  siblings: Card[];
  onClose: () => void;
  onRefresh: () => void;
}> = ({ card, members, siblings, onClose, onRefresh }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = `detail-dialog-${card.id}-title`;

  useEffect(() => {
    const dialog = ref.current;

    if (dialog !== null && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) {
          onClose();
        }
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[88vh] rounded-2xl border border-slate-200
        bg-white p-0 shadow-2xl backdrop:bg-slate-900/40 overflow-hidden flex flex-col"
    >
      <div className={`${SURFACE.padTight} border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/80`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`${TYPE.code} text-slate-500 font-bold px-1.5 py-0.5 rounded bg-slate-200/70`}>
              {card.taskKey}
            </span>
            <span className={`${TYPE.meta} font-semibold px-2 py-0.5 rounded-full ${STATUS.done.soft} ${STATUS.done.text}`}>
              {STATUS_LABEL[card.status]}
            </span>
          </div>
          <h3 id={titleId} className={`${TYPE.title} text-slate-900 text-lg leading-snug`}>
            {card.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close task details"
          className="shrink-0 p-1.5 rounded-lg cursor-pointer text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors
            focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
        >
          <FiX size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="p-4 sm:p-5 overflow-y-auto max-h-[calc(88vh-4.5rem)]">
        {card.id <= -1_000_000_000 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
                <p className={`${TYPE.eyebrow} text-slate-400`}>Item type</p>
                <p className="font-medium text-slate-800 mt-1">Sub-task</p>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
                <p className={`${TYPE.eyebrow} text-slate-400`}>Assigned to</p>
                <p className="font-medium text-slate-800 mt-1">{card.assigneeName ?? 'Unassigned'}</p>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
                <p className={`${TYPE.eyebrow} text-slate-400`}>Priority</p>
                <p className="font-medium text-slate-800 mt-1">{PRIORITY_LABEL[card.priority]}</p>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
                <p className={`${TYPE.eyebrow} text-slate-400`}>Status</p>
                <p className="font-medium text-slate-800 mt-1">{STATUS_LABEL[card.status]}</p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3.5">
              <p className={`${TYPE.eyebrow} text-slate-400 mb-1.5`}>Parent task</p>
              <p className="text-sm text-slate-700 leading-relaxed">
                {card.description || 'Sub-task on the active sprint board.'}
              </p>
            </div>
          </div>
        ) : card.id < 0 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
                <p className={`${TYPE.eyebrow} text-slate-400`}>Reported by (QA)</p>
                <p className="font-medium text-slate-800 mt-1">{card.reporterName ?? 'QA Engineer'}</p>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
                <p className={`${TYPE.eyebrow} text-slate-400`}>Assigned to</p>
                <p className="font-medium text-slate-800 mt-1">{card.assigneeName ?? 'Unassigned'}</p>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
                <p className={`${TYPE.eyebrow} text-slate-400`}>Priority</p>
                <p className="font-medium text-slate-800 mt-1">{PRIORITY_LABEL[card.priority]}</p>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
                <p className={`${TYPE.eyebrow} text-slate-400`}>Status</p>
                <p className="font-medium text-slate-800 mt-1">{STATUS_LABEL[card.status]}</p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3.5">
              <p className={`${TYPE.eyebrow} text-slate-400 mb-1.5`}>Steps to reproduce / Details</p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                {card.description || 'No additional reproduction steps provided.'}
              </p>
            </div>
          </div>
        ) : (
          <ScrumTaskDetail
            card={card}
            members={members}
            siblings={siblings}
            onSubtaskChange={onRefresh}
          />
        )}
      </div>
    </dialog>
  );
};

const BoardCard: React.FC<{
  card: Card;
  workTypes: WorkTypeItem[];
  members: Member[];
  /** The rest of the board, offered as dependency targets in the detail panel. */
  siblings: Card[];
  boardColumns?: BoardColumnConfig[];
  currentColumnId?: string;
  busy: boolean;
  /** Dimmed and undraggable while the edit dialog holds this card. */
  editing: boolean;
  dragEnabled: boolean;
  dragging: boolean;
  onDragStart: (event: React.DragEvent<HTMLLIElement>) => void;
  onDragEnd: () => void;
  onMove: (card: Card, target: string) => Promise<void>;
  onClone: (card: Card) => Promise<void>;
  onDelete: (card: Card) => Promise<void>;
  onEditOpen: () => void;
  onDetailOpen: () => void;
  onQuickUpdate: (card: Card, patch: TaskInput, message: string) => Promise<void>;
  onOpenManageWorkTypes: () => void;
  onRefresh?: () => void;
}> = ({
  card,
  workTypes,
  members,
  siblings: _siblings,
  boardColumns,
  currentColumnId,
  busy,
  editing,
  dragEnabled,
  dragging,
  onDragStart,
  onDragEnd,
  onMove,
  onClone,
  onDelete,
  onEditOpen,
  onDetailOpen,
  onQuickUpdate,
  onOpenManageWorkTypes,
  onRefresh: _onRefresh,
}) => {
    const priorityStyle = PRIORITY_STYLE[card.priority];
    const [openMenu, setOpenMenu] = useState<'type' | 'date' | 'assignee' | null>(null);
    const cardRef = useRef<HTMLLIElement>(null);

    useEffect(() => {
      if (!openMenu) return;
      const handleOutside = (event: MouseEvent) => {
        if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
          setOpenMenu(null);
        }
      };
      const handleEsc = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setOpenMenu(null);
      };
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEsc);
      return () => {
        document.removeEventListener('mousedown', handleOutside);
        document.removeEventListener('keydown', handleEsc);
      };
    }, [openMenu]);

    const isBlocked = card.status === 'BLOCKED';
    const enabledTypes = workTypes.filter((w) => w.enabled);
    const currentWorkType = resolveWorkType(card.workType, workTypes);
    const typeAccent = WORK_TYPE_CARD_ACCENT[currentWorkType.color] ?? WORK_TYPE_CARD_ACCENT.blue;
    const canInlineEdit = card.id > 0;

    return (
      <li
        ref={cardRef}
        draggable={dragEnabled && !editing && !busy && openMenu === null}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className={`group relative overflow-visible ${SURFACE.card} p-3 h-[154px] flex flex-col justify-between
        transition-shadow hover:shadow-sm
        ${openMenu !== null ? 'z-30 ring-2 ring-blue-500/30' : ''}
        ${isBlocked ? 'border-rose-500/35' : typeAccent.border}
        ${dragging ? 'opacity-50' : ''}
        ${busy ? 'opacity-60' : ''}
        ${dragEnabled && !editing && !busy && openMenu === null ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <span
          className={`absolute inset-y-0 left-0 w-[3.5px] rounded-l-2xl ${
            isBlocked ? STATUS.blocked.rail : typeAccent.rail
          }`}
          aria-hidden="true"
        />


        {/* Header: Work type selector, priority, key, due date, points */}
        <div className="flex items-center gap-1 min-w-0">
          {canInlineEdit ? (
            <div className="relative">
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpenMenu((m) => (m === 'type' ? null : 'type'))}
                aria-haspopup="listbox"
                aria-expanded={openMenu === 'type'}
                title={`Work type: ${currentWorkType.label}`}
                className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 border cursor-pointer transition-colors ${
                  openMenu === 'type'
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                }`}
              >
                <WorkTypeIcon icon={currentWorkType.icon} color={currentWorkType.color} size={13} />
                <FiChevronDown size={10} className="text-slate-400" aria-hidden="true" />
              </button>

              {openMenu === 'type' && (
                <div
                  role="listbox"
                  aria-label={`Change work type for ${card.taskKey}`}
                  className="absolute left-0 top-full mt-1 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl"
                >
                  {enabledTypes.map((item) => {
                    const active = item.id.toUpperCase() === currentWorkType.id.toUpperCase();
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setOpenMenu(null);
                          if (!active) {
                            void onQuickUpdate(
                              card,
                              { workType: item.id },
                              `${card.taskKey} type set to ${item.label}`
                            );
                          }
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${
                          active
                            ? 'bg-blue-50 text-blue-700 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <WorkTypeIcon icon={item.icon} color={item.color} size={14} />
                        <span className="truncate">{item.label}</span>
                        {active && <Check size={12} className="ml-auto text-blue-600" aria-hidden="true" />}
                      </button>
                    );
                  })}
                  <div className="my-1 border-t border-slate-200" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenManageWorkTypes();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Settings2 size={13} className="text-slate-400" aria-hidden="true" />
                    <span>Manage work types</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <WorkTypeBadge workType={card.workType} workTypes={workTypes} />
          )}

          <span
            title={`Priority: ${PRIORITY_LABEL[card.priority]}`}
            className={`${TYPE.meta} font-bold leading-none shrink-0 ${priorityStyle.text}`}
          >
            <span aria-hidden="true">{priorityStyle.mark}</span>
            <span className="sr-only">Priority {PRIORITY_LABEL[card.priority]}</span>
          </span>

          <span className={`${TYPE.code} text-slate-400 truncate min-w-0`}>{card.taskKey}</span>
          {card.userStoryId && (
            <span className="text-[10px] font-semibold px-1 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0">
              {card.userStoryId}
            </span>
          )}

          {/*
              Due date and points share the header's spare room, and both step
              aside for the hover actions. Three items in the footer squeezed the
              column name, and the column name has to stay fully readable.
            */}
          <span
            className="ml-auto flex items-center gap-1 shrink-0 transition-opacity
                group-hover:opacity-0 group-focus-within:opacity-0"
          >
            {card.subtaskCount !== undefined && card.subtaskCount > 0 && (
              <button
                type="button"
                onClick={onDetailOpen}
                className={`text-[10px] inline-flex items-center gap-0.5 font-semibold rounded px-1 py-0.5 cursor-pointer ${card.completedSubtaskCount === card.subtaskCount
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
                  }`}
                title={`${card.completedSubtaskCount ?? 0} of ${card.subtaskCount} sub-tasks completed — click to view`}
              >
                <FiCheckSquare size={9} aria-hidden="true" />
                {card.completedSubtaskCount ?? 0}/{card.subtaskCount}
              </button>
            )}

            {card.dueDate && (
              <span
                className={`text-[10px] whitespace-nowrap
                    ${card.overdue ? `${STATUS.blocked.text} font-medium` : 'text-slate-400'}`}
              >
                {card.overdue && (
                  <FiAlertTriangle size={9} aria-hidden="true" className="inline mr-0.5 -mt-px" />
                )}
                {formatDue(card.dueDate)}
                <span className="sr-only">{card.overdue ? ' — overdue' : ' — due date'}</span>
              </span>
            )}

            <span className="text-[10px] text-slate-500 tabular-nums font-medium">
              {card.storyPoints}
              <span className="sr-only"> story points</span>
              <span aria-hidden="true">p</span>
            </span>
          </span>
        </div>

        <div className="min-w-0 flex-1 flex flex-col justify-center py-1">
          <p
            onClick={onDetailOpen}
            title={card.title}
            className={`${TYPE.body} font-medium text-slate-900 leading-snug line-clamp-2 break-words cursor-pointer hover:text-emerald-700 transition-colors`}
          >
            {card.title}
          </p>

          {card.labels.length > 0 && (
            <ul className="flex items-center gap-1 mt-1.5 overflow-hidden">
              {card.labels.slice(0, 2).map((chip) => (
                <li key={chip} className={`text-[10px] ${labelChip(chip)} leading-none py-0.5 truncate max-w-[90px]`}>
                  {chip}
                </li>
              ))}
              {card.labels.length > 2 && (
                <li className="text-[10px] text-slate-400 font-medium shrink-0">+{card.labels.length - 2}</li>
              )}
            </ul>
          )}

          {card.blockedReason && (
            <p title={card.blockedReason} className={`text-[11px] ${STATUS.blocked.text} flex items-center gap-1 mt-1 truncate`}>
              <FiAlertTriangle size={10} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{card.blockedReason}</span>
            </p>
          )}
        </div>

        {/* Footer: interactive assignee, calendar due date, ageing, and move status */}
        <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 mt-auto">
          {canInlineEdit ? (
            <div className="relative flex items-center shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpenMenu((m) => (m === 'assignee' ? null : 'assignee'))}
                aria-expanded={openMenu === 'assignee'}
                title={card.assigneeName ? `${card.assigneeName}${card.assigneeDepartment ? ` • ${card.assigneeDepartment}` : ''} — click to reassign` : 'Unassigned — click to assign'}
                className="flex items-center rounded-full hover:ring-2 hover:ring-blue-400/50 cursor-pointer transition-all"
              >
                <span
                  className={`w-6 h-6 rounded-full shrink-0 grid place-items-center ${TYPE.code}
                    font-semibold ${card.assigneeId === null
                      ? 'bg-slate-50 text-slate-400 border border-dashed border-slate-300'
                      : 'bg-slate-100 text-slate-600'}`}
                >
                  <span aria-hidden="true">{card.assigneeId === null ? '?' : card.assigneeInitials}</span>
                  <span className="sr-only">{card.assigneeName ?? 'Unassigned'}</span>
                </span>
              </button>

              {openMenu === 'assignee' && (
                <div className="absolute left-0 bottom-full mb-1.5 z-40 w-56 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      if (card.assigneeId !== null) {
                        void onQuickUpdate(
                          card,
                          { unassign: true, assigneeId: null },
                          `${card.taskKey} unassigned`
                        );
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${
                      card.assigneeId === null
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full border border-dashed border-slate-300 grid place-items-center text-[10px] text-slate-400">
                      ?
                    </span>
                    <span>Unassigned</span>
                  </button>
                  {members.map((member) => {
                    const active = member.id === card.assigneeId;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          if (!active) {
                            void onQuickUpdate(
                              card,
                              { assigneeId: member.id },
                              `${card.taskKey} assigned to ${member.name ?? member.email}`
                            );
                          }
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${
                          active ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-semibold grid place-items-center text-[10px] shrink-0">
                          {member.initials || member.name?.slice(0, 1) || '?'}
                        </span>
                        <span className="truncate">{member.name ?? member.email}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                title={card.assigneeName ? `${card.assigneeName} • ${card.assigneeDepartment || 'General'} (${card.assigneeRole || 'Member'})${card.assigneeEmail ? ` — ${card.assigneeEmail}` : ''}` : 'Unassigned'}
                className={`w-6 h-6 rounded-full shrink-0 grid place-items-center ${TYPE.code}
                    font-semibold ${card.assigneeId === null
                    ? 'bg-slate-50 text-slate-300 border border-dashed border-slate-300'
                    : 'bg-slate-100 text-slate-600'}`}
              >
                <span aria-hidden="true">{card.assigneeId === null ? '?' : card.assigneeInitials}</span>
                <span className="sr-only">{card.assigneeName ?? 'Unassigned'}</span>
              </span>
              {card.assigneeName && (
                <div className="flex flex-col min-w-0 max-w-[90px] leading-tight" title={`${card.assigneeName} (${card.assigneeDepartment || ''})`}>
                  <span className="truncate text-[10px] font-bold text-slate-700">{card.assigneeName}</span>
                  {card.assigneeDepartment && (
                    <span className="truncate text-[8px] font-semibold text-teal-600">{card.assigneeDepartment}</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Calendar / Due date picker button directly on card */}
          {canInlineEdit && (
            <div className="relative">
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpenMenu((m) => (m === 'date' ? null : 'date'))}
                aria-expanded={openMenu === 'date'}
                title={card.dueDate ? `Due date: ${card.dueDate} — click to change` : 'Set due date'}
                className={`p-1 rounded-md cursor-pointer transition-colors ${
                  card.dueDate || openMenu === 'date'
                    ? 'text-blue-600 bg-blue-50/70 hover:bg-blue-100/70'
                    : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FiCalendar size={12} aria-hidden="true" />
              </button>

              {openMenu === 'date' && (
                <div className="absolute left-0 bottom-full mb-1.5 z-40 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl w-52 space-y-2">
                  <label className={`${TYPE.eyebrow} text-slate-400 block`} htmlFor={`card-due-${card.id}`}>
                    Due date
                  </label>
                  <input
                    id={`card-due-${card.id}`}
                    type="date"
                    value={card.dueDate ?? ''}
                    onChange={(event) => {
                      const nextDate = event.target.value;
                      setOpenMenu(null);
                      if (nextDate) {
                        void onQuickUpdate(
                          card,
                          { dueDate: nextDate },
                          `${card.taskKey} due ${nextDate}`
                        );
                      } else if (card.dueDate) {
                        void onQuickUpdate(
                          card,
                          { clearDueDate: true },
                          `${card.taskKey} due date cleared`
                        );
                      }
                    }}
                    className={`${TYPE.meta} ${FIELD.input} py-1.5`}
                  />
                  {card.dueDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        void onQuickUpdate(
                          card,
                          { clearDueDate: true },
                          `${card.taskKey} due date cleared`
                        );
                      }}
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear due date
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Ageing is only worth showing once a card has actually sat somewhere */}
          {(card.daysInColumn > 0 || card.stuck) && (
            <span
              className={`${TYPE.meta} inline-flex items-center gap-1 tabular-nums shrink-0
                  whitespace-nowrap
                  ${card.stuck ? `${STATUS.blocked.text} font-medium` : 'text-slate-400'}`}
            >
              <FiClock size={11} aria-hidden="true" />
              {card.daysInColumn}d
              <span className="sr-only"> in this column</span>
            </span>
          )}

          {/*
              Always visible and never disabled: this is the conforming
              alternative to dragging, so keyboard and touch users must be able
              to reach it at any time. Styled quietly so it does not shout.
            */}
          <label className="sr-only" htmlFor={`move-${card.id}`}>
            Move {card.taskKey} to another column
          </label>
          <select
            id={`move-${card.id}`}
            value={currentColumnId ?? card.status}
            onChange={(event) => void onMove(card, event.target.value)}
            className={`${TYPE.meta} ml-auto shrink-0 cursor-pointer
                rounded-md border border-transparent bg-transparent py-1 pl-1 pr-0.5
                text-slate-500 hover:border-slate-200 hover:bg-slate-50
                focus-visible:outline-2 focus-visible:outline-offset-1
                focus-visible:outline-emerald-500 max-w-[95px] truncate`}
          >
            {boardColumns && boardColumns.length > 0
              ? boardColumns.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))
              : TASK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABEL[status]}
                  </option>
                ))}
          </select>
        </div>

        {/*
            Revealed on hover, and on keyboard focus so the icons are reachable
            without a pointer. They overlay the points badge rather than taking
            a permanent row, which is what made every card so tall.
          */}
        <span
          className="absolute top-2 right-2 flex items-center gap-0.5 rounded-md bg-white/95
              pl-1 opacity-0 transition-opacity group-hover:opacity-100
              group-focus-within:opacity-100"
        >
          <IconButton
            label={`Show details for ${card.taskKey}`}
            disabled={busy}
            onClick={onDetailOpen}
            icon={<FiChevronDown size={13} aria-hidden="true" />}
          />
          {card.id > 0 && (
            <>
              <IconButton
                label={`Edit ${card.taskKey}`}
                disabled={busy}
                onClick={onEditOpen}
                icon={<FiEdit2 size={13} aria-hidden="true" />}
              />
              <IconButton
                label={`Clone ${card.taskKey}`}
                disabled={busy}
                onClick={() => void onClone(card)}
                icon={<FiCopy size={13} aria-hidden="true" />}
              />
              <IconButton
                label={`Delete ${card.taskKey}`}
                disabled={busy}
                danger
                onClick={() => void onDelete(card)}
                icon={<FiTrash2 size={13} aria-hidden="true" />}
              />
            </>
          )}
        </span>

      </li>
    );
  };

const IconButton: React.FC<{
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}> = ({ label, icon, onClick, disabled, danger }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className={`p-1.5 rounded-lg cursor-pointer transition-colors disabled:opacity-40
      disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2
      ${danger
        ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 focus-visible:outline-rose-500'
        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 focus-visible:outline-emerald-500'}`}
  >
    {icon}
  </button>
);

const TaskForm: React.FC<{
  idPrefix: string;
  initial: TaskDraft;
  members: Member[];
  workTypes: WorkTypeItem[];
  saving: boolean;
  submitLabel: string;
  showStatus?: boolean;
  onCancel: () => void;
  onSubmit: (draft: TaskDraft) => Promise<void>;
}> = ({ idPrefix, initial, members, workTypes, saving, submitLabel, showStatus, onCancel, onSubmit }) => {
  const [draft, setDraft] = useState<TaskDraft>(initial);
  const [invalid, setInvalid] = useState('');
  const [assigneeSearch, setAssigneeSearch] = useState('');

  const set = <K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();

    if (!draft.title.trim()) {
      setInvalid('A title is required.');
      return;
    }

    setInvalid('');
    void onSubmit(draft);
  };

  const labelClass = `${TYPE.eyebrow} text-slate-400 block mb-1`;

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <div>
        <label className={labelClass} htmlFor={`${idPrefix}-title`}>Title</label>
        <input
          id={`${idPrefix}-title`}
          value={draft.title}
          onChange={(event) => set('title', event.target.value)}
          aria-invalid={invalid !== ''}
          aria-describedby={invalid ? `${idPrefix}-title-error` : undefined}
          placeholder="What needs doing?"
          className={`${TYPE.body} ${FIELD.input}`}
        />
        {invalid && (
          <p id={`${idPrefix}-title-error`} role="alert" className={`${TYPE.meta} text-rose-600 mt-1`}>
            {invalid}
          </p>
        )}
      </div>

      <div>
        <label className={labelClass} htmlFor={`${idPrefix}-description`}>Description</label>
        <textarea
          id={`${idPrefix}-description`}
          value={draft.description}
          onChange={(event) => set('description', event.target.value)}
          rows={2}
          placeholder="Context, acceptance criteria"
          className={`${TYPE.body} ${FIELD.input} resize-y`}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-worktype`}>Work type</label>
          <select
            id={`${idPrefix}-worktype`}
            value={draft.workType}
            onChange={(event) => set('workType', event.target.value)}
            className={`${TYPE.body} ${FIELD.select} w-full py-2`}
          >
            {workTypes.filter((w) => w.enabled).map((wt) => (
              <option key={wt.id} value={wt.id}>{wt.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-priority`}>Priority</label>
          <select
            id={`${idPrefix}-priority`}
            value={draft.priority}
            onChange={(event) => set('priority', event.target.value as Priority)}
            className={`${TYPE.body} ${FIELD.select} w-full py-2`}
          >
            {PRIORITIES.map((option) => (
              <option key={option} value={option}>{PRIORITY_LABEL[option]}</option>
            ))}
          </select>
        </div>

        {showStatus && (
          <div>
            <label className={labelClass} htmlFor={`${idPrefix}-status`}>Column</label>
            <select
              id={`${idPrefix}-status`}
              value={draft.status}
              onChange={(event) => set('status', event.target.value as TaskStatus)}
              className={`${TYPE.body} ${FIELD.select} w-full py-2`}
            >
              {/* A brand new card cannot be blocked — blocking needs a reason, which
                  only the move flow collects */}
              {TASK_STATUSES.filter((status) => status !== 'BLOCKED').map((status) => (
                <option key={status} value={status}>{STATUS_LABEL[status]}</option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-points`}>Story points</label>
          <input
            id={`${idPrefix}-points`}
            type="number"
            min={0}
            step={1}
            value={draft.storyPoints}
            onChange={(event) => set('storyPoints', event.target.value)}
            className={`${TYPE.body} ${FIELD.input}`}
          />
        </div>

        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-hours`}>Estimated hours</label>
          <input
            id={`${idPrefix}-hours`}
            type="number"
            min={0}
            step={0.5}
            value={draft.estimatedHours}
            onChange={(event) => set('estimatedHours', event.target.value)}
            placeholder="Optional"
            className={`${TYPE.body} ${FIELD.input}`}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className={labelClass} htmlFor={`${idPrefix}-assignee`}>Assignee</label>
            <input
              type="text"
              placeholder="Search employee..."
              value={assigneeSearch}
              onChange={(e) => setAssigneeSearch(e.target.value)}
              className="text-[11px] px-2 py-0.5 border border-slate-200 rounded-md bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 w-32"
            />
          </div>
          <select
            id={`${idPrefix}-assignee`}
            value={draft.assigneeId}
            onChange={(event) => set('assigneeId', event.target.value)}
            className={`${TYPE.body} ${FIELD.select} w-full py-2`}
          >
            <option value="">Unassigned</option>
            {members
              .filter((member) => {
                if (!assigneeSearch.trim()) return true;
                const q = assigneeSearch.toLowerCase();
                return (
                  (member.name && member.name.toLowerCase().includes(q)) ||
                  (member.email && member.email.toLowerCase().includes(q)) ||
                  (member.department && member.department.toLowerCase().includes(q)) ||
                  (member.role && member.role.toLowerCase().includes(q))
                );
              })
              .map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name ?? member.email} • {member.department || 'General'} ({member.role || 'Member'}) — {member.email}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-due`}>Due date (Optional)</label>
          <input
            id={`${idPrefix}-due`}
            type="date"
            value={draft.dueDate}
            onChange={(event) => set('dueDate', event.target.value)}
            className={`${TYPE.body} ${FIELD.input}`}
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor={`${idPrefix}-labels`}>Labels</label>
        <input
          id={`${idPrefix}-labels`}
          value={draft.labels}
          onChange={(event) => set('labels', event.target.value)}
          placeholder="api, urgent"
          aria-describedby={`${idPrefix}-labels-hint`}
          className={`${TYPE.body} ${FIELD.input}`}
        />
        <p id={`${idPrefix}-labels-hint`} className={`${TYPE.meta} text-slate-400 mt-1`}>
          Separate labels with commas.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="submit"
          disabled={saving}
          className={`${TYPE.meta} ${FIELD.button} ${FIELD.primary}`}
        >
          {saving ? 'Saving…' : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}
        >
          Cancel
        </button>
      </div>
    </form>
  );
};

/**
 * Allows the Scrum Master to customize the display status name for a column
 * (e.g. rename "In progress" to "Development") and set its WIP limit.
 */
const ColumnSettingsDialog: React.FC<{
  column: BoardColumn & { id: string; custom?: boolean };
  currentLabel: string;
  wipBusy: boolean;
  onCancel: () => void;
  onSave: (newLabel: string, wipLimit: number | null) => Promise<void>;
  onResetLabel: () => void;
}> = ({ column, currentLabel, wipBusy, onCancel, onSave, onResetLabel }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [label, setLabel] = useState(currentLabel);
  const [limitStr, setLimitStr] = useState(column.wipLimit === null ? '' : String(column.wipLimit));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedLimit = limitStr.trim();
    const limit = trimmedLimit === '' ? null : Number(trimmedLimit);

    if (limit !== null && (!Number.isInteger(limit) || limit < 0)) {
      setError('WIP limit must be a non-negative whole number or blank.');
      return;
    }

    setSaving(true);
    try {
      await onSave(label.trim(), limit);
      onCancel();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save column settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/40"
    >
      <div className={SURFACE.pad}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className={`${TYPE.title} text-slate-900`}>Column & Status Settings</h3>
            <p className={`${TYPE.meta} text-slate-500`}>
              Customize status name and WIP limit for{' '}
              <span className="font-semibold text-slate-700">
                {column.custom ? column.label : STATUS_LABEL[column.status]}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close settings"
            className="p-1 rounded cursor-pointer text-slate-400 hover:text-slate-600"
          >
            <FiX size={16} />
          </button>
        </div>

        {error && (
          <p className={`${TYPE.meta} ${STATUS.blocked.text} mb-3 font-medium`} role="alert">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`${TYPE.eyebrow} text-slate-600 block mb-1`} htmlFor="col-custom-label">
              Status / Column Display Name
            </label>
            <input
              id="col-custom-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={STATUS_LABEL[column.status]}
              className={`${TYPE.body} ${FIELD.input}`}
            />
            <p className={`${TYPE.meta} text-slate-400 mt-1`}>
              Original default: <span className="font-medium text-slate-500">{STATUS_LABEL[column.status]}</span>
            </p>
          </div>

          <div>
            <label className={`${TYPE.eyebrow} text-slate-600 block mb-1`} htmlFor="col-wip-limit">
              WIP Limit (Max Cards)
            </label>
            <input
              id="col-wip-limit"
              type="number"
              min="0"
              step="1"
              value={limitStr}
              onChange={(e) => setLimitStr(e.target.value)}
              placeholder="Leave blank for no limit"
              className={`${TYPE.body} ${FIELD.input}`}
            />
            <p className={`${TYPE.meta} text-slate-400 mt-1`}>
              Highlights column in red if total cards in column exceed this limit.
            </p>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                onResetLabel();
                setLabel(STATUS_LABEL[column.status]);
              }}
              className={`${TYPE.meta} text-slate-500 hover:text-slate-800 underline cursor-pointer`}
            >
              Reset name to default
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
                className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || wipBusy}
                className={`${TYPE.meta} ${FIELD.button} ${FIELD.primary}`}
              >
                {saving ? 'Saving…' : 'Save settings'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
};
