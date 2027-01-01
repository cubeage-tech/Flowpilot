import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { apiUrl } from '../../config/api';
import { belongsToCurrentUser, extractArray, getAxiosConfig, getCurrentUser, normalize, QA_ERROR_BOX_CLS } from './qaHelpers';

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
  projectId?: number;
  createdAt?: string;
}

const API_URL = apiUrl('/api/qa/test-cases');
const EXECUTED = ['passed', 'failed', 'blocked', 'in testing'];
const getBarColor = (p: number) => (p >= 80 ? 'bg-emerald-400' : p >= 70 ? 'bg-amber-500' : p >= 60 ? 'bg-orange-500' : 'bg-red-500');
const getTextColor = (p: number) => (p >= 80 ? 'text-emerald-500' : p >= 70 ? 'text-amber-500' : p >= 60 ? 'text-orange-500' : 'text-red-500');

const QATestCoverage: React.FC = () => {
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCoverage = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const user = getCurrentUser();
      const res = await axios.get(API_URL, getAxiosConfig());
      const allTests = extractArray<TestCase>(res.data);
      const mine = allTests.filter((t) => belongsToCurrentUser(t, user));
      setTestCases(mine.length > 0 ? mine : allTests);
    } catch (err: any) {
      const s = err?.response?.status;
      setError(s === 401 ? 'Authentication required. Please login again.' : s === 403 ? 'Access denied. Please login again.' : 'Failed to load test coverage.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCoverage(); }, [loadCoverage]);

  const total = testCases.length;
  const executed = testCases.filter((t) => EXECUTED.includes(normalize(t.status))).length;
  const passed = testCases.filter((t) => normalize(t.status) === 'passed').length;
  const failedBlocked = testCases.filter((t) => ['failed', 'blocked'].includes(normalize(t.status))).length;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;

  const moduleMap = new Map<string, { cases: number; executed: number; passed: number }>();
  testCases.forEach((t) => {
    const key = t.project?.trim() || 'Unassigned';
    const cur = moduleMap.get(key) || { cases: 0, executed: 0, passed: 0 };
    cur.cases++;
    if (EXECUTED.includes(normalize(t.status))) cur.executed++;
    if (normalize(t.status) === 'passed') cur.passed++;
    moduleMap.set(key, cur);
  });

  const coverageData = Array.from(moduleMap.entries()).map(([name, v]) => ({
    name,
    ...v,
    percentage: v.cases === 0 ? 0 : Math.round((v.executed / v.cases) * 100),
    passRate: v.cases === 0 ? 0 : Math.round((v.passed / v.cases) * 100),
  }));

  const summary = [
    { label: 'Total Test Cases', value: total, cls: 'text-slate-800' },
    { label: 'Executed', value: executed, cls: 'text-blue-600' },
    { label: 'Passed', value: passed, cls: 'text-emerald-600' },
    { label: 'Failed / Blocked', value: failedBlocked, cls: 'text-rose-500' },
    { label: 'Pass Rate', value: `${passRate}%`, cls: 'text-emerald-500', span: 'col-span-2 sm:col-span-1' },
  ];

  return (
    <div className="min-h-full w-full bg-[#f8fafc] text-slate-800">
      <div className="mx-auto w-full max-w-[1400px] px-4 py-4 sm:px-5 sm:py-5 lg:px-6">
        {error && <div className={QA_ERROR_BOX_CLS}>{error}</div>}

        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {summary.map((s) => (
            <div key={s.label} className={`min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${s.span || ''}`}>
              <div className="text-[9px] font-medium uppercase tracking-[0.08em] text-slate-400 sm:text-[10px]">{s.label}</div>
              <div className={`mt-2 text-2xl font-bold sm:text-3xl ${s.cls}`}>{loading ? '...' : s.value}</div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900 sm:text-[15px]">Coverage by Module</h2>
          <div className="space-y-4">
            {coverageData.map((item) => (
              <div key={item.name} className="w-full">
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700 sm:text-xs">{item.name}</span>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="text-[9px] text-slate-400 sm:text-[10px]">{item.cases} {item.cases === 1 ? 'case' : 'cases'}</span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-medium text-emerald-600 sm:text-[10px]">Pass: {item.passRate}%</span>
                    <span className={`text-[10px] font-semibold sm:text-[11px] ${getTextColor(item.percentage)}`}>Cov: {item.percentage}%</span>
                  </div>
                </div>
                <div className="h-[5px] w-full overflow-hidden rounded-full bg-slate-100 sm:h-[6px]">
                  <div className={`h-full rounded-full ${getBarColor(item.percentage)}`} style={{ width: `${Math.min(100, Math.max(0, item.percentage))}%` }} />
                </div>
              </div>
            ))}
            {!loading && coverageData.length === 0 && (
              <div className="py-8 text-center text-[10px] text-slate-400">No test coverage data available.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QATestCoverage;
