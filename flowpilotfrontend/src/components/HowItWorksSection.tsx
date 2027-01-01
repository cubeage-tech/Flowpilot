import React, { useState } from 'react';
import { Flag, FolderPlus, RefreshCw, BarChart3, CheckCircle2 } from 'lucide-react';

const STEPS = [
  { id: 1, num: '01', label: 'Set Up Your Workspace', Icon: Flag, desc: 'Create your organization, define departments, and onboard team members with role-based access. Super Admin, Admin, Project Manager — all nine roles configurable in minutes.' },
  { id: 2, num: '02', label: 'Create Projects & Sprints', Icon: FolderPlus, desc: 'Create projects with client, timeline, priority, and team. Build your product backlog, then run sprint planning to pull tasks into 2-week sprints with capacity and story points.' },
  { id: 3, num: '03', label: 'Execute on the Scrum Board', Icon: RefreshCw, desc: 'Drag tasks across 8 columns: Backlog → Sprint Ready → In Progress → Code Review → Testing → Done. WIP limits, priority badges, sprint selector, and quick edit built in.' },
  { id: 4, num: '04', label: 'Track & Report in Real-Time', Icon: BarChart3, desc: 'Burndown, burnup, velocity charts, task aging, workload distribution, and KPI dashboards. Export as PDF, Excel, or CSV. Automated notifications keep everyone in sync.' },
];

const ONBOARDING = [
  { initials: 'AK', bg: 'bg-emerald-500', name: 'Aryan Kapoor', meta: 'EMP-001 • Scrum Master • Engineering', active: true },
  { initials: 'SR', bg: 'bg-amber-500', name: 'Sneha Rao', meta: 'EMP-002 • Developer • Frontend', active: false },
  { initials: 'MK', bg: 'bg-cyan-500', name: 'Mihir Khatri', meta: 'EMP-003 • QA Engineer • Quality', active: true },
];

const BACKLOG = [
  { dot: 'bg-rose-500', title: 'FR-001 User Authentication', sp: '8sp' },
  { dot: 'bg-amber-500', title: 'FR-011 Project Dashboard', sp: '5sp' },
  { dot: 'bg-emerald-500', title: 'FR-024 Notifications System', sp: '3sp' },
];

const BOARD_COLS = [
  { title: 'TO DO', cls: 'text-cyan-600', items: ['IPMT-34 Reports', 'IPMT-35 Export'] },
  { title: 'IN PROG.', cls: 'text-purple-600', items: ['IPMT-28 Auth', 'IPMT-29 RBAC'] },
  { title: 'REVIEW', cls: 'text-amber-500', items: ['IPMT-22 API'] },
  { title: 'DONE', cls: 'text-emerald-500', items: ['IPMT-18 UI', 'IPMT-19 DB', 'IPMT-20 Auth'] },
];

const VELOCITY_BARS = ['h-[40%]', 'h-[55%]', 'h-[50%]', 'h-[70%]', 'h-[65%]', 'h-[80%]', 'h-[100%]'];
const ANALYTICS_KPIS = [
  { val: '94%', label: 'Completion Rate', cls: 'text-emerald-500' },
  { val: '2.4d', label: 'Avg Task Time', cls: 'text-cyan-500' },
  { val: '3.2%', label: 'Bug Rate', cls: 'text-purple-500' },
  { val: '91%', label: 'On-Time Delivery', cls: 'text-emerald-500' },
];

const CARD = 'bg-white border border-slate-100 rounded-2xl p-6 shadow-md shadow-slate-900/5';

