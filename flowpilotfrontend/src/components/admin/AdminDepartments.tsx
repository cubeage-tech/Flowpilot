import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { addDeptMemberApi, deleteDeptApi, fetchDepartmentsApi, fetchDeptMembersApi, fetchUsersApi, getToken, saveDeptApi } from './departments/api';
import { MemberChecklist } from './departments/MemberChecklist';
import {
  CANCEL_BTN_CLS, ERROR_CLS, formatDepartment, INPUT_CLS, LABEL_CLS, matchesDeptName, OVERLAY_CLS, PRIMARY_BTN_CLS, TH_CLS,
  type BackendUser, type Department, type DepartmentFormErrors, type Member,
} from './departments/types';

export const AdminDepartments: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<BackendUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [departmentMembers, setDepartmentMembers] = useState<Record<number, Member[]>>({});
  const [toastMessage, setToastMessage] = useState('');

  // Create / Edit modal state
  const [showForm, setShowForm] = useState(false);
  const [departmentName, setDepartmentName] = useState('');
  const [departmentHeadId, setDepartmentHeadId] = useState<number | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<BackendUser[]>([]);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [initialCreateIds, setInitialCreateIds] = useState<number[]>([]);
  const [showHeadDropdown, setShowHeadDropdown] = useState(false);
  const [progress, setProgress] = useState('');
  const [errors, setErrors] = useState<DepartmentFormErrors>({});
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete modal state
  const [deptToDelete, setDeptToDelete] = useState<Department | null>(null);
  const [deleting, setDeleting] = useState(false);

  // View / Add members modal state
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [membersLoading, setMembersLoading] = useState(false);
  const [showAddMemberDropdown, setShowAddMemberDropdown] = useState(false);
  const [newMemberIds, setNewMemberIds] = useState<number[]>([]);
  const [addSearch, setAddSearch] = useState('');
  const [initialAddIds, setInitialAddIds] = useState<number[]>([]);
  const [addingMembers, setAddingMembers] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  useEffect(() => {
    const load = async () => {
      const token = getToken();
      if (!token) return showToast('Authentication token not found. Please login again.');

      try {
        const list = (await fetchDepartmentsApi(token)).map((d: any, i: number) => formatDepartment(d, i));
        setDepartments(list);
        const entries = await Promise.all(
          list.map(async (d: Department) => [d.id, await fetchDeptMembersApi(d.id, token).catch(() => [])] as const)
        );
        setDepartmentMembers(Object.fromEntries(entries));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to fetch departments.');
      }

      try {
        setUsersLoading(true);
        const data = await fetchUsersApi(token);
        setUsers(data.filter((u) => u.status === 'ACTIVE' || u.status === 'Active'));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to fetch users.');
      } finally {
        setUsersLoading(false);
      }
    };
    load();
  }, []);

  const assignedIds = (excludeId?: number) =>
    Object.entries(departmentMembers).flatMap(([id, list]) =>
      Number(id) === excludeId ? [] : list.map((m) => Number(m.employeeId)).filter((n) => !Number.isNaN(n))
    );

  const isHeadElsewhere = (user: BackendUser, excludeId?: number) =>
    departments.some((d) => d.id !== excludeId && d.head?.trim().toLowerCase() === user.name.trim().toLowerCase());

  const availableHeads = users.filter((u) => (!editingDept || matchesDeptName(u.department, editingDept.name)) && !isHeadElsewhere(u, editingDept?.id));
  const selectedHead = users.find((u) => u.employeeId === departmentHeadId) || null;
  const availableCreateMembers = users.filter((u) => u.employeeId !== departmentHeadId && !assignedIds().includes(u.employeeId) && !isHeadElsewhere(u));
  const currentMembers = selectedDept ? departmentMembers[selectedDept.id] || [] : [];
  const isCurrentMember = (empId: number) => currentMembers.some((m) => Number(m.employeeId) === empId);
  const availableAddMembers = selectedDept
    ? users.filter((u) => isCurrentMember(u.employeeId) || (selectedDept.head?.trim().toLowerCase() !== u.name.trim().toLowerCase() && !assignedIds(selectedDept.id).includes(u.employeeId) && !isHeadElsewhere(u, selectedDept.id)))
    : [];

  const resetForm = () => {
    setDepartmentName(''); setDepartmentHeadId(null); setSelectedUsers([]); setProgress('');
    setErrors({}); setShowUserDropdown(false); setShowHeadDropdown(false);
    setInitialCreateIds([]); setEditingDept(null); setSaving(false); setMemberSearchTerm('');
  };

  const validate = () => {
    const next: DepartmentFormErrors = {};
    const name = departmentName.trim();
    if (!name) next.departmentName = 'Department name is required.';
    else if (name.length < 2) next.departmentName = 'Department name must contain at least 2 characters.';
    else if (!/^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/.test(name)) next.departmentName = 'Department name can contain only letters, spaces, apostrophes or hyphens.';
    if (departmentHeadId === null) next.departmentHead = 'Please select a department head.';
    if (!editingDept && selectedUsers.length === 0) next.members = 'Please select at least one member.';
    if (!progress.trim()) next.progress = 'Progress is required.';
    else if (!/^\d+$/.test(progress.trim())) next.progress = 'Progress must be a whole number.';
    else if (Number(progress) < 0 || Number(progress) > 100) next.progress = 'Progress must be between 0 and 100.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      const token = getToken();
      if (!token) throw new Error('Authentication token not found. Please login again.');
      if (!selectedHead) throw new Error('Please select a department head.');
      setSaving(true);

      if (editingDept) {
        const data = await saveDeptApi(token, { name: departmentName.trim(), head: selectedHead.name, progress: Number(progress) }, editingDept.id);
        const updated = { ...editingDept, name: data?.name ?? departmentName.trim(), head: data?.head ?? selectedHead.name, progress: data?.progress ?? Number(progress) };
        setDepartments((prev) => prev.map((d) => (d.id === editingDept.id ? updated : d)));
        if (selectedDept?.id === editingDept.id) setSelectedDept(updated);
        resetForm(); setShowForm(false);
        return showToast('Department updated successfully.');
      }

      const saved = await saveDeptApi(token, { name: departmentName.trim(), head: selectedHead.name, members: selectedUsers.length, progress: Number(progress) });
      const added: Member[] = [];
      let failed = 0;
      for (const user of selectedUsers) {
        const m = await addDeptMemberApi(saved.id, user, token);
        if (m) added.push(m); else failed++;
      }
      setDepartments((prev) => [...prev, formatDepartment({ ...saved, progress: saved.progress ?? Number(progress) }, prev.length, added.length)]);
      setDepartmentMembers((prev) => ({ ...prev, [saved.id]: added }));
      resetForm(); setShowForm(false);
      showToast(failed > 0 ? `Department created, but ${failed} member(s) could not be assigned.` : 'Department and members added successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save department.');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (dept: Department) => {
    const head = users.find((u) => u.name.trim().toLowerCase() === dept.head.trim().toLowerCase());
    setEditingDept(dept); setDepartmentName(dept.name); setDepartmentHeadId(head?.employeeId ?? null);
    setSelectedUsers([]); setProgress(String(dept.progress)); setErrors({});
    setShowUserDropdown(false); setShowHeadDropdown(false); setShowForm(true);
  };

  const confirmDelete = async () => {
    if (!deptToDelete) return;
    try {
      const token = getToken();
      if (!token) throw new Error('Authentication token not found. Please login again.');
      setDeleting(true);
      await deleteDeptApi(deptToDelete.id, token);
      setDepartments((prev) => prev.filter((d) => d.id !== deptToDelete.id));
      setDepartmentMembers((prev) => { const n = { ...prev }; delete n[deptToDelete.id]; return n; });
      if (selectedDept?.id === deptToDelete.id) setSelectedDept(null);
      setDeptToDelete(null);
      showToast('Department deleted successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete department.');
    } finally {
      setDeleting(false);
    }
  };

  const openMembers = async (dept: Department) => {
    setSelectedDept(dept); setShowAddMemberDropdown(false); setNewMemberIds([]); setInitialAddIds([]); setAddSearch('');
    try {
      const token = getToken();
      if (!token) throw new Error('Authentication token not found.');
      setMembersLoading(true);
      let resolved = await fetchDeptMembersApi(dept.id, token);
      if (resolved.length === 0) {
        const all = await fetchUsersApi(token).catch(() => []);
        resolved = all
          .filter((u) => matchesDeptName(u.department, dept.name))
          .map((u) => ({ id: u.employeeId, fullName: u.name, email: u.email, employeeId: String(u.employeeId), designation: u.designation || u.role || 'Member' }));
      }
      setDepartmentMembers((prev) => ({ ...prev, [dept.id]: resolved }));
      setDepartments((prev) => prev.map((d) => (d.id === dept.id ? { ...d, members: resolved.length } : d)));
      setSelectedDept((prev) => (prev ? { ...prev, members: resolved.length } : prev));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to fetch members.');
    } finally {
      setMembersLoading(false);
    }
  };

  const handleAddMembers = async () => {
    if (!selectedDept || newMemberIds.length === 0) return showToast('Please select at least one new member.');
    try {
      const token = getToken();
      if (!token) throw new Error('Authentication token not found.');
      setAddingMembers(true);
      const added: Member[] = [];
      let failed = 0;
      for (const empId of newMemberIds) {
        const user = users.find((u) => u.employeeId === empId);
        if (!user || assignedIds(selectedDept.id).includes(empId) || selectedDept.head?.trim().toLowerCase() === user.name.trim().toLowerCase()) { failed++; continue; }
        const m = await addDeptMemberApi(selectedDept.id, user, token);
        if (m) added.push(m); else failed++;
      }
      if (added.length > 0) {
        const next = [...(departmentMembers[selectedDept.id] || []), ...added];
        setDepartmentMembers((prev) => ({ ...prev, [selectedDept.id]: next }));
        setDepartments((prev) => prev.map((d) => (d.id === selectedDept.id ? { ...d, members: next.length } : d)));
        setSelectedDept((prev) => (prev ? { ...prev, members: next.length } : prev));
      }
      setNewMemberIds([]); setInitialAddIds([]); setShowAddMemberDropdown(false);
      showToast(failed > 0 ? `${added.length} member(s) added, but ${failed} member(s) could not be added.` : 'Member(s) added successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add members.');
    } finally {
      setAddingMembers(false);
    }
  };

  return (
    <div className="w-full">
      {toastMessage && (
        <div className="fixed right-5 top-5 z-[300] rounded-lg border border-slate-200 bg-white px-4 py-3 text-[13px] font-semibold text-slate-700 shadow-[0_8px_24px_rgba(15,23,42,0.15)]">
          {toastMessage}
        </div>
      )}

      <div className="mb-4 flex justify-end">
        <button type="button" onClick={() => { resetForm(); setShowForm(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] font-extrabold text-white transition hover:bg-slate-800">
          <Plus size={16} /> Department
        </button>
      </div>

      {/* Department Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {departments.map((dept) => (
          <div key={dept.id} className={`w-full min-h-[96px] rounded-xl border ${dept.borderColor} bg-white p-5 ${dept.shadowColor}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[17px] font-extrabold text-slate-900">{dept.name}</h2>
                <p className="mt-1 text-[12.5px] font-medium text-slate-500">Head: {dept.head}</p>
              </div>
              <div className={`flex h-9 min-w-9 items-center justify-center rounded-xl px-2 text-[13px] font-extrabold ${dept.bgColor} ${dept.textColor}`}>{dept.members}</div>
            </div>
            <div className="mt-4 h-[4px] w-full overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full ${dept.color}`} style={{ width: `${dept.progress}%` }} />
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => openEdit(dept)} className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white text-[12px] font-bold text-slate-600 hover:bg-slate-50">
                <Pencil size={13} /> Edit
              </button>
              <button type="button" disabled={deptToDelete?.id === dept.id && deleting} onClick={() => setDeptToDelete(dept)} className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-red-100 bg-white text-[12px] font-bold text-red-500 hover:bg-red-50 disabled:opacity-50">
                <Trash2 size={13} /> Delete
              </button>
            </div>
            <button type="button" onClick={() => openMembers(dept)} className={`mt-2 flex h-8 w-full items-center justify-center rounded-md border ${dept.borderColor} ${dept.bgColor} ${dept.textColor} text-[12px] font-bold hover:brightness-95`}>
              View Members
            </button>
          </div>
        ))}
      </div>

      {/* Add / Edit Modal */}
      {showForm && (
        <div className={OVERLAY_CLS}>
          <div className="relative max-h-[90vh] w-full max-w-[460px] overflow-visible rounded-xl border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.15)]">
            <h2 className="text-[18px] font-extrabold text-slate-900">{editingDept ? 'Edit Department' : 'Add Department'}</h2>
            <p className="mt-1 mb-5 text-[12.5px] font-medium text-slate-500">{editingDept ? 'Update the department details below.' : 'Enter the department details below.'}</p>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="department-name" className={LABEL_CLS}>Department Name</label>
                <input id="department-name" type="text" value={departmentName} onChange={(e) => { setDepartmentName(e.target.value); setErrors((p) => ({ ...p, departmentName: undefined })); }} placeholder="Enter department name" className={INPUT_CLS} />
                {errors.departmentName && <p className={ERROR_CLS}>{errors.departmentName}</p>}
              </div>

              <div className="relative">
                <label htmlFor="department-head" className={LABEL_CLS}>Department Head</label>
                <button id="department-head" type="button" onClick={() => { setShowHeadDropdown((p) => !p); setShowUserDropdown(false); }} className={`flex h-10 w-full items-center justify-between rounded-md border ${errors.departmentHead ? 'border-red-300' : 'border-slate-200'} bg-white px-3 text-left text-[13px] font-medium text-slate-700`}>
                  <span className="truncate">{usersLoading ? 'Loading users...' : selectedHead?.name || editingDept?.head || 'Select department head'}</span>
                  <ChevronDown size={15} className={`shrink-0 text-slate-400 transition-transform ${showHeadDropdown ? 'rotate-180' : ''}`} />
                </button>
                {showHeadDropdown && (
                  <div className="absolute inset-x-0 top-[70px] z-[1000] max-h-[220px] overflow-y-auto rounded-md border border-slate-200 bg-white p-1 shadow-[0_10px_30px_rgba(15,23,42,0.18)]">
                    {usersLoading ? <div className="px-3 py-5 text-center text-[12px] text-slate-500">Loading users...</div> : availableHeads.length === 0 ? <div className="px-3 py-5 text-center text-[12px] text-slate-500">No available users for department head.</div> : availableHeads.map((u) => (
                      <button key={u.employeeId} type="button" onClick={() => { setDepartmentHeadId(u.employeeId); setSelectedUsers((p) => p.filter((m) => m.employeeId !== u.employeeId)); setShowHeadDropdown(false); setErrors((p) => ({ ...p, departmentHead: undefined, members: undefined })); }} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-slate-50">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-extrabold text-slate-600">{u.name.charAt(0).toUpperCase()}</div>
                        <div className="min-w-0 flex-1"><div className="truncate text-[12px] font-bold text-slate-800">{u.name}</div><div className="truncate text-[10px] text-slate-500">{u.email}</div></div>
                        {departmentHeadId === u.employeeId && <Check size={15} className="text-slate-900" />}
                      </button>
                    ))}
                  </div>
                )}
                {errors.departmentHead && <p className={ERROR_CLS}>{errors.departmentHead}</p>}
              </div>

              {!editingDept && (
                <div className="relative">
                  <label htmlFor="department-members" className={LABEL_CLS}>Members</label>
                  {selectedUsers.length > 0 && (
                    <div className="mb-2 flex max-h-[70px] flex-wrap gap-1.5 overflow-y-auto">
                      {selectedUsers.map((u) => (
                        <div key={u.employeeId} className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">
                          {u.name} <button type="button" onClick={() => setSelectedUsers((p) => p.filter((x) => x.employeeId !== u.employeeId))} className="text-slate-400 hover:text-red-500"><X size={12} /></button>
                        </div>
                      ))}
                    </div>
                  )}
                  <button id="department-members" type="button" onClick={() => { setInitialCreateIds(selectedUsers.map((u) => u.employeeId)); setShowUserDropdown((p) => !p); setShowHeadDropdown(false); }} className={`flex h-10 w-full items-center justify-between rounded-md border ${errors.members ? 'border-red-300' : 'border-slate-200'} bg-white px-3 text-left text-[13px] font-medium text-slate-700`}>
                    <span>{usersLoading ? 'Loading users...' : selectedUsers.length > 0 ? `${selectedUsers.length} user${selectedUsers.length !== 1 ? 's' : ''} selected` : 'Select members'}</span>
                    <ChevronDown size={15} className={`text-slate-400 transition-transform ${showUserDropdown ? 'rotate-180' : ''}`} />
                  </button>
                  {showUserDropdown && (
                    <MemberChecklist
                      className="absolute inset-x-0 top-[70px] z-[999]"
                      searchPlaceholder="Search employees by name, role, email..."
                      searchValue={memberSearchTerm}
                      onSearchChange={setMemberSearchTerm}
                      users={availableCreateMembers}
                      loading={usersLoading}
                      includeRoleInSearch
                      emptyText={memberSearchTerm.trim() ? 'No matching employees found.' : 'No available users.'}
                      isSelected={(u) => selectedUsers.some((x) => x.employeeId === u.employeeId)}
                      onToggle={(u) => {
                        setSelectedUsers((p) => p.some((x) => x.employeeId === u.employeeId) ? p.filter((x) => x.employeeId !== u.employeeId) : [...p, u]);
                        setErrors((p) => ({ ...p, members: undefined }));
                      }}
                      selectedCount={selectedUsers.length}
                      countLabel="Selected members"
                      onCancel={() => { const r = users.filter((u) => initialCreateIds.includes(u.employeeId)); setSelectedUsers(r); if (r.length > 0) setErrors((p) => ({ ...p, members: undefined })); setShowUserDropdown(false); }}
                      onConfirm={() => { if (selectedUsers.length === 0) setErrors((p) => ({ ...p, members: 'Please select at least one member.' })); setShowUserDropdown(false); }}
                    />
                  )}
                  {errors.members && <p className={ERROR_CLS}>{errors.members}</p>}
                  <div className="mt-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-500">
                    Selected members: <span className="font-extrabold text-slate-800">{selectedUsers.length}</span>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="department-progress" className={LABEL_CLS}>Progress (%)</label>
                <input id="department-progress" type="number" min="0" max="100" value={progress} onChange={(e) => { setProgress(e.target.value); setErrors((p) => ({ ...p, progress: undefined })); }} placeholder="0" className={INPUT_CLS} />
                {errors.progress && <p className={ERROR_CLS}>{errors.progress}</p>}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => { resetForm(); setShowForm(false); }} disabled={saving} className={CANCEL_BTN_CLS}>Cancel</button>
                <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>{saving ? 'Saving...' : editingDept ? 'Save Changes' : 'Add Department'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deptToDelete && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/30 px-4 backdrop-blur-[2px]">
          <div className="w-full max-w-[400px] rounded-xl border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.18)]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500"><Trash2 size={18} /></div>
              <div className="min-w-0">
                <h2 className="text-[17px] font-extrabold text-slate-900">Delete Department</h2>
                <p className="mt-1 text-[12.5px] leading-5 text-slate-500">Are you sure you want to delete <span className="font-bold text-slate-700">{deptToDelete.name}</span>? This action cannot be undone.</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" disabled={deleting} onClick={() => setDeptToDelete(null)} className={CANCEL_BTN_CLS}>Cancel</button>
              <button type="button" disabled={deleting} onClick={confirmDelete} className="h-9 rounded-md bg-red-500 px-4 text-[12px] font-bold text-white hover:bg-red-600 disabled:opacity-50">{deleting ? 'Deleting...' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}

      {/* View Members Modal */}
      {selectedDept && (
        <div className={OVERLAY_CLS}>
          <div className="w-full max-w-[760px] overflow-visible rounded-xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.15)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-[17px] font-extrabold text-slate-900">{selectedDept.name} Members</h2>
                <p className="mt-1 text-[12px] text-slate-500">Department Head: {selectedDept.head}</p>
              </div>
              <button type="button" onClick={() => { setSelectedDept(null); setShowAddMemberDropdown(false); setNewMemberIds([]); setInitialAddIds([]); }} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100">
                <X size={17} />
              </button>
            </div>

            <div className="relative border-b border-slate-100 px-5 py-3 flex justify-end">
              <button type="button" onClick={() => { setInitialAddIds([...newMemberIds]); setShowAddMemberDropdown((p) => !p); }} className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-[12px] font-bold text-white hover:bg-slate-800">
                <Plus size={14} /> Add Member <ChevronDown size={13} className={`transition-transform ${showAddMemberDropdown ? 'rotate-180' : ''}`} />
              </button>
              {showAddMemberDropdown && (
                <MemberChecklist
                  className="absolute right-5 top-[58px] z-[120] w-[360px]"
                  title="Select Members"
                  subtitle="Existing members are already selected."
                  searchPlaceholder="Search employee by name, email..."
                  searchValue={addSearch}
                  onSearchChange={setAddSearch}
                  users={availableAddMembers}
                  loading={membersLoading}
                  isDisabled={(u) => isCurrentMember(u.employeeId)}
                  isSelected={(u) => newMemberIds.includes(u.employeeId)}
                  onToggle={(u) => setNewMemberIds((p) => p.includes(u.employeeId) ? p.filter((id) => id !== u.employeeId) : [...p, u.employeeId])}
                  selectedCount={newMemberIds.length}
                  countLabel="New members selected"
                  onCancel={() => { setNewMemberIds([...initialAddIds]); setShowAddMemberDropdown(false); }}
                  onConfirm={handleAddMembers}
                  confirmLabel={addingMembers ? 'Adding...' : 'Add'}
                  confirmDisabled={newMemberIds.length === 0}
                  busy={addingMembers}
                />
              )}
            </div>

            <div className="max-h-[55vh] overflow-auto">
              {membersLoading ? (
                <div className="py-12 text-center text-[12px] text-slate-500">Loading members...</div>
              ) : currentMembers.length === 0 ? (
                <div className="py-12 text-center"><Users size={30} className="mx-auto text-slate-300" /><p className="mt-3 text-[13px] font-bold text-slate-600">No members found</p></div>
              ) : (
                <table className="w-full min-w-[650px]">
                  <thead className="sticky top-0 bg-slate-50">
                    <tr className="border-b border-slate-200 text-left">
                      <th className="px-5 py-3 text-[11px] font-extrabold uppercase text-slate-500">Member</th>
                      <th className={TH_CLS}>Employee ID</th>
                      <th className={TH_CLS}>Email</th>
                      <th className={TH_CLS}>Designation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentMembers.map((m) => (
                      <tr key={m.id} className="border-b border-slate-100">
                        <td className="px-5 py-3 text-[12px] font-bold text-slate-800">{m.fullName}</td>
                        <td className="px-4 py-3 text-[12px] text-slate-600">{m.employeeId}</td>
                        <td className="px-4 py-3 text-[12px] text-slate-600">{m.email}</td>
                        <td className="px-4 py-3 text-[12px] text-slate-600">{m.designation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDepartments;
