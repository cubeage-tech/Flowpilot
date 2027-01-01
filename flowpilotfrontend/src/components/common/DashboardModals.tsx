import React, { useState } from 'react';
import { Bell, Check, CheckCircle2, HelpCircle, Lock, Mail, Monitor, Moon, Phone, Send, Settings, Sun, X } from 'lucide-react';
import { apiUrl } from '../../config/api';

const LABEL_CLS = 'mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600';
const INPUT_CLS = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20';
const DISABLED_INPUT_CLS = 'w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500';
const CANCEL_BTN_CLS = 'rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50';

const ModalShell: React.FC<{
  icon: React.ReactNode;
  iconCls: string;
  title: string;
  subtitle: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ icon, iconCls, title, subtitle, onClose, maxWidth = 'max-w-lg', children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
    <div className={`w-full ${maxWidth} rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl`}>
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconCls}`}>{icon}</div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
            <p className="text-[11px] text-slate-500">{subtitle}</p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-400 hover:text-slate-600">
          <X size={16} />
        </button>
      </div>
      {children}
    </div>
  </div>
);

const SuccessAlert: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
    <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
    <span>{message}</span>
  </div>
);

export const ChangePasswordModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!currentPassword) return setError('Please enter your current password.');
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/.test(newPassword)) {
      return setError('New password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.');
    }
    if (newPassword !== confirmPassword) return setError('New password and confirm password do not match.');

    setLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('jwt') || localStorage.getItem('accessToken');
      const res = await fetch(apiUrl('/api/auth/change-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const text = await res.text();
      let data: any = null;
      try { data = text ? JSON.parse(text) : null; } catch { /* ignore */ }
      if (!res.ok) throw new Error(data?.message || data?.error || text || 'Failed to change password.');
      setSuccess('Password changed successfully!');
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setTimeout(onClose, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to change password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell icon={<Lock size={18} />} iconCls="bg-emerald-50 text-emerald-600" title="Change Password" subtitle="Update your account login password" onClose={onClose} maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        {success && <SuccessAlert message={success} />}
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</div>}
        <div><label className={LABEL_CLS}>Current Password</label><input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Enter current password" className={INPUT_CLS} /></div>
        <div><label className={LABEL_CLS}>New Password</label><input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 8 characters" className={INPUT_CLS} /></div>
        <div><label className={LABEL_CLS}>Confirm New Password</label><input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter new password" className={INPUT_CLS} /></div>
        <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={CANCEL_BTN_CLS}>Cancel</button>
          <button type="submit" disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50">
            <Lock size={13} /> {loading ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const ProfileModal: React.FC<{
  avatar: string;
  avatarBg: string;
  defaultName: string;
  email: string;
  roleText: string;
  dept: string;
  onClose: () => void;
}> = ({ avatar, avatarBg, defaultName, email, roleText, dept, onClose }) => {
  const [name, setName] = useState(() => localStorage.getItem('name') || defaultName);
  const [phone, setPhone] = useState(() => localStorage.getItem('phone') || '+1 (555) 019-2834');
  const [bio, setBio] = useState(() => localStorage.getItem('bio') || 'Productive team contributor focused on high quality agile deliverables.');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    localStorage.setItem('name', name);
    localStorage.setItem('phone', phone);
    localStorage.setItem('bio', bio);
    setTimeout(() => {
      setSaving(false);
      setSuccess('Profile details saved successfully!');
      setTimeout(() => setSuccess(''), 3000);
    }, 400);
  };

  return (
    <ModalShell icon={<span className="text-sm font-extrabold">{avatar}</span>} iconCls={`h-10 w-10 ${avatarBg} text-white shadow-md`} title="My Profile" subtitle="View and update your personal details" onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        {success && <SuccessAlert message={success} />}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label className={LABEL_CLS}>Full Name</label><input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} /></div>
          <div><label className={LABEL_CLS}>Email Address</label><input type="email" disabled value={email} className={DISABLED_INPUT_CLS} /></div>
          <div><label className={LABEL_CLS}>Designation & Role</label><input type="text" disabled value={roleText} className={DISABLED_INPUT_CLS} /></div>
          <div><label className={LABEL_CLS}>Department</label><input type="text" disabled value={dept || 'Engineering'} className={DISABLED_INPUT_CLS} /></div>
        </div>
        <div><label className={LABEL_CLS}>Phone Number</label><input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLS} /></div>
        <div><label className={LABEL_CLS}>Bio / About Me</label><textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} className={`${INPUT_CLS} resize-y`} /></div>
        <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={CANCEL_BTN_CLS}>Close</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50">
            <Check size={14} /> {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const SettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [emailAlerts, setEmailAlerts] = useState(() => localStorage.getItem('pref_email_alerts') !== 'false');
  const [soundEffects, setSoundEffects] = useState(() => localStorage.getItem('pref_sound') === 'true');
  const [compactMode, setCompactMode] = useState(() => localStorage.getItem('pref_compact') === 'true');
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('pref_theme') || 'system');

  const prefs = [
    { key: 'pref_email_alerts', icon: <Mail size={16} />, iconCls: 'bg-emerald-50 text-emerald-600', title: 'Email Notifications', desc: 'Receive alerts when assigned to new tasks or mentions', checked: emailAlerts, set: setEmailAlerts },
    { key: 'pref_sound', icon: <Bell size={16} />, iconCls: 'bg-teal-50 text-teal-600', title: 'Sound Effects', desc: 'Play chime when sprint card moves or task completes', checked: soundEffects, set: setSoundEffects },
    { key: 'pref_compact', icon: <Monitor size={16} />, iconCls: 'bg-indigo-50 text-indigo-600', title: 'Compact Table Mode', desc: 'Reduce table row padding for denser data views', checked: compactMode, set: setCompactMode },
  ];

  return (
    <ModalShell icon={<Settings size={20} />} iconCls="bg-purple-50 text-purple-600" title="Preferences & Settings" subtitle="Configure your workspace preferences and notifications" onClose={onClose}>
      <div className="mt-4 space-y-4">
        <div className="space-y-3">
          {prefs.map((p) => (
            <div key={p.key} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-3">
              <div className="flex items-center gap-3">
                <div className={`rounded-lg p-2 ${p.iconCls}`}>{p.icon}</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">{p.title}</p>
                  <p className="text-[11px] text-slate-400">{p.desc}</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={p.checked}
                onChange={(e) => { p.set(e.target.checked); localStorage.setItem(p.key, String(e.target.checked)); }}
                className="h-4 w-4 cursor-pointer rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </div>
          ))}
        </div>

        <div>
          <label className={`${LABEL_CLS} mb-2`}>Theme Appearance</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'light', label: 'Light', icon: <Sun size={14} /> },
              { id: 'dark', label: 'Dark', icon: <Moon size={14} /> },
              { id: 'system', label: 'System', icon: <Monitor size={14} /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { setThemeMode(t.id); localStorage.setItem('pref_theme', t.id); }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                  themeMode === t.id ? 'border-emerald-500 bg-emerald-50/60 text-emerald-700 shadow-xs' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={CANCEL_BTN_CLS}>Done</button>
        </div>
      </div>
    </ModalShell>
  );
};

export const HelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSending(true);
    setTimeout(() => {
      setSending(false);
      setSuccess('Support ticket submitted! Our team will respond shortly.');
      setSubject(''); setMessage('');
      setTimeout(() => setSuccess(''), 4000);
    }, 600);
  };

  return (
    <ModalShell icon={<HelpCircle size={20} />} iconCls="bg-blue-50 text-blue-600" title="Help & Support" subtitle="Get assistance, report bugs, or contact our support team" onClose={onClose}>
      <div className="mt-4 space-y-4">
        {success && <SuccessAlert message={success} />}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 p-3">
            <Mail size={16} className="shrink-0 text-blue-500" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Email Helpdesk</p>
              <p className="truncate text-xs font-semibold text-slate-700">support@flowpilot.io</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 p-3">
            <Phone size={16} className="shrink-0 text-emerald-500" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Emergency Support</p>
              <p className="truncate text-xs font-semibold text-slate-700">+1 (800) 234-FLOW</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-100 pt-3">
          <p className="text-xs font-bold text-slate-800">Submit Support Request</p>
          <div><label className={LABEL_CLS}>Subject</label><input type="text" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Issue moving card on Scrum board" className={INPUT_CLS} /></div>
          <div><label className={LABEL_CLS}>Message / Description</label><textarea rows={3} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe what you are encountering..." className={`${INPUT_CLS} resize-y`} /></div>
          <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button type="button" onClick={onClose} className={CANCEL_BTN_CLS}>Close</button>
            <button type="submit" disabled={sending} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50">
              <Send size={13} /> {sending ? 'Submitting...' : 'Send Request'}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};
