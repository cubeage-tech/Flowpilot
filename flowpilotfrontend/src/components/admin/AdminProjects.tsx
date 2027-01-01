import React, { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '../../config/api';

interface AdminProject {
  id: number;
  projectCode: string;
  projectName: string;
  sprint?: string | null;
  team?: string | null;
  budget?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status?: string | null;
  progress?: number | null;
}

type ProjectStatus = 'On Track' | 'At Risk' | 'Delayed';

const CARD_CLS = 'rounded-xl border border-[#eeeeee] bg-white shadow-sm';
const TH_CLS = 'px-4 py-3 text-left text-[9px] font-semibold uppercase tracking-[0.06em] text-[#9aa1ad]';

const STATUS_STYLES: Record<ProjectStatus, { badge: string; dot: string }> = {
  'At Risk': { badge: 'bg-[#fff1f1] text-[#ff4d4d]', dot: 'bg-[#ff4d4d]' },
  Delayed: { badge: 'bg-[#fff7e8] text-[#e99a00]', dot: 'bg-[#e99a00]' },
  'On Track': { badge: 'bg-[#eafaf2] text-[#20c978]', dot: 'bg-[#20c978]' },
};

const getStatus = (status?: string | null): ProjectStatus => {
  const v = status?.toLowerCase().trim() || '';
  if (v.includes('risk') || v.includes('blocked')) return 'At Risk';
  if (v.includes('delay')) return 'Delayed';
  return 'On Track';
};

const getProgress = (progress?: number | null) =>
  progress == null ? 0 : Math.min(100, Math.max(0, Number(progress)));

const PageHeader = () => (
  <div className="mb-6">
    <h1 className="text-[17px] font-bold leading-[20px] text-[#111827]">Projects</h1>
    <p className="mt-[2px] text-[10px] leading-[14px] text-[#9aa1ad]">Projects created by Project Managers</p>
  </div>
);

const StatusBadge: React.FC<{ status?: string | null; className?: string }> = ({ status, className = '' }) => {
  const label = getStatus(status);
  const style = STATUS_STYLES[label];
  return (
    <span className={`inline-flex items-center gap-[5px] rounded-md px-2 py-[4px] text-[9px] font-medium ${style.badge} ${className}`}>
      <span className={`h-[5px] w-[5px] rounded-full ${style.dot}`} />
      {label}
    </span>
  );
};

const ProgressBar: React.FC<{ value: number }> = ({ value }) => (
  <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-[#edf0f2]">
    <div className="h-full rounded-full bg-[#32d583] transition-all duration-500" style={{ width: `${value}%` }} />
  </div>
);

const AdminProjects: React.FC = () => {
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadProjects = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await fetch(apiUrl('/api/admin/projects'), {
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        if (!res.ok) throw new Error(`Failed to load projects. Server returned ${res.status}.`);
        setProjects(await res.json());
      } catch (err) {
        console.error('Error loading admin projects:', err);
        setError(err instanceof Error ? err.message : 'Failed to load projects.');
      } finally {
        setLoading(false);
      }
    };
    loadProjects();
  }, []);

  const stats = useMemo(() => {
    const inProgress = projects.filter((p) =>
      ['in progress', 'in-progress', 'active', 'ongoing'].includes(p.status?.toLowerCase().trim() || '')
    ).length;
    const atRisk = projects.filter((p) => {
      const s = p.status?.toLowerCase().trim() || '';
      return s.includes('risk') || s.includes('blocked');
    }).length;
    return [
      { label: 'Total Projects', value: projects.length, sub: 'All PM projects', color: 'text-[#32d583]' },
      { label: 'In Progress', value: inProgress, sub: 'Active projects', color: 'text-[#32d583]' },
      { label: 'Blocked / At Risk', value: atRisk, sub: 'Requires attention', color: 'text-[#ff3b3b]' },
    ];
  }, [projects]);

  if (loading) {
    return (
      <div className="w-full bg-[#f5f6f8] px-6 py-5">
        <PageHeader />
        <div className={`${CARD_CLS} flex items-center justify-center p-6 py-16`}>
          <p className="text-[11px] text-[#9aa1ad]">Loading projects...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full bg-[#f5f6f8] px-6 py-5">
        <PageHeader />
        <div className={`${CARD_CLS} p-6`}>
          <div className="rounded-lg border border-[#ffd4d4] bg-[#fff5f5] px-4 py-3">
            <p className="text-[11px] font-semibold text-[#ff4d4d]">Unable to load projects</p>
            <p className="mt-1 text-[10px] text-[#9a6b6b]">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 rounded-md bg-[#20c978] px-3 py-1.5 text-[10px] font-semibold text-white transition hover:opacity-90"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#f5f6f8] px-6 py-5">
      <PageHeader />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className={`${CARD_CLS} px-5 py-4`}>
            <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-[#7c8796]">{s.label}</p>
            <p className="mt-3 text-[25px] font-semibold leading-none text-[#111827]">{s.value}</p>
            <p className={`mt-3 text-[10px] font-medium ${s.color}`}>{s.sub}</p>
          </div>
        ))}
      </div>

      <div className={`mt-5 overflow-hidden ${CARD_CLS}`}>
        <div className="px-5 pb-3 pt-5">
          <h2 className="text-[12px] font-semibold text-[#111827]">Project List</h2>
        </div>

        {projects.length === 0 ? (
          <div className="border-t border-[#eeeeee] px-5 py-12 text-center">
            <p className="text-[11px] font-semibold text-[#111827]">No projects found</p>
            <p className="mt-1 text-[9px] text-[#a1a8b3]">Projects created by Project Managers will appear here automatically.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-y border-[#eeeeee]">
                    <th className="px-5 py-3 text-left text-[9px] font-semibold uppercase tracking-[0.06em] text-[#9aa1ad]">Project</th>
                    <th className={TH_CLS}>Code</th>
                    <th className={TH_CLS}>Sprint</th>
                    <th className={TH_CLS}>Team</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS}>Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eeeeee]">
                  {projects.map((p) => {
                    const progress = getProgress(p.progress);
                    return (
                      <tr key={p.id}>
                        <td className="px-5 py-4"><p className="max-w-[220px] truncate text-[11px] font-semibold text-[#111827]">{p.projectName}</p></td>
                        <td className="px-4 py-4 text-[9px] font-medium text-[#7c8796]">{p.projectCode || '—'}</td>
                        <td className="px-4 py-4 text-[9px] text-[#7c8796]">{p.sprint || '—'}</td>
                        <td className="px-4 py-4 text-[9px] text-[#7c8796]">{p.team || '—'}</td>
                        <td className="px-4 py-4"><StatusBadge status={p.status} /></td>
                        <td className="min-w-[130px] px-4 py-4">
                          <div className="flex items-center gap-2">
                            <ProgressBar value={progress} />
                            <span className="w-[28px] text-right text-[9px] font-semibold text-[#7c8796]">{progress}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-[#eeeeee] md:hidden">
              {projects.map((p) => {
                const progress = getProgress(p.progress);
                return (
                  <div key={p.id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-semibold text-[#111827]">{p.projectName}</p>
                        <p className="mt-1 text-[9px] text-[#9aa1ad]">{p.projectCode || 'No code'}</p>
                      </div>
                      <StatusBadge status={p.status} className="shrink-0" />
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-[8px] uppercase tracking-[0.06em] text-[#a1a8b3]">Sprint</p>
                        <p className="mt-1 text-[9px] text-[#7c8796]">{p.sprint || '—'}</p>
                      </div>
                      <div>
                        <p className="text-[8px] uppercase tracking-[0.06em] text-[#a1a8b3]">Team</p>
                        <p className="mt-1 text-[9px] text-[#7c8796]">{p.team || '—'}</p>
                      </div>
                    </div>
                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between">
                        <p className="text-[8px] uppercase tracking-[0.06em] text-[#a1a8b3]">Progress</p>
                        <p className="text-[9px] font-semibold text-[#7c8796]">{progress}%</p>
                      </div>
                      <ProgressBar value={progress} />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminProjects;
