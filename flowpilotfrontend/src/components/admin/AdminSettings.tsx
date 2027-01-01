import React, { useEffect, useState } from 'react';
import { Check, LockKeyhole, Save, Settings, ShieldCheck, UserCog } from 'lucide-react';
import { apiUrl } from '../../config/api';

interface AdminSettingsData {
  id?: number;
  platformName: string;
  timezone: string;
  dateFormat: string;
  language: string;
  twoFactorAuth: boolean;
  passwordExpiry: boolean;
  sessionTimeout: boolean;
  allowRegistration: boolean;
  requireApproval: boolean;
  allowProfileChanges: boolean;
}

const API_URL = apiUrl('/api/admin/settings');

const DEFAULT_SETTINGS: AdminSettingsData = {
  platformName: 'IPMT Platform',
  timezone: 'Asia/Kolkata',
  dateFormat: 'DD/MM/YYYY',
  language: 'English',
  twoFactorAuth: true,
  passwordExpiry: true,
  sessionTimeout: true,
  allowRegistration: false,
  requireApproval: true,
  allowProfileChanges: true,
};

const CARD_CLS = 'w-full rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_12px_rgba(15,23,42,0.035)]';
const LABEL_CLS = 'mb-2.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-400';
const INPUT_CLS = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 outline-none transition focus:border-slate-400';

const SECURITY_OPTIONS: Array<{ key: keyof AdminSettingsData; label: string; desc: string; aria: string }> = [
  { key: 'twoFactorAuth', label: 'Two-Factor Authentication', desc: 'Require additional verification for administrator accounts', aria: 'Toggle two-factor authentication' },
  { key: 'passwordExpiry', label: 'Password Expiry', desc: 'Require users to periodically update their passwords', aria: 'Toggle password expiry' },
  { key: 'sessionTimeout', label: 'Session Timeout', desc: 'Automatically sign out inactive users', aria: 'Toggle session timeout' },
];

const USER_OPTIONS: Array<{ key: keyof AdminSettingsData; label: string; desc: string; aria: string }> = [
  { key: 'allowRegistration', label: 'Allow User Registration', desc: 'Allow new users to create their own accounts', aria: 'Toggle user registration' },
  { key: 'requireApproval', label: 'Require Admin Approval', desc: 'New accounts must be approved by an administrator', aria: 'Toggle admin approval' },
  { key: 'allowProfileChanges', label: 'Allow Profile Changes', desc: 'Allow users to update their profile information', aria: 'Toggle profile changes' },
];

const NAV_ITEMS = [
  { label: 'General', icon: Settings, active: true },
  { label: 'Security', icon: ShieldCheck, active: false },
  { label: 'User Management', icon: UserCog, active: false },
];

