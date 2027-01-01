import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { apiUrl } from '../../config/api';
import { extractArray, getAxiosConfig, getCurrentUser, normalize, QA_ERROR_BOX_CLS, type StoredUser } from './qaHelpers';

interface TestCase {
  id: number;
  testId: string;
  title: string;
  type: string;
  linkedTask: string;
  priority: string;
  status: string;
  assignedTo?: string | number;
  assignedToId?: string | number;
  assignedUserId?: string | number;
  assignedToEmail?: string;
  project?: string;
  createdAt?: string;
}

type TestStatus = 'Passed' | 'Failed' | 'In Testing' | 'Pending' | 'Blocked';

const API_URL = apiUrl('/api/qa/test-cases');
const PRIORITY_CLS: Record<string, string> = {
  High: 'bg-[#fff0f0] text-[#ff3b3b]',
  Medium: 'bg-[#fff7e8] text-[#e99a00]',
  Low: 'bg-[#eef7ff] text-[#4388d8]',
};
const STATUS_CLS: Record<string, string> = {
  Passed: 'bg-[#eafaf2] text-[#20c978]',
  'In Testing': 'bg-[#fff6e7] text-[#e99a00]',
  Failed: 'bg-[#fff0f0] text-[#ff3b3b]',
  Blocked: 'bg-[#fff0f0] text-[#ff3b3b]',
};
const ACTIONS: Array<{ status: TestStatus; label: string; cls: string }> = [
  { status: 'In Testing', label: 'In Test', cls: 'border-[#fed7aa] bg-[#fffaf0] text-[#ea580c]' },
  { status: 'Passed', label: 'Pass', cls: 'border-[#b9ead4] bg-[#f0fbf6] text-[#20b978]' },
  { status: 'Failed', label: 'Fail', cls: 'border-[#ffc9c9] bg-[#fff4f4] text-[#ff4b4b]' },
];

const strictBelongsToUser = (tc: TestCase, user: StoredUser | null): boolean => {
  if (!user) return false;
  const uid = user.id ?? user.userId ?? user.employeeId;
  const email = user.email ? normalize(user.email) : '';
  const name = normalize(user.name || user.fullName || user.username || '');
  const targetId = tc.assignedUserId ?? tc.assignedToId;
  const targetEmail = tc.assignedToEmail ? normalize(tc.assignedToEmail) : '';

  if (targetId != null && String(targetId).trim() !== '' && uid != null && String(uid).trim() !== '') {
    return String(targetId).trim() === String(uid).trim();
  }
  if (targetEmail && email) return targetEmail === email;
  if (tc.assignedTo && String(tc.assignedTo).includes('@') && email) return normalize(tc.assignedTo) === email;
  if (targetEmail || (targetId != null && String(targetId).trim() !== '')) return false;
  return Boolean(tc.assignedTo && name && normalize(tc.assignedTo) === name);
};

