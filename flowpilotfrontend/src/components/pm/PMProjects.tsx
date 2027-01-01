import React, { useEffect, useState } from 'react';
import { apiUrl } from '../../config/api';

interface BackendProject {
  id: number;
  projectCode: string;
  projectName: string;
  sprint: string;
  budget: string;
  startDate: string;
  endDate: string;
  status: string;
  progress: number;
  teamMemberIds: number[];
}

interface SuperAdminUser {
  employeeId: number;
  name: string;
  email: string;
  role: string;
  department: string;
  designation: string;
  status: string;
  lastLogin: string;
  initials: string;
}

export interface Project {
  backendId: number;
  id: string;
  name: string;
  status: string;
  statusColor: 'green' | 'yellow' | 'red';
  sprint: string;
  teamMemberIds: number[];
  budget: string;
  startDate: string;
  endDate: string;
  progress: number;
}

const API_URL = apiUrl('/api/pm/projects');
const SUPERADMIN_USERS_URL = apiUrl('/api/superadmin/users');
const INPUT_CLS =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-red-400 focus:ring-2 focus:ring-red-100';

const DEFAULT_FORM = {
  projectCode: '',
  projectName: '',
  sprint: 'Sprint 1',
  teamMemberIds: [] as number[],
  budget: '',
  startDate: '2026-01-01',
  endDate: '2026-06-30',
  status: 'On Track',
  progress: '0',
};

const statusStyles = {
  green: { badge: 'border-green-200 bg-green-50 text-green-500', bar: 'bg-green-400', percentage: 'text-green-500', border: 'border-green-100' },
  yellow: { badge: 'border-orange-200 bg-orange-50 text-orange-500', bar: 'bg-orange-400', percentage: 'text-orange-500', border: 'border-orange-100' },
  red: { badge: 'border-red-200 bg-red-50 text-red-500', bar: 'bg-red-400', percentage: 'text-red-500', border: 'border-red-100' },
} as const;

const getAuthToken = (): string | null => {
  for (const key of ['token', 'accessToken', 'jwtToken', 'authToken']) {
    const val = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (val) return val;
  }
  return null;
};

const authHeaders = (token: string, json = true): HeadersInit => ({
  ...(json ? { 'Content-Type': 'application/json' } : {}),
  Authorization: `Bearer ${token}`,
});

const getStatusColor = (status: string): Project['statusColor'] =>
  status === 'At Risk' ? 'yellow' : status === 'Delayed' ? 'red' : 'green';

const mapBackendProject = (p: BackendProject): Project => ({
  backendId: p.id,
  id: p.projectCode,
  name: p.projectName,
  status: p.status,
  statusColor: getStatusColor(p.status),
  sprint: p.sprint,
  teamMemberIds: p.teamMemberIds || [],
  budget: p.budget,
  startDate: p.startDate,
  endDate: p.endDate,
  progress: p.progress ?? 0,
});

const matchesMember = (m: SuperAdminUser, query: string) => {
  if (!query.trim()) return true;
  const q = query.toLowerCase();
  return [m.name, m.email, m.role, m.designation, String(m.employeeId)].some((v) => v?.toLowerCase().includes(q));
};

