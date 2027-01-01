import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Key, Pencil, Plus, Save, Search, UserCheck, Users, UserX, X } from 'lucide-react';
import { apiUrl } from '../../config/api';

interface User {
  employeeId: number;
  name: string;
  email: string;
  role: string;
  department: string;
  status: 'ACTIVE' | 'INACTIVE' | 'Active' | 'Inactive';
  lastLogin?: string;
  designation?: string;
}

interface UserForm {
  name: string;
  email: string;
  role: string;
  department: string;
  designation: string;
}

interface AddEmployeeForm extends UserForm {
  password: string;
}

const API_BASE_URL = apiUrl('/api/admin/users');
const ROLE_OPTIONS = ['Super Admin', 'Administrator', 'Project Manager', 'Scrum Master', 'Developer', 'QA Engineer', 'Viewer'];
const DEPARTMENT_OPTIONS = ['Engineering', 'Quality Assurance', 'Product Management', 'Human Resources', 'Finance', 'Marketing', 'Operations'];
const DESIGNATION_OPTIONS = [
  'Team Lead', 'Software Developer', 'QA Engineer', 'Scrum Master', 'Project Manager', 'Administrator',
  'UI/UX Designer', 'Business Analyst', 'HR Manager', 'Finance Manager', 'Marketing Manager', 'Viewer',
];

const INITIAL_ADD_FORM: AddEmployeeForm = {
  name: '', email: '', role: 'Developer', department: 'Engineering', designation: 'Team Lead', password: '',
};

const LABEL_CLS = 'mb-1 block text-[11px] font-bold text-slate-600';
const INPUT_CLS = 'w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-700 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-200';
const SELECT_CLS = 'w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-700 outline-none focus:border-amber-400';
const BTN_AMBER = 'inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700 transition hover:bg-amber-100';

const getToken = () => localStorage.getItem('token') || localStorage.getItem('jwt');
const authHeaders = (token: string | null) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
const isActive = (status: User['status']) => status === 'ACTIVE' || status === 'Active';

