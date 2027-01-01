import React, { useState } from 'react';
import { BarChart3, Bug, ClipboardList, Clock3, RefreshCw, Trophy, X } from 'lucide-react';
import { apiUrl } from '../../config/api';

interface ReportCard {
  title: string;
  description: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  buttonBg: string;
  buttonText: string;
  buttonBorder: string;
}

interface TestCase {
  id: number;
  testId: string;
  title: string;
  type: string;
  linkedTask: string;
  priority: string;
  status: string;
  assignedTo?: string | number;
  project?: string;
  projectId?: number;
  createdAt?: string;
}

interface BugReport {
  id?: number;
  bugId: string;
  title: string;
  projectId?: number;
  linkedTaskId: string;
  environment: string;
  severity: string;
  assignedTo?: string | number;
  createdBy?: string;
  stepsToReproduce: string;
  status?: string;
  createdAt?: string;
}

interface GeneratedReport {
  title: string;
  generatedAt: string;
  summary: string;
  metrics: Array<{ label: string; value: string | number }>;
  rows: string[][];
}

const TEST_API = apiUrl('/api/qa/test-cases');
const BUG_API = apiUrl('/api/qa/bugs');
const EXECUTED_STATUSES = ['passed', 'failed', 'blocked', 'in testing'];

const normalize = (value: unknown) => String(value ?? '').trim().toLowerCase();
const pct = (part: number, total: number) => (total === 0 ? 0 : Math.round((part / total) * 100));

const getToken = (): string => {
  const directKeys = ['token', 'jwt', 'accessToken', 'authToken', 'access_token', 'jwtToken'];
  for (const key of directKeys) {
    const val = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (val) return val.replace(/^Bearer\s+/i, '');
  }
  const objectKeys = ['currentUser', 'user', 'auth', 'userData', 'loggedInUser'];
  for (const key of objectKeys) {
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (!raw) continue;
    try {
      const p = JSON.parse(raw);
      const token = p?.token || p?.jwt || p?.accessToken || p?.access_token || p?.jwtToken || p?.user?.token;
      if (token) return String(token).replace(/^Bearer\s+/i, '');
    } catch {
      // Continue searching.
    }
  }
  return '';
};