export const HowItWorksSection: React.FC = () => {
  const [activeStep, setActiveStep] = useState(1);
  const current = STEPS[activeStep - 1];

  return (
    <section className="w-full bg-white py-24 px-6" id="features">
      <div className="max-w-[1200px] mx-auto">
        <div className="text-center max-w-[850px] mx-auto mb-12">
          <span className="inline-block text-xs font-black tracking-[0.2em] text-emerald-500 uppercase mb-4">HOW IT WORKS</span>
          <h2 className="text-4xl sm:text-5xl lg:text-[56px] font-black tracking-tight text-slate-900 mb-4 leading-tight">From chaos to clarity in 4 steps</h2>
          <p className="text-base sm:text-lg text-slate-500 leading-relaxed font-medium max-w-[550px] mx-auto">Setup to shipping in the same sprint. No steep learning curve.</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
          {STEPS.map(({ id, num, label, Icon }) => (
            <button key={id} onClick={() => setActiveStep(id)}
              className={`flex items-center gap-2.5 px-6 py-3 rounded-full text-sm font-bold border transition-all cursor-pointer shadow-2xs ${
                activeStep === id ? 'bg-emerald-500 text-white border-emerald-500 shadow-lg shadow-emerald-500/30' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
              }`}>
              <span className="text-[11px] font-extrabold opacity-80">{num}</span>
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="bg-white/85 backdrop-blur-xl border border-white/90 p-8 sm:p-12 rounded-3xl shadow-xl shadow-slate-900/5">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-10 items-center">
            <div>
              <span className="inline-block text-xs font-extrabold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full mb-4">{current.num}</span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-4 tracking-tight">{current.label}</h3>
              <p className="text-sm sm:text-base text-slate-500 leading-relaxed">{current.desc}</p>
            </div>

            {activeStep === 1 && (
              <div className={CARD}>
                <div className="text-xs font-bold text-slate-900 mb-5">User Onboarding • Engineering Dept.</div>
                {ONBOARDING.map((u, i) => (
                  <div key={u.name} className={`flex items-center gap-3 py-3 ${i < ONBOARDING.length - 1 ? 'border-b border-slate-100' : ''}`}>
                    <div className={`w-9 h-9 rounded-full ${u.bg} text-white font-extrabold text-xs flex items-center justify-center`}>{u.initials}</div>
                    <div className="flex-1">
                      <div className="text-sm font-bold text-slate-900">{u.name}</div>
                      <div className="text-[11px] text-slate-400">{u.meta}</div>
                    </div>
                    {u.active ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={12} /> Active</span>
                    ) : (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-600">Invited</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {activeStep === 2 && (
              <div className="flex flex-col gap-4">
                <div className={CARD}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900">IPMT Platform</h4>
                      <p className="text-[11px] font-semibold text-slate-400">PRJ-001 • Sprint 14 of 20</p>
                    </div>
                    <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 uppercase tracking-wider">ON TRACK</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-2"><div className="bg-emerald-400 h-full w-[68%] rounded-full" /></div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400"><span>Sprint 14 active</span><span>68% complete</span></div>
                </div>
                <div className={CARD}>
                  <div className="text-xs font-bold text-slate-900 mb-4">Sprint 14 Backlog • 58 story points</div>
                  <div className="flex flex-col gap-3">
                    {BACKLOG.map((b, i) => (
                      <div key={b.title} className={`flex items-center justify-between py-2 text-xs ${i < BACKLOG.length - 1 ? 'border-b border-slate-100' : ''}`}>
                        <div className="flex items-center gap-2 font-semibold text-slate-700"><span className={`w-2 h-2 rounded-full ${b.dot}`} /><span>{b.title}</span></div>
                        <span className="text-[11px] font-bold text-purple-600">{b.sp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeStep === 3 && (
              <div className={CARD}>
                <div className="flex items-center justify-between mb-4">
                  <div className="text-xs font-extrabold text-slate-900">Scrum Board • Sprint 14</div>
                  <span className="text-[10px] font-bold text-purple-600 bg-purple-50 px-2.5 py-1 rounded-full">WIP: 6/8</span>
                </div>
                <div className="grid grid-cols-4 gap-2.5 bg-slate-50/50 p-3 rounded-xl">
                  {BOARD_COLS.map((c) => (
                    <div key={c.title} className="bg-slate-100/60 p-2 rounded-lg">
                      <div className={`text-[9px] font-black mb-2 uppercase ${c.cls}`}>{c.title}</div>
                      <div className="flex flex-col gap-1.5">
                        {c.items.map((item) => <div key={item} className="bg-white p-2 rounded border border-slate-200/80 text-[10px] font-bold text-slate-800 shadow-2xs">{item}</div>)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeStep === 4 && (
              <div className="flex flex-col gap-3">
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-md shadow-slate-900/5">
                  <div className="text-xs font-extrabold text-slate-900 mb-4">Sprint Velocity • S8–S14</div>
                  <div className="flex items-end gap-2.5 h-16 pt-2">
                    {VELOCITY_BARS.map((h, i) => (
                      <div key={i} className={`flex-1 rounded-md ${h} ${i === VELOCITY_BARS.length - 1 ? 'bg-gradient-to-t from-purple-600 to-purple-500 shadow-xs' : 'bg-purple-100/60'}`} />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {ANALYTICS_KPIS.map((k) => (
                    <div key={k.label} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-xs">
                      <div className={`text-2xl font-black ${k.cls}`}>{k.val}</div>
                      <div className="text-[11px] font-semibold text-slate-400 mt-1">{k.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
