export interface Department {
  id: number;
  name: string;
  head: string;
  members: number;
  progress: number;
  color: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
  shadowColor: string;
}

export interface BackendUser {
  employeeId: number;
  name: string;
  email: string;
  role: string;
  department: string;
  status: 'ACTIVE' | 'INACTIVE' | 'Active' | 'Inactive';
  lastLogin?: string;
  designation?: string;
}

export interface Member {
  id: number;
  fullName: string;
  email: string;
  employeeId: string;
  designation: string;
}

export interface DepartmentFormErrors {
  departmentName?: string;
  departmentHead?: string;
  members?: string;
  progress?: string;
}

export const departmentColors = [
  { color: 'bg-[#69E8D0]', bgColor: 'bg-[#F4FEFC]', textColor: 'text-[#5DD9C3]', borderColor: 'border-[#D8F5EF]' },
  { color: 'bg-purple-400', bgColor: 'bg-purple-50', textColor: 'text-purple-500', borderColor: 'border-purple-100' },
  { color: 'bg-emerald-400', bgColor: 'bg-emerald-50', textColor: 'text-emerald-500', borderColor: 'border-emerald-100' },
  { color: 'bg-amber-400', bgColor: 'bg-amber-50', textColor: 'text-amber-500', borderColor: 'border-amber-100' },
  { color: 'bg-rose-400', bgColor: 'bg-rose-50', textColor: 'text-rose-500', borderColor: 'border-rose-100' },
  { color: 'bg-slate-400', bgColor: 'bg-slate-50', textColor: 'text-slate-500', borderColor: 'border-slate-100' },
];

export const LABEL_CLS = 'mb-1.5 block text-[12px] font-bold text-slate-700';
export const INPUT_CLS = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[13px] text-slate-800 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-100';
export const ERROR_CLS = 'mt-1.5 text-[11px] text-red-500';
export const CANCEL_BTN_CLS = 'h-9 rounded-md border border-slate-200 bg-white px-4 text-[12px] font-bold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
export const PRIMARY_BTN_CLS = 'h-9 rounded-md bg-slate-900 px-5 text-[12px] font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50';
export const OVERLAY_CLS = 'fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/30 px-4 backdrop-blur-[2px]';
export const TH_CLS = 'px-4 py-3 text-[11px] font-extrabold uppercase text-slate-500';

export const formatDepartment = (dept: any, index: number, membersOverride?: number): Department => ({
  id: dept.id,
  name: dept.name,
  head: dept.head,
  members: membersOverride ?? dept.members ?? 0,
  progress: dept.progress ?? 0,
  ...departmentColors[index % departmentColors.length],
  shadowColor: 'shadow-[0_2px_8px_rgba(15,23,42,0.06)]',
});

export const matchesDeptName = (userDept: string | undefined, targetDept: string) => {
  if (!userDept?.trim()) return false;
  const u = userDept.trim().toLowerCase();
  const d = targetDept.trim().toLowerCase();
  return u === d || (d.includes('quality') && u.includes('quality'));
};

export const matchesUserSearch = (user: BackendUser, query: string, includeRole = false) => {
  if (!query.trim()) return true;
  const q = query.toLowerCase();
  return (
    user.name.toLowerCase().includes(q) ||
    user.email.toLowerCase().includes(q) ||
    String(user.employeeId).includes(q) ||
    (includeRole && (user.role?.toLowerCase().includes(q) || user.designation?.toLowerCase().includes(q)))
  );
};