const SelectField: React.FC<{ label: string; value: string; options: string[]; onChange: (v: string) => void; bold?: boolean }> = ({
  label, value, options, onChange, bold,
}) => (
  <div>
    <label className={LABEL_CLS}>{label}</label>
    <select value={value} onChange={(e) => onChange(e.target.value)} className={`${SELECT_CLS} ${bold ? 'font-semibold text-slate-800' : ''}`}>
      {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
    </select>
  </div>
);

const UserActions: React.FC<{
  user: User;
  active: boolean;
  compact?: boolean;
  onEdit: (u: User) => void;
  onReset: (u: User) => void;
  onToggle: (u: User) => void;
}> = ({ user, active, compact, onEdit, onReset, onToggle }) => (
  <div className={`flex items-center ${compact ? 'justify-end gap-2' : 'gap-1.5'}`}>
    <button type="button" onClick={() => onEdit(user)} className={`${BTN_AMBER} ${compact ? 'text-[11px]' : ''}`}>
      {!compact && <Pencil size={11} />} Edit
    </button>
    <button type="button" onClick={() => onReset(user)} title="Reset Password & Email to User" className={`${BTN_AMBER} border-amber-300 ${compact ? 'text-[11px]' : ''}`}>
      <Key size={11} /> Reset Pass
    </button>
    <button
      type="button"
      onClick={() => onToggle(user)}
      className={`inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-bold text-slate-600 transition hover:bg-slate-100 ${compact ? 'text-[11px]' : 'text-xs'}`}
    >
      {!compact && (active ? <UserX size={11} /> : <UserCheck size={11} />)}
      {active ? 'Disable' : 'Enable'}
    </button>
  </div>
);

export const AdminUsers: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState<UserForm>({ name: '', email: '', role: '', department: '', designation: '' });
  const [saving, setSaving] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState<AddEmployeeForm>(INITIAL_ADD_FORM);
  const [adding, setAdding] = useState(false);

  const [resetModalUser, setResetModalUser] = useState<User | null>(null);
  const [customResetPassword, setCustomResetPassword] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);

  const flashSuccess = (msg: string, ms = 3000) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), ms);
  };

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      setError('');
      try {
        const token = getToken();
        if (!token) return setError('Authentication token not found. Please login again.');
        const res = await fetch(API_BASE_URL, { headers: authHeaders(token) });
        if (res.status === 401) return setError('Your session has expired. Please login again.');
        if (res.status === 403) return setError('You do not have permission to access admin users.');
        if (!res.ok) throw new Error(`Failed to fetch users. Status: ${res.status}`);
        setUsers(await res.json());
      } catch (err) {
        console.error('Error fetching admin users:', err);
        setError('Unable to load users from backend. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter((u) => {
      const hit = [u.name, u.email, u.role, u.department, u.designation].some((v) => v?.toLowerCase().includes(q));
      const active = isActive(u.status);
      return hit && (statusFilter === 'All' || (statusFilter === 'Active' ? active : !active));
    });
  }, [users, search, statusFilter]);

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setEditForm({
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'Developer',
      department: user.department || 'Engineering',
      designation: user.designation || 'Team Lead',
    });
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;
    if (!editForm.name.trim() || !editForm.email.trim() || !editForm.role.trim() || !editForm.department.trim()) {
      return alert('Please fill all required fields.');
    }
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/${editingUser.employeeId}`, {
        method: 'PUT',
        headers: authHeaders(getToken()),
        body: JSON.stringify({
          employeeId: editingUser.employeeId,
          name: editForm.name.trim(),
          email: editForm.email.trim(),
          role: editForm.role.trim(),
          department: editForm.department.trim(),
          designation: editForm.designation.trim(),
        }),
      });
      if (!res.ok) throw new Error(`Failed to update user (${res.status})`);
      const updated: User = await res.json();
      setUsers((prev) => prev.map((u) => (u.employeeId === editingUser.employeeId ? updated : u)));
      setEditingUser(null);
      flashSuccess(`Successfully updated ${updated.name}`);
    } catch (err) {
      console.error('Error updating user:', err);
      setError('Unable to update user. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.name.trim() || !addForm.email.trim() || !addForm.password.trim()) {
      return alert('Name, Email, and Password are required.');
    }
    setAdding(true);
    setError('');
    const payload = JSON.stringify({
      ...addForm,
      name: addForm.name.trim(),
      email: addForm.email.trim(),
      status: 'ACTIVE',
    });
    try {
      const headers = authHeaders(getToken());
      let res = await fetch(API_BASE_URL, { method: 'POST', headers, body: payload });
      if (!res.ok && res.status === 404) {
        res = await fetch(apiUrl('/api/superadmin/users'), { method: 'POST', headers, body: payload });
      }
      if (!res.ok) throw new Error((await res.text()) || `Failed to create employee (${res.status})`);
      const created: User = await res.json();
      setUsers((prev) => [created, ...prev]);
      setShowAddModal(false);
      setAddForm(INITIAL_ADD_FORM);
      flashSuccess(`Employee ${created.name} added successfully!`, 4000);
    } catch (err: any) {
      console.error('Error adding employee:', err);
      setError(err.message || 'Failed to add employee. Please check email/credentials.');
    } finally {
      setAdding(false);
    }
  };

  const toggleUserStatus = async (user: User) => {
    const token = getToken();
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/${user.employeeId}/status`, { method: 'PATCH', headers: authHeaders(token) });
      if (!res.ok) throw new Error(`Failed to change status (${res.status})`);
      const updated: User = await res.json();
      setUsers((prev) => prev.map((u) => (u.employeeId === user.employeeId ? updated : u)));
    } catch (err) {
      console.error('Error toggling status:', err);
      setError('Unable to change status.');
    }
  };

  const handleResetPassword = async () => {
    if (!resetModalUser) return;
    setResettingPassword(true);
    setError('');
    try {
      const token = getToken();
      if (!token) throw new Error('Authentication token not found.');
      const res = await fetch(`${API_BASE_URL}/${resetModalUser.employeeId}/reset-password`, {
        method: 'POST',
        headers: authHeaders(token),
        body: JSON.stringify({ newPassword: customResetPassword.trim() || undefined }),
      });
      const text = await res.text();
      let data: any = null;
      try { data = text ? JSON.parse(text) : null; } catch { /* ignore */ }
      if (!res.ok) throw new Error(data?.message || data?.error || text || 'Failed to reset password.');
      flashSuccess(`Password for ${resetModalUser.name} (${resetModalUser.email}) reset and emailed!`, 5000);
      setResetModalUser(null);
      setCustomResetPassword('');
    } catch (err: any) {
      console.error('Error resetting password:', err);
      setError(err.message || 'Failed to reset password.');
    } finally {
      setResettingPassword(false);
    }
  };

  const openReset = (u: User) => { setResetModalUser(u); setCustomResetPassword(''); };

  if (loading) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-amber-500" />
          <p className="mt-3 text-xs font-semibold text-slate-500">Loading employees...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-4">
      <div className="-mt-1 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-700">
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
        <span>System Admin: Add and manage team members, designations, and permissions across departments.</span>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 shadow-sm">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="text-rose-500 hover:text-rose-700"><X size={14} /></button>
        </div>
      )}

      {/* Action Header */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600"><Users size={18} /></div>
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              Employees & Users
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{users.length}</span>
            </h2>
            <p className="text-[11px] text-slate-500">Manage employee accounts, roles, and designations.</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-60">
            <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, role, designation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-1.5 pl-8 pr-3 text-xs text-slate-700 outline-none focus:border-amber-400 focus:bg-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Active' | 'Inactive')}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-amber-400"
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600 active:scale-95"
          >
            <Plus size={15} /> Add Employee
          </button>
        </div>
      </div>

      {/* Add Employee Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Add New Employee</h3>
                <p className="text-[11px] text-slate-500">Create login credentials and assign role & designation.</p>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X size={16} /></button>
            </div>
            <form onSubmit={handleAddSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className={LABEL_CLS}>Full Name *</label><input type="text" required placeholder="e.g. Rahul Sharma" value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} className={INPUT_CLS} /></div>
                <div><label className={LABEL_CLS}>Email Address *</label><input type="email" required placeholder="r.sharma@flowpilot.com" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} className={INPUT_CLS} /></div>
                <SelectField label="System Role" value={addForm.role} options={ROLE_OPTIONS} onChange={(role) => setAddForm({ ...addForm, role })} />
                <SelectField label="Department" value={addForm.department} options={DEPARTMENT_OPTIONS} onChange={(department) => setAddForm({ ...addForm, department })} />
                <SelectField label="Designation (includes Team Lead) *" value={addForm.designation} options={DESIGNATION_OPTIONS} onChange={(designation) => setAddForm({ ...addForm, designation })} bold />
                <div><label className={LABEL_CLS}>Initial Password *</label><input type="password" required placeholder="Min 8 characters (Aa1@)" value={addForm.password} onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} className={INPUT_CLS} /></div>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setShowAddModal(false)} className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={adding} className="rounded-md bg-amber-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-60">{adding ? 'Adding...' : 'Add Employee'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Card */}
      {editingUser && (
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Edit Employee: {editingUser.name}</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">Update employee role, designation, and department.</p>
            </div>
            <button type="button" onClick={() => setEditingUser(null)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><label className={LABEL_CLS}>Name</label><input type="text" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className={SELECT_CLS} /></div>
            <div><label className={LABEL_CLS}>Email</label><input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className={SELECT_CLS} /></div>
            <SelectField label="Role" value={editForm.role} options={ROLE_OPTIONS} onChange={(role) => setEditForm({ ...editForm, role })} />
            <SelectField label="Department" value={editForm.department} options={DEPARTMENT_OPTIONS} onChange={(department) => setEditForm({ ...editForm, department })} />
            <SelectField label="Designation (with Team Lead)" value={editForm.designation} options={DESIGNATION_OPTIONS} onChange={(designation) => setEditForm({ ...editForm, designation })} bold />
          </div>
          <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setEditingUser(null)} disabled={saving} className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="button" onClick={handleSaveEdit} disabled={saving} className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-60">
              <Save size={13} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[850px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                {['Employee ID', 'Name', 'Email', 'Role', 'Designation', 'Department', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-3.5 py-2.5 text-left text-[11px] font-extrabold uppercase tracking-[0.05em] text-slate-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-400">No employees matching filter criteria.</td></tr>
              ) : filteredUsers.map((u) => {
                const active = isActive(u.status);
                return (
                  <tr key={u.employeeId} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-3.5 py-2.5 text-xs font-semibold text-slate-600">EMP-{String(u.employeeId).padStart(3, '0')}</td>
                    <td className="px-3.5 py-2.5 text-xs font-bold text-slate-900">{u.name}</td>
                    <td className="px-3.5 py-2.5 text-xs font-medium text-slate-600">{u.email}</td>
                    <td className="px-3.5 py-2.5"><span className="inline-flex whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{u.role}</span></td>
                    <td className="px-3.5 py-2.5"><span className="inline-flex whitespace-nowrap rounded-md border border-amber-200/60 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">{u.designation || 'Team Member'}</span></td>
                    <td className="px-3.5 py-2.5 text-xs font-medium text-slate-700">{u.department}</td>
                    <td className="px-3.5 py-2.5"><span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ${active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>{active ? 'Active' : 'Inactive'}</span></td>
                    <td className="px-3.5 py-2.5"><UserActions user={u} active={active} onEdit={handleEdit} onReset={openReset} onToggle={toggleUserStatus} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-3 p-3 md:hidden">
          {filteredUsers.map((u) => {
            const active = isActive(u.status);
            return (
              <div key={u.employeeId} className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{u.name}</h4>
                    <p className="text-[11px] text-slate-500">{u.email}</p>
                    <span className="mt-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">{u.designation || 'Team Member'}</span>
                  </div>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>{active ? 'Active' : 'Inactive'}</span>
                </div>
                <div className="mt-2.5 border-t border-slate-100 pt-2">
                  <UserActions user={u} active={active} compact onEdit={handleEdit} onReset={openReset} onToggle={toggleUserStatus} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reset Password Modal */}
      {resetModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600"><Key size={16} /></div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Reset User Password</h3>
                  <p className="text-[11px] text-slate-500">{resetModalUser.name} ({resetModalUser.email})</p>
                </div>
              </div>
              <button type="button" onClick={() => { setResetModalUser(null); setCustomResetPassword(''); }} className="rounded-md p-1 text-slate-400 hover:text-slate-600"><X size={16} /></button>
            </div>
            <div className="mt-4 space-y-3">
              <p className="text-xs leading-relaxed text-slate-600">
                Resetting password will generate credentials and immediately email them to <span className="font-semibold text-slate-900">{resetModalUser.email}</span>.
              </p>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">Custom Password (Optional)</label>
                <input
                  type="text"
                  value={customResetPassword}
                  onChange={(e) => setCustomResetPassword(e.target.value)}
                  placeholder="Leave blank to auto-generate (FlowPilot@XXXX)"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                />
                <p className="mt-1 text-[10px] text-slate-400">If left blank, a secure temporary password will be randomly generated.</p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => { setResetModalUser(null); setCustomResetPassword(''); }} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50">Cancel</button>
              <button type="button" disabled={resettingPassword} onClick={handleResetPassword} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-50">
                <Key size={13} /> {resettingPassword ? 'Resetting & Emailing...' : 'Reset & Send Email'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsers;
