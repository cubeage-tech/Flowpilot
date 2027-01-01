import React from 'react';
import { FiMove } from 'react-icons/fi';

export interface SprintCard {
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

const COLUMNS_LIST = ['To Do', 'In Progress', 'Code Review', 'Testing', 'Done'] as const;

interface SprintBoardCardProps {
  card: SprintCard;
  columnTitle: string;
  isDragging: boolean;
  isSaving: boolean;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, card: SprintCard) => void;
  onDragEnd: () => void;
  onMove: (taskId: number, status: string) => void;
}

export const SprintBoardCard: React.FC<SprintBoardCardProps> = ({
  card, columnTitle, isDragging, isSaving, onDragStart, onDragEnd, onMove,
}) => {
  const isMine = card.isMyTask === true;
  const isDone = card.completed === true || columnTitle === 'Done';

  return (
    <div
      draggable={isMine}
      onDragStart={(e) => onDragStart(e, card)}
      onDragEnd={onDragEnd}
      className={`group relative rounded-xl bg-white p-3.5 transition-all duration-200 ${
        isMine
          ? `cursor-grab border-2 shadow-sm hover:-translate-y-[1px] hover:shadow-md active:cursor-grabbing ${isDone ? 'border-emerald-400 ring-2 ring-emerald-400/10' : 'border-teal-500 ring-2 ring-teal-500/15'}`
          : 'cursor-default border border-slate-200/80 bg-slate-50/30 opacity-80'
      } ${isDragging ? 'scale-95 opacity-40' : ''} ${isSaving ? 'animate-pulse border-teal-400' : ''}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5">
          {isMine && <span title="Drag to change status" className="cursor-grab text-teal-400 transition-colors group-hover:text-teal-600"><FiMove className="h-3 w-3" /></span>}
          <span className="font-mono text-[11px] font-semibold text-slate-500">{card.id}</span>
        </div>
        {isMine ? (
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${isDone ? 'border-emerald-300 bg-emerald-100 text-emerald-700' : 'border-teal-300 bg-teal-100 text-teal-700'}`}>
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-500" /> MY TASK
          </span>
        ) : (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-400">{card.priority || 'Teammate'}</span>
        )}
      </div>

      <h4 className={`text-xs leading-snug ${isMine ? 'font-bold text-slate-900' : 'font-medium text-slate-600'}`}>{card.title}</h4>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
        <div className="flex items-center gap-1.5 text-slate-500" title={card.assigneeName || 'Unassigned'}>
          <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${isMine ? 'bg-teal-500 text-white shadow-sm' : 'bg-slate-200 text-slate-600'}`}>{card.member || '??'}</span>
          <span className="max-w-[75px] truncate text-[10px]">{isMine ? 'You' : card.assigneeName || card.member}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {isMine && (
            <select
              value={columnTitle}
              onChange={(e) => onMove(card.databaseId, e.target.value)}
              title="Change status"
              className="cursor-pointer rounded border border-teal-200 bg-teal-50/50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 focus:border-teal-500 focus:outline-none"
            >
              {COLUMNS_LIST.map((t) => <option key={t} value={t}>{t === columnTitle ? `• ${t}` : `→ ${t}`}</option>)}
            </select>
          )}
          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${isMine ? 'border border-teal-200 bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500'}`}>{card.points ?? 0} SP</span>
        </div>
      </div>
    </div>
  );
};
