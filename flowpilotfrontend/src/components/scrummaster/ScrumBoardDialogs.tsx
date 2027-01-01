import React, { useEffect, useRef, useState } from 'react';
import { FiX } from 'react-icons/fi';
import { TYPE, SURFACE, STATUS, FIELD } from './scrumUI';
import { ScrumTaskDetail } from './ScrumTaskDetail';
import {
  TASK_STATUSES, PRIORITIES, STATUS_LABEL, PRIORITY_LABEL,
  type BoardColumn, type Card, type Member, type Priority, type TaskInput, type TaskStatus,
} from './scrumApi';
import type { WorkTypeItem } from './scrumBoardHelpers';

export interface TaskDraft {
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

export const emptyDraft = (): TaskDraft => ({
  title: '', description: '', priority: 'MEDIUM', status: 'TODO', workType: 'TASK',
  storyPoints: '3', assigneeId: '', dueDate: '', labels: '', estimatedHours: '',
});

export const draftFromCard = (card: Card): TaskDraft => ({
  title: card.title, description: card.description ?? '', priority: card.priority,
  status: card.status, workType: card.workType ?? 'TASK', storyPoints: String(card.storyPoints),
  assigneeId: card.assigneeId === null ? '' : String(card.assigneeId),
  dueDate: card.dueDate ?? '', labels: card.labels.join(', '),
  estimatedHours: card.estimatedHours === null ? '' : String(card.estimatedHours),
});

export const draftToInput = (draft: TaskDraft): TaskInput => ({
  title: draft.title.trim(),
  description: draft.description.trim() || null,
  priority: draft.priority,
  workType: draft.workType || 'TASK',
  storyPoints: Number(draft.storyPoints) || 0,
  estimatedHours: draft.estimatedHours.trim() === '' ? null : Number(draft.estimatedHours),
  dueDate: draft.dueDate || null,
  labels: draft.labels.split(',').map((l) => l.trim()).filter(Boolean),
});

export const draftToEdit = (draft: TaskDraft): TaskInput => ({
  ...draftToInput(draft),
  clearDescription: draft.description.trim() === '',
  clearDueDate: draft.dueDate === '',
  clearEstimatedHours: draft.estimatedHours.trim() === '',
  clearLabels: draft.labels.trim() === '',
});

export const formatDue = (iso: string): string => {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export const TaskEditDialog: React.FC<{
  card: Card; members: Member[]; workTypes: WorkTypeItem[]; saving: boolean;
  onCancel: () => void; onSubmit: (draft: TaskDraft) => Promise<void>;
}> = ({ card, members, workTypes, saving, onCancel, onSubmit }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = `edit-dialog-${card.id}-title`;
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);

  return (
    <dialog ref={ref} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
      onClick={(e) => { if (e.target === ref.current) onCancel(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-slate-200 bg-white p-0 shadow-lg backdrop:bg-slate-900/40"
    >
      <div className={SURFACE.pad}>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h3 id={titleId} className={`${TYPE.title} text-slate-900`}>Edit task</h3>
            <p className={`${TYPE.meta} text-slate-500 truncate`}>
              <span className={`${TYPE.code} text-slate-400`}>{card.taskKey}</span> · {card.title}
            </p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close without saving"
            className="shrink-0 p-1 rounded cursor-pointer text-slate-400 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500">
            <FiX size={16} aria-hidden="true" />
          </button>
        </div>
        <TaskForm idPrefix={`edit-${card.id}`} initial={draftFromCard(card)} members={members} workTypes={workTypes}
          showStatus saving={saving} submitLabel="Save" onCancel={onCancel} onSubmit={onSubmit} />
      </div>
    </dialog>
  );
};

export const TaskDetailDialog: React.FC<{
  card: Card; members: Member[]; siblings: Card[]; onClose: () => void; onRefresh: () => void;
}> = ({ card, members, siblings, onClose, onRefresh }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = `detail-dialog-${card.id}-title`;
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);

  const metaCard = (label: string, value: string) => (
    <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/60">
      <p className={`${TYPE.eyebrow} text-slate-400`}>{label}</p>
      <p className="font-medium text-slate-800 mt-1">{value}</p>
    </div>
  );

  return (
    <dialog ref={ref} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[88vh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/40 overflow-hidden flex flex-col"
    >
      <div className={`${SURFACE.padTight} border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/80`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`${TYPE.code} text-slate-500 font-bold px-1.5 py-0.5 rounded bg-slate-200/70`}>{card.taskKey}</span>
            <span className={`${TYPE.meta} font-semibold px-2 py-0.5 rounded-full ${STATUS.done.soft} ${STATUS.done.text}`}>{STATUS_LABEL[card.status]}</span>
          </div>
          <h3 id={titleId} className={`${TYPE.title} text-slate-900 text-lg leading-snug`}>{card.title}</h3>
        </div>
        <button type="button" onClick={onClose} aria-label="Close task details"
          className="shrink-0 p-1.5 rounded-lg cursor-pointer text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500">
          <FiX size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="p-4 sm:p-5 overflow-y-auto max-h-[calc(88vh-4.5rem)]">
        {card.id <= -1_000_000_000 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {metaCard('Item type', 'Sub-task')}
              {metaCard('Assigned to', card.assigneeName ?? 'Unassigned')}
              {metaCard('Priority', PRIORITY_LABEL[card.priority])}
              {metaCard('Status', STATUS_LABEL[card.status])}
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3.5">
              <p className={`${TYPE.eyebrow} text-slate-400 mb-1.5`}>Parent task</p>
              <p className="text-sm text-slate-700 leading-relaxed">{card.description || 'Sub-task on the active sprint board.'}</p>
            </div>
          </div>
        ) : card.id < 0 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {metaCard('Reported by (QA)', card.reporterName ?? 'QA Engineer')}
              {metaCard('Assigned to', card.assigneeName ?? 'Unassigned')}
              {metaCard('Priority', PRIORITY_LABEL[card.priority])}
              {metaCard('Status', STATUS_LABEL[card.status])}
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3.5">
              <p className={`${TYPE.eyebrow} text-slate-400 mb-1.5`}>Steps to reproduce / Details</p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{card.description || 'No additional reproduction steps provided.'}</p>
            </div>
          </div>
        ) : (
          <ScrumTaskDetail card={card} members={members} siblings={siblings} onSubtaskChange={onRefresh} />
        )}
      </div>
    </dialog>
  );
};

export const TaskForm: React.FC<{
  idPrefix: string; initial: TaskDraft; members: Member[]; workTypes: WorkTypeItem[];
  saving: boolean; submitLabel: string; showStatus?: boolean;
  onCancel: () => void; onSubmit: (draft: TaskDraft) => Promise<void>;
}> = ({ idPrefix, initial, members, workTypes, saving, submitLabel, showStatus, onCancel, onSubmit }) => {
  const [draft, setDraft] = useState<TaskDraft>(initial);
  const [invalid, setInvalid] = useState('');
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const set = <K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) => setDraft((c) => ({ ...c, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) { setInvalid('A title is required.'); return; }
    setInvalid('');
    void onSubmit(draft);
  };

  const labelClass = `${TYPE.eyebrow} text-slate-400 block mb-1`;
  const filteredMembers = members.filter((m) => {
    const q = assigneeSearch.trim().toLowerCase();
    return !q || m.name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q) || m.department?.toLowerCase().includes(q) || m.role?.toLowerCase().includes(q);
  });

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <div>
        <label className={labelClass} htmlFor={`${idPrefix}-title`}>Title</label>
        <input id={`${idPrefix}-title`} value={draft.title} onChange={(e) => set('title', e.target.value)}
          aria-invalid={invalid !== ''} aria-describedby={invalid ? `${idPrefix}-title-error` : undefined}
          placeholder="What needs doing?" className={`${TYPE.body} ${FIELD.input}`} />
        {invalid && <p id={`${idPrefix}-title-error`} role="alert" className={`${TYPE.meta} text-rose-600 mt-1`}>{invalid}</p>}
      </div>
      <div>
        <label className={labelClass} htmlFor={`${idPrefix}-description`}>Description</label>
        <textarea id={`${idPrefix}-description`} value={draft.description} onChange={(e) => set('description', e.target.value)}
          rows={2} placeholder="Context, acceptance criteria" className={`${TYPE.body} ${FIELD.input} resize-y`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-worktype`}>Work type</label>
          <select id={`${idPrefix}-worktype`} value={draft.workType} onChange={(e) => set('workType', e.target.value)} className={`${TYPE.body} ${FIELD.select} w-full py-2`}>
            {workTypes.filter((w) => w.enabled).map((wt) => <option key={wt.id} value={wt.id}>{wt.label}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-priority`}>Priority</label>
          <select id={`${idPrefix}-priority`} value={draft.priority} onChange={(e) => set('priority', e.target.value as Priority)} className={`${TYPE.body} ${FIELD.select} w-full py-2`}>
            {PRIORITIES.map((opt) => <option key={opt} value={opt}>{PRIORITY_LABEL[opt]}</option>)}
          </select>
        </div>
        {showStatus && (
          <div>
            <label className={labelClass} htmlFor={`${idPrefix}-status`}>Column</label>
            <select id={`${idPrefix}-status`} value={draft.status} onChange={(e) => set('status', e.target.value as TaskStatus)} className={`${TYPE.body} ${FIELD.select} w-full py-2`}>
              {TASK_STATUSES.filter((s) => s !== 'BLOCKED').map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-points`}>Story points</label>
          <input id={`${idPrefix}-points`} type="number" min={0} step={1} value={draft.storyPoints} onChange={(e) => set('storyPoints', e.target.value)} className={`${TYPE.body} ${FIELD.input}`} />
        </div>
        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-hours`}>Estimated hours</label>
          <input id={`${idPrefix}-hours`} type="number" min={0} step={0.5} value={draft.estimatedHours} onChange={(e) => set('estimatedHours', e.target.value)} placeholder="Optional" className={`${TYPE.body} ${FIELD.input}`} />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className={labelClass} htmlFor={`${idPrefix}-assignee`}>Assignee</label>
            <input type="text" placeholder="Search employee..." value={assigneeSearch} onChange={(e) => setAssigneeSearch(e.target.value)}
              className="text-[11px] px-2 py-0.5 border border-slate-200 rounded-md bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 w-32" />
          </div>
          <select id={`${idPrefix}-assignee`} value={draft.assigneeId} onChange={(e) => set('assigneeId', e.target.value)} className={`${TYPE.body} ${FIELD.select} w-full py-2`}>
            <option value="">Unassigned</option>
            {filteredMembers.map((m) => (
              <option key={m.id} value={m.id}>{m.name ?? m.email} • {m.department || 'General'} ({m.role || 'Member'}) — {m.email}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor={`${idPrefix}-due`}>Due date (Optional)</label>
          <input id={`${idPrefix}-due`} type="date" value={draft.dueDate} onChange={(e) => set('dueDate', e.target.value)} className={`${TYPE.body} ${FIELD.input}`} />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor={`${idPrefix}-labels`}>Labels</label>
        <input id={`${idPrefix}-labels`} value={draft.labels} onChange={(e) => set('labels', e.target.value)} placeholder="api, urgent" aria-describedby={`${idPrefix}-labels-hint`} className={`${TYPE.body} ${FIELD.input}`} />
        <p id={`${idPrefix}-labels-hint`} className={`${TYPE.meta} text-slate-400 mt-1`}>Separate labels with commas.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button type="submit" disabled={saving} className={`${TYPE.meta} ${FIELD.button} ${FIELD.primary}`}>{saving ? 'Saving…' : submitLabel}</button>
        <button type="button" onClick={onCancel} disabled={saving} className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}>Cancel</button>
      </div>
    </form>
  );
};

export const ColumnSettingsDialog: React.FC<{
  column: BoardColumn & { id: string; custom?: boolean };
  currentLabel: string; wipBusy: boolean; onCancel: () => void;
  onSave: (newLabel: string, wipLimit: number | null) => Promise<void>; onResetLabel: () => void;
}> = ({ column, currentLabel, wipBusy, onCancel, onSave, onResetLabel }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [label, setLabel] = useState(currentLabel);
  const [limitStr, setLimitStr] = useState(column.wipLimit === null ? '' : String(column.wipLimit));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    const trimmed = limitStr.trim();
    const limit = trimmed === '' ? null : Number(trimmed);
    if (limit !== null && (!Number.isInteger(limit) || limit < 0)) { setError('WIP limit must be a non-negative whole number or blank.'); return; }
    setSaving(true);
    try { await onSave(label.trim(), limit); onCancel(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save column settings'); }
    finally { setSaving(false); }
  };

  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onCancel(); }} onClick={(e) => { if (e.target === ref.current) onCancel(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/40"
    >
      <div className={SURFACE.pad}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className={`${TYPE.title} text-slate-900`}>Column & Status Settings</h3>
            <p className={`${TYPE.meta} text-slate-500`}>
              Customize status name and WIP limit for <span className="font-semibold text-slate-700">{column.custom ? column.label : STATUS_LABEL[column.status]}</span>
            </p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close settings" className="p-1 rounded cursor-pointer text-slate-400 hover:text-slate-600"><FiX size={16} /></button>
        </div>
        {error && <p className={`${TYPE.meta} ${STATUS.blocked.text} mb-3 font-medium`} role="alert">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`${TYPE.eyebrow} text-slate-600 block mb-1`} htmlFor="col-custom-label">Status / Column Display Name</label>
            <input id="col-custom-label" type="text" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={STATUS_LABEL[column.status]} className={`${TYPE.body} ${FIELD.input}`} />
            <p className={`${TYPE.meta} text-slate-400 mt-1`}>Original default: <span className="font-medium text-slate-500">{STATUS_LABEL[column.status]}</span></p>
          </div>
          <div>
            <label className={`${TYPE.eyebrow} text-slate-600 block mb-1`} htmlFor="col-wip-limit">WIP Limit (Max Cards)</label>
            <input id="col-wip-limit" type="number" min="0" step="1" value={limitStr} onChange={(e) => setLimitStr(e.target.value)} placeholder="Leave blank for no limit" className={`${TYPE.body} ${FIELD.input}`} />
            <p className={`${TYPE.meta} text-slate-400 mt-1`}>Highlights column in red if total cards in column exceed this limit.</p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button type="button" onClick={() => { onResetLabel(); setLabel(STATUS_LABEL[column.status]); }} className={`${TYPE.meta} text-slate-500 hover:text-slate-800 underline cursor-pointer`}>Reset name to default</button>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onCancel} className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}>Cancel</button>
              <button type="submit" disabled={saving || wipBusy} className={`${TYPE.meta} ${FIELD.button} ${FIELD.primary}`}>{saving ? 'Saving…' : 'Save settings'}</button>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
};
