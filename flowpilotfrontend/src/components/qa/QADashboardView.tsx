import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { apiUrl } from '../../config/api';
import {
  belongsToCurrentUser, extractArray, getAxiosConfig, getCurrentUser, getUserDisplay,
  normalize, QA_CARD_CLS, QA_ERROR_BOX_CLS, type StoredUser,
} from './qaHelpers';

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
  project?: string;
}

interface BugReport {
  id?: number;
  bugId: string;
  status?: string;
  assignedTo?: string | number;
  createdBy?: string;
}

const TEST_CASE_API = apiUrl('/api/qa/test-cases');
const BUG_API = apiUrl('/api/qa/bugs');

const getTaskTone = (status?: string) => {
  const s = normalize(status);
  if (s === 'passed') return { dot: 'bg-[#20c978]', badge: 'bg-[#eafaf2] text-[#25c979]' };
  if (s === 'in testing' || s === 'in progress') return { dot: 'bg-[#f5a000]', badge: 'bg-[#fff6e7] text-[#e99a00]' };
  if (s === 'pending') return { dot: 'bg-[#3b82f6]', badge: 'bg-[#eff6ff] text-[#2563eb]' };
  if (s === 'failed' || s === 'blocked') return { dot: 'bg-[#ff3b3b]', badge: 'bg-[#fff0f0] text-[#ff3b3b]' };
  return { dot: 'bg-[#9aa8bb]', badge: 'bg-[#f4f6f8] text-[#9aa8bb]' };
};

const QADashboardView = () => {
  const [testTasks, setTestTasks] = useState<TestCase[]>([]);
  const [openBugs, setOpenBugs] = useState(0);
  const [currentUser, setCurrentUser] = useState<StoredUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const user = getCurrentUser();
      setCurrentUser(user);
      const config = getAxiosConfig();
      const [testRes, bugRes] = await Promise.all([axios.get(TEST_CASE_API, config), axios.get(BUG_API, config)]);

      const allTests = extractArray<TestCase>(testRes.data);
      const myTests = allTests.filter((t) => belongsToCurrentUser(t, user));
      const allBugs = extractArray<BugReport>(bugRes.data);
      const myBugs = allBugs.filter((b) => belongsToCurrentUser(b, user));

      setTestTasks(myTests.length > 0 ? myTests : allTests);
      setOpenBugs(
        (myBugs.length > 0 ? myBugs : allBugs).filter((b) => ['open', 'in progress', 'reopened'].includes(normalize(b.status || 'open'))).length
      );
    } catch (err: any) {
      const s = err?.response?.status;
      setError(s === 401 ? 'Authentication required. Please login again.' : s === 403 ? 'Access denied. Please login again.' : 'Failed to load dashboard data.');
      setTestTasks([]);
      setOpenBugs(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const totalTests = testTasks.length;
  const testsInProgress = testTasks.filter((t) => ['in testing', 'testing', 'in progress', 'pending', ''].includes(normalize(t.status))).length;
  const testsPassed = testTasks.filter((t) => normalize(t.status) === 'passed').length;
  const passRate = totalTests > 0 ? Math.round((testsPassed / totalTests) * 100) : 0;
  const { userName, initials } = getUserDisplay(currentUser || getCurrentUser());

  const stats = [
    { label: 'Tests in Progress', value: testsInProgress, sub: 'Active testing tasks', subColor: 'text-[#32d583]' },
    { label: 'Tests Passed', value: testsPassed, sub: 'Your completed tests', subColor: 'text-[#32d583]' },
    { label: 'Open Bugs', value: openBugs, sub: 'Assigned to you', subColor: 'text-[#ff3b3b]' },
    { label: 'Pass Rate', value: `${passRate}%`, sub: 'Your test pass rate', subColor: 'text-[#32d583]' },
  ];

  const miniStats = [
    { label: 'Total Tasks', value: totalTests, cls: 'text-[#111827]' },
    { label: 'In Progress', value: testsInProgress, cls: 'text-[#f59e0b]' },
    { label: 'Passed', value: testsPassed, cls: 'text-[#20c978]' },
    { label: 'Pass Rate', value: `${passRate}%`, cls: 'text-[#10b981]' },
  ];

  return (
    <div className="w-full">
      {error && <div className={QA_ERROR_BOX_CLS}>{error}</div>}

      <div className="grid grid-cols-2 gap-[10px] xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`${QA_CARD_CLS} p-3 md:px-[18px] md:py-[17px]`}>
            <p className="text-[9px] font-semibold uppercase tracking-[0.09em] text-[#7c8796] md:text-[10px]">{s.label}</p>
            <p className="mt-2 text-[20px] font-semibold leading-none text-[#111827] md:text-[25px]">{loading ? '...' : s.value}</p>
            <p className={`mt-1.5 text-[9px] font-medium md:text-[10px] ${s.subColor}`}>{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-[14px] grid grid-cols-1 gap-[14px] xl:grid-cols-[1.03fr_0.97fr]">
        <div className={`${QA_CARD_CLS} min-h-[306px] overflow-hidden`}>
          <div className="px-[20px] pt-[20px]">
            <h2 className="text-[12px] font-semibold text-[#111827]">My Test Task Status</h2>
          </div>
          <div className="mt-[5px] divide-y divide-[#eeeeee] px-[20px] pb-[5px]">
            {loading ? (
              <div className="py-10 text-center text-[10px] text-[#9aa8bb]">Loading your tasks...</div>
            ) : testTasks.length === 0 ? (
              <div className="py-10 text-center text-[10px] text-[#9aa8bb]">No test tasks assigned to you.</div>
            ) : testTasks.map((task) => {
              const tone = getTaskTone(task.status);
              return (
                <div key={task.id} className="flex h-[59px] items-center justify-between">
                  <div className="flex min-w-0 items-center">
                    <span className={`mr-[11px] h-[7px] w-[7px] shrink-0 rounded-full ${tone.dot}`} />
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-[#111827]">{task.title}</p>
                      <p className="mt-[2px] text-[9px] text-[#a1a8b3]">{task.type} · {task.linkedTask}</p>
                    </div>
                  </div>
                  <span className={`ml-3 shrink-0 rounded-[6px] px-[8px] py-[3px] text-[9px] font-medium ${tone.badge}`}>{task.status || 'Pending'}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`${QA_CARD_CLS} min-h-[306px] overflow-hidden`}>
          <div className="px-[20px] pt-[20px]">
            <h2 className="text-[12px] font-semibold text-[#111827]">QA Summary</h2>
          </div>
          <div className="px-[20px] pt-[15px]">
            <div className="flex items-center gap-3 border-b border-[#eeeeee] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#24cfa0] text-[12px] font-bold text-white">{initials}</div>
              <div>
                <p className="text-[12px] font-semibold text-[#111827]">{userName}</p>
                <p className="text-[9px] text-[#a1a8b3]">QA Engineer</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-4">
              {miniStats.map((m) => (
                <div key={m.label} className="rounded-[8px] bg-[#f8fafc] p-3">
                  <p className="text-[9px] text-[#8d98a8]">{m.label}</p>
                  <p className={`mt-1 text-[18px] font-semibold ${m.cls}`}>{m.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QADashboardView;
