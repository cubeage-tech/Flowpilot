import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Layers, Plus, Play, CheckCircle2, Calendar, AlertCircle, Search, Trash2, Edit2, X, ExternalLink, Clock, Sparkles, Upload } from 'lucide-react';
import { apiUrl } from '../../config/api';
import {
  fetchProjects, fetchSprints, fetchBacklog, fetchBoard, createTask, deleteTask,
  startSprint, createSprint, addToSprint, removeFromSprint, fetchRequirementDocs,
  createRequirementDoc, updateRequirementDoc, deleteRequirementDoc, uploadRequirementFile,
  STATUS_LABEL, type Card, type Project, type Sprint, type Member, type Priority, type RequirementDoc, type TaskStatus,
} from './scrumApi';

const DOC_TYPES = ['PRD (Product Requirements)', 'BRD (Business Requirements)', 'Technical Architecture', 'API Specification', 'User Stories & Personas'];
const DOC_STATUSES = ['Draft', 'In Review', 'Approved'];
const PRIORITIES: Priority[] = ['LOWEST', 'LOW', 'MEDIUM', 'HIGH', 'HIGHEST'];
const EMPTY_STORY = { userStoryId: '', title: '', description: '', acceptanceCriteria: '', storyPoints: '3', priority: 'MEDIUM' as Priority, status: 'TODO' as TaskStatus, assigneeId: '', dueDate: '' };
const EMPTY_DOC = { title: '', docType: 'PRD (Product Requirements)', version: 'v1.0', status: 'Draft', content: '', fileUrl: '' };
const MODAL_OVERLAY = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4';
const INPUT = 'w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500';
const LBL = 'mb-1 block text-[11px] font-bold text-slate-600';

