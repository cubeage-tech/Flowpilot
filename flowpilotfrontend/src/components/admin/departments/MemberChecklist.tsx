import React from 'react';
import { Check, Plus } from 'lucide-react';
import { matchesUserSearch, type BackendUser } from './types';

interface MemberChecklistProps {
  title?: string;
  subtitle?: string;
  searchPlaceholder: string;
  searchValue: string;
  onSearchChange: (val: string) => void;
  users: BackendUser[];
  loading: boolean;
  includeRoleInSearch?: boolean;
  isDisabled?: (user: BackendUser) => boolean;
  isSelected: (user: BackendUser) => boolean;
  onToggle: (user: BackendUser) => void;
  selectedCount: number;
  countLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  busy?: boolean;
  className?: string;
  emptyText?: string;
}

export const MemberChecklist: React.FC<MemberChecklistProps> = ({
  title,
  subtitle,
  searchPlaceholder,
  searchValue,
  onSearchChange,
  users,
  loading,
  includeRoleInSearch = false,
  isDisabled,
  isSelected,
  onToggle,
  selectedCount,
  countLabel,
  onCancel,
  onConfirm,
  confirmLabel = 'Add',
  confirmDisabled = false,
  busy = false,
  className = '',
  emptyText = 'No matching users found.',
}) => {
  const filtered = users.filter((u) => matchesUserSearch(u, searchValue, includeRoleInSearch));

  return (
    <div className={`overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.18)] ${className}`}>
      <div className="border-b border-slate-100 bg-slate-50 p-2.5">
        {title && <p className="text-[12px] font-extrabold text-slate-800">{title}</p>}
        {subtitle && <p className="mt-0.5 mb-2 text-[10px] text-slate-500">{subtitle}</p>}
        <input
          type="text"
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-slate-900"
        />
      </div>

      <div className="max-h-[240px] overflow-y-auto p-1">
        {loading ? (
          <div className="px-3 py-5 text-center text-[12px] text-slate-500">Loading users...</div>
        ) : filtered.length === 0 ? (
          <div className="px-3 py-5 text-center text-[12px] text-slate-500">{emptyText}</div>
        ) : (
          filtered.map((user) => {
            const disabled = isDisabled?.(user) ?? false;
            const selected = disabled || isSelected(user);
            return (
              <button
                key={user.employeeId}
                type="button"
                disabled={disabled}
                onClick={() => onToggle(user)}
                className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition ${
                  disabled ? 'cursor-not-allowed bg-slate-50 opacity-70' : selected ? 'bg-slate-50 hover:bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <div className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${selected ? 'border-slate-900 bg-slate-900' : 'border-slate-300 bg-white'}`}>
                  {selected && <Check size={11} className="text-white" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-bold text-slate-800">{user.name}</div>
                  <div className="truncate text-[10px] text-slate-500">
                    EMP-{String(user.employeeId).padStart(3, '0')} • {user.email}
                  </div>
                </div>
                <span className={`shrink-0 text-[9px] ${disabled ? 'font-bold text-emerald-600' : 'font-semibold text-slate-400'}`}>
                  {disabled ? 'Already member' : includeRoleInSearch ? user.role : 'Available'}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-500">
        {countLabel}: <span className="font-extrabold text-slate-800">{selectedCount}</span>
      </div>

      <div className="flex gap-2 border-t border-slate-100 bg-white p-2">
        <button type="button" disabled={busy} onClick={onCancel} className="flex h-9 flex-1 items-center justify-center rounded-md border border-slate-300 bg-white text-[12px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          Cancel
        </button>
        <button type="button" disabled={busy || confirmDisabled} onClick={onConfirm} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-slate-900 text-[12px] font-bold text-white hover:bg-slate-800 disabled:opacity-50">
          <Plus size={13} />
          {confirmLabel}
        </button>
      </div>
    </div>
  );
};