const getHeaders = (): HeadersInit => {
  const token = getToken();
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

const extractArray = <T,>(value: any): T[] => {
  if (Array.isArray(value)) return value;
  return value?.data || value?.testCases || value?.bugs || value?.content || [];
};

const REPORT_CARDS: ReportCard[] = [
  {
    title: 'Sprint Test Summary',
    description: 'Pass/fail/blocked breakdown for Sprint 12, organized by module',
    icon: <ClipboardList size={20} strokeWidth={1.7} />,
    iconBg: 'bg-[#EFFAF5]', iconColor: 'text-[#61D6A1]',
    buttonBg: 'bg-[#F7FCF9]', buttonText: 'text-[#61CFA0]', buttonBorder: 'border-[#D7F2E5]',
  },
  {
    title: 'Bug Density Report',
    description: 'Number of bugs per feature module and developer',
    icon: <Bug size={20} strokeWidth={1.7} />,
    iconBg: 'bg-[#FFF1F2]', iconColor: 'text-[#69D5A5]',
    buttonBg: 'bg-[#FFF8F8]', buttonText: 'text-[#F15B5C]', buttonBorder: 'border-[#FFD8D9]',
  },
  {
    title: 'Coverage Report',
    description: 'Test case coverage % per module with trends',
    icon: <BarChart3 size={20} strokeWidth={1.7} />,
    iconBg: 'bg-[#EFFAF5]', iconColor: 'text-[#61D2A0]',
    buttonBg: 'bg-[#F7FCF9]', buttonText: 'text-[#4FC58D]', buttonBorder: 'border-[#D7F0E2]',
  },
  {
    title: 'Regression Report',
    description: 'Which old bugs re-appeared this sprint and why',
    icon: <RefreshCw size={20} strokeWidth={1.7} />,
    iconBg: 'bg-[#F6F0FF]', iconColor: 'text-[#A786F7]',
    buttonBg: 'bg-[#FBF8FF]', buttonText: 'text-[#A785F3]', buttonBorder: 'border-[#E9DCFF]',
  },
  {
    title: 'Test Execution Log',
    description: 'Detailed log of all test runs with timestamps and testers',
    icon: <Clock3 size={20} strokeWidth={1.7} />,
    iconBg: 'bg-[#FFF7EA]', iconColor: 'text-[#6B7280]',
    buttonBg: 'bg-[#FFFBF4]', buttonText: 'text-[#F59E0B]', buttonBorder: 'border-[#FCE6B8]',
  },
  {
    title: 'Quality Scorecard',
    description: 'Overall sprint quality score: defect escape rate, coverage, velocity',
    icon: <Trophy size={20} strokeWidth={1.7} />,
    iconBg: 'bg-[#EFFBFB]', iconColor: 'text-[#F59E0B]',
    buttonBg: 'bg-[#F6FCFC]', buttonText: 'text-[#4FCFC3]', buttonBorder: 'border-[#D6F1EE]',
  },
];

const buildReport = (title: string, allTests: TestCase[], allBugs: BugReport[]): GeneratedReport => {
  const generatedAt = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  const totalTests = allTests.length;
  const countStatus = (s: string) => allTests.filter((t) => normalize(t.status) === s).length;
  const passed = countStatus('passed');
  const failed = countStatus('failed');
  const blocked = countStatus('blocked');
  const inTesting = countStatus('in testing');
  const pending = allTests.filter((t) => ['pending', ''].includes(normalize(t.status))).length;
  const executed = passed + failed + blocked + inTesting;

  if (title === 'Sprint Test Summary') {
    const map = new Map<string, { total: number; passed: number; failed: number; blocked: number; inTesting: number; pending: number }>();
    allTests.forEach((t) => {
      const key = t.project || 'Unassigned';
      const cur = map.get(key) || { total: 0, passed: 0, failed: 0, blocked: 0, inTesting: 0, pending: 0 };
      cur.total++;
      const s = normalize(t.status);
      if (s === 'passed') cur.passed++;
      else if (s === 'failed') cur.failed++;
      else if (s === 'blocked') cur.blocked++;
      else if (s === 'in testing') cur.inTesting++;
      else cur.pending++;
      map.set(key, cur);
    });
    return {
      title, generatedAt,
      summary: 'Real-time summary of all QA test cases available in the system.',
      metrics: [
        { label: 'Total Tests', value: totalTests }, { label: 'Executed', value: executed },
        { label: 'Passed', value: passed }, { label: 'Failed', value: failed },
        { label: 'Blocked', value: blocked }, { label: 'Pending', value: pending },
      ],
      rows: [
        ['Project / Module', 'Total', 'Passed', 'Failed', 'Blocked', 'In Testing', 'Pending'],
        ...Array.from(map.entries()).map(([proj, st]) => [proj, String(st.total), String(st.passed), String(st.failed), String(st.blocked), String(st.inTesting), String(st.pending)]),
      ],
    };
  }

  if (title === 'Bug Density Report') {
    const projMap = new Map<string, number>();
    const sevMap = new Map<string, number>();
    allBugs.forEach((b) => {
      const p = b.projectId ? `Project ${b.projectId}` : 'Unassigned';
      const sv = b.severity || 'Unknown';
      projMap.set(p, (projMap.get(p) || 0) + 1);
      sevMap.set(sv, (sevMap.get(sv) || 0) + 1);
    });
    return {
      title, generatedAt,
      summary: 'Bug report generated from all QA bugs available in the system.',
      metrics: [
        { label: 'Total Bugs', value: allBugs.length },
        { label: 'Open Bugs', value: allBugs.filter((b) => normalize(b.status || 'Open') === 'open').length },
        { label: 'High / Critical', value: allBugs.filter((b) => ['high', 'critical'].includes(normalize(b.severity))).length },
      ],
      rows: [
        ['Project', 'Bug Count'], ...Array.from(projMap.entries()).map(([p, c]) => [p, String(c)]),
        ['', ''],
        ['Severity', 'Bug Count'], ...Array.from(sevMap.entries()).map(([s, c]) => [s, String(c)]),
      ],
    };
  }

  if (title === 'Coverage Report') {
    const map = new Map<string, { total: number; executed: number; passed: number }>();
    allTests.forEach((t) => {
      const key = t.project || 'Unassigned';
      const cur = map.get(key) || { total: 0, executed: 0, passed: 0 };
      cur.total++;
      if (EXECUTED_STATUSES.includes(normalize(t.status))) cur.executed++;
      if (normalize(t.status) === 'passed') cur.passed++;
      map.set(key, cur);
    });
    return {
      title, generatedAt,
      summary: 'Coverage is calculated from all real QA test cases available in the system.',
      metrics: [
        { label: 'Total Cases', value: totalTests }, { label: 'Executed', value: executed },
        { label: 'Passed', value: passed }, { label: 'Overall Coverage', value: `${pct(executed, totalTests)}%` },
      ],
      rows: [
        ['Project / Module', 'Total', 'Executed', 'Passed', 'Coverage'],
        ...Array.from(map.entries()).map(([p, st]) => [p, String(st.total), String(st.executed), String(st.passed), `${pct(st.executed, st.total)}%`]),
      ],
    };
  }

  if (title === 'Regression Report') {
    const candidates = allTests.filter((t) => ['failed', 'blocked'].includes(normalize(t.status)));
    const activeBugs = allBugs.filter((b) => ['open', 'in progress'].includes(normalize(b.status || 'open'))).length;
    return {
      title, generatedAt,
      summary: 'Potential regression candidates based on failed or blocked tests and active bugs. Historical reappearance cannot be confirmed without test history.',
      metrics: [
        { label: 'Failed Tests', value: failed }, { label: 'Blocked Tests', value: blocked },
        { label: 'Active Bugs', value: activeBugs }, { label: 'Potential Candidates', value: candidates.length },
      ],
      rows: [
        ['Test ID', 'Title', 'Linked Task', 'Status', 'Project'],
        ...candidates.map((t) => [t.testId, t.title, t.linkedTask, t.status, t.project || 'Unassigned']),
      ],
    };
  }

  if (title === 'Test Execution Log') {
    return {
      title, generatedAt,
      summary: 'Detailed execution log of all QA test cases available in the system.',
      metrics: [
        { label: 'Total Tests', value: totalTests }, { label: 'Executed', value: executed },
        { label: 'Passed', value: passed }, { label: 'Failed', value: failed },
      ],
      rows: [
        ['Test ID', 'Title', 'Type', 'Linked Task', 'Priority', 'Status', 'Assigned QA', 'Project', 'Created'],
        ...allTests.map((t) => [
          t.testId, t.title, t.type || '-', t.linkedTask || '-', t.priority || '-', t.status || '-',
          t.assignedTo ? String(t.assignedTo) : '-', t.project || 'Unassigned',
          t.createdAt ? new Date(t.createdAt).toLocaleString() : '-',
        ]),
      ],
    };
  }

  // Quality Scorecard
  const coverage = pct(executed, totalTests);
  const passRate = pct(passed, totalTests);
  const score = totalTests === 0 ? 0 : Math.round((coverage + passRate + coverage) / 3);
  return {
    title, generatedAt,
    summary: 'Overall QA quality score calculated from all current test execution and bug data.',
    metrics: [
      { label: 'Quality Score', value: `${score}%` }, { label: 'Coverage', value: `${coverage}%` },
      { label: 'Pass Rate', value: `${passRate}%` }, { label: 'Execution Rate', value: `${coverage}%` },
      { label: 'Tests', value: totalTests }, { label: 'Bugs Filed', value: allBugs.length },
    ],
    rows: [
      ['Metric', 'Value'],
      ['Total Tests', String(totalTests)], ['Executed', String(executed)],
      ['Passed', String(passed)], ['Failed', String(failed)], ['Blocked', String(blocked)],
      ['Coverage', `${coverage}%`], ['Pass Rate', `${passRate}%`],
      ['Execution Rate', `${coverage}%`], ['Bugs Filed', String(allBugs.length)],
    ],
  };
};

export const AdminReports: React.FC = () => {
  const [generatedReport, setGeneratedReport] = useState<GeneratedReport | null>(null);
  const [generatingReport, setGeneratingReport] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleGenerate = async (title: string) => {
    try {
      setError('');
      setGeneratingReport(title);
      const headers = getHeaders();
      const [testRes, bugRes] = await Promise.all([fetch(TEST_API, { headers }), fetch(BUG_API, { headers })]);
      if (!testRes.ok) throw new Error(`Failed to load QA test cases (${testRes.status}).`);
      if (!bugRes.ok) throw new Error(`Failed to load QA bug reports (${bugRes.status}).`);
      const allTests = extractArray<TestCase>(await testRes.json());
      const allBugs = extractArray<BugReport>(await bugRes.json());
      setGeneratedReport(buildReport(title, allTests, allBugs));
    } catch (err) {
      console.error('Failed to generate Admin QA report:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate report.');
    } finally {
      setGeneratingReport(null);
    }
  };

  return (
    <div className="w-full font-['Inter',ui-sans-serif,system-ui,sans-serif]">
      {error && (
        <div className="mb-[14px] rounded-[8px] border border-[#FFD1D1] bg-[#FFF5F5] px-4 py-3 text-[10px] text-[#E05252]">
          {error}
        </div>
      )}

      <div className="grid w-full grid-cols-1 gap-[14px] md:grid-cols-2 xl:grid-cols-3">
        {REPORT_CARDS.map((r) => (
          <div
            key={r.title}
            className="box-border h-[173px] w-full rounded-[14px] border border-[#E8EDF0] bg-white p-[19px] shadow-[0_2px_8px_rgba(0,0,0,0.035)] transition-all duration-200 hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
          >
            <div className={`flex h-[38px] w-[38px] items-center justify-center rounded-[11px] ${r.iconBg} ${r.iconColor}`}>
              {r.icon}
            </div>
            <h2 className="mt-[13px] text-[12px] font-bold leading-[15px] tracking-[-0.05px] text-[#111827]">{r.title}</h2>
            <p className="mt-[5px] text-[10px] leading-[14px] text-[#9CA3AF]">{r.description}</p>
            <button
              type="button"
              disabled={generatingReport === r.title}
              onClick={() => handleGenerate(r.title)}
              className={`mt-[14px] inline-flex h-[32px] items-center justify-center rounded-[8px] border px-[13px] text-[10px] font-semibold leading-[12px] outline-none transition-all duration-200 hover:opacity-80 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${r.buttonBg} ${r.buttonText} ${r.buttonBorder}`}
            >
              {generatingReport === r.title ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
        ))}
      </div>

      {generatedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setGeneratedReport(null)}>
          <div className="max-h-[85vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">{generatedReport.title}</h2>
                <p className="mt-1 text-[10px] text-slate-400">
                  Generated at <span className="font-semibold text-slate-600">{generatedReport.generatedAt}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGeneratedReport(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={17} />
              </button>
            </div>

            <div className="max-h-[calc(85vh-76px)] overflow-y-auto p-5">
              <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] leading-5 text-slate-600">
                {generatedReport.summary}
              </div>

              <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                {generatedReport.metrics.map((m) => (
                  <div key={m.label} className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[9px] uppercase tracking-[0.06em] text-slate-400">{m.label}</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">{m.value}</p>
                  </div>
                ))}
              </div>

              {generatedReport.rows.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[700px] border-collapse">
                    <tbody>
                      {generatedReport.rows.map((row, rIdx) => (
                        <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-50' : 'bg-white'}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`border-b border-slate-100 px-3 py-2.5 text-left text-[10px] ${
                                rIdx === 0 ? 'font-semibold text-slate-600' : 'text-slate-700'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {generatedReport.metrics.every((m) => Number(m.value) === 0) && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[10px] text-amber-700">
                  There is currently no QA data available for this report.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReports;
