import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Eye, X, FolderKanban, ListChecks, TrendingUp, Bug, Users, Rocket, LockKeyhole } from 'lucide-react';
import { apiUrl } from '../../config/api';
import { authHeaders, ViewerError, ViewerLiveBanner, ViewerLoading } from './viewerShared';

interface ReportDto {
  projectOverview?: {
    totalProjects: number; activeProjects: number; delayedProjects: number; overallProgress: number; averageHealthScore: number;
    projectBreakdown?: Array<{ id: number; code: string; name: string; status: string; progress: number; members: number }>;
  };
  sprintSummary?: {
    activeSprints: number; completedSprints: number; totalPlannedPoints: number; totalCompletedPoints: number; sprintCompletionRate: number;
    sprintList?: Array<{ id: number; name: string; status: string; plannedPoints: number; completedPoints: number; tasksCount: number }>;
  };
  teamProductivity?: {
    totalPointsDelivered: number; totalTasksCompleted: number; activeContributors: number; averageVelocity: number;
    departmentProductivity?: Array<{ department: string; completedTasks: number }>;
  };
  qualityMetrics?: {
    totalTestCases: number; passedTests: number; failedTests: number; pendingTests: number; testPassRate: number;
    openBugs: number; resolvedBugs: number; bugResolutionRate: number;
  };
  resourceAllocation?: {
    totalMembers: number; departmentDistribution?: Record<string, number>;
    projectAllocations?: Array<{ projectName: string; allocatedCount: number }>;
  };
  releaseReadiness?: {
    readinessScore: number; totalFeatures: number; completedFeatures: number; openBlockers: number;
    passedVerificationRate: number; releaseStatus: string;
  };
}

const REPORTS_API = apiUrl('/api/viewer/reports');

