import React, { useCallback, useEffect, useState } from 'react';
import { FiCheckSquare, FiDownload, FiLink2, FiPaperclip, FiPlus, FiTrash2, FiUpload } from 'react-icons/fi';
import { TYPE, STATUS, FIELD } from './scrumUI';
import { ScrumTaskComments } from './ScrumTaskComments';
import {
  addDependency, createSubtask, deleteAttachment, deleteSubtask, downloadAttachment,
  fetchAttachments, fetchDependencies, fetchSubtasks, removeDependency, toggleSubtask,
  updateSubtask, uploadAttachment, BOARD_COLUMNS, STATUS_LABEL,
  type Attachment, type Card, type Dependencies, type Member, type Subtask, type TaskStatus
} from './scrumApi';

const fmtBytes = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;

interface Props {
  card: Card;
  members: Member[];
  siblings: Card[];
  onSubtaskChange?: () => void;
}

const DEL_BTN = 'text-slate-300 hover:text-rose-600 cursor-pointer shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500';
const SEC_HEAD = 'flex items-center gap-1.5 mb-2';

export const ScrumTaskDetail: React.FC<Props> = ({ card, members, siblings, onSubtaskChange }) => {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [dependencies, setDependencies] = useState<Dependencies | null>(null);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newAssigneeId, setNewAssigneeId] = useState('');
  const [newStatus, setNewStatus] = useState<TaskStatus>('TODO');
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dependsOn, setDependsOn] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [files, links, subs] = await Promise.all([fetchAttachments(card.id), fetchDependencies(card.id), fetchSubtasks(card.id)]);
      setAttachments(files); setDependencies(links); setSubtasks(subs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load task detail');
    }
  }, [card.id]);

  useEffect(() => { void load(); }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await action(); await load(); onSubtaskChange?.(); }
    catch (err) { setError(err instanceof Error ? err.message : 'That did not work'); }
    finally { setBusy(false); }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    void run(() => uploadAttachment(card.id, file));
  };

  const linkable = siblings.filter((o) => o.id !== card.id && !(dependencies?.blockedBy ?? []).some((l) => l.taskId === o.id));
  const doneCount = subtasks.filter((st) => st.completed).length;
  const subPct = subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0;
  const filteredMembers = members.filter((m) => {
    const q = assigneeSearch.trim().toLowerCase();
    return !q || m.name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q);
  });

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 space-y-4">
      {error && <p className={`${TYPE.meta} ${STATUS.blocked.text} font-medium`} role="alert">{error}</p>}

      <section>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <FiCheckSquare size={12} className="text-slate-400" aria-hidden="true" />
            <h5 className={`${TYPE.eyebrow} text-slate-400`}>
              Sub-tasks{subtasks.length > 0 && <span className="normal-case text-slate-500 font-normal"> · {doneCount} of {subtasks.length} done</span>}
            </h5>
          </div>
          {subtasks.length > 0 && <span className={`${TYPE.meta} font-semibold text-slate-500`}>{subPct}%</span>}
        </div>
        {subtasks.length > 0 && (
          <div className="w-full bg-slate-100 rounded-full h-1.5 mb-2.5 overflow-hidden">
            <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-300" style={{ width: `${(doneCount / subtasks.length) * 100}%` }} />
          </div>
        )}
        {subtasks.length === 0 ? (
          <p className={`${TYPE.meta} text-slate-400 mb-2`}>No sub-tasks added yet.</p>
        ) : (
          <ul className="space-y-1.5 mb-2.5">
            {subtasks.map((st) => (
              <li key={st.id} className="flex items-center gap-2 py-1 px-2 rounded-lg hover:bg-slate-50 border border-slate-100/60 transition-colors">
                <input type="checkbox" checked={st.completed} disabled={busy} onChange={() => void run(() => toggleSubtask(st.id))} className="rounded text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5 cursor-pointer accent-emerald-600 shrink-0" />
                <span className={`${TYPE.meta} flex-1 text-slate-800 ${st.completed ? 'line-through text-slate-400' : ''}`}>{st.title}</span>
                <label className="sr-only" htmlFor={`subtask-status-${st.id}`}>Status for {st.title}</label>
                <select
                  id={`subtask-status-${st.id}`} value={st.status ?? (st.completed ? 'DONE' : 'TODO')} disabled={busy}
                  onChange={(e) => void run(() => updateSubtask(st.id, { status: e.target.value as TaskStatus }))}
                  className={`${TYPE.meta} rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-slate-700 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-500 disabled:opacity-50`}
                >
                  {BOARD_COLUMNS.map((c) => <option key={c} value={c}>{STATUS_LABEL[c]}</option>)}
                </select>
                <label className="sr-only" htmlFor={`subtask-assignee-${st.id}`}>Assignee for {st.title}</label>
                <select
                  id={`subtask-assignee-${st.id}`} value={st.assigneeId === null ? '' : String(st.assigneeId)} disabled={busy}
                  title={st.assigneeName ? `Assigned to ${st.assigneeName}` : 'Assign sub-task'}
                  onChange={(e) => {
                    const val = e.target.value;
                    void run(() => updateSubtask(st.id, val === '' ? { unassign: true, assigneeId: null } : { assigneeId: Number(val) }));
                  }}
                  className={`${TYPE.meta} max-w-[9rem] truncate rounded-md border px-1.5 py-0.5 cursor-pointer transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-500 disabled:opacity-50 ${st.assigneeId === null ? 'border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-emerald-400 hover:text-slate-700' : 'border-slate-200 bg-slate-100 text-slate-700 font-medium hover:bg-slate-200/70'}`}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name || m.email}</option>)}
                </select>
                <button type="button" disabled={busy} onClick={() => void run(() => deleteSubtask(st.id))} aria-label={`Delete subtask ${st.title}`} className={DEL_BTN}><FiTrash2 size={11} /></button>
              </li>
            ))}
          </ul>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTitle.trim()) return;
            const title = newTitle.trim();
            const aid = newAssigneeId ? Number(newAssigneeId) : null;
            const st = newStatus;
            setNewTitle(''); setNewAssigneeId(''); setNewStatus('TODO');
            void run(() => createSubtask(card.id, title, aid, st));
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5"
        >
          <input type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Add a sub-task…" className={`${TYPE.meta} ${FIELD.input} flex-1 py-1.5`} />
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <select aria-label="New sub-task status" value={newStatus} onChange={(e) => setNewStatus(e.target.value as TaskStatus)} className={`${TYPE.meta} ${FIELD.select} py-1.5`}>
              {BOARD_COLUMNS.map((c) => <option key={c} value={c}>{STATUS_LABEL[c]}</option>)}
            </select>
            <input type="text" placeholder="Search..." value={assigneeSearch} onChange={(e) => setAssigneeSearch(e.target.value)} className={`${TYPE.meta} text-[11px] px-1.5 py-1 border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 w-20`} />
            <select value={newAssigneeId} onChange={(e) => setNewAssigneeId(e.target.value)} className={`${TYPE.meta} ${FIELD.select} py-1.5 min-w-[7.5rem]`}>
              <option value="">Unassigned</option>
              {filteredMembers.map((m) => <option key={m.id} value={m.id}>{m.name || m.email}</option>)}
            </select>
            <button type="submit" disabled={busy || !newTitle.trim()} className={`${TYPE.meta} ${FIELD.button} ${FIELD.primary} py-1.5 px-3 shrink-0`}>
              <FiPlus size={12} aria-hidden="true" /> Add
            </button>
          </div>
        </form>
      </section>

      <section>
        <div className={SEC_HEAD}>
          <FiLink2 size={12} className="text-slate-400" aria-hidden="true" />
          <h5 className={`${TYPE.eyebrow} text-slate-400`}>
            Dependencies{dependencies && dependencies.unresolvedCount > 0 && <span className={STATUS.blocked.text}> · waiting on {dependencies.unresolvedCount}</span>}
          </h5>
        </div>
        {dependencies && dependencies.blockedBy.length === 0 && dependencies.blocking.length === 0 ? (
          <p className={`${TYPE.meta} text-slate-400 mb-2`}>Not linked to any other task.</p>
        ) : (
          <ul className="space-y-1.5 mb-2">
            {dependencies?.blockedBy.map((l) => {
              const tone = l.done ? STATUS.done : STATUS.blocked;
              return (
                <li key={`b-${l.id}`} className="flex items-center gap-2">
                  <span className={`${TYPE.meta} font-semibold px-1.5 py-0.5 rounded border shrink-0 ${tone.soft} ${tone.text} ${tone.ring}`}>Waits on</span>
                  <span className={`${TYPE.code} text-slate-400 shrink-0`}>{l.taskKey}</span>
                  <span className={`${TYPE.meta} text-slate-700 truncate flex-1`}>{l.title}</span>
                  <span className={`${TYPE.meta} text-slate-400 shrink-0`}>{STATUS_LABEL[l.status]}</span>
                  <button type="button" disabled={busy} onClick={() => void run(() => removeDependency(l.id))} aria-label={`Remove dependency on ${l.taskKey}`} className={DEL_BTN}><FiTrash2 size={11} /></button>
                </li>
              );
            })}
            {dependencies?.blocking.map((l) => (
              <li key={`f-${l.id}`} className="flex items-center gap-2">
                <span className={`${TYPE.meta} font-semibold px-1.5 py-0.5 rounded border shrink-0 ${STATUS.plan.soft} ${STATUS.plan.text} ${STATUS.plan.ring}`}>Blocks</span>
                <span className={`${TYPE.code} text-slate-400 shrink-0`}>{l.taskKey}</span>
                <span className={`${TYPE.meta} text-slate-700 truncate flex-1`}>{l.title}</span>
                <span className={`${TYPE.meta} text-slate-400 shrink-0`}>{STATUS_LABEL[l.status]}</span>
              </li>
            ))}
          </ul>
        )}
        {linkable.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`${TYPE.meta} text-slate-500 shrink-0`}>Waits on</span>
            <label className="sr-only" htmlFor={`dep-task-${card.id}`}>Task to link</label>
            <select id={`dep-task-${card.id}`} value={dependsOn} onChange={(e) => setDependsOn(e.target.value)} className={`${TYPE.meta} ${FIELD.select} flex-1 min-w-[10rem]`}>
              <option value="">Choose a task…</option>
              {linkable.map((o) => <option key={o.id} value={o.id}>{o.taskKey} — {o.title}</option>)}
            </select>
            <button type="button" disabled={busy || !dependsOn} onClick={() => { const t = Number(dependsOn); setDependsOn(''); void run(() => addDependency(card.id, t)); }} className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary}`}>
              <FiPlus size={12} aria-hidden="true" /> Link
            </button>
          </div>
        )}
      </section>

      <section>
        <div className={SEC_HEAD}>
          <FiPaperclip size={12} className="text-slate-400" aria-hidden="true" />
          <h5 className={`${TYPE.eyebrow} text-slate-400`}>Attachments{attachments.length > 0 && ` · ${attachments.length}`}</h5>
        </div>
        {attachments.length === 0 ? (
          <p className={`${TYPE.meta} text-slate-400 mb-2`}>Nothing attached.</p>
        ) : (
          <ul className="space-y-1.5 mb-2">
            {attachments.map((f) => (
              <li key={f.id} className="flex items-center gap-2">
                <span className={`${TYPE.meta} text-slate-700 truncate flex-1`}>{f.fileName}</span>
                <span className={`${TYPE.meta} text-slate-400 shrink-0 tabular-nums`}>{fmtBytes(f.sizeBytes)}</span>
                {f.uploadedByName && <span className={`${TYPE.meta} text-slate-400 shrink-0`} title={f.uploadedByName}>{f.uploadedByInitials}</span>}
                <button type="button" onClick={() => void run(() => downloadAttachment(f))} aria-label={`Download ${f.fileName}`} className="text-slate-400 hover:text-emerald-600 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"><FiDownload size={12} /></button>
                <button type="button" disabled={busy} onClick={() => { if (window.confirm(`Delete ${f.fileName}? This cannot be undone.`)) void run(() => deleteAttachment(f.id)); }} aria-label={`Delete ${f.fileName}`} className={DEL_BTN}><FiTrash2 size={11} /></button>
              </li>
            ))}
          </ul>
        )}
        <label className={`${TYPE.meta} ${FIELD.button} ${FIELD.secondary} inline-flex`} htmlFor={`attach-${card.id}`}>
          <FiUpload size={12} aria-hidden="true" /> Attach a file
        </label>
        <input id={`attach-${card.id}`} type="file" onChange={handleUpload} disabled={busy} className="sr-only" />
      </section>

      <ScrumTaskComments taskId={card.id} taskKey={card.taskKey} members={members} />
    </div>
  );
};
