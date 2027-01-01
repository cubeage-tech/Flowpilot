import React, { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '../../config/api';
import { extractArray, getAuthHeaders, getCurrentUser, getUserDisplay } from './qaHelpers';

interface BugReport {
  id?: number;
  bugId: string;
  title: string;
  projectId?: number;
  linkedTaskId: string;
  environment: string;
  severity: string;
  assignedTo: string;
  createdBy?: string;
  stepsToReproduce: string;
  screenshot?: string;
  status?: string;
  createdAt?: string;
  filedDate?: string;
}

interface BugForm {
  bugId: string;
  bugTitle: string;
  projectId: string;
  linkedTaskId: string;
  environment: string;
  severity: string;
  assignedTo: string;
  stepsToReproduce: string;
  screenshot?: string;
}

interface BugReply {
  id: number;
  senderName: string;
  senderRole: string;
  message: string;
  createdAt?: string;
  time?: string;
}

interface Project {
  id: number;
  projectCode: string;
  projectName: string;
  teamMemberIds?: Array<number | string>;
}

interface Member {
  employeeId: number | string;
  name: string;
  email: string;
  role: string;
  designation: string;
  status: string;
}

const BUG_API_URL = apiUrl('/api/qa/bugs');
const PROJECT_API_URL = apiUrl('/api/pm/projects');
const SUPERADMIN_USERS_URL = apiUrl('/api/superadmin/users');

const EMPTY_FORM: BugForm = {
  bugId: '', bugTitle: '', projectId: '', linkedTaskId: '', environment: 'Dev',
  severity: 'Medium', assignedTo: '', stepsToReproduce: '', screenshot: '',
};

const LABEL_CLS = 'mb-2 block text-xs font-medium text-slate-600';
const FIELD_CLS = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-red-400 disabled:bg-slate-50';
const TH_CLS = 'px-3 py-3 text-left text-xs font-medium text-slate-500';

const severityBadge = (sev?: string, modal = false) => {
  const s = sev?.toLowerCase();
  if (modal) {
    if (s === 'critical') return 'bg-red-100 text-red-700';
    if (s === 'high') return 'bg-orange-100 text-orange-700';
    return 'bg-blue-100 text-blue-700';
  }
  if (s === 'critical' || s === 'high') return 'bg-red-50 text-red-500';
  if (s === 'medium') return 'bg-orange-50 text-orange-500';
  return 'bg-green-50 text-green-600';
};

const QABugReports: React.FC = () => {
  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [showMemberDropdown, setShowMemberDropdown] = useState(false);
  const [form, setForm] = useState<BugForm>(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [selectedBug, setSelectedBug] = useState<BugReport | null>(null);
  const [replies, setReplies] = useState<BugReply[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    const onSearch = (e: Event) => setGlobalSearch((e as CustomEvent<string>).detail || '');
    window.addEventListener('qa-global-search', onSearch);
    return () => window.removeEventListener('qa-global-search', onSearch);
  }, []);

  useEffect(() => {
    if (!success) return;
    const t = window.setTimeout(() => setSuccess(''), 4000);
    return () => window.clearTimeout(t);
  }, [success]);

  const loadBugs = async () => {
    try {
      setLoading(true);
      setError('');
      const createdBy = getUserDisplay(getCurrentUser()).userName;
      if (!createdBy || createdBy === 'QA User') { setBugs([]); return; }
      const res = await fetch(`${BUG_API_URL}/by-creator?createdBy=${encodeURIComponent(createdBy)}`, { headers: getAuthHeaders() });
      if (!res.ok) throw new Error((await res.text()) || `Failed to load bug reports (${res.status})`);
      const data = extractArray<BugReport>(await res.json());
      setBugs([...data].sort((a, b) => new Date(b.createdAt || b.filedDate || 0).getTime() - new Date(a.createdAt || a.filedDate || 0).getTime()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bug reports');
      setBugs([]);
    } finally {
      setLoading(false);
    }
  };

  const loadProjects = async () => {
    try {
      setLoadingProjects(true);
      const res = await fetch(PROJECT_API_URL, { headers: getAuthHeaders() });
      if (!res.ok) throw new Error((await res.text()) || `Failed to load projects (${res.status})`);
      setProjects(extractArray<Project>(await res.json()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => { loadBugs(); loadProjects(); }, []);

  const loadMembersForProject = async (project: Project) => {
    try {
      setLoadingMembers(true);
      setError('');
      setMembers([]);
      const ids = (project.teamMemberIds || []).map((id) => String(id).trim()).filter(Boolean);
      if (ids.length === 0) return;

      const res = await fetch(SUPERADMIN_USERS_URL, { headers: getAuthHeaders() });
      if (res.status === 401 || res.status === 403) throw new Error('Access denied while loading PM members. Please log in again.');
      if (!res.ok) throw new Error((await res.text()) || `Failed to load PM members (${res.status})`);
      const all = extractArray<Member>(await res.json(), ['users']);
      const matched = all.filter((m) => m.status?.toUpperCase() === 'ACTIVE' && ids.includes(String(m.employeeId).trim()));
      setMembers(Array.from(new Map(matched.map((m) => [String(m.employeeId), m])).values()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PM project members');
      setMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleProjectChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const projectId = e.target.value;
    setForm((prev) => ({ ...prev, projectId, assignedTo: '' }));
    setMemberSearch('');
    setShowMemberDropdown(false);
    setMembers([]);
    const project = projects.find((p) => String(p.id) === String(projectId));
    if (project) await loadMembersForProject(project);
  };

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError('Screenshot image size exceeds 5MB limit.');
    const reader = new FileReader();
    reader.onloadend = () => setForm((prev) => ({ ...prev, screenshot: reader.result as string }));
    reader.readAsDataURL(file);
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(EMPTY_FORM);
    setMembers([]);
    setMemberSearch('');
    setShowMemberDropdown(false);
    setError('');
  };

  const openBugDetails = async (bug: BugReport) => {
    setSelectedBug(bug);
    setReplies([]);
    setReplyText('');
    if (!bug.id) return;
    try {
      setLoadingReplies(true);
      const res = await fetch(`${BUG_API_URL}/${bug.id}/replies`, { headers: getAuthHeaders() });
      if (res.ok) setReplies(extractArray<BugReply>(await res.json()));
    } catch { /* ignore */ } finally {
      setLoadingReplies(false);
    }
  };

  const handleSendReply = async () => {
    if (!selectedBug?.id || !replyText.trim()) return;
    const senderName = getUserDisplay(getCurrentUser()).userName || 'QA Engineer';
    try {
      setSubmittingReply(true);
      const res = await fetch(`${BUG_API_URL}/${selectedBug.id}/replies`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ senderName, senderRole: 'QA_ENGINEER', message: replyText.trim() }),
      });
      if (!res.ok) throw new Error('Failed to post reply');
      const saved = await res.json();
      setReplies((prev) => [...prev, saved]);
      setReplyText('');
    } catch {
      alert('Failed to send reply. Please try again.');
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!form.bugId.trim() || !form.bugTitle.trim() || !form.projectId || !form.linkedTaskId.trim() || !form.assignedTo.trim() || !form.stepsToReproduce.trim()) {
      return setError('Please fill all required fields.');
    }
    const createdBy = getUserDisplay(getCurrentUser()).userName;
    if (!createdBy) return setError('Unable to identify the logged-in user. Please login again.');

    try {
      setSaving(true);
      const res = await fetch(BUG_API_URL, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          bugId: form.bugId.trim(),
          title: form.bugTitle.trim(),
          projectId: Number(form.projectId),
          linkedTaskId: form.linkedTaskId.trim(),
          environment: form.environment,
          severity: form.severity,
          assignedTo: form.assignedTo.trim(),
          createdBy,
          stepsToReproduce: form.stepsToReproduce.trim(),
          screenshot: form.screenshot || null,
          status: 'Open',
        }),
      });
      if (!res.ok) throw new Error((await res.text()) || `Failed to save bug report (${res.status})`);
      setSuccess('Bug successfully added.');
      closeForm();
      await loadBugs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save bug report');
    } finally {
      setSaving(false);
    }
  };

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return q ? members.filter((m) => [m.name, String(m.employeeId), m.designation, m.email].some((v) => v?.toLowerCase().includes(q))) : members;
  }, [members, memberSearch]);

  const filteredBugs = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return q ? bugs.filter((b) => [b.bugId, b.title, b.linkedTaskId, b.environment, b.severity, b.assignedTo, b.createdBy, b.status, b.stepsToReproduce].some((v) => String(v ?? '').toLowerCase().includes(q))) : bugs;
  }, [bugs, globalSearch]);

  const countByStatus = (s: string) => bugs.filter((b) => (b.status || (s === 'open' ? 'Open' : '')).toLowerCase() === s).length;
  const getProjectName = (projectId?: number) => {
    if (!projectId) return '—';
    const p = projects.find((x) => x.id === projectId);
    return p ? `${p.projectCode} - ${p.projectName}` : `Project ${projectId}`;
  };
  const formatDateTime = (bug: BugReport) => {
    const val = bug.createdAt || bug.filedDate;
    if (!val) return '—';
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  return (
    <div className="w-full">
      <div className="mb-6 flex justify-center">
        <button
          type="button"
          onClick={() => { setError(''); setSuccess(''); setForm({ ...EMPTY_FORM, bugId: `BUG-${String(bugs.length + 1).padStart(3, '0')}` }); setMembers([]); setMemberSearch(''); setShowMemberDropdown(false); setShowForm(true); }}
          className="rounded-lg bg-red-500 px-5 py-3 font-medium text-white transition-colors hover:bg-red-600"
        >
          + File Bug
        </button>
      </div>

      {success && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-xs text-white">✓</span>
            <span>{success}</span>
          </div>
          <button type="button" onClick={() => setSuccess('')} className="text-lg leading-none text-green-500 hover:text-green-700">×</button>
        </div>
      )}

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}

      {/* New Bug Form */}
      {showForm && (
        <div className="mb-6 rounded-xl border border-red-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">New Bug Report</h2>
              <p className="mt-1 text-sm text-slate-400">Enter the details of the bug</p>
            </div>
            <button type="button" onClick={closeForm} className="text-2xl leading-none text-slate-400 hover:text-slate-600">×</button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div><label className={LABEL_CLS}>BUG ID</label><input name="bugId" value={form.bugId} onChange={handleChange} className={FIELD_CLS} placeholder="BUG-090" /></div>
              <div><label className={LABEL_CLS}>BUG TITLE</label><input name="bugTitle" value={form.bugTitle} onChange={handleChange} className={FIELD_CLS} placeholder="Bug title" /></div>
              <div>
                <label className={LABEL_CLS}>PROJECT</label>
                <select name="projectId" value={form.projectId} onChange={handleProjectChange} disabled={loadingProjects} className={FIELD_CLS}>
                  <option value="">{loadingProjects ? 'Loading projects...' : 'Select Project'}</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.projectCode} - {p.projectName}</option>)}
                </select>
              </div>
              <div><label className={LABEL_CLS}>LINKED TASK ID</label><input name="linkedTaskId" value={form.linkedTaskId} onChange={handleChange} className={FIELD_CLS} placeholder="T-044" /></div>
              <div>
                <label className={LABEL_CLS}>ENVIRONMENT</label>
                <select name="environment" value={form.environment} onChange={handleChange} className={FIELD_CLS}>
                  {['Dev', 'Staging', 'Production'].map((env) => <option key={env} value={env}>{env}</option>)}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>SEVERITY</label>
                <select name="severity" value={form.severity} onChange={handleChange} className={FIELD_CLS}>
                  {['Low', 'Medium', 'High', 'Critical'].map((sev) => <option key={sev} value={sev}>{sev}</option>)}
                </select>
              </div>
              <div className="relative">
                <label className={LABEL_CLS}>ASSIGN TO</label>
                <input
                  type="text"
                  value={memberSearch}
                  disabled={!form.projectId}
                  onChange={(e) => { setMemberSearch(e.target.value); setForm((p) => ({ ...p, assignedTo: '' })); setShowMemberDropdown(true); }}
                  onFocus={() => form.projectId && setShowMemberDropdown(true)}
                  placeholder={!form.projectId ? 'Select project first' : loadingMembers ? 'Loading members...' : 'Search member...'}
                  className={FIELD_CLS}
                />
                {showMemberDropdown && form.projectId && (
                  <div className="absolute z-50 mt-1 max-h-56 w-full divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                    {loadingMembers ? (
                      <div className="p-3 text-sm text-slate-400">Loading members...</div>
                    ) : filteredMembers.length === 0 ? (
                      <div className="p-3 text-sm text-slate-400">{members.length === 0 ? 'No PM members assigned to this project' : 'No matching members found'}</div>
                    ) : filteredMembers.map((m) => (
                      <button
                        type="button"
                        key={String(m.employeeId)}
                        onClick={() => { setForm((p) => ({ ...p, assignedTo: m.name })); setMemberSearch(m.name); setShowMemberDropdown(false); }}
                        className="w-full px-3 py-2.5 text-left hover:bg-slate-50"
                      >
                        <div className="text-sm font-medium text-slate-700">{m.name}</div>
                        <div className="text-xs text-slate-400">{m.employeeId} · {m.designation}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4">
              <label className={LABEL_CLS}>STEPS TO REPRODUCE</label>
              <textarea name="stepsToReproduce" value={form.stepsToReproduce} onChange={handleChange} rows={4} className={`${FIELD_CLS} resize-none`} placeholder="Enter steps to reproduce the bug..." />
            </div>

            <div className="mt-4">
              <label className={LABEL_CLS}>ATTACH SCREENSHOT (OPTIONAL)</label>
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50">
                  <span>{form.screenshot ? 'Change Screenshot...' : 'Upload Screenshot (PNG, JPG)'}</span>
                  <input type="file" accept="image/*" onChange={handleScreenshotChange} className="hidden" />
                </label>
                {form.screenshot && (
                  <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                    <img src={form.screenshot} alt="Screenshot Preview" onClick={() => setPreviewImage(form.screenshot || null)} className="h-12 w-16 cursor-pointer rounded border border-slate-200 object-cover shadow-sm hover:opacity-90" />
                    <div className="text-xs">
                      <p className="font-semibold text-slate-700">Screenshot Attached</p>
                      <button type="button" onClick={() => setPreviewImage(form.screenshot || null)} className="text-blue-500 hover:underline">Preview full size</button>
                    </div>
                    <button type="button" onClick={() => setForm((p) => ({ ...p, screenshot: '' }))} className="ml-2 rounded px-2 py-1 text-xs font-semibold text-red-500 hover:bg-red-50 hover:text-red-700">Remove</button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button type="submit" disabled={saving} className="rounded-lg bg-red-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-60">
                {saving ? 'Saving...' : 'Submit Bug Report'}
              </button>
              <button type="button" onClick={closeForm} className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm text-slate-600 hover:bg-slate-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
        <span>{countByStatus('open')} open · {countByStatus('fixed')} in fix · {countByStatus('closed')} closed</span>
        <button type="button" onClick={loadBugs} className="hover:text-slate-600">Refresh</button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-400">Loading bug reports...</div>
        ) : filteredBugs.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mb-3 text-3xl text-slate-400">🐞</div>
            <p className="text-sm font-medium text-slate-700">{globalSearch ? 'No matching bug reports found' : 'No bug reports found'}</p>
            <p className="mt-1 text-xs text-slate-400">{globalSearch ? `No bugs match "${globalSearch}"` : 'Click "File Bug" to create a new bug report.'}</p>
          </div>
        ) : (
          <table className="w-full min-w-[1100px] text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                {['BUG ID', 'TITLE', 'PROJECT', 'SEVERITY', 'STATUS', 'LINKED TASK', 'ASSIGNEE', 'ENVIRONMENT', 'CREATED', 'SCREENSHOT / DISCUSSION'].map((h) => (
                  <th key={h} className={TH_CLS}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBugs.map((bug, i) => (
                <tr key={bug.id ?? `${bug.bugId}-${i}`} className="hover:bg-slate-50">
                  <td className="px-3 py-4 text-sm text-slate-600">{bug.bugId}</td>
                  <td className="px-3 py-4 text-sm text-slate-700"><span className="mr-2 text-emerald-500">🐞</span>{bug.title}</td>
                  <td className="px-3 py-4 text-sm text-slate-600">{getProjectName(bug.projectId)}</td>
                  <td className="px-3 py-4"><span className={`inline-flex rounded-md px-2 py-1 text-xs ${severityBadge(bug.severity)}`}>{bug.severity}</span></td>
                  <td className="px-3 py-4"><span className="inline-flex rounded-md bg-red-50 px-2 py-1 text-xs text-red-500">{bug.status || 'Open'}</span></td>
                  <td className="px-3 py-4 text-sm text-slate-600">{bug.linkedTaskId}</td>
                  <td className="px-3 py-4 text-sm text-slate-600">{bug.assignedTo}</td>
                  <td className="px-3 py-4 text-sm text-slate-600">{bug.environment}</td>
                  <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500">{formatDateTime(bug)}</td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <div className="flex items-center gap-2">
                      {bug.screenshot ? (
                        <button type="button" onClick={() => setPreviewImage(bug.screenshot || null)} className="inline-flex items-center gap-1.5 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100">🖼️ Screenshot</button>
                      ) : <span className="text-xs italic text-slate-400">No image</span>}
                      <button type="button" onClick={() => openBugDetails(bug)} className="inline-flex items-center gap-1.5 rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100">💬 Discussion</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Bug Details & Discussion Modal */}
      {selectedBug && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50 to-indigo-50/30 p-5">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <span className="rounded border border-red-200 bg-red-100 px-2 py-0.5 font-mono text-xs font-bold text-red-700">{selectedBug.bugId}</span>
                  <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">{selectedBug.environment}</span>
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${severityBadge(selectedBug.severity, true)}`}>{selectedBug.severity}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-800">{selectedBug.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">Project: {getProjectName(selectedBug.projectId)} · Task: {selectedBug.linkedTaskId}</p>
              </div>
              <button type="button" onClick={() => { setSelectedBug(null); setReplies([]); setReplyText(''); }} className="rounded-lg p-1 text-lg leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-600">✕</button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/70 bg-slate-50 p-3.5 text-xs">
                <div><span className="font-medium text-slate-500">Assigned Developer:</span><p className="mt-0.5 font-semibold text-slate-800">{selectedBug.assignedTo || 'Unassigned'}</p></div>
                <div><span className="font-medium text-slate-500">Reported by QA:</span><p className="mt-0.5 font-semibold text-slate-800">{selectedBug.createdBy || 'QA'}</p></div>
              </div>

              <div>
                <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">📋 Steps to Reproduce</h4>
                <div className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-700">{selectedBug.stepsToReproduce}</div>
              </div>

              {selectedBug.screenshot && (
                <div>
                  <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">🖼️ Attached Screenshot</h4>
                  <div onClick={() => setPreviewImage(selectedBug.screenshot || null)} className="group relative inline-block max-w-full cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                    <img src={selectedBug.screenshot} alt="Bug Screenshot" className="max-h-56 rounded-xl object-contain transition hover:opacity-90" />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">🔍 Click to enlarge</div>
                  </div>
                </div>
              )}

              <div className="border-t border-slate-200 pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">💬 Bug Discussion & Developer Collaboration</h4>
                  <span className="text-[11px] text-slate-400">{replies.length} message{replies.length === 1 ? '' : 's'}</span>
                </div>
                {loadingReplies ? (
                  <div className="py-6 text-center text-xs text-slate-400">Loading conversation...</div>
                ) : replies.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">No developer replies yet. You can post a message or clarification below.</div>
                ) : (
                  <div className="mb-4 max-h-60 space-y-3 overflow-y-auto pr-1">
                    {replies.map((r) => {
                      const isDev = r.senderRole?.toUpperCase().includes('DEV');
                      return (
                        <div key={r.id} className={`rounded-xl border p-3 text-xs ${isDev ? 'ml-4 border-indigo-200/80 bg-indigo-50/60' : 'mr-4 border-emerald-200/80 bg-emerald-50/60'}`}>
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className={`font-semibold ${isDev ? 'text-indigo-900' : 'text-emerald-900'}`}>{r.senderName}</span>
                              <span className={`rounded px-1.5 text-[10px] font-medium ${isDev ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'}`}>{isDev ? 'DEVELOPER' : 'QA ENGINEER'}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">{r.time || (r.createdAt ? new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '')}</span>
                          </div>
                          <p className="whitespace-pre-wrap leading-relaxed text-slate-700">{r.message}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Write a message to the developer..." rows={2} className="flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400" />
                  <button type="button" disabled={submittingReply || !replyText.trim()} onClick={handleSendReply} className="self-end rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50">
                    {submittingReply ? 'Sending...' : 'Send'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 bg-slate-50 p-4">
              <button type="button" onClick={() => { setSelectedBug(null); setReplies([]); setReplyText(''); }} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-100">Close</button>
            </div>
          </div>
        </div>
      )}

      {previewImage && (
        <div onClick={() => setPreviewImage(null)} className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="relative max-h-[90vh] max-w-4xl">
            <img src={previewImage} alt="Screenshot Preview" className="max-h-[85vh] max-w-full rounded-xl border border-white/10 object-contain shadow-2xl" />
            <button type="button" onClick={() => setPreviewImage(null)} className="absolute -right-3 -top-3 rounded-full bg-white p-2 text-slate-800 shadow-lg hover:bg-slate-100">✕</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default QABugReports;