const SectionHeader: React.FC<{ icon: React.ElementType; title: string; subtitle: string; compact?: boolean }> = ({
  icon: Icon, title, subtitle, compact,
}) => (
  <div className={`${compact ? 'mb-5' : 'mb-7'} flex items-center gap-4`}>
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100">
      <Icon size={20} className="text-slate-600" />
    </div>
    <div>
      <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
      <p className="mt-1 text-xs font-medium text-slate-400">{subtitle}</p>
    </div>
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  desc: string;
  checked: boolean;
  ariaLabel: string;
  onToggle: () => void;
}> = ({ label, desc, checked, ariaLabel, onToggle }) => (
  <div className="flex min-h-[76px] items-center justify-between gap-6 py-4">
    <div className="min-w-0">
      <div className="text-sm font-extrabold text-slate-700">{label}</div>
      <div className="mt-1.5 text-xs font-medium leading-5 text-slate-400">{desc}</div>
    </div>
    <button
      type="button"
      onClick={onToggle}
      aria-label={ariaLabel}
      aria-pressed={checked}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-slate-900' : 'bg-slate-200'}`}
    >
      <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${checked ? 'left-6' : 'left-1'}`} />
    </button>
  </div>
);

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

export const AdminSettings: React.FC = () => {
  const [settings, setSettings] = useState<AdminSettingsData>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const update = <K extends keyof AdminSettingsData>(key: K, value: AdminSettingsData[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);
        setError('');
        const token = localStorage.getItem('token');
        if (!token) return setError('Authentication token not found. Please login again.');

        const res = await fetch(API_URL, { headers: authHeaders(token) });
        if (res.status === 401 || res.status === 403) {
          return setError('You are not authorized to access admin settings. Please login again.');
        }
        if (!res.ok) throw new Error(`Failed to fetch settings. Status: ${res.status}`);
        setSettings(await res.json());
      } catch (err) {
        console.error('Error fetching admin settings:', err);
        setError('Unable to load settings. Please check the backend server.');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      setSaved(false);
      setError('');
      const token = localStorage.getItem('token');
      if (!token) return setError('Authentication token not found. Please login again.');

      const res = await fetch(API_URL, { method: 'PUT', headers: authHeaders(token), body: JSON.stringify(settings) });
      if (res.status === 401 || res.status === 403) {
        return setError('You are not authorized to update admin settings. Please login again.');
      }
      if (!res.ok) throw new Error(`Failed to save settings. Status: ${res.status}`);
      setSettings(await res.json());
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error('Error saving admin settings:', err);
      setError('Unable to save settings. Please check the backend server.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[300px] w-full items-center justify-center font-sans text-sm font-bold text-slate-500">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 font-sans">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[230px_minmax(0,1fr)]">
        {/* Sidebar Navigation */}
        <div className={`${CARD_CLS} h-fit p-4`}>
          <div className="space-y-1.5">
            {NAV_ITEMS.map(({ label, icon: Icon, active }) => (
              <button
                key={label}
                type="button"
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left transition ${
                  active ? 'bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <Icon size={18} className={`shrink-0 ${active ? 'text-slate-700' : 'text-slate-400'}`} />
                <span className={`text-sm ${active ? 'font-extrabold text-slate-800' : 'font-bold text-slate-500'}`}>
                  {label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Settings Panels */}
        <div className="min-w-0 space-y-6">
          <div className={`${CARD_CLS} p-7 sm:p-8`}>
            <SectionHeader icon={Settings} title="General Settings" subtitle="Configure basic platform preferences" />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <label className={LABEL_CLS}>Platform Name</label>
                <input type="text" value={settings.platformName} onChange={(e) => update('platformName', e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Timezone</label>
                <select value={settings.timezone} onChange={(e) => update('timezone', e.target.value)} className={INPUT_CLS}>
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/London">Europe/London</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Date Format</label>
                <select value={settings.dateFormat} onChange={(e) => update('dateFormat', e.target.value)} className={INPUT_CLS}>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Language</label>
                <select value={settings.language} onChange={(e) => update('language', e.target.value)} className={INPUT_CLS}>
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Marathi">Marathi</option>
                </select>
              </div>
            </div>
          </div>

          <div className={`${CARD_CLS} p-7 sm:p-8`}>
            <SectionHeader icon={LockKeyhole} title="Security" subtitle="Configure account and authentication security" compact />
            <div className="divide-y divide-slate-100">
              {SECURITY_OPTIONS.map((opt) => (
                <ToggleRow
                  key={opt.key}
                  label={opt.label}
                  desc={opt.desc}
                  ariaLabel={opt.aria}
                  checked={Boolean(settings[opt.key])}
                  onToggle={() => update(opt.key, !settings[opt.key])}
                />
              ))}
            </div>
          </div>

          <div className={`${CARD_CLS} p-7 sm:p-8`}>
            <SectionHeader icon={UserCog} title="User Management" subtitle="Configure how users are managed on the platform" compact />
            <div className="divide-y divide-slate-100">
              {USER_OPTIONS.map((opt) => (
                <ToggleRow
                  key={opt.key}
                  label={opt.label}
                  desc={opt.desc}
                  ariaLabel={opt.aria}
                  checked={Boolean(settings[opt.key])}
                  onToggle={() => update(opt.key, !settings[opt.key])}
                />
              ))}
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-slate-50 p-6">
            <ShieldCheck size={20} className="mt-0.5 shrink-0 text-emerald-500" />
            <div>
              <div className="text-sm font-extrabold text-slate-800">Administrator Security</div>
              <p className="mt-1.5 text-xs font-medium leading-5 text-slate-500">
                Security settings help protect administrator accounts and sensitive platform information. Keep two-factor authentication enabled whenever possible.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Saving...
                </>
              ) : saved ? (
                <>
                  <Check size={17} /> Saved
                </>
              ) : (
                <>
                  <Save size={17} /> Save Changes
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
