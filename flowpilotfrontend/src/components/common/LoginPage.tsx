import React, { useState } from 'react';
import {
  ArrowLeft, BarChart3, Bell, Code2, Eye, FolderKanban,
  LayoutGrid, Lock, RefreshCw, Settings, ShieldCheck, TestTube2, Users,
} from 'lucide-react';
import { apiUrl } from '../../config/api';

interface LoginPageProps {
  onBackToHome?: () => void;
  onLoginSuccess?: (role: string) => void;
}

const ROLES = [
  { id: 'super-admin', name: 'Super Admin', subtitle: 'Full system control — all modules', icon: <ShieldCheck size={18} className="text-rose-400" /> },
  { id: 'admin', name: 'Admin', subtitle: 'User & department management', icon: <Settings size={18} className="text-purple-400" /> },
  { id: 'project-manager', name: 'Project Manager', subtitle: 'Projects, sprints & team oversight', icon: <FolderKanban size={18} className="text-amber-400" /> },
  { id: 'scrum-master', name: 'Scrum Master', subtitle: 'Sprint board, ceremonies & velocity', icon: <RefreshCw size={18} className="text-cyan-400" /> },
  { id: 'developer', name: 'Developer', subtitle: 'My tasks, sprint board & time log', icon: <Code2 size={18} className="text-emerald-400" /> },
  { id: 'qa-engineer', name: 'QA Engineer', subtitle: 'Test cases, bug reports & coverage', icon: <TestTube2 size={18} className="text-teal-400" /> },
  { id: 'viewer', name: 'Viewer', subtitle: 'Read-only: projects & reports', icon: <Eye size={18} className="text-slate-400" /> },
];

const FEATURES = [
  { label: 'Role-based access control', icon: <Lock size={16} className="text-emerald-400" /> },
  { label: 'Real-time sprint analytics', icon: <BarChart3 size={16} className="text-teal-400" /> },
  { label: 'Cross-team collaboration', icon: <Users size={16} className="text-purple-400" /> },
  { label: 'Smart notifications', icon: <Bell size={16} className="text-amber-400" /> },
];

const STATS = [
  { value: '48+', label: 'Team Members' },
  { value: '24', label: 'Active Projects' },
  { value: '99.9%', label: 'Uptime' },
];

const LABEL_CLS = 'mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-400';
const INPUT_CLS = 'w-full rounded-xl border border-slate-800 bg-[#121929] px-4 py-2.5 text-sm text-white transition-colors focus:border-emerald-500 focus:outline-none lg:py-2';

