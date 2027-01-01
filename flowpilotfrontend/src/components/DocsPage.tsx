import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Code2, Layers, Shield, Terminal, Users } from 'lucide-react';
import { Header } from './common/Header';
import { Footer } from './common/Footer';
import { ROUTE_PATHS } from '../routes/routes';

const QUICK_STEPS = [
  { num: '01', title: 'Install dependencies', cmd: 'npm install' },
  { num: '02', title: 'Configure backend URL (.env)', cmd: 'VITE_API_URL=http://localhost:8080' },
  { num: '03', title: 'Run dev server', cmd: 'npm run dev' },
  { num: '04', title: 'Build for production', cmd: 'npm run build' },
];

const WORKSPACES = [
  { role: 'Super Admin', path: '/dashboard/super-admin', desc: 'Organization management, roles, departments, audit logs, and global settings.' },
  { role: 'Admin', path: '/dashboard/admin', desc: 'User onboarding, departments, project oversight, reports, and notifications.' },
  { role: 'Project Manager', path: '/dashboard/pm', desc: 'Project lifecycle, sprint planning, task boards, workload, and analytics.' },
  { role: 'Scrum Master', path: '/dashboard/scrum-master', desc: 'Scrum board, sprint cycles, backlogs, standups, burndown, and retrospectives.' },
  { role: 'Developer', path: '/dashboard/developer', desc: 'Assigned sprint tasks, mentions, comments, and daily time logging.' },
  { role: 'QA Engineer', path: '/dashboard/qa', desc: 'Test cases, bug reports, coverage tracking, and quality reports.' },
  { role: 'Viewer', path: '/dashboard/viewer', desc: 'Read-only executive dashboard, live sprint status, and portfolio reports.' },
];

const SCRIPTS = [
  ['npm run dev', 'Start the Vite development server with HMR'],
  ['npm run build', 'Type-check with tsc -b and build production bundle to dist/'],
  ['npm run preview', 'Preview the production build locally'],
  ['npm run lint', 'Run Oxlint static checks across the codebase'],
  ['npm run test', 'Execute unit tests using Vitest'],
];

const ENDPOINTS = [
  ['Auth', '/api/auth/login · /api/auth/logout'],
  ['Super Admin', '/api/superadmin/{dashboard,users,departments,projects,roles,audit-logs,settings}'],
  ['Admin & PM', '/api/admin/{dashboard,users,departments} · /api/pm/projects'],
  ['Scrum Master', '/api/scrummaster/{board,sprints,tasks,standups,retrospectives,analytics}'],
  ['Dev, QA & Viewer', '/api/developer/timelogs · /api/qa/{bugs,tests} · /api/viewer/{reports,sprints}'],
];

export const DocsPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header onOpenDemo={() => navigate(ROUTE_PATHS.LOGIN)} onOpenLogin={() => navigate(ROUTE_PATHS.LOGIN)} />

      <main className="max-w-[1120px] mx-auto px-6 pt-32 pb-20 space-y-12">
        <section className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 text-xs font-extrabold uppercase tracking-wider mb-4">
            <BookOpen size={13} /> Documentation
          </span>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 mb-4">Flowpilot Docs</h1>
          <p className="text-base text-slate-500 leading-relaxed font-medium">
            Everything you need to run, configure, and navigate Flowpilot’s role-based Agile & Scrum workspaces.
          </p>
        </section>

        <section className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <Terminal size={18} className="text-emerald-600" />
            <h2 className="text-xl font-extrabold text-slate-900">Quick Start</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {QUICK_STEPS.map((s) => (
              <div key={s.num} className="rounded-2xl border border-slate-200/70 bg-slate-50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[11px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">{s.num}</span>
                  <h3 className="text-sm font-bold text-slate-800">{s.title}</h3>
                </div>
                <code className="block text-xs font-mono bg-slate-900 text-emerald-300 px-3 py-2 rounded-xl overflow-x-auto">{s.cmd}</code>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
            In production, <code className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">src/config/api.ts</code> reads <code className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">VITE_API_URL</code> and automatically avoids leaking localhost.
          </p>
        </section>

        <section className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <Users size={18} className="text-emerald-600" />
            <h2 className="text-xl font-extrabold text-slate-900">Role Workspaces & Routes</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {WORKSPACES.map((w) => (
              <div key={w.role} className="rounded-2xl border border-slate-200/70 p-4 hover:border-emerald-300 transition-colors">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h3 className="text-sm font-extrabold text-slate-900">{w.role}</h3>
                  <code className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">{w.path}</code>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{w.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Code2 size={18} className="text-emerald-600" />
              <h2 className="text-lg font-extrabold text-slate-900">Available Scripts</h2>
            </div>
            <ul className="divide-y divide-slate-100 text-xs">
              {SCRIPTS.map(([cmd, desc]) => (
                <li key={cmd} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <code className="font-mono font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded w-fit">{cmd}</code>
                  <span className="text-slate-500">{desc}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Layers size={18} className="text-emerald-600" />
              <h2 className="text-lg font-extrabold text-slate-900">API Route Groups</h2>
            </div>
            <ul className="divide-y divide-slate-100 text-xs">
              {ENDPOINTS.map(([group, paths]) => (
                <li key={group} className="py-2.5 space-y-1">
                  <span className="font-bold text-slate-800">{group}</span>
                  <code className="block font-mono text-[11px] text-slate-500 break-all">{paths}</code>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="rounded-3xl bg-slate-900 text-white p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Shield size={20} className="text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-extrabold">Ready to explore Flowpilot?</h2>
              <p className="text-xs text-slate-400 mt-1">Sign in to access your role-based dashboard or learn more about the platform.</p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link to={ROUTE_PATHS.ABOUT} className="px-4 py-2 rounded-full border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-800 transition-colors">
              About
            </Link>
            <Link to={ROUTE_PATHS.LOGIN} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-600 text-xs font-bold text-white transition-colors">
              Login <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default DocsPage;
