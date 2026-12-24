import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Bug,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  CornerDownLeft,
  Flag,
  Layers,
  Plus,
  RotateCcw,
  Settings2,
  Shield,
  Ticket,
  Trash2,
  User,
  X,
  Zap,
} from 'lucide-react';
import { TYPE, SURFACE, FIELD } from './scrumUI';
import {
  BOARD_COLUMNS,
  PRIORITIES,
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Member,
  type Priority,
  type Project,
  type TaskStatus,
} from './scrumApi';
import {
  DEFAULT_WORK_TYPES,
  resolveWorkType,
  type WorkTypeColorId,
  type WorkTypeIconId,
  type WorkTypeItem,
} from './scrumBoardHelpers';

const COLOR_STYLES: Record<WorkTypeColorId, { icon: string; badge: string }> = {
  rose: { icon: 'text-rose-500', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  lime: { icon: 'text-lime-600', badge: 'bg-lime-50 text-lime-700 border-lime-200' },
  emerald: { icon: 'text-emerald-600', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  blue: { icon: 'text-blue-600', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  amber: { icon: 'text-amber-600', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  violet: { icon: 'text-violet-600', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  slate: { icon: 'text-slate-600', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export const WorkTypeIcon: React.FC<{
  icon: WorkTypeIconId;
  color: WorkTypeColorId;
  size?: number;
}> = ({ icon, color, size = 15 }) => {
  const colorClass = COLOR_STYLES[color]?.icon ?? COLOR_STYLES.blue.icon;

  switch (icon) {
    case 'bug':
      return <Bug size={size} className={colorClass} aria-hidden="true" />;
    case 'feature':
      return <Ticket size={size} className={colorClass} aria-hidden="true" />;
    case 'story':
      return <Bookmark size={size} className={colorClass} aria-hidden="true" />;
    case 'task':
      return <CheckSquare size={size} className={colorClass} aria-hidden="true" />;
    case 'zap':
      return <Zap size={size} className={colorClass} aria-hidden="true" />;
    case 'flag':
      return <Flag size={size} className={colorClass} aria-hidden="true" />;
    case 'layers':
      return <Layers size={size} className={colorClass} aria-hidden="true" />;
    case 'shield':
      return <Shield size={size} className={colorClass} aria-hidden="true" />;
    default:
      return <CheckSquare size={size} className={colorClass} aria-hidden="true" />;
  }
};

export const WorkTypeBadge: React.FC<{
  workType?: string;
  workTypes: WorkTypeItem[];
  showLabel?: boolean;
}> = ({ workType, workTypes, showLabel = false }) => {
  const item = resolveWorkType(workType, workTypes);
  const style = COLOR_STYLES[item.color] ?? COLOR_STYLES.blue;

  if (!showLabel) {
    return (
      <span title={`Type: ${item.label}`} className="inline-flex items-center shrink-0">
        <WorkTypeIcon icon={item.icon} color={item.color} size={13} />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 border text-[11px] font-medium ${style.badge}`}
    >
      <WorkTypeIcon icon={item.icon} color={item.color} size={11} />
      <span>{item.label}</span>
    </span>
  );
};

/**
 * Inline quick-create card inside a board column:
 * - "What needs to be done?" input
 * - Work type dropdown (Bug, Feature, Story, Task + Manage work types)
 * - Due date picker popover
 * - Assignee picker popover
 * - Enter / submit button
 */
export const InlineColumnCreateCard: React.FC<{
  status: TaskStatus;
  columnLabel: string;
  members: Member[];
  workTypes: WorkTypeItem[];
  saving: boolean;
  onSubmit: (payload: {
    title: string;
    workType: string;
    status: TaskStatus;
    dueDate: string;
    assigneeId: number | null;
  }) => Promise<void>;
  onCancel: () => void;
  onOpenManageWorkTypes: () => void;
  onOpenFullCreate?: (initial: {
    workType: string;
    status: TaskStatus;
    title: string;
    dueDate: string;
    assigneeId: number | null;
  }) => void;
}> = ({
  status,
  columnLabel,
  members,
  workTypes,
  saving,
  onSubmit,
  onCancel,
  onOpenManageWorkTypes,
  onOpenFullCreate,
}) => {
  const enabledTypes = workTypes.filter((item) => item.enabled);
  const [title, setTitle] = useState('');
  const [workType, setWorkType] = useState<string>(
    enabledTypes[0]?.id ?? 'TASK'
  );
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState<number | null>(null);

  const [openMenu, setOpenMenu] = useState<'type' | 'date' | 'assignee' | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenu]);

  const selectedType = resolveWorkType(workType, workTypes);
  const selectedMember = members.find((m) => m.id === assigneeId) ?? null;

  const handleSubmit = async () => {
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    await onSubmit({
      title: trimmed,
      workType: selectedType.id,
      status,
      dueDate,
      assigneeId,
    });
  };

  return (
    <div
      ref={containerRef}
      className="relative rounded-xl border-2 border-blue-500 bg-white p-2.5 shadow-sm"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          if (openMenu) {
            setOpenMenu(null);
          } else {
            onCancel();
          }
        }
      }}
    >
      <label className="sr-only" htmlFor={`quick-create-${status}`}>
        Create work item in {columnLabel}
      </label>
      <textarea
        id={`quick-create-${status}`}
        ref={inputRef}
        rows={2}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            void handleSubmit();
          }
        }}
        placeholder="What needs to be done?"
        className="w-full resize-none border-0 bg-transparent p-0.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
      />

      {/* Selected metadata pills */}
      {(dueDate || selectedMember) && (
        <div className="flex flex-wrap items-center gap-1.5 mt-1 mb-1.5">
          {dueDate && (
            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
              <Calendar size={10} aria-hidden="true" />
              {dueDate}
              <button
                type="button"
                onClick={() => setDueDate('')}
                aria-label="Clear due date"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={10} aria-hidden="true" />
              </button>
            </span>
          )}
          {selectedMember && (
            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
              <span className="w-3.5 h-3.5 rounded-full bg-blue-600 text-white text-[9px] font-bold grid place-items-center">
                {selectedMember.initials || selectedMember.name?.slice(0, 1) || '?'}
              </span>
              <span className="truncate max-w-[90px]">{selectedMember.name ?? selectedMember.email}</span>
              <button
                type="button"
                onClick={() => setAssigneeId(null)}
                aria-label="Clear assignee"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={10} aria-hidden="true" />
              </button>
            </span>
          )}
        </div>
      )}

      {/* Bottom action bar */}
      <div className="flex items-center justify-between gap-1 mt-2 pt-1">
        <div className="flex items-center gap-1">
          {/* Work Type selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'type' ? null : 'type'))}
              aria-haspopup="listbox"
              aria-expanded={openMenu === 'type'}
              title={`Work type: ${selectedType.label}`}
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-xs cursor-pointer transition-colors ${
                openMenu === 'type'
                  ? 'border-blue-500 bg-blue-50/50'
                  : 'border-slate-300 bg-white hover:bg-slate-50'
              }`}
            >
              <WorkTypeIcon icon={selectedType.icon} color={selectedType.color} size={14} />
              <ChevronDown size={12} className="text-slate-500" aria-hidden="true" />
            </button>

            {openMenu === 'type' && (
              <div
                role="listbox"
                aria-label="Work type"
                className="absolute left-0 top-full mt-1.5 z-40 w-48 rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
              >
                {enabledTypes.map((item) => {
                  const active = item.id === selectedType.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setOpenMenu(null);
                        if (item.id.toUpperCase() === 'BUG' && onOpenFullCreate) {
                          onOpenFullCreate({
                            workType: item.id,
                            status,
                            title,
                            dueDate,
                            assigneeId,
                          });
                        } else {
                          setWorkType(item.id);
                        }
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm cursor-pointer transition-colors ${
                        active
                          ? 'bg-blue-50 text-blue-700 font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <WorkTypeIcon icon={item.icon} color={item.color} size={15} />
                      <span className="truncate">{item.label}</span>
                      {active && <Check size={14} className="ml-auto text-blue-600" aria-hidden="true" />}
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
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Settings2 size={14} className="text-slate-400" aria-hidden="true" />
                  <span>Manage work types</span>
                </button>
              </div>
            )}
          </div>

          {/* Due date picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'date' ? null : 'date'))}
              aria-expanded={openMenu === 'date'}
              title={dueDate ? `Due date: ${dueDate}` : 'Set due date'}
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                dueDate || openMenu === 'date'
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              <Calendar size={14} aria-hidden="true" />
            </button>

            {openMenu === 'date' && (
              <div className="absolute left-0 top-full mt-1.5 z-40 rounded-xl border border-slate-200 bg-white p-2.5 shadow-lg w-52">
                <label className={`${TYPE.eyebrow} text-slate-400 block mb-1`} htmlFor={`quick-due-${status}`}>
                  Due date
                </label>
                <input
                  id={`quick-due-${status}`}
                  type="date"
                  value={dueDate}
                  onChange={(event) => {
                    setDueDate(event.target.value);
                    setOpenMenu(null);
                  }}
                  className={`${TYPE.meta} ${FIELD.input} py-1.5`}
                />
              </div>
            )}
          </div>

          {/* Assignee picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'assignee' ? null : 'assignee'))}
              aria-expanded={openMenu === 'assignee'}
              title={selectedMember ? `Assignee: ${selectedMember.name ?? selectedMember.email}` : 'Assign member'}
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                selectedMember || openMenu === 'assignee'
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              <User size={14} aria-hidden="true" />
            </button>

            {openMenu === 'assignee' && (
              <div className="absolute left-0 top-full mt-1.5 z-40 w-56 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setAssigneeId(null);
                    setOpenMenu(null);
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${
                    assigneeId === null ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full border border-dashed border-slate-300 grid place-items-center text-[10px] text-slate-400">
                    ?
                  </span>
                  <span>Unassigned</span>
                </button>
                {members.map((member) => {
                  const active = member.id === assigneeId;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => {
                        setAssigneeId(member.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${
                        active ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700 hover:bg-slate-50'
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
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel quick create"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!title.trim() || saving}
            onClick={() => void handleSubmit()}
            aria-label="Create work item"
            title="Create (Enter)"
            className="p-1.5 rounded-md bg-slate-100 text-slate-600 hover:bg-blue-600 hover:text-white disabled:opacity-40 disabled:hover:bg-slate-100 disabled:hover:text-slate-600 cursor-pointer transition-colors"
          >
            <CornerDownLeft size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};

const ICON_OPTIONS: { id: WorkTypeIconId; label: string }[] = [
  { id: 'bug', label: 'Bug' },
  { id: 'feature', label: 'Feature' },
  { id: 'story', label: 'Story' },
  { id: 'task', label: 'Task' },
  { id: 'zap', label: 'Bolt' },
  { id: 'flag', label: 'Flag' },
  { id: 'layers', label: 'Layers' },
  { id: 'shield', label: 'Shield' },
];

const COLOR_OPTIONS: { id: WorkTypeColorId; label: string }[] = [
  { id: 'rose', label: 'Red' },
  { id: 'lime', label: 'Lime' },
  { id: 'emerald', label: 'Green' },
  { id: 'blue', label: 'Blue' },
  { id: 'amber', label: 'Amber' },
  { id: 'violet', label: 'Violet' },
  { id: 'slate', label: 'Slate' },
];

/**
 * Modal dialog for managing board work types (enable/disable, add custom, remove custom, reset).
 */
export const ManageWorkTypesDialog: React.FC<{
  workTypes: WorkTypeItem[];
  onSave: (next: WorkTypeItem[]) => void;
  onClose: () => void;
}> = ({ workTypes, onSave, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<WorkTypeItem[]>(workTypes);
  const [newLabel, setNewLabel] = useState('');
  const [newIcon, setNewIcon] = useState<WorkTypeIconId>('zap');
  const [newColor, setNewColor] = useState<WorkTypeColorId>('violet');

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const handleAdd = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    const id = trimmed
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32) || `TYPE_${Date.now()}`;

    if (items.some((item) => item.id === id)) {
      return;
    }

    setItems((prev) => [
      ...prev,
      { id, label: trimmed, icon: newIcon, color: newColor, enabled: true, builtIn: false },
    ]);
    setNewLabel('');
  };

  const toggleEnabled = (id: string) => {
    setItems((prev) => {
      const enabledCount = prev.filter((i) => i.enabled).length;
      return prev.map((item) => {
        if (item.id !== id) return item;
        if (item.enabled && enabledCount <= 1) return item; // keep at least 1 enabled
        return { ...item, enabled: !item.enabled };
      });
    });
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="manage-work-types-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/40"
    >
      <div className={SURFACE.pad}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 id="manage-work-types-title" className={`${TYPE.title} text-slate-900`}>
              Manage work types
            </h3>
            <p className={`${TYPE.meta} text-slate-500 mt-0.5`}>
              Choose which work types appear in quick-create and task forms.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <ul className="space-y-1.5 max-h-60 overflow-y-auto mb-4">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-3 py-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <WorkTypeIcon icon={item.icon} color={item.color} size={16} />
                <span className="text-sm font-medium text-slate-800 truncate">{item.label}</span>
                {item.builtIn && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                    Default
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={() => toggleEnabled(item.id)}
                    className="w-4 h-4 rounded border-slate-300 accent-blue-600"
                  />
                  <span>Active</span>
                </label>

                {!item.builtIn && (
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                    aria-label={`Delete ${item.label}`}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          <p className={`${TYPE.eyebrow} text-slate-500`}>Add custom work type</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newLabel}
              onChange={(event) => setNewLabel(event.target.value)}
              placeholder="e.g. Spike, Chore"
              className={`${TYPE.meta} ${FIELD.input} sm:col-span-3`}
            />
            <select
              value={newIcon}
              onChange={(event) => setNewIcon(event.target.value as WorkTypeIconId)}
              aria-label="Icon"
              className={`${TYPE.meta} ${FIELD.select}`}
            >
              {ICON_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
            <select
              value={newColor}
              onChange={(event) => setNewColor(event.target.value as WorkTypeColorId)}
              aria-label="Color"
              className={`${TYPE.meta} ${FIELD.select}`}
            >
              {COLOR_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!newLabel.trim()}
              className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary} justify-center disabled:opacity-40`}
            >
              <Plus size={13} aria-hidden="true" /> Add
            </button>
          </div>
        </form>

        <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setItems(DEFAULT_WORK_TYPES)}
            className={`${TYPE.meta} inline-flex items-center gap-1 text-slate-500 hover:text-slate-700 cursor-pointer`}
          >
            <RotateCcw size={12} aria-hidden="true" /> Reset defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(items);
                onClose();
              }}
              className={`${TYPE.meta} ${FIELD.button} ${FIELD.primary}`}
            >
              Save changes
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};

/**
 * Jira-style "Create issue" modal (triggered by + Create or selecting Bug).
 */
export const CreateIssueModal: React.FC<{
  projects: Project[];
  defaultProjectId: number | '';
  members: Member[];
  workTypes: WorkTypeItem[];
  initialWorkType?: string;
  initialStatus?: TaskStatus;
  initialTitle?: string;
  initialDueDate?: string;
  initialAssigneeId?: number | null;
  saving: boolean;
  onCreate: (payload: {
    projectId: number | '';
    workType: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: Priority;
    storyPoints: number;
    assigneeId: number | null;
    dueDate: string;
    labels: string[];
    userStoryId: string;
    createAnother: boolean;
  }) => Promise<void>;
  onClose: () => void;
}> = ({
  projects,
  defaultProjectId,
  members,
  workTypes,
  initialWorkType = 'BUG',
  initialStatus = 'TODO',
  initialTitle = '',
  initialDueDate = '',
  initialAssigneeId = null,
  saving,
  onCreate,
  onClose,
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [projectId, setProjectId] = useState<number | ''>(defaultProjectId);
  const [workType, setWorkType] = useState<string>(initialWorkType);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(initialStatus);
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [storyPoints, setStoryPoints] = useState('3');
  const [assigneeId, setAssigneeId] = useState<string>(
    initialAssigneeId !== null ? String(initialAssigneeId) : ''
  );
  const [dueDate, setDueDate] = useState(initialDueDate);
  const [labels, setLabels] = useState('');
  const [userStoryId, setUserStoryId] = useState('');
  const [createAnother, setCreateAnother] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const enabledTypes = workTypes.filter((w) => w.enabled);
  const selectedType = resolveWorkType(workType, workTypes);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Summary is required.');
      return;
    }
    setError('');
    await onCreate({
      projectId,
      workType: selectedType.id,
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      storyPoints: Number(storyPoints) || 0,
      assigneeId: assigneeId === '' ? null : Number(assigneeId),
      dueDate,
      labels: labels
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean),
      userStoryId: userStoryId.trim(),
      createAnother,
    });
    if (createAnother) {
      setTitle('');
      setDescription('');
      setLabels('');
      setUserStoryId('');
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="create-issue-modal-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[90vh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/40 overflow-hidden flex flex-col"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
        <h3 id="create-issue-modal-title" className="text-base font-semibold text-slate-900">
          Create issue
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-project">
              Project <span className="text-rose-500">*</span>
            </label>
            <select
              id="ci-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value === '' ? '' : Number(e.target.value))}
              className={`${TYPE.body} ${FIELD.select} w-full py-2`}
            >
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name ?? p.code ?? `Project ${p.id}`}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <span className="block text-xs font-semibold text-slate-700 mb-1">
              Issue Type <span className="text-rose-500">*</span>
            </span>
            <button
              type="button"
              onClick={() => setTypeMenuOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={typeMenuOpen}
              className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-slate-300 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <WorkTypeIcon icon={selectedType.icon} color={selectedType.color} size={15} />
                <span className="font-medium">{selectedType.label}</span>
              </span>
              <ChevronDown size={14} className="text-slate-400" aria-hidden="true" />
            </button>

            {typeMenuOpen && (
              <div
                role="listbox"
                aria-label="Issue Type"
                className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl border border-slate-200 bg-white py-1 shadow-xl"
              >
                {enabledTypes.map((item) => {
                  const active = item.id === selectedType.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setWorkType(item.id);
                        setTypeMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm cursor-pointer ${
                        active ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <WorkTypeIcon icon={item.icon} color={item.color} size={15} />
                      <span>{item.label}</span>
                      {active && <Check size={14} className="ml-auto text-blue-600" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-summary">
            Summary <span className="text-rose-500">*</span>
          </label>
          <input
            id="ci-summary"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short summary of the issue"
            className={`${TYPE.body} ${FIELD.input} w-full`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-status">
              Status
            </label>
            <select
              id="ci-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className={`${TYPE.body} ${FIELD.select} w-full py-2`}
            >
              {BOARD_COLUMNS.map((s) => (
                <option key={s} value={s}>{STATUS_LABEL[s]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-priority">
              Priority
            </label>
            <select
              id="ci-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className={`${TYPE.body} ${FIELD.select} w-full py-2`}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-desc">
            Description
          </label>
          <div className="rounded-xl border border-slate-200 overflow-hidden focus-within:border-blue-500">
            <div className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <span className="font-bold">B</span>
              <span className="italic">I</span>
              <span className="underline">U</span>
              <span className="text-slate-300">|</span>
              <span>Steps to reproduce / Expected vs Actual</span>
            </div>
            <textarea
              id="ci-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the bug, steps to reproduce, or requirements..."
              className="w-full p-3 text-sm text-slate-800 focus:outline-none resize-y"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-assignee">
              Assignee
            </label>
            <select
              id="ci-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className={`${TYPE.body} ${FIELD.select} w-full py-2`}
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name ?? m.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-due">
              Due Date
            </label>
            <input
              id="ci-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`${TYPE.body} ${FIELD.input} w-full`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-points">
              Story Points
            </label>
            <input
              id="ci-points"
              type="number"
              min={0}
              value={storyPoints}
              onChange={(e) => setStoryPoints(e.target.value)}
              className={`${TYPE.body} ${FIELD.input} w-full`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-labels">
              Labels
            </label>
            <input
              id="ci-labels"
              type="text"
              value={labels}
              onChange={(e) => setLabels(e.target.value)}
              placeholder="ui, urgent"
              className={`${TYPE.body} ${FIELD.input} w-full`}
            />
          </div>

          {selectedType.id.toUpperCase() === 'STORY' && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="ci-story-id">
                User Story ID
              </label>
              <input
                id="ci-story-id"
                type="text"
                value={userStoryId}
                onChange={(e) => setUserStoryId(e.target.value)}
                placeholder="e.g. US-101"
                className={`${TYPE.body} ${FIELD.input} w-full`}
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={createAnother}
              onChange={(e) => setCreateAnother(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 accent-blue-600"
            />
            <span>Create another</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
            >
              {saving ? 'Creating…' : 'Create'}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100 text-xs font-medium cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
};
