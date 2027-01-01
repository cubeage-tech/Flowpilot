import React, { useEffect, useRef, useState } from 'react';
import { FiAlertTriangle, FiCalendar, FiCheckSquare, FiChevronDown, FiClock, FiCopy, FiEdit2, FiTrash2 } from 'react-icons/fi';
import { Check, Settings2 } from 'lucide-react';
import { TYPE, SURFACE, STATUS, PRIORITY_STYLE, labelChip, FIELD } from './scrumUI';
import { WorkTypeBadge, WorkTypeIcon } from './ScrumWorkTypes';
import { WORK_TYPE_CARD_ACCENT, resolveWorkType, type BoardColumnConfig, type WorkTypeItem } from './scrumBoardHelpers';
import { TASK_STATUSES, STATUS_LABEL, PRIORITY_LABEL, type Card, type Member, type TaskInput } from './scrumApi';
import { formatDue } from './ScrumBoardDialogs';

const IconButton: React.FC<{ label: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }> = ({ label, icon, onClick, disabled, danger }) => (
  <button type="button" onClick={onClick} disabled={disabled} aria-label={label}
    className={`p-1.5 rounded-lg cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 ${
      danger ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 focus-visible:outline-rose-500' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 focus-visible:outline-emerald-500'
    }`}>
    {icon}
  </button>
);