export function PMProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [superAdminMembers, setSuperAdminMembers] = useState<SuperAdminUser[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState(DEFAULT_FORM);

  const loadSuperAdminMembers = async () => {
    try {
      setMembersLoading(true);
      const token = getAuthToken();
      if (!token) throw new Error('Authentication token not found. Please log in again.');
      const res = await fetch(SUPERADMIN_USERS_URL, { headers: authHeaders(token) });
      if (res.status === 401 || res.status === 403) throw new Error('Access denied while loading SuperAdmin users.');
      if (!res.ok) throw new Error((await res.text()) || `Failed to load SuperAdmin users (${res.status})`);
      const users: SuperAdminUser[] = await res.json();
      setSuperAdminMembers(users.filter((u) => u.status?.toUpperCase() === 'ACTIVE').sort((a, b) => a.name.localeCompare(b.name)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SuperAdmin users');
    } finally {
      setMembersLoading(false);
    }
  };

  const loadProjects = async () => {
    try {
      setLoading(true);
      setError('');
      const token = getAuthToken();
      if (!token) throw new Error('Authentication token not found. Please log in again.');
      const res = await fetch(API_URL, { headers: authHeaders(token) });
      if (res.status === 401 || res.status === 403) throw new Error('Access denied (403). Please log in again.');
      if (!res.ok) throw new Error((await res.text()) || `Failed to load projects (${res.status})`);
      const data: BackendProject[] = await res.json();
      setProjects(data.map(mapBackendProject));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
    loadSuperAdminMembers();
  }, []);

  const handleOpenModal = (project?: Project) => {
    setError('');
    if (project) {
      setEditingId(project.backendId);
      setFormData({
        projectCode: project.id,
        projectName: project.name,
        sprint: project.sprint,
        teamMemberIds: project.teamMemberIds || [],
        budget: project.budget,
        startDate: project.startDate || '2026-01-01',
        endDate: project.endDate || '2026-06-30',
        status: project.status,
        progress: String(project.progress),
      });
    } else {
      setEditingId(null);
      setFormData({ ...DEFAULT_FORM, projectCode: `PRJ-${String(projects.length + 1).padStart(3, '0')}` });
    }
    setMemberSearchTerm('');
    setShowModal(true);
  };

  const handleCloseModal = () => {
    if (saving) return;
    setShowModal(false);
    setMemberSearchTerm('');
    setEditingId(null);
    setError('');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const toggleMember = (employeeId: number) =>
    setFormData((prev) => ({
      ...prev,
      teamMemberIds: prev.teamMemberIds.includes(employeeId)
        ? prev.teamMemberIds.filter((id) => id !== employeeId)
        : [...prev.teamMemberIds, employeeId],
    }));

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!formData.projectCode.trim()) return setError('Project Code is required.');
    if (!formData.projectName.trim()) return setError('Project Name is required.');
    if (formData.teamMemberIds.length === 0) return setError('Please select at least one team member.');
    if (!formData.budget.trim()) return setError('Budget is required.');
    if (!formData.startDate) return setError('Start Date is required.');
    if (!formData.endDate) return setError('End Date is required.');

    const token = getAuthToken();
    if (!token) return setError('Authentication token not found. Please log in again.');

    const payload = {
      projectCode: formData.projectCode.trim(),
      projectName: formData.projectName.trim(),
      sprint: formData.sprint,
      budget: formData.budget.trim(),
      startDate: formData.startDate,
      endDate: formData.endDate,
      status: formData.status,
      progress: Math.min(100, Math.max(0, Number(formData.progress) || 0)),
      teamMemberIds: formData.teamMemberIds,
    };

    try {
      setSaving(true);
      const url = editingId !== null ? `${API_URL}/${editingId}` : API_URL;
      const res = await fetch(url, { method: editingId !== null ? 'PUT' : 'POST', headers: authHeaders(token), body: JSON.stringify(payload) });
      if (res.status === 401 || res.status === 403) throw new Error('Access denied (403). Please log in again.');
      if (!res.ok) throw new Error((await res.text()) || `Request failed (${res.status})`);
      await loadProjects();
      setShowModal(false);
      setEditingId(null);
      setFormData(DEFAULT_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async () => {
    if (editingId === null || !window.confirm('Are you sure you want to delete this project?')) return;
    const token = getAuthToken();
    if (!token) return setError('Authentication token not found. Please log in again.');
    try {
      setSaving(true);
      setError('');
      const res = await fetch(`${API_URL}/${editingId}`, { method: 'DELETE', headers: authHeaders(token, false) });
      if (res.status === 401 || res.status === 403) throw new Error('Access denied (403). Please log in again.');
      if (!res.ok) throw new Error(`Failed to delete project (${res.status})`);
      await loadProjects();
      setShowModal(false);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project');
    } finally {
      setSaving(false);
    }
  };

  const filteredMembers = superAdminMembers.filter((m) => matchesMember(m, memberSearchTerm));

  return (
    <div className="space-y-5 sm:space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">{error}</div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => handleOpenModal()}
          className="rounded-lg bg-red-400 px-3 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-red-600 active:scale-95"
        >
          + Add Project
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center text-sm text-slate-400">
          Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-slate-400">No projects found.</p>
          <p className="mt-1 text-xs text-slate-300">Click "Add Project" to create a new project.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:gap-6">
          {projects.map((p) => (
            <ProjectCard key={p.backendId} project={p} members={superAdminMembers} onEdit={() => handleOpenModal(p)} />
          ))}
        </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}
        >
          <div className="max-h-[95vh] w-full max-w-[500px] overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between px-7 pt-7">
              <h2 className="text-[23px] font-bold text-slate-800">{editingId !== null ? 'Edit Project' : 'Add New Project'}</h2>
              <button type="button" onClick={handleCloseModal} disabled={saving} className="text-2xl font-light leading-none text-slate-400 hover:text-slate-700 disabled:opacity-50">×</button>
            </div>

            <form onSubmit={handleSaveProject}>
              <div className="space-y-4 px-7 pb-1 pt-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Project Code">
                    <input name="projectCode" value={formData.projectCode} onChange={handleChange} placeholder="PRJ-006" className={INPUT_CLS} />
                  </FormField>
                  <FormField label="Project Name">
                    <input name="projectName" value={formData.projectName} onChange={handleChange} placeholder="Project name" className={INPUT_CLS} />
                  </FormField>
                </div>

                <FormField label="Sprint">
                  <select name="sprint" value={formData.sprint} onChange={handleChange} className={`${INPUT_CLS} cursor-pointer`}>
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i} value={`Sprint ${i + 1}`}>Sprint {i + 1}</option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Team Members">
                  {formData.teamMemberIds.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-2">
                      {formData.teamMemberIds.map((empId) => {
                        const member = superAdminMembers.find((u) => u.employeeId === empId);
                        if (!member) return null;
                        return (
                          <div key={member.employeeId} className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-500">
                            <span>{member.name}</span>
                            <button type="button" onClick={() => toggleMember(member.employeeId)} className="text-sm font-bold text-red-400 hover:text-red-700">×</button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <input
                    type="text"
                    placeholder="Search employees by name, role, email, ID..."
                    value={memberSearchTerm}
                    onChange={(e) => setMemberSearchTerm(e.target.value)}
                    className="mb-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-red-500 focus:bg-white focus:outline-none"
                  />

                  <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                    {membersLoading ? (
                      <div className="px-4 py-4 text-sm text-slate-400">Loading SuperAdmin users...</div>
                    ) : filteredMembers.length === 0 ? (
                      <div className="px-4 py-4 text-sm text-slate-400">
                        {memberSearchTerm.trim() ? 'No matching employees found.' : 'No active SuperAdmin users found.'}
                      </div>
                    ) : filteredMembers.map((member) => {
                      const selected = formData.teamMemberIds.includes(member.employeeId);
                      return (
                        <label
                          key={member.employeeId}
                          className={`flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-slate-50 ${selected ? 'bg-red-50' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleMember(member.employeeId)}
                            className="h-4 w-4 rounded border-slate-300 text-red-500 focus:ring-red-400"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-700">{member.name}</p>
                            <p className="truncate text-xs text-slate-400">{member.designation || 'No designation'} • EMP-{member.employeeId}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {formData.teamMemberIds.length > 0 && (
                    <p className="mt-2 text-xs font-medium text-slate-400">
                      {formData.teamMemberIds.length} member{formData.teamMemberIds.length !== 1 ? 's' : ''} selected
                    </p>
                  )}
                </FormField>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Budget">
                    <input name="budget" value={formData.budget} onChange={handleChange} placeholder="e.g. ₹24L / ₹40L" className={INPUT_CLS} />
                  </FormField>
                  <FormField label="Start Date">
                    <input type="date" name="startDate" value={formData.startDate} onChange={handleChange} className={INPUT_CLS} />
                  </FormField>
                  <FormField label="End Date">
                    <input type="date" name="endDate" value={formData.endDate} onChange={handleChange} className={INPUT_CLS} />
                  </FormField>
                  <FormField label="Status">
                    <select name="status" value={formData.status} onChange={handleChange} className={`${INPUT_CLS} cursor-pointer`}>
                      <option value="On Track">On Track</option>
                      <option value="At Risk">At Risk</option>
                      <option value="Delayed">Delayed</option>
                    </select>
                  </FormField>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-7 py-6">
                {editingId !== null ? (
                  <button type="button" onClick={handleDeleteProject} disabled={saving} className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-bold text-red-500 hover:bg-red-100 disabled:opacity-50">
                    Delete Project
                  </button>
                ) : <div />}
                <div className="flex gap-3">
                  <button type="button" onClick={handleCloseModal} disabled={saving} className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-500 hover:bg-slate-50 disabled:opacity-50">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="rounded-xl bg-red-500 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-red-600 active:scale-95 disabled:opacity-60">
                    {saving ? 'Saving...' : editingId !== null ? 'Save Changes' : 'Add Project'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const FormField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <label className="mb-2 block text-sm font-bold text-slate-500">{label}</label>
    {children}
  </div>
);

const InfoBox: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="min-w-0 rounded-xl px-2 py-2 sm:px-3.5">
    <p className="mt-2 text-xs text-slate-400">{label}</p>
    <p className="mt-1 truncate text-sm font-bold text-slate-700" title={value}>{value}</p>
  </div>
);

const ProjectCard: React.FC<{ project: Project; members: SuperAdminUser[]; onEdit: () => void }> = ({ project, members, onEdit }) => {
  const style = statusStyles[project.statusColor];
  const teamNames = project.teamMemberIds
    .map((id) => members.find((m) => m.employeeId === id)?.name)
    .filter(Boolean) as string[];

  return (
    <article className={`rounded-2xl border ${style.border} bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-slate-400">{project.id}</p>
          <h3 className="mt-1 truncate text-lg font-bold text-slate-800 sm:text-xl">{project.name}</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-bold ${style.badge}`}>{project.status}</span>
          <button type="button" onClick={onEdit} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-500">
            Edit
          </button>
        </div>
      </div>

      <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1 sm:grid-cols-3">
        <InfoBox label="Sprint" value={project.sprint} />
        <InfoBox label="Team" value={teamNames.length > 0 ? teamNames.join(', ') : 'No members'} />
        <InfoBox label="Budget" value={project.budget} />
      </div>

      <div className="mt-4">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-sm text-slate-400">Overall Progress</span>
          <span className={`text-sm font-bold ${style.percentage}`}>{project.progress}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div className={`h-full rounded-full ${style.bar} transition-all duration-500`} style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }} />
        </div>
      </div>
    </article>
  );
};