export const LoginPage: React.FC<LoginPageProps> = ({ onBackToHome, onLoginSuccess }) => {
  const [selectedRole, setSelectedRole] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedRole) return setError('Please select your role before signing in');

    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role: selectedRole }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return setError(data.message || 'Invalid credentials or selected role');
      }

      const user = data.data;
      localStorage.setItem('token', user.token);
      localStorage.setItem('role', user.role);
      localStorage.setItem('name', user.name);
      localStorage.setItem('email', user.email || email);
      if (user.userId) {
        localStorage.setItem('id', String(user.userId));
        localStorage.setItem('userId', String(user.userId));
      }
      localStorage.setItem('currentUser', JSON.stringify(user));

      // Backend role is the source of truth
      onLoginSuccess?.(user.role);
    } catch {
      setError('Unable to connect to the server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#070b12] font-sans text-white">
      <div className="pointer-events-none absolute -left-[10%] -top-[20%] h-[50vw] w-[50vw] bg-emerald-500/10 blur-[130px]" />
      <div className="pointer-events-none absolute -right-[10%] top-[30%] h-[45vw] w-[45vw] bg-purple-500/10 blur-[140px]" />

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between px-4 pb-1 pt-4 md:px-12">
        <div className="flex cursor-pointer items-center gap-3" onClick={onBackToHome}>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-md shadow-emerald-500/25">
            <LayoutGrid size={24} />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-white">Flowpilot</span>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/20 px-2 py-0.5 text-xs font-bold uppercase tracking-widest text-emerald-400">
            V2.0
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1240px] flex-1 grid-cols-1 items-start gap-12 px-6 py-2 lg:grid-cols-[1fr_1.35fr] lg:gap-8">
        {/* Left: Brand Showcase */}
        <div className="flex h-full flex-col justify-between pt-0">
          <div>
            <h1 className="mb-1 text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              Enterprise Project <br />
              <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-purple-400 bg-clip-text text-transparent">
                Management
              </span>
            </h1>
            <p className="mb-3 max-w-[420px] text-sm leading-relaxed text-slate-400">
              Secure role-based access for every member of your team. Select your role and sign in to your personalized workspace.
            </p>

            <div className="mb-4 flex flex-col gap-2">
              {FEATURES.map((f) => (
                <div key={f.label} className="flex items-center gap-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900">
                    {f.icon}
                  </div>
                  <span className="text-sm font-semibold text-slate-200">{f.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6 border-t border-slate-800/80 pt-2">
            {STATS.map((s) => (
              <div key={s.label}>
                <div className="text-2xl font-black text-white">{s.value}</div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-500">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Sign In Form */}
        <div className="relative rounded-3xl border border-slate-800/80 bg-[#0b101b]/90 p-6 pb-2 shadow-2xl backdrop-blur-xl sm:p-7 lg:flex lg:h-full lg:flex-col lg:justify-between lg:px-2 lg:py-3">
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="absolute right-4 top-4 flex cursor-pointer items-center gap-2 rounded-full border border-slate-800 bg-slate-900/60 px-4 py-2 text-xs font-bold text-slate-400 transition-colors hover:text-white"
            >
              <ArrowLeft size={14} /> Back to Landing Page
            </button>
          )}

          <div className="mb-4 lg:mb-2">
            <h2 className="mb-1 text-2xl font-extrabold tracking-tight text-white">Sign in to your workspace</h2>
            <p className="text-xs text-slate-400">Select your role and enter the credentials sent to you</p>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:mb-2 lg:gap-1">
            {ROLES.map((role) => {
              const active = selectedRole === role.name;
              return (
                <button
                  type="button"
                  key={role.id}
                  onClick={() => { setSelectedRole(role.name); setError(''); }}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-2 text-left transition-all duration-200 lg:p-1.5 ${
                    active
                      ? 'border-emerald-500/80 bg-slate-900 shadow-md shadow-emerald-500/10'
                      : 'border-slate-800/80 bg-[#111726]/60 hover:border-slate-700 hover:bg-[#131b2e]'
                  }`}
                >
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl lg:h-7 lg:w-7 ${active ? 'bg-emerald-500/15' : 'bg-slate-900'}`}>
                    {role.icon}
                  </div>
                  <div className="min-w-0">
                    <div className={`truncate text-xs font-bold ${active ? 'text-emerald-400' : 'text-white'}`}>{role.name}</div>
                    <div className="truncate text-[10px] text-slate-400">{role.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-2 lg:gap-1.5">
            <div>
              <label className={LABEL_CLS}>EMAIL ADDRESS</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your.email@company.com" className={INPUT_CLS} required />
            </div>
            <div>
              <label className={LABEL_CLS}>PASSWORD</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={INPUT_CLS} required />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full cursor-pointer rounded-2xl bg-emerald-500 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-all hover:-translate-y-0.5 hover:bg-emerald-600 disabled:opacity-60 lg:py-2.5"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
            {error && <p className="mt-1 text-center text-xs text-red-400">{error}</p>}
          </form>

          <div className="mt-3 flex items-start gap-3 rounded-2xl border border-slate-800/80 bg-[#0f1725]/80 p-2.5 lg:mt-2 lg:p-2">
            <Lock size={18} className="mt-0.5 shrink-0 text-emerald-400" />
            <div>
              <div className="mb-0.5 text-xs font-bold text-emerald-400">SECURE LOGIN</div>
              <div className="text-[11px] leading-normal text-slate-400">
                Select your role and enter the email address and password sent to you.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-900 py-1.5 text-center text-xs text-slate-600">
        © 2026 Flowpilot Inc. All rights reserved.
      </div>
    </div>
  );
};

export default LoginPage;