export const BoardCard: React.FC<{
  card: Card; workTypes: WorkTypeItem[]; members: Member[]; siblings: Card[];
  boardColumns?: BoardColumnConfig[]; currentColumnId?: string;
  busy: boolean; editing: boolean; dragEnabled: boolean; dragging: boolean;
  onDragStart: (e: React.DragEvent<HTMLLIElement>) => void; onDragEnd: () => void;
  onMove: (card: Card, target: string) => Promise<void>;
  onClone: (card: Card) => Promise<void>; onDelete: (card: Card) => Promise<void>;
  onEditOpen: () => void; onDetailOpen: () => void;
  onQuickUpdate: (card: Card, patch: TaskInput, message: string) => Promise<void>;
  onOpenManageWorkTypes: () => void; onRefresh?: () => void;
}> = ({
  card, workTypes, members, boardColumns, currentColumnId, busy, editing, dragEnabled, dragging,
  onDragStart, onDragEnd, onMove, onClone, onDelete, onEditOpen, onDetailOpen, onQuickUpdate, onOpenManageWorkTypes,
}) => {
  const priorityStyle = PRIORITY_STYLE[card.priority];
  const [openMenu, setOpenMenu] = useState<'type' | 'date' | 'assignee' | null>(null);
  const cardRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onOut = (e: MouseEvent) => { if (cardRef.current && !cardRef.current.contains(e.target as Node)) setOpenMenu(null); };
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenMenu(null); };
    document.addEventListener('mousedown', onOut);
    document.addEventListener('keydown', onEsc);
    return () => { document.removeEventListener('mousedown', onOut); document.removeEventListener('keydown', onEsc); };
  }, [openMenu]);

  const isBlocked = card.status === 'BLOCKED';
  const enabledTypes = workTypes.filter((w) => w.enabled);
  const currentWorkType = resolveWorkType(card.workType, workTypes);
  const typeAccent = WORK_TYPE_CARD_ACCENT[currentWorkType.color] ?? WORK_TYPE_CARD_ACCENT.blue;
  const canInlineEdit = card.id > 0;

  return (
    <li ref={cardRef} draggable={dragEnabled && !editing && !busy && openMenu === null} onDragStart={onDragStart} onDragEnd={onDragEnd}
      className={`group relative overflow-visible ${SURFACE.card} p-3 h-[154px] flex flex-col justify-between transition-shadow hover:shadow-sm ${
        openMenu !== null ? 'z-30 ring-2 ring-blue-500/30' : ''
      } ${isBlocked ? 'border-rose-500/35' : typeAccent.border} ${dragging ? 'opacity-50' : ''} ${busy ? 'opacity-60' : ''} ${
        dragEnabled && !editing && !busy && openMenu === null ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      <span className={`absolute inset-y-0 left-0 w-[3.5px] rounded-l-2xl ${isBlocked ? STATUS.blocked.rail : typeAccent.rail}`} aria-hidden="true" />

      <div className="flex items-center gap-1 min-w-0">
        {canInlineEdit ? (
          <div className="relative">
            <button type="button" disabled={busy} onClick={() => setOpenMenu((m) => (m === 'type' ? null : 'type'))}
              aria-haspopup="listbox" aria-expanded={openMenu === 'type'} title={`Work type: ${currentWorkType.label}`}
              className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 border cursor-pointer transition-colors ${
                openMenu === 'type' ? 'border-blue-500 bg-blue-50' : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
              }`}>
              <WorkTypeIcon icon={currentWorkType.icon} color={currentWorkType.color} size={13} />
              <FiChevronDown size={10} className="text-slate-400" aria-hidden="true" />
            </button>
            {openMenu === 'type' && (
              <div role="listbox" aria-label={`Change work type for ${card.taskKey}`} className="absolute left-0 top-full mt-1 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                {enabledTypes.map((item) => {
                  const active = item.id.toUpperCase() === currentWorkType.id.toUpperCase();
                  return (
                    <button key={item.id} type="button" role="option" aria-selected={active}
                      onClick={() => { setOpenMenu(null); if (!active) void onQuickUpdate(card, { workType: item.id }, `${card.taskKey} type set to ${item.label}`); }}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${active ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700 hover:bg-slate-50'}`}>
                      <WorkTypeIcon icon={item.icon} color={item.color} size={14} /><span className="truncate">{item.label}</span>
                      {active && <Check size={12} className="ml-auto text-blue-600" aria-hidden="true" />}
                    </button>
                  );
                })}
                <div className="my-1 border-t border-slate-200" />
                <button type="button" onClick={() => { setOpenMenu(null); onOpenManageWorkTypes(); }} className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <Settings2 size={13} className="text-slate-400" aria-hidden="true" /><span>Manage work types</span>
                </button>
              </div>
            )}
          </div>
        ) : <WorkTypeBadge workType={card.workType} workTypes={workTypes} />}

        <span title={`Priority: ${PRIORITY_LABEL[card.priority]}`} className={`${TYPE.meta} font-bold leading-none shrink-0 ${priorityStyle.text}`}>
          <span aria-hidden="true">{priorityStyle.mark}</span>
          <span className="sr-only">Priority {PRIORITY_LABEL[card.priority]}</span>
        </span>
        <span className={`${TYPE.code} text-slate-400 truncate min-w-0`}>{card.taskKey}</span>
        {card.userStoryId && <span className="text-[10px] font-semibold px-1 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0">{card.userStoryId}</span>}

        <span className="ml-auto flex items-center gap-1 shrink-0 transition-opacity group-hover:opacity-0 group-focus-within:opacity-0">
          {card.subtaskCount !== undefined && card.subtaskCount > 0 && (
            <button type="button" onClick={onDetailOpen}
              className={`text-[10px] inline-flex items-center gap-0.5 font-semibold rounded px-1 py-0.5 cursor-pointer ${
                card.completedSubtaskCount === card.subtaskCount ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
              }`}
              title={`${card.completedSubtaskCount ?? 0} of ${card.subtaskCount} sub-tasks completed — click to view`}>
              <FiCheckSquare size={9} aria-hidden="true" />{card.completedSubtaskCount ?? 0}/{card.subtaskCount}
            </button>
          )}
          {card.dueDate && (
            <span className={`text-[10px] whitespace-nowrap ${card.overdue ? `${STATUS.blocked.text} font-medium` : 'text-slate-400'}`}>
              {card.overdue && <FiAlertTriangle size={9} aria-hidden="true" className="inline mr-0.5 -mt-px" />}
              {formatDue(card.dueDate)}<span className="sr-only">{card.overdue ? ' — overdue' : ' — due date'}</span>
            </span>
          )}
          <span className="text-[10px] text-slate-500 tabular-nums font-medium">
            {card.storyPoints}<span className="sr-only"> story points</span><span aria-hidden="true">p</span>
          </span>
        </span>
      </div>

      <div className="min-w-0 flex-1 flex flex-col justify-center py-1">
        <p onClick={onDetailOpen} title={card.title} className={`${TYPE.body} font-medium text-slate-900 leading-snug line-clamp-2 break-words cursor-pointer hover:text-emerald-700 transition-colors`}>{card.title}</p>
        {card.labels.length > 0 && (
          <ul className="flex items-center gap-1 mt-1.5 overflow-hidden">
            {card.labels.slice(0, 2).map((chip) => <li key={chip} className={`text-[10px] ${labelChip(chip)} leading-none py-0.5 truncate max-w-[90px]`}>{chip}</li>)}
            {card.labels.length > 2 && <li className="text-[10px] text-slate-400 font-medium shrink-0">+{card.labels.length - 2}</li>}
          </ul>
        )}
        {card.blockedReason && (
          <p title={card.blockedReason} className={`text-[11px] ${STATUS.blocked.text} flex items-center gap-1 mt-1 truncate`}>
            <FiAlertTriangle size={10} aria-hidden="true" className="shrink-0" /><span className="truncate">{card.blockedReason}</span>
          </p>
        )}
      </div>

      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 mt-auto">
        {canInlineEdit ? (
          <div className="relative flex items-center shrink-0">
            <button type="button" disabled={busy} onClick={() => setOpenMenu((m) => (m === 'assignee' ? null : 'assignee'))} aria-expanded={openMenu === 'assignee'}
              title={card.assigneeName ? `${card.assigneeName}${card.assigneeDepartment ? ` • ${card.assigneeDepartment}` : ''} — click to reassign` : 'Unassigned — click to assign'}
              className="flex items-center rounded-full hover:ring-2 hover:ring-blue-400/50 cursor-pointer transition-all">
              <span className={`w-6 h-6 rounded-full shrink-0 grid place-items-center ${TYPE.code} font-semibold ${card.assigneeId === null ? 'bg-slate-50 text-slate-400 border border-dashed border-slate-300' : 'bg-slate-100 text-slate-600'}`}>
                <span aria-hidden="true">{card.assigneeId === null ? '?' : card.assigneeInitials}</span>
                <span className="sr-only">{card.assigneeName ?? 'Unassigned'}</span>
              </span>
            </button>
            {openMenu === 'assignee' && (
              <div className="absolute left-0 bottom-full mb-1.5 z-40 w-56 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                <button type="button" onClick={() => { setOpenMenu(null); if (card.assigneeId !== null) void onQuickUpdate(card, { unassign: true, assigneeId: null }, `${card.taskKey} unassigned`); }}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${card.assigneeId === null ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'}`}>
                  <span className="w-5 h-5 rounded-full border border-dashed border-slate-300 grid place-items-center text-[10px] text-slate-400">?</span><span>Unassigned</span>
                </button>
                {members.map((m) => {
                  const active = m.id === card.assigneeId;
                  return (
                    <button key={m.id} type="button" onClick={() => { setOpenMenu(null); if (!active) void onQuickUpdate(card, { assigneeId: m.id }, `${card.taskKey} assigned to ${m.name ?? m.email}`); }}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${active ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700 hover:bg-slate-50'}`}>
                      <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-semibold grid place-items-center text-[10px] shrink-0">{m.initials || m.name?.slice(0, 1) || '?'}</span>
                      <span className="truncate">{m.name ?? m.email}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0">
            <span title={card.assigneeName ? `${card.assigneeName} • ${card.assigneeDepartment || 'General'} (${card.assigneeRole || 'Member'})${card.assigneeEmail ? ` — ${card.assigneeEmail}` : ''}` : 'Unassigned'}
              className={`w-6 h-6 rounded-full shrink-0 grid place-items-center ${TYPE.code} font-semibold ${card.assigneeId === null ? 'bg-slate-50 text-slate-300 border border-dashed border-slate-300' : 'bg-slate-100 text-slate-600'}`}>
              <span aria-hidden="true">{card.assigneeId === null ? '?' : card.assigneeInitials}</span>
              <span className="sr-only">{card.assigneeName ?? 'Unassigned'}</span>
            </span>
            {card.assigneeName && (
              <div className="flex flex-col min-w-0 max-w-[90px] leading-tight" title={`${card.assigneeName} (${card.assigneeDepartment || ''})`}>
                <span className="truncate text-[10px] font-bold text-slate-700">{card.assigneeName}</span>
                {card.assigneeDepartment && <span className="truncate text-[8px] font-semibold text-teal-600">{card.assigneeDepartment}</span>}
              </div>
            )}
          </div>
        )}

        {canInlineEdit && (
          <div className="relative">
            <button type="button" disabled={busy} onClick={() => setOpenMenu((m) => (m === 'date' ? null : 'date'))} aria-expanded={openMenu === 'date'}
              title={card.dueDate ? `Due date: ${card.dueDate} — click to change` : 'Set due date'}
              className={`p-1 rounded-md cursor-pointer transition-colors ${card.dueDate || openMenu === 'date' ? 'text-blue-600 bg-blue-50/70 hover:bg-blue-100/70' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'}`}>
              <FiCalendar size={12} aria-hidden="true" />
            </button>
            {openMenu === 'date' && (
              <div className="absolute left-0 bottom-full mb-1.5 z-40 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl w-52 space-y-2">
                <label className={`${TYPE.eyebrow} text-slate-400 block`} htmlFor={`card-due-${card.id}`}>Due date</label>
                <input id={`card-due-${card.id}`} type="date" value={card.dueDate ?? ''}
                  onChange={(e) => {
                    const nextDate = e.target.value; setOpenMenu(null);
                    if (nextDate) void onQuickUpdate(card, { dueDate: nextDate }, `${card.taskKey} due ${nextDate}`);
                    else if (card.dueDate) void onQuickUpdate(card, { clearDueDate: true }, `${card.taskKey} due date cleared`);
                  }}
                  className={`${TYPE.meta} ${FIELD.input} py-1.5`} />
                {card.dueDate && (
                  <button type="button" onClick={() => { setOpenMenu(null); void onQuickUpdate(card, { clearDueDate: true }, `${card.taskKey} due date cleared`); }}
                    className="text-xs text-rose-600 hover:underline cursor-pointer">Clear due date</button>
                )}
              </div>
            )}
          </div>
        )}

        {(card.daysInColumn > 0 || card.stuck) && (
          <span className={`${TYPE.meta} inline-flex items-center gap-1 tabular-nums shrink-0 whitespace-nowrap ${card.stuck ? `${STATUS.blocked.text} font-medium` : 'text-slate-400'}`}>
            <FiClock size={11} aria-hidden="true" />{card.daysInColumn}d<span className="sr-only"> in this column</span>
          </span>
        )}

        <label className="sr-only" htmlFor={`move-${card.id}`}>Move {card.taskKey} to another column</label>
        <select id={`move-${card.id}`} value={currentColumnId ?? card.status} onChange={(e) => void onMove(card, e.target.value)}
          className={`${TYPE.meta} ml-auto shrink-0 cursor-pointer rounded-md border border-transparent bg-transparent py-1 pl-1 pr-0.5 text-slate-500 hover:border-slate-200 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-500 max-w-[95px] truncate`}>
          {boardColumns && boardColumns.length > 0
            ? boardColumns.map((col) => <option key={col.id} value={col.id}>{col.label}</option>)
            : TASK_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </div>

      <span className="absolute top-2 right-2 flex items-center gap-0.5 rounded-md bg-white/95 pl-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <IconButton label={`Show details for ${card.taskKey}`} disabled={busy} onClick={onDetailOpen} icon={<FiChevronDown size={13} aria-hidden="true" />} />
        {card.id > 0 && (
          <>
            <IconButton label={`Edit ${card.taskKey}`} disabled={busy} onClick={onEditOpen} icon={<FiEdit2 size={13} aria-hidden="true" />} />
            <IconButton label={`Clone ${card.taskKey}`} disabled={busy} onClick={() => void onClone(card)} icon={<FiCopy size={13} aria-hidden="true" />} />
            <IconButton label={`Delete ${card.taskKey}`} disabled={busy} danger onClick={() => void onDelete(card)} icon={<FiTrash2 size={13} aria-hidden="true" />} />
          </>
        )}
      </span>
    </li>
  );
};