const formatDate = (createdAt?: string) => {
  if (!createdAt) return '-';
  const d = new Date(createdAt);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const ActionButtons = ({
  tc, updatingId, onUpdate, mobile,
}: { tc: TestCase; updatingId: number | null; onUpdate: (id: number, s: TestStatus) => void; mobile?: boolean }) => (
  <div className={`flex items-center ${mobile ? 'mt-3 gap-2 border-t border-[#eeeeee] pt-3' : 'gap-1.5'}`}>
    {ACTIONS.filter((a) => tc.status !== a.status).map((a) => (
      <button
        key={a.status}
        type="button"
        disabled={updatingId === tc.id}
        onClick={() => onUpdate(tc.id, a.status)}
        className={`${mobile ? 'h-[26px] px-3' : 'h-6 px-2'} rounded-[6px] border text-[9px] font-semibold ${a.cls}`}
      >
        {updatingId === tc.id ? '...' : a.label}
      </button>
    ))}
  </div>
);

const QATestCases = () => {
  const [allTestCases, setAllTestCases] = useState<TestCase[]>([]);
  const [filterMode, setFilterMode] = useState<'myTasks' | 'all'>('myTasks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [currentUser, setCurrentUser] = useState<StoredUser | null>(() => getCurrentUser());

  const loadTestCases = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setCurrentUser(getCurrentUser());
      const res = await axios.get(API_URL, getAxiosConfig());
      setAllTestCases(extractArray<TestCase>(res.data));
    } catch (err: any) {
      const s = err?.response?.status;
      setError(s === 401 ? 'Authentication required. Please login again.' : s === 403 ? 'Access denied. Please login again.' : 'Failed to load test cases.');
      setAllTestCases([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadTestCases(); }, [loadTestCases]);

  const myCount = allTestCases.filter((tc) => strictBelongsToUser(tc, currentUser)).length;
  const testCases = filterMode === 'all' ? allTestCases : allTestCases.filter((tc) => strictBelongsToUser(tc, currentUser));

  const updateStatus = async (id: number, status: TestStatus) => {
    try {
      setUpdatingId(id);
      setError('');
      const res = await axios.put(`${API_URL}/${id}/status`, { status }, getAxiosConfig());
      const next = (res.data as TestCase)?.status || status;
      setAllTestCases((prev) => prev.map((tc) => (tc.id === id ? { ...tc, status: next } : tc)));
    } catch (err: any) {
      const s = err?.response?.status;
      setError(s === 401 ? 'Authentication required. Please login again.' : s === 403 ? 'Access denied. You cannot update this test case.' : 'Failed to update test case status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const tabBtnCls = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${active ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`;

  return (
    <div className="w-full">
      {error && <div className={`${QA_ERROR_BOX_CLS} font-medium`}>{error}</div>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setFilterMode('myTasks')} className={tabBtnCls(filterMode === 'myTasks')}>My Assigned Tasks ({myCount})</button>
          <button type="button" onClick={() => setFilterMode('all')} className={tabBtnCls(filterMode === 'all')}>All Team Tasks ({allTestCases.length})</button>
        </div>
        <div className="flex items-center gap-3">
          {currentUser && (
            <span className="text-[11px] text-slate-400">
              Logged in as: <strong className="text-slate-700">{currentUser.name || currentUser.fullName || currentUser.username || currentUser.email}</strong>
            </span>
          )}
          <button type="button" onClick={loadTestCases} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50">
            {loading ? 'Syncing...' : 'Sync Tasks'}
          </button>
        </div>
      </div>

      {testCases.length === 0 && !loading && (
        <div className="my-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
          <p className="mb-1 text-sm font-semibold text-slate-700">{filterMode === 'myTasks' ? 'No test tasks assigned to you right now' : 'No test tasks found'}</p>
          <p className="mb-4 max-w-sm text-xs text-slate-500">
            {filterMode === 'myTasks' ? 'Tasks assigned to you by the Scrum Master will automatically appear here.' : 'Tasks created in the Scrum Board will be automatically synchronized here.'}
          </p>
          {filterMode === 'myTasks' && allTestCases.length > 0 && (
            <button type="button" onClick={() => setFilterMode('all')} className="cursor-pointer rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700">
              View All {allTestCases.length} Team Tasks
            </button>
          )}
        </div>
      )}

      {/* Desktop */}
      <div className="hidden w-full overflow-x-auto md:block">
        <div className="min-w-[1050px] overflow-hidden rounded-[12px] border border-[#e5e7eb] bg-white shadow-[0_2px_8px_rgba(17,24,39,0.05)]">
          <div className="grid h-[40px] grid-cols-[110px_minmax(300px,1fr)_120px_130px_110px_120px_100px_95px] items-center border-b border-[#e5e7eb] px-3">
            {['TEST ID', 'TEST TITLE', 'TYPE', 'LINKED TASK', 'PRIORITY', 'STATUS', 'DATE', 'ACTION'].map((h) => (
              <div key={h} className="text-[9px] font-semibold uppercase tracking-[0.06em] text-[#7c8796]">{h}</div>
            ))}
          </div>
          {loading ? (
            <div className="py-10 text-center text-[10px] text-[#9aa8bb]">Loading test cases...</div>
          ) : testCases.length === 0 && !error ? (
            <div className="py-10 text-center text-[10px] text-[#9aa8bb]">No test cases assigned to you.</div>
          ) : (
            <div className="divide-y divide-[#eeeeee]">
              {testCases.map((tc) => (
                <div key={tc.id} className="grid h-[50px] grid-cols-[110px_minmax(300px,1fr)_120px_130px_110px_120px_100px_95px] items-center bg-white px-3">
                  <div className="text-[9px] text-[#8d98a8]">{tc.testId}</div>
                  <p className="min-w-0 truncate pr-3 text-[11px] font-semibold text-[#111827]">{tc.title}</p>
                  <div><span className="rounded-[6px] bg-[#f4f6f8] px-2 py-1 text-[9px] text-[#657184]">{tc.type || '-'}</span></div>
                  <div className="text-[9px] text-[#8d98a8]">{tc.linkedTask || '-'}</div>
                  <div><span className={`rounded-[6px] px-2 py-1 text-[9px] font-semibold ${PRIORITY_CLS[tc.priority] || 'bg-[#f4f6f8] text-[#657184]'}`}>{tc.priority || '-'}</span></div>
                  <div><span className={`rounded-[6px] px-2 py-1 text-[9px] font-semibold ${STATUS_CLS[tc.status] || 'bg-[#f4f6f8] text-[#9aa8bb]'}`}>{tc.status || 'Pending'}</span></div>
                  <div className="text-[9px] text-[#8d98a8]">{formatDate(tc.createdAt)}</div>
                  <ActionButtons tc={tc} updatingId={updatingId} onUpdate={updateStatus} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <div className="py-8 text-center text-[10px] text-[#9aa8bb]">Loading test cases...</div>
        ) : testCases.length === 0 && !error ? (
          <div className="py-8 text-center text-[10px] text-[#9aa8bb]">No test cases assigned to you.</div>
        ) : testCases.map((tc) => (
          <div key={tc.id} className="rounded-[12px] border border-[#e5e7eb] bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="text-[9px] text-[#8d98a8]">{tc.testId}</p>
                <p className="text-[11px] font-semibold text-[#111827]">{tc.title}</p>
              </div>
              <span className={`rounded-[6px] px-2 py-1 text-[9px] font-semibold ${STATUS_CLS[tc.status] || 'bg-[#f4f6f8] text-[#9aa8bb]'}`}>{tc.status || 'Pending'}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[9px]">
              <div><span className="text-[#9aa8bb]">Type:</span> {tc.type || '-'}</div>
              <div><span className="text-[#9aa8bb]">Task:</span> {tc.linkedTask || '-'}</div>
              <div><span className="text-[#9aa8bb]">Priority:</span> {tc.priority || '-'}</div>
              <div><span className="text-[#9aa8bb]">Date:</span> {formatDate(tc.createdAt)}</div>
            </div>
            <ActionButtons tc={tc} updatingId={updatingId} onUpdate={updateStatus} mobile />
          </div>
        ))}
      </div>
    </div>
  );
};

export default QATestCases;
