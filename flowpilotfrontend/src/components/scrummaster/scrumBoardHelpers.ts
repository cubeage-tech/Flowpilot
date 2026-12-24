export type WorkTypeIconId =
  | 'bug'
  | 'feature'
  | 'story'
  | 'task'
  | 'zap'
  | 'flag'
  | 'layers'
  | 'shield';

export type WorkTypeColorId =
  | 'rose'
  | 'lime'
  | 'emerald'
  | 'blue'
  | 'amber'
  | 'violet'
  | 'slate';

export interface WorkTypeItem {
  id: string;
  label: string;
  icon: WorkTypeIconId;
  color: WorkTypeColorId;
  enabled: boolean;
  builtIn?: boolean;
}

const WORK_TYPES_STORAGE_KEY = 'scrum.board.workTypes';

export const DEFAULT_WORK_TYPES: WorkTypeItem[] = [
  { id: 'BUG', label: 'Bug', icon: 'bug', color: 'rose', enabled: true, builtIn: true },
  { id: 'EPIC', label: 'Epic', icon: 'zap', color: 'violet', enabled: true, builtIn: true },
  { id: 'STORY', label: 'Story', icon: 'story', color: 'emerald', enabled: true, builtIn: true },
  { id: 'TASK', label: 'Task', icon: 'task', color: 'blue', enabled: true, builtIn: true },
];

export const WORK_TYPE_CARD_ACCENT: Record<WorkTypeColorId, { rail: string; border: string }> = {
  rose: { rail: 'bg-rose-500', border: 'border-rose-500/35' },
  violet: { rail: 'bg-violet-500', border: 'border-violet-500/35' },
  emerald: { rail: 'bg-emerald-500', border: 'border-emerald-500/35' },
  blue: { rail: 'bg-blue-500', border: 'border-blue-500/35' },
  lime: { rail: 'bg-lime-500', border: 'border-lime-500/35' },
  amber: { rail: 'bg-amber-500', border: 'border-amber-500/35' },
  slate: { rail: 'bg-slate-400', border: 'border-slate-300' },
};

export function loadWorkTypes(): WorkTypeItem[] {
  try {
    const raw = window.localStorage.getItem(WORK_TYPES_STORAGE_KEY);
    if (!raw) return DEFAULT_WORK_TYPES;
    const parsed = JSON.parse(raw) as WorkTypeItem[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_WORK_TYPES;
    return parsed.map((item) =>
      item.id === 'FEATURE' && item.builtIn
        ? { id: 'EPIC', label: 'Epic', icon: 'zap', color: 'violet', enabled: item.enabled, builtIn: true }
        : item
    );
  } catch {
    return DEFAULT_WORK_TYPES;
  }
}

export function saveWorkTypes(items: WorkTypeItem[]): void {
  try {
    window.localStorage.setItem(WORK_TYPES_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Private mode or storage quota
  }
}

export function resolveWorkType(id: string | undefined, items: WorkTypeItem[]): WorkTypeItem {
  const rawKey = (id || 'TASK').toUpperCase();
  const key = rawKey === 'FEATURE' ? 'EPIC' : rawKey;
  return (
    items.find((item) => item.id.toUpperCase() === key) ??
    DEFAULT_WORK_TYPES.find((item) => item.id === key) ??
    DEFAULT_WORK_TYPES[3]
  );
}

export type BoardViewId =
  | 'summary'
  | 'list'
  | 'board'
  | 'timeline'
  | 'calendar'
  | 'goals'
  | 'releases'
  | 'attachments'
  | 'archived'
  | 'shortcuts'
  | 'reports';

const VALID_VIEW_IDS: readonly BoardViewId[] = [
  'summary',
  'list',
  'board',
  'timeline',
  'calendar',
  'goals',
  'releases',
  'attachments',
  'archived',
  'shortcuts',
  'reports',
];

const PINNED_VIEWS_KEY = 'scrum.board.pinnedViews';
const DEFAULT_PINNED_VIEWS: BoardViewId[] = ['summary', 'list', 'board', 'timeline', 'reports'];

export function loadPinnedViews(): BoardViewId[] {
  try {
    const raw = window.localStorage.getItem(PINNED_VIEWS_KEY);
    if (!raw) return DEFAULT_PINNED_VIEWS;
    const parsed = JSON.parse(raw) as BoardViewId[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PINNED_VIEWS;
    const valid = parsed.filter((id) => VALID_VIEW_IDS.includes(id));
    if (!valid.includes('board')) valid.unshift('board');
    return valid;
  } catch {
    return DEFAULT_PINNED_VIEWS;
  }
}

export function savePinnedViews(views: BoardViewId[]): void {
  try {
    window.localStorage.setItem(PINNED_VIEWS_KEY, JSON.stringify(views));
  } catch {
    // ignore storage failures
  }
}

export type ColumnToneKey = 'idle' | 'active' | 'plan' | 'test' | 'done' | 'blocked';

export interface BoardColumnConfig {
  id: string;
  status: 'BACKLOG' | 'SPRINT_READY' | 'TODO' | 'IN_PROGRESS' | 'CODE_REVIEW' | 'TESTING' | 'DONE' | 'BLOCKED';
  label: string;
  tone: ColumnToneKey;
  custom?: boolean;
}

export const DEFAULT_BOARD_COLUMNS: BoardColumnConfig[] = [
  { id: 'TODO', status: 'TODO', label: 'To do', tone: 'idle' },
  { id: 'IN_PROGRESS', status: 'IN_PROGRESS', label: 'In progress', tone: 'active' },
  { id: 'TESTING', status: 'TESTING', label: 'Testing', tone: 'test' },
  { id: 'DONE', status: 'DONE', label: 'Done', tone: 'done' },
  { id: 'BLOCKED', status: 'BLOCKED', label: 'Blocked', tone: 'blocked' },
];

const COLUMNS_CONFIG_KEY = 'scrum.board.columnsConfig';
const CARD_COLUMN_MAP_KEY = 'scrum.board.cardColumnMap';

export function loadBoardColumnsConfig(): BoardColumnConfig[] {
  try {
    const raw = window.localStorage.getItem(COLUMNS_CONFIG_KEY);
    if (!raw) return DEFAULT_BOARD_COLUMNS;
    const parsed = JSON.parse(raw) as BoardColumnConfig[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_BOARD_COLUMNS;
    return parsed;
  } catch {
    return DEFAULT_BOARD_COLUMNS;
  }
}

export function saveBoardColumnsConfig(cols: BoardColumnConfig[]): void {
  try {
    window.localStorage.setItem(COLUMNS_CONFIG_KEY, JSON.stringify(cols));
  } catch {
    // ignore storage failures
  }
}

export function loadCustomCardColumnMap(): Record<number, string> {
  try {
    const raw = window.localStorage.getItem(CARD_COLUMN_MAP_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, string>;
  } catch {
    return {};
  }
}

export function saveCustomCardColumnMap(map: Record<number, string>): void {
  try {
    window.localStorage.setItem(CARD_COLUMN_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage failures
  }
}

const CARD_WORK_TYPE_MAP_KEY = 'scrum.board.cardWorkTypeMap';

export function loadCardWorkTypeMap(): Record<number, string> {
  try {
    const raw = window.localStorage.getItem(CARD_WORK_TYPE_MAP_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, string>;
  } catch {
    return {};
  }
}

export function saveCardWorkTypeMap(map: Record<number, string>): void {
  try {
    window.localStorage.setItem(CARD_WORK_TYPE_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage failures
  }
}