export const ScrumBacklogs: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'stories' | 'docs'>('stories');
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | ''>('');
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [backlogCards, setBacklogCards] = useState<Card[]>([]);
  const [sprintCards, setSprintCards] = useState<Record<number, Card[]>>({});
  const [members, setMembers] = useState<Member[]>([]);
  const [docs, setDocs] = useState<RequirementDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [showStoryModal, setShowStoryModal] = useState(false);
  const [targetSprintId, setTargetSprintId] = useState<number | ''>('');
  const [storyForm, setStoryForm] = useState(EMPTY_STORY);
  const [memberSearch, setMemberSearch] = useState('');
  const [showSprintModal, setShowSprintModal] = useState(false);
  const [sprintForm, setSprintForm] = useState({ name: '', goal: '', durationDays: '14', capacityPoints: '30' });
  const [showDocModal, setShowDocModal] = useState(false);
  const [editingDocId, setEditingDocId] = useState<number | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadedDocName, setUploadedDocName] = useState('');
  const [docForm, setDocForm] = useState(EMPTY_DOC);

  const loadData = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const pid = selectedProjectId === '' ? undefined : selectedProjectId;
      const [projList, sprintList, backlogList] = await Promise.all([
        fetchProjects().catch(() => []), fetchSprints(pid).catch(() => []), fetchBacklog().catch(() => []),
      ]);
      setProjects(projList); setSprints(sprintList); setBacklogCards(backlogList);
      const sprintMap: Record<number, Card[]> = {};
      const memberMap = new Map<number, Member>();
      await Promise.all(sprintList.map(async (s) => {
        try {
          const board = await fetchBoard({ sprintId: s.id });
          sprintMap[s.id] = board.columns.flatMap((col) => col.cards.filter((c) => c.id > 0));
          board.members?.forEach((m) => memberMap.set(m.id, m));
        } catch { sprintMap[s.id] = []; }
      }));
      setSprintCards(sprintMap);
      if (memberMap.size > 0) setMembers(Array.from(memberMap.values()));
      try { setDocs(await fetchRequirementDocs(pid)); } catch { setDocs([]); }
    } catch (err: any) { setError(err?.message || 'Could not load backlog information'); }
    finally { setLoading(false); }
  }, [selectedProjectId]);

  useEffect(() => { void loadData(); }, [loadData]);

  const notify = (msg: string) => { setSuccess(msg); setTimeout(() => setSuccess(''), 4000); };

  const filteredBacklog = useMemo(() => {
    const q = search.toLowerCase();
    return backlogCards.filter((c) =>
      (!q || c.title.toLowerCase().includes(q) || c.taskKey.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)) &&
      (priorityFilter === 'ALL' || c.priority === priorityFilter)
    );
  }, [backlogCards, search, priorityFilter]);

  const submitStoryWithStatus = async (statusOverride?: TaskStatus) => {
    if (!storyForm.title.trim()) { alert('Story title is required'); return; }
    const st = statusOverride ?? storyForm.status;
    setBusyAction('create_story'); setError('');
    try {
      const desc = storyForm.acceptanceCriteria.trim()
        ? `${storyForm.description.trim()}\n\nAcceptance Criteria:\n${storyForm.acceptanceCriteria.trim()}`
        : storyForm.description.trim();
      const created = await createTask({
        userStoryId: storyForm.userStoryId.trim() || null, title: storyForm.title.trim(),
        description: desc || null, priority: storyForm.priority, status: st, workType: 'STORY',
        storyPoints: storyForm.storyPoints ? Number(storyForm.storyPoints) : undefined,
        assigneeId: storyForm.assigneeId ? Number(storyForm.assigneeId) : null,
        dueDate: storyForm.dueDate || null, sprintId: targetSprintId !== '' ? Number(targetSprintId) : null,
      });
      notify(`User story ${created.taskKey} added to ${targetSprintId !== '' ? 'Sprint' : 'Product Backlog'} (${STATUS_LABEL[st]})!`);
      setShowStoryModal(false); setStoryForm(EMPTY_STORY); setTargetSprintId(''); await loadData();
    } catch (err: any) { setError(err?.message || 'Failed to create user story'); }
    finally { setBusyAction(null); }
  };

  const handleAssignToSprint = async (taskId: number, sprintId: number) => {
    setBusyAction(`assign_${taskId}`);
    try { await addToSprint(sprintId, [taskId]); notify('Task moved into Sprint! It will appear on the Scrum Board.'); await loadData(); }
    catch (err: any) { setError(err?.message || 'Failed to assign task to sprint'); }
    finally { setBusyAction(null); }
  };

  const handleMoveToBacklog = async (taskId: number, sprintId: number) => {
    setBusyAction(`unassign_${taskId}`);
    try { await removeFromSprint(sprintId, [taskId]); notify('Task moved back to Product Backlog.'); await loadData(); }
    catch (err: any) { setError(err?.message || 'Failed to move task to backlog'); }
    finally { setBusyAction(null); }
  };

  const handleStartSprint = async (s: Sprint) => {
    setBusyAction(`start_${s.id}`);
    try { await startSprint(s.id); notify(`Sprint ${s.name} is now ACTIVE! All its tasks are live on the Scrum Board.`); await loadData(); }
    catch (err: any) { setError(err?.message || 'Failed to start sprint'); }
    finally { setBusyAction(null); }
  };

  const handleCreateSprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sprintForm.name.trim()) { alert('Sprint name is required'); return; }
    setBusyAction('create_sprint');
    try {
      const today = new Date();
      const days = Number(sprintForm.durationDays) || 14;
      const created = await createSprint({
        name: sprintForm.name.trim(), goal: sprintForm.goal.trim() || null,
        startDate: today.toISOString().slice(0, 10), endDate: new Date(today.getTime() + days * 86400000).toISOString().slice(0, 10),
        durationDays: days, capacityPoints: Number(sprintForm.capacityPoints) || 30,
        projectId: selectedProjectId === '' ? null : Number(selectedProjectId),
      });
      notify(`Sprint "${created.name}" created! Now add & assign tasks to it, then click Start Sprint.`);
      setShowSprintModal(false); setSprintForm({ name: '', goal: '', durationDays: '14', capacityPoints: '30' }); await loadData();
    } catch (err: any) { setError(err?.message || 'Failed to create sprint'); }
    finally { setBusyAction(null); }
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!window.confirm('Are you sure you want to delete this backlog story?')) return;
    try { await deleteTask(taskId); notify('Story removed.'); await loadData(); }
    catch (err: any) { setError(err?.message || 'Failed to delete task'); }
  };

  const handleSaveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docForm.title.trim()) { alert('Title is required'); return; }
    setBusyAction('save_doc');
    try {
      const payload = { ...docForm, title: docForm.title.trim(), projectId: selectedProjectId === '' ? null : Number(selectedProjectId) };
      if (editingDocId) { await updateRequirementDoc(editingDocId, payload); notify('Document updated successfully.'); }
      else { await createRequirementDoc({ ...payload, createdBy: 'Scrum Master' }); notify('New Requirements Document created!'); }
      setShowDocModal(false); setEditingDocId(null); setUploadedDocName(''); setDocForm(EMPTY_DOC); await loadData();
    } catch (err: any) { setError(err?.message || 'Failed to save document'); }
    finally { setBusyAction(null); }
  };

  const handleEditDoc = (d: RequirementDoc) => {
    setEditingDocId(d.id);
    setDocForm({ title: d.title, docType: d.docType || 'PRD (Product Requirements)', version: d.version || 'v1.0', status: d.status || 'Draft', content: d.content || '', fileUrl: d.fileUrl || '' });
    setShowDocModal(true);
  };

  const handleDeleteDoc = async (docId: number) => {
    if (!window.confirm('Delete this requirements document?')) return;
    try { await deleteRequirementDoc(docId); notify('Document deleted.'); await loadData(); }
    catch (err: any) { setError(err?.message || 'Failed to delete document'); }
  };

  const filteredMembers = members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    return !q || m.name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q) || m.role?.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4 pb-6">
      {loading && <div className="flex justify-end"><span className="text-xs text-slate-400 animate-pulse">Syncing backlog data...</span></div>}
      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 shadow-sm animate-fade-in">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" /><span>{success}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          <div className="flex items-center gap-2"><AlertCircle size={15} className="shrink-0 text-rose-500" /><span>{error}</span></div>
          <button type="button" onClick={() => setError('')} className="text-rose-400 hover:text-rose-600"><X size={14} /></button>
        </div>
      )}

      <div className="rounded-xl border border-emerald-200/90 bg-gradient-to-r from-emerald-50/80 via-teal-50/50 to-white p-3.5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-700"><Sparkles size={16} /></div>
          <div>
            <h3 className="text-xs font-extrabold text-emerald-950 uppercase tracking-wide">Scrum Master Sprint Flow</h3>
            <p className="text-[11px] text-emerald-800 font-medium">
              1. <strong>Add Sprint</strong> ➔ 2. <strong>Add & Assign Tasks</strong> ➔ 3. <strong>Start Sprint</strong> (Commitment frozen) ➔ <strong>Appears directly on Scrum Board!</strong>
            </p>
          </div>
        </div>
        <button type="button" onClick={() => { setTargetSprintId(''); setShowStoryModal(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 shadow-sm transition">
          <Plus size={14} /> + Add User Story
        </button>
      </div>

      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-500">Project:</span>
          <select value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value === '' ? '' : Number(e.target.value))} className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500 focus:bg-white">
            <option value="">All Projects</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.code || 'PRJ'} • {p.name}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 border-slate-200 sm:border-l sm:pl-3">
          {([['stories', Layers, 'User Stories & Backlog', backlogCards.length], ['docs', FileText, 'Requirements Documents', docs.length]] as const).map(([id, Icon, label, count]) => (
            <button key={id} type="button" onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition ${activeTab === id ? 'bg-emerald-500/10 text-emerald-800 border border-emerald-500/30' : 'text-slate-600 hover:bg-slate-50'}`}>
              <Icon size={14} /><span>{label}</span>
              <span className="rounded-full bg-slate-200/80 px-1.5 py-0.2 text-[10px] text-slate-700">{count}</span>
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'stories' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input type="text" placeholder="Search stories, acceptance criteria, keys..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-700 outline-none focus:border-emerald-500" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Priority:</span>
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-emerald-500">
                <option value="ALL">All Priorities</option>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">Product Backlog ({filteredBacklog.length} items)</h3>
              <p className="text-[11px] text-slate-400">User stories and requirements waiting to be planned into a sprint.</p>
            </div>
            {filteredBacklog.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">No unassigned user stories in product backlog. All work is planned into sprints!</div>
            ) : (
              <div className="rounded-xl border border-slate-200/90 bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
                {filteredBacklog.map((s) => (
                  <div key={s.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 hover:bg-slate-50/50 transition">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 rounded bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-800 border border-amber-200">{s.taskKey}</span>
                      <div>
                        <h5 className="text-xs font-bold text-slate-900">{s.title}</h5>
                        {s.description && <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">{s.description}</p>}
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                          <span className={`rounded px-1.5 py-0.2 font-bold ${s.priority === 'HIGHEST' ? 'bg-red-50 text-red-600' : s.priority === 'HIGH' ? 'bg-orange-50 text-orange-600' : 'bg-slate-100 text-slate-600'}`}>{s.priority}</span>
                          <span>•</span><span className="font-semibold text-slate-700">{s.storyPoints ?? 0} pts</span>
                          {s.dueDate && <><span>•</span><span>Due {s.dueDate}</span></>}
                          {s.assigneeName && <><span>•</span><span>Assigned to {s.assigneeName}</span></>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                      <select defaultValue="" onChange={(e) => { if (e.target.value) void handleAssignToSprint(s.id, Number(e.target.value)); }} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 outline-none hover:bg-white focus:border-emerald-500">
                        <option value="" disabled>Move to Sprint…</option>
                        {sprints.map((sp) => <option key={sp.id} value={sp.id}>{sp.name} ({sp.status})</option>)}
                      </select>
                      <button type="button" onClick={() => void handleDeleteTask(s.id)} className="rounded p-1 text-slate-400 hover:text-rose-600" title="Delete story"><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 pt-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <span>Sprints Backlog ({sprints.length})</span>
              <span className="text-[11px] font-normal text-slate-400">— Start a sprint to run its tasks directly on the Scrum Board</span>
            </h3>
            {sprints.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center">
                <p className="text-xs text-slate-500">No sprints created yet for this scope.</p>
                <button type="button" onClick={() => setShowSprintModal(true)} className="mt-3 inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"><Plus size={13} /> Create First Sprint</button>
              </div>
            ) : sprints.map((sp) => {
              const tasks = sprintCards[sp.id] || [];
              const totalPts = tasks.reduce((a, t) => a + (t.storyPoints || 0), 0);
              const isRunning = sp.status === 'ACTIVE';
              return (
                <div key={sp.id} className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex items-start sm:items-center gap-3">
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase ${isRunning ? 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/30' : 'bg-slate-200/70 text-slate-600 border border-slate-300/40'}`}>
                        {isRunning ? '● RUNNING ON BOARD' : 'PLANNED'}
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">{sp.name}{sp.goal && <span className="font-normal text-xs text-slate-500">— {sp.goal}</span>}</h4>
                        <div className="flex items-center gap-3 mt-0.5 text-[11px] text-slate-400">
                          <span className="flex items-center gap-1"><Calendar size={12} />{sp.startDate || 'No start'} → {sp.endDate || 'No end'}</span>
                          <span>•</span><span>{tasks.length} tasks</span><span>•</span><span className="font-semibold text-slate-700">{totalPts} story pts</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button type="button" onClick={() => { setTargetSprintId(sp.id); setShowStoryModal(true); }} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"><Plus size={13} /> Add Task</button>
                      {sp.status === 'PLANNED' && (
                        <button type="button" disabled={busyAction === `start_${sp.id}`} onClick={() => void handleStartSprint(sp)} className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm transition">
                          <Play size={12} />{busyAction === `start_${sp.id}` ? 'Starting…' : 'Start Sprint'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {tasks.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">Sprint is empty. Add tasks or pull stories from the Product Backlog above.</div>
                    ) : tasks.map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-3 p-3 transition hover:bg-slate-50/50">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="shrink-0 text-xs font-bold text-slate-500">{t.taskKey}</span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{t.title}</p>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                              <span className="rounded bg-slate-100 px-1.5 py-0.2 font-semibold text-slate-700">{t.status}</span>
                              <span>•</span><span>{t.storyPoints ?? 0} pts</span>
                              {t.dueDate && <><span>•</span><span className="flex items-center gap-1 text-amber-700"><Clock size={11} /> Due {t.dueDate}</span></>}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {t.assigneeName ? <span className="text-[11px] font-medium text-slate-600 bg-slate-100 rounded px-2 py-0.5">👤 {t.assigneeName}</span> : <span className="text-[11px] font-medium text-slate-400 italic">Unassigned</span>}
                          <button type="button" title="Move back to Product Backlog" onClick={() => void handleMoveToBacklog(t.id, sp.id)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 text-xs">Move to Backlog</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'docs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">Project Requirements & Specifications</h3>
              <p className="text-[11px] text-slate-500">PRDs, architecture diagrams, user personas, and acceptance criteria documents.</p>
            </div>
            <button type="button" onClick={() => { setEditingDocId(null); setDocForm(EMPTY_DOC); setShowDocModal(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"><Plus size={14} /> + Add Requirement Doc</button>
          </div>
          {docs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-12 text-center">
              <FileText size={32} className="mx-auto text-slate-300 mb-2" />
              <h4 className="text-sm font-bold text-slate-800">No Requirements Documents Added</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">Store product requirement documents, architecture outlines, and specifications for your sprints.</p>
              <button type="button" onClick={() => setShowDocModal(true)} className="mt-4 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700">+ Create Requirement Document</button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {docs.map((d) => (
                <div key={d.id} className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm hover:shadow-md transition">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded bg-teal-50 px-2 py-0.5 text-[10px] font-extrabold text-teal-800 border border-teal-200">{d.docType || 'PRD'}</span>
                      <span className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${d.status === 'Approved' ? 'bg-emerald-50 text-emerald-700' : d.status === 'In Review' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{d.status || 'Draft'}</span>
                    </div>
                    <h4 className="mt-2.5 text-sm font-bold text-slate-900">{d.title}</h4>
                    <p className="mt-0.5 text-[10px] text-slate-400 font-medium">Version: {d.version || 'v1.0'} • Project: {d.projectName || 'General'}</p>
                    {d.content && <p className="mt-2 text-xs text-slate-600 line-clamp-3 bg-slate-50 p-2 rounded-md">{d.content}</p>}
                    {d.fileUrl && (
                      <a href={d.fileUrl.startsWith('/') ? apiUrl(d.fileUrl) : d.fileUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:underline">
                        <ExternalLink size={12} /> View Attached Spec / Document
                      </a>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                    <span>By {d.createdBy || 'Scrum Master'}</span>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => handleEditDoc(d)} className="rounded p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100" title="Edit doc"><Edit2 size={13} /></button>
                      <button type="button" onClick={() => void handleDeleteDoc(d.id)} className="rounded p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Delete doc"><Trash2 size={13} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showStoryModal && (
        <div className={MODAL_OVERLAY}>
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">{targetSprintId ? 'Add Task to Sprint' : 'Create User Story'}</h3>
                <p className="text-[11px] text-slate-500">Stories added to a sprint will appear on the Scrum Board when started.</p>
              </div>
              <button type="button" onClick={() => setShowStoryModal(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={16} /></button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); void submitStoryWithStatus(); }} className="mt-4 space-y-3">
              <div>
                <label className={LBL}>Assign To Sprint / Backlog</label>
                <select value={targetSprintId} onChange={(e) => setTargetSprintId(e.target.value === '' ? '' : Number(e.target.value))} className={`${INPUT} font-semibold`}>
                  <option value="">Product Backlog (Unassigned)</option>
                  {sprints.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.status === 'ACTIVE' ? 'Live on Board' : 'Planned Sprint'})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label className={LBL}>User Story ID</label><input type="text" placeholder="e.g. US-101" value={storyForm.userStoryId} onChange={(e) => setStoryForm({ ...storyForm, userStoryId: e.target.value })} className={INPUT} /></div>
                <div className="sm:col-span-2"><label className={LBL}>Story Title *</label><input type="text" required placeholder="e.g. As a customer, I want to filter products by category..." value={storyForm.title} onChange={(e) => setStoryForm({ ...storyForm, title: e.target.value })} className={INPUT} /></div>
              </div>
              <div><label className={LBL}>Description / User Narrative</label><textarea rows={2} placeholder="Details, user motivations, scope..." value={storyForm.description} onChange={(e) => setStoryForm({ ...storyForm, description: e.target.value })} className={INPUT} /></div>
              <div><label className={LBL}>Acceptance Criteria</label><textarea rows={2} placeholder="Given... When... Then..." value={storyForm.acceptanceCriteria} onChange={(e) => setStoryForm({ ...storyForm, acceptanceCriteria: e.target.value })} className={INPUT} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className={LBL}>Story Points</label><input type="number" min="1" value={storyForm.storyPoints} onChange={(e) => setStoryForm({ ...storyForm, storyPoints: e.target.value })} className={INPUT} /></div>
                <div><label className={LBL}>Priority</label><select value={storyForm.priority} onChange={(e) => setStoryForm({ ...storyForm, priority: e.target.value as Priority })} className={INPUT}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-600">Assign To Team Member</label>
                    <input type="text" placeholder="Search member..." value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} className="text-[11px] px-2 py-0.5 border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 w-32" />
                  </div>
                  <select value={storyForm.assigneeId} onChange={(e) => setStoryForm({ ...storyForm, assigneeId: e.target.value })} className={INPUT}>
                    <option value="">Unassigned</option>
                    {filteredMembers.map((m) => <option key={m.id} value={m.id}>{m.name || m.email} ({m.role || 'Member'})</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 text-[11px] font-bold text-slate-600 flex items-center justify-between"><span>Due Date</span><span className="text-[10px] text-slate-400 font-normal italic">(Optional)</span></label>
                  <input type="date" value={storyForm.dueDate} onChange={(e) => setStoryForm({ ...storyForm, dueDate: e.target.value })} className={INPUT} />
                </div>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="mb-2 text-[11px] font-bold text-slate-600">Create directly in status</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['TODO', 'IN_PROGRESS', 'TESTING', 'DONE', 'BLOCKED', 'BACKLOG'] as TaskStatus[]).map((st) => (
                    <button key={st} type="button" disabled={busyAction === 'create_story'} onClick={() => void submitStoryWithStatus(st)} className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-60 cursor-pointer transition-colors">
                      + {STATUS_LABEL[st]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 mt-4">
                <button type="button" onClick={() => setShowStoryModal(false)} className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={busyAction === 'create_story'} className="rounded-md bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">{busyAction === 'create_story' ? 'Saving…' : 'Save Story'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSprintModal && (
        <div className={MODAL_OVERLAY}>
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div><h3 className="text-sm font-extrabold text-slate-900">Add New Sprint</h3><p className="text-[11px] text-slate-500">Step 1: Create a sprint, then add & assign tasks before starting.</p></div>
              <button type="button" onClick={() => setShowSprintModal(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={16} /></button>
            </div>
            <form onSubmit={handleCreateSprint} className="mt-4 space-y-3">
              <div><label className={LBL}>Sprint Name *</label><input type="text" required placeholder="e.g. Sprint 14 - Checkout & Cart Flow" value={sprintForm.name} onChange={(e) => setSprintForm({ ...sprintForm, name: e.target.value })} className={INPUT} /></div>
              <div><label className={LBL}>Sprint Goal</label><input type="text" placeholder="e.g. Deliver payment integration and responsive checkout" value={sprintForm.goal} onChange={(e) => setSprintForm({ ...sprintForm, goal: e.target.value })} className={INPUT} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={LBL}>Duration (Days)</label><input type="number" min="1" value={sprintForm.durationDays} onChange={(e) => setSprintForm({ ...sprintForm, durationDays: e.target.value })} className={INPUT} /></div>
                <div><label className={LBL}>Capacity Points</label><input type="number" min="1" value={sprintForm.capacityPoints} onChange={(e) => setSprintForm({ ...sprintForm, capacityPoints: e.target.value })} className={INPUT} /></div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 mt-4">
                <button type="button" onClick={() => setShowSprintModal(false)} className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={busyAction === 'create_sprint'} className="rounded-md bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">{busyAction === 'create_sprint' ? 'Creating…' : 'Create Sprint'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDocModal && (
        <div className={MODAL_OVERLAY}>
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div><h3 className="text-sm font-extrabold text-slate-900">{editingDocId ? 'Edit Requirements Document' : 'New Requirements Document'}</h3><p className="text-[11px] text-slate-500">Define PRDs, technical specs, and acceptance criteria for projects.</p></div>
              <button type="button" onClick={() => setShowDocModal(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveDoc} className="mt-4 space-y-3">
              <div><label className={LBL}>Document Title *</label><input type="text" required placeholder="e.g. User Authentication & JWT Flow Specification" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className={INPUT} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label className={LBL}>Doc Type</label><select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })} className={INPUT}>{DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></div>
                <div><label className={LBL}>Version</label><input type="text" placeholder="v1.0" value={docForm.version} onChange={(e) => setDocForm({ ...docForm, version: e.target.value })} className={INPUT} /></div>
                <div><label className={LBL}>Status</label><select value={docForm.status} onChange={(e) => setDocForm({ ...docForm, status: e.target.value })} className={INPUT}>{DOC_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}</select></div>
              </div>
              <div><label className={LBL}>Requirements Details & Content</label><textarea rows={4} placeholder="Outline feature specifications, business rules, acceptance criteria..." value={docForm.content} onChange={(e) => setDocForm({ ...docForm, content: e.target.value })} className={INPUT} /></div>
              <div>
                <label className={LBL}>Upload Document (Optional)</label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer transition">
                    <Upload size={13} aria-hidden="true" /><span>{uploadingDoc ? 'Uploading…' : 'Choose file to upload'}</span>
                    <input type="file" className="sr-only" disabled={uploadingDoc} onChange={async (e) => {
                      const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
                      setUploadingDoc(true); setError('');
                      try { const res = await uploadRequirementFile(file); setDocForm((p) => ({ ...p, fileUrl: res.fileUrl })); setUploadedDocName(res.fileName); }
                      catch (err: any) { setError(err?.message || 'Failed to upload document'); }
                      finally { setUploadingDoc(false); }
                    }} />
                  </label>
                  {uploadedDocName && <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5 truncate max-w-[220px]">Uploaded: {uploadedDocName}</span>}
                </div>
              </div>
              <div><label className={LBL}>External Specification Link / Attachment URL (Optional)</label><input type="text" placeholder="https://docs.google.com/document/d/... or uploaded file path" value={docForm.fileUrl} onChange={(e) => setDocForm({ ...docForm, fileUrl: e.target.value })} className={INPUT} /></div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 mt-4">
                <button type="button" onClick={() => setShowDocModal(false)} className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={busyAction === 'save_doc'} className="rounded-md bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">{busyAction === 'save_doc' ? 'Saving…' : 'Save Document'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScrumBacklogs;