export const ViewerReports: React.FC = () => {
  const [reportData, setReportData] = useState<ReportDto | null>(null);
  const hasDataRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastSync, setLastSync] = useState<Date>(new Date());
  const [activeModal, setActiveModal] = useState<string | null>(null);

  const fetchReports = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      setError('');
      const res = await fetch(REPORTS_API, { method: 'GET', headers: authHeaders() });
      if (!res.ok) throw new Error(`Failed to load reports (${res.status})`);
      hasDataRef.current = true;
      setReportData(await res.json());
      setLastSync(new Date());
    } catch (err) {
      if (!hasDataRef.current) setError(err instanceof Error ? err.message : 'Unable to connect to reports API');
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => {
    void fetchReports();
    const id = setInterval(() => void fetchReports(), 8000);
    return () => clearInterval(id);
  }, [fetchReports]);

  if (loading && !reportData) return <ViewerLoading label="Loading Real-time Executive Reports..." />;

  const overview = reportData?.projectOverview;
  const sprint = reportData?.sprintSummary;
  const team = reportData?.teamProductivity;
  const quality = reportData?.qualityMetrics;
  const resources = reportData?.resourceAllocation;
  const release = reportData?.releaseReadiness;

  const cards = [
    {
      id: 'PROJECT_OVERVIEW', icon: <FolderKanban size={18} />, iconBg: 'bg-blue-50 text-blue-600',
      badge: `${overview?.totalProjects ?? 0} Projects`, badgeCls: 'bg-slate-100 text-slate-600',
      title: 'Project Status Overview', desc: 'High-level delivery portfolio health and overall progress.',
      rows: [['Active / In Progress:', overview?.activeProjects ?? 0, 'text-emerald-600'], ['Delayed / At Risk:', overview?.delayedProjects ?? 0, 'text-amber-600'], ['Average Health Score:', `${overview?.averageHealthScore ?? 0}%`, 'text-slate-900']],
      barLabel: 'Portfolio Progress', barText: `${overview?.overallProgress ?? 0}%`, barTextCls: 'text-blue-600', barCls: 'bg-blue-500', barPct: overview?.overallProgress ?? 0,
    },
    {
      id: 'SPRINT_SUMMARY', icon: <ListChecks size={18} />, iconBg: 'bg-indigo-50 text-indigo-600',
      badge: `${sprint?.activeSprints ?? 0} Active Sprints`, badgeCls: 'bg-indigo-50 text-indigo-700',
      title: 'Sprint Progress Summary', desc: 'Live story point burnup and delivery velocity across all squads.',
      rows: [['Planned Story Points:', `${sprint?.totalPlannedPoints ?? 0} pts`, 'text-slate-800'], ['Delivered Story Points:', `${sprint?.totalCompletedPoints ?? 0} pts`, 'text-indigo-600'], ['Completed Sprints:', sprint?.completedSprints ?? 0, 'text-slate-900']],
      barLabel: 'Sprint Burnup Rate', barText: `${sprint?.sprintCompletionRate ?? 0}%`, barTextCls: 'text-indigo-600', barCls: 'bg-indigo-500', barPct: sprint?.sprintCompletionRate ?? 0,
    },
    {
      id: 'TEAM_PRODUCTIVITY', icon: <TrendingUp size={18} />, iconBg: 'bg-amber-50 text-amber-600',
      badge: `${team?.averageVelocity ?? 0} pts/sprint`, badgeCls: 'bg-amber-50 text-amber-700',
      title: 'Team Productivity', desc: 'Velocity trends and completed tasks by development squads.',
      rows: [['Tasks Completed:', team?.totalTasksCompleted ?? 0, 'text-emerald-600'], ['Story Points Finished:', `${team?.totalPointsDelivered ?? 0} pts`, 'text-slate-800'], ['Active Contributors:', `${team?.activeContributors ?? 0} engineers`, 'text-slate-900']],
      barLabel: 'Velocity Momentum', barText: 'Active', barTextCls: 'text-amber-600', barCls: 'w-[85%] bg-amber-500', barPct: null,
    },
    {
      id: 'QUALITY_REPORT', icon: <Bug size={18} />, iconBg: 'bg-rose-50 text-rose-600',
      badge: `${quality?.testPassRate ?? 0}% Pass Rate`, badgeCls: 'bg-emerald-50 text-emerald-700',
      title: 'Quality & Test Metrics', desc: 'Live test case verification status, passed vs failed rate.',
      rows: [['Test Cases Passed:', `${quality?.passedTests ?? 0} / ${quality?.totalTestCases ?? 0}`, 'text-emerald-600'], ['Failed / Open Defects:', quality?.failedTests ?? 0, 'text-rose-600'], ['Pending Tests:', quality?.pendingTests ?? 0, 'text-slate-600']],
      barLabel: 'QA Pass Index', barText: `${quality?.testPassRate ?? 0}%`, barTextCls: 'text-emerald-600', barCls: 'bg-emerald-500', barPct: quality?.testPassRate ?? 0,
    },
    {
      id: 'RESOURCE_ALLOCATION', icon: <Users size={18} />, iconBg: 'bg-teal-50 text-teal-600',
      badge: `${resources?.totalMembers ?? 0} Members`, badgeCls: 'bg-teal-50 text-teal-700',
      title: 'Resource Allocation', desc: 'Cross-department workforce distribution and squad assignment.',
      rows: [['Allocated Projects:', resources?.projectAllocations?.length ?? 0, 'text-slate-800'], ['Departments Active:', Object.keys(resources?.departmentDistribution ?? {}).length, 'text-teal-600'], ['Total Headcount:', `${resources?.totalMembers ?? 0} employees`, 'text-slate-900']],
      barLabel: 'Squad Staffing', barText: 'Optimal', barTextCls: 'text-teal-600', barCls: 'w-[92%] bg-teal-500', barPct: null,
    },
    {
      id: 'RELEASE_READINESS', icon: <Rocket size={18} />, iconBg: 'bg-purple-50 text-purple-600',
      badge: release?.releaseStatus ?? 'IN PROGRESS', badgeCls: (release?.readinessScore ?? 0) >= 80 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700',
      title: 'Release Readiness Index', desc: 'Go-live milestone readiness and blocker tracking.',
      rows: [['Completed Features:', `${release?.completedFeatures ?? 0} / ${release?.totalFeatures ?? 0}`, 'text-emerald-600'], ['Open Blockers:', `${release?.openBlockers ?? 0} ${release?.openBlockers ? 'blockers' : 'None'}`, release?.openBlockers ? 'text-rose-600' : 'text-emerald-600'], ['QA Pass Rate:', `${release?.passedVerificationRate ?? 0}%`, 'text-purple-600']],
      barLabel: 'Readiness Score', barText: `${release?.readinessScore ?? 0}%`, barTextCls: 'text-purple-600', barCls: 'bg-purple-500', barPct: release?.readinessScore ?? 0,
    },
  ];

  const modalHeader = (icon: React.ReactNode, color: string, title: string, desc: string) => (
    <>
      <div className={`flex items-center gap-2 ${color} mb-1`}>{icon}<span className="text-xs font-extrabold uppercase tracking-wider">Live Executive Report</span></div>
      <h3 className="text-xl font-black text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-500 mb-4">{desc}</p>
    </>
  );

  return (
    <div className="w-full min-w-0 space-y-5">
      <ViewerLiveBanner icon={<Eye size={16} />} title="Executive Reports & Intelligence" badge="READ-ONLY EXPORTS"
        subtitle="Live aggregate insights across portfolio health, velocity, and quality" lastSync={lastSync} refreshing={refreshing} onRefresh={() => void fetchReports(true)} />
      {error && <ViewerError message={error} />}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <article key={c.id} className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${c.iconBg}`}>{c.icon}</div>
                <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${c.badgeCls}`}>{c.badge}</span>
              </div>
              <h3 className="text-[15px] font-extrabold text-slate-900">{c.title}</h3>
              <p className="mt-1 text-xs text-slate-500">{c.desc}</p>
              <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-xs">
                {c.rows.map(([label, val, cls]) => (
                  <div key={String(label)} className="flex justify-between">
                    <span className="text-slate-500">{label}</span><strong className={String(cls)}>{val}</strong>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-400">{c.barLabel}</span><span className={`font-extrabold ${c.barTextCls}`}>{c.barText}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full transition-all duration-700 ${c.barCls}`} style={c.barPct !== null ? { width: `${c.barPct}%` } : undefined} />
                </div>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setActiveModal(c.id)} className="flex-1 rounded-xl bg-slate-900 py-2 text-center text-xs font-bold text-white transition hover:bg-slate-800 cursor-pointer">View Live Report</button>
              <button type="button" disabled title="Exports require Admin privileges" className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-400 cursor-not-allowed">
                <LockKeyhole size={12} />Export
              </button>
            </div>
          </article>
        ))}
      </section>

      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs" onClick={() => setActiveModal(null)}>
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setActiveModal(null)} className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <X size={18} />
            </button>

            {activeModal === 'PROJECT_OVERVIEW' && (
              <div>
                {modalHeader(<FolderKanban size={20} />, 'text-blue-600', 'Project Status Overview & Portfolio Breakdown', 'Real-time status, delivery progress, and health metrics for all projects.')}
                <div className="rounded-xl border border-slate-200 overflow-hidden mb-4">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                      <tr><th className="p-3">Code</th><th className="p-3">Project Name</th><th className="p-3">Status</th><th className="p-3">Live Progress</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(overview?.projectBreakdown ?? []).map((p) => (
                        <tr key={p.code} className="hover:bg-slate-50/60">
                          <td className="p-3 font-mono font-bold text-slate-700">{p.code}</td>
                          <td className="p-3 font-bold text-slate-900">{p.name}</td>
                          <td className="p-3"><span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">{p.status}</span></td>
                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-blue-500" style={{ width: `${p.progress}%` }} /></div>
                              <span className="font-bold text-slate-800">{p.progress}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeModal === 'SPRINT_SUMMARY' && (
              <div>
                {modalHeader(<ListChecks size={20} />, 'text-indigo-600', 'Sprint Delivery & Story Point Burnup', 'Detailed story points planned vs completed across all sprint iterations.')}
                <div className="rounded-xl border border-slate-200 overflow-hidden mb-4">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                      <tr><th className="p-3">Sprint Name</th><th className="p-3">Status</th><th className="p-3">Tasks</th><th className="p-3">Points Completed</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(sprint?.sprintList ?? []).map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/60">
                          <td className="p-3 font-bold text-slate-900">{s.name}</td>
                          <td className="p-3"><span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">{s.status}</span></td>
                          <td className="p-3 text-slate-600">{s.tasksCount} tasks</td>
                          <td className="p-3 font-bold text-indigo-600">{s.completedPoints} / {s.plannedPoints} pts</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeModal === 'TEAM_PRODUCTIVITY' && (
              <div>
                {modalHeader(<TrendingUp size={20} />, 'text-amber-600', 'Team Productivity & Velocity Analysis', 'Breakdown of delivered work and developer velocity metrics.')}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="rounded-xl bg-slate-50 p-3"><span className="text-[10px] font-bold text-slate-400">Total Points Delivered</span><p className="text-xl font-black text-slate-900 mt-0.5">{team?.totalPointsDelivered ?? 0} pts</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><span className="text-[10px] font-bold text-slate-400">Average Velocity</span><p className="text-xl font-black text-amber-600 mt-0.5">{team?.averageVelocity ?? 0} pts/sprint</p></div>
                </div>
              </div>
            )}

            {activeModal === 'QUALITY_REPORT' && (
              <div>
                {modalHeader(<Bug size={20} />, 'text-rose-600', 'Quality Assurance & Defect Health Report', 'Real-time test suite execution, pass rates, and bug resolution status.')}
                <div className="grid grid-cols-3 gap-2.5 mb-4">
                  <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-center"><span className="text-2xl font-black text-emerald-600">{quality?.passedTests ?? 0}</span><p className="text-[10px] font-bold text-emerald-700 mt-0.5">Tests Passed</p></div>
                  <div className="rounded-xl bg-rose-50 border border-rose-100 p-3 text-center"><span className="text-2xl font-black text-rose-600">{quality?.failedTests ?? 0}</span><p className="text-[10px] font-bold text-rose-700 mt-0.5">Failed / Bugs</p></div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/60 p-3 text-center"><span className="text-2xl font-black text-slate-600">{quality?.pendingTests ?? 0}</span><p className="text-[10px] font-bold text-slate-700 mt-0.5">Pending</p></div>
                </div>
              </div>
            )}

            {activeModal === 'RESOURCE_ALLOCATION' && (
              <div>
                {modalHeader(<Users size={20} />, 'text-teal-600', 'Resource & Department Allocation', 'Live headcount allocation across engineering, QA, and management squads.')}
                <div className="rounded-xl bg-slate-50 p-4 mb-4">
                  <h4 className="text-xs font-extrabold text-slate-700 mb-2">Department Distribution</h4>
                  <div className="space-y-2 text-xs">
                    {Object.entries(resources?.departmentDistribution ?? {}).map(([dept, count]) => (
                      <div key={dept} className="flex items-center justify-between border-b border-slate-200/60 pb-1.5 last:border-0 last:pb-0">
                        <span className="font-semibold text-slate-600">{dept}</span><strong className="font-bold text-slate-900">{count} members</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'RELEASE_READINESS' && (
              <div>
                {modalHeader(<Rocket size={20} />, 'text-purple-600', 'Release Readiness & Milestone Check', 'Real-time gate check on open blockers, verified features, and release criteria.')}
                <div className="rounded-xl bg-purple-50/60 border border-purple-100 p-4 mb-4 text-xs space-y-2">
                  <div className="flex justify-between"><span className="text-slate-600">Release Status:</span><strong className="text-purple-700 font-extrabold">{release?.releaseStatus}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Overall Readiness Index:</span><strong className="text-slate-900 font-extrabold">{release?.readinessScore}%</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Verified Features:</span><strong className="text-emerald-600">{release?.completedFeatures} / {release?.totalFeatures}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Active Blockers:</span><strong className={release?.openBlockers ? 'text-rose-600' : 'text-emerald-600'}>{release?.openBlockers}</strong></div>
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button type="button" onClick={() => setActiveModal(null)} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer">Close Report</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ViewerReports;
