import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ExternalLink, Layers, Lock, Rocket, Sparkles, Target, Zap } from 'lucide-react';
import { Header } from './common/Header';
import { Footer } from './common/Footer';
import { ROUTE_PATHS } from '../routes/routes';

const HIGHLIGHTS = [
  { Icon: Layers, title: 'Enterprise Agile & Scrum', desc: 'Full sprint lifecycle with backlogs, Kanban & Scrum boards, WIP limits, standups, and retrospectives.' },
  { Icon: Lock, title: 'Role-Based Access Control', desc: 'Dedicated, JWT-protected workspaces for Super Admin, Admin, PM, Scrum Master, Developer, QA, and Viewer.' },
  { Icon: Zap, title: 'Real-Time Visibility', desc: 'Burndown/burnup charts, velocity tracking, QA test coverage, and live executive polling dashboards.' },
  { Icon: Target, title: 'SRS-Driven Architecture', desc: 'Engineered systematically from a 19-page Software Requirements Specification for production teams.' },
];

const STACK = [
  ['Frontend', 'React 19, TypeScript 6, Vite 8'],
  ['Styling', 'Tailwind CSS v4 (@tailwindcss/vite)'],
  ['Routing', 'React Router v7 (lazy-loaded role views)'],
  ['Networking', 'Axios & Fetch API with JWT auth'],
  ['Quality', 'Oxlint & Vitest'],
  ['Deployment', 'Vercel (https://flowpilot-ecru.vercel.app/)'],
];

const STATS = [
  ['7', 'Role Dashboards'],
  ['10+', 'Core Modules'],
  ['V2.0', 'Current Release'],
  ['99.9%', 'Target Uptime'],
];

export const AboutPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header onOpenDemo={() => navigate(ROUTE_PATHS.LOGIN)} onOpenLogin={() => navigate(ROUTE_PATHS.LOGIN)} />

      <main className="max-w-[1120px] mx-auto px-6 pt-32 pb-20 space-y-12">
        <section className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 text-purple-600 border border-purple-500/20 text-xs font-extrabold uppercase tracking-wider mb-4">
            <Sparkles size={13} /> About Flowpilot
          </span>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 mb-4">
            Built to keep every sprint moving together.
          </h1>
          <p className="text-base text-slate-500 leading-relaxed font-medium">
            Flowpilot unifies project planning, Scrum execution, QA tracking, and executive reporting into one fast, role-aware workspace.
          </p>
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {STATS.map(([val, label]) => (
            <div key={label} className="bg-white border border-slate-200/80 rounded-2xl p-5 text-center shadow-sm">
              <div className="text-3xl font-black text-slate-900">{val}</div>
              <div className="text-xs font-semibold text-slate-500 mt-1">{label}</div>
            </div>
          ))}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {HIGHLIGHTS.map(({ Icon, title, desc }) => (
            <div key={title} className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm flex items-start gap-4">
              <div className="w-10 h-10 shrink-0 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Icon size={20} />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">{title}</h2>
                <p className="text-sm text-slate-500 leading-relaxed mt-1">{desc}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <Rocket size={18} className="text-emerald-600" />
            <h2 className="text-xl font-extrabold text-slate-900">Technology Stack</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {STACK.map(([layer, value]) => (
              <div key={layer} className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 mb-1">{layer}</div>
                <div className="text-sm font-semibold text-slate-800 break-words">{value}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-slate-900 text-white p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold">Explore Flowpilot Live</h2>
            <a href="https://flowpilot-ecru.vercel.app/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:underline mt-1">
              https://flowpilot-ecru.vercel.app/ <ExternalLink size={12} />
            </a>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link to={ROUTE_PATHS.DOCS} className="px-4 py-2 rounded-full border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-800 transition-colors">
              Read Docs
            </Link>
            <Link to={ROUTE_PATHS.LOGIN} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-600 text-xs font-bold text-white transition-colors">
              Get Started <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default AboutPage;
