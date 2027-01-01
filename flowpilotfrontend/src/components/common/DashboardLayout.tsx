import React, { useEffect, useRef, useState } from 'react';
import { Bell, HelpCircle, Key, LayoutGrid, LogOut, Menu, Power, Settings, User, X } from 'lucide-react';
import { ChangePasswordModal, HelpModal, ProfileModal, SettingsModal } from './DashboardModals';

export interface NavItem {
  name: string;
  icon: React.ReactNode;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  time: string;
  unread: boolean;
  color?: string;
}

export interface ProfileConfig {
  name: string;
  email: string;
  roleLabel: string;
  roleBadgeColor: string;
}

interface RoleConfig {
  label: string;
  color: string;
  name: string;
  dept: string;
  avatar: string;
  avatarBg: string;
}

interface DashboardLayoutProps {
  navItems: NavItem[];
  roleConfig: RoleConfig;
  activeTab: string;
  onTabChange: (tab: string) => void;
  pageTitle: string;
  onLogout?: () => void;
  notifications: NotificationItem[];
  profileConfig: ProfileConfig;
  children: React.ReactNode;
}

type ModalType = 'password' | 'profile' | 'settings' | 'help' | null;

const CURRENT_DATE = new Date().toLocaleDateString('en-US', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
});

const MENU_ITEM_CLS = 'flex w-full cursor-pointer items-center gap-3 px-5 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50';

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length === 1 ? parts[0].substring(0, 2).toUpperCase() : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  navItems,
  roleConfig,
  activeTab,
  onTabChange,
  pageTitle,
  onLogout,
  notifications: initialNotifications,
  profileConfig,
  children,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [notifications, setNotifications] = useState(initialNotifications);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalType>(null);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const loggedInName = localStorage.getItem('name') || roleConfig.name;
  const loggedInEmail = localStorage.getItem('email') || profileConfig.email;
  const avatar = getInitials(loggedInName);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifications(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfile(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSidebarOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sidebarOpen]);

  const openModal = (modal: ModalType) => {
    setShowProfile(false);
    setActiveModal(modal);
  };

  const unreadCount = notifications.filter((n) => n.unread).length;

  const sidebarContent = (
    <aside className="flex h-full w-64 flex-col justify-between border-r border-slate-800/60 bg-[#090d16] p-5 text-white">
      <div className="flex min-h-0 flex-col">
        <div className="mb-6 flex shrink-0 items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 font-bold text-white shadow-md shadow-emerald-500/20">
              <LayoutGrid size={18} />
            </div>
            <div>
              <div className="text-base font-extrabold leading-none tracking-tight text-white">Flowpilot</div>
              <div className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">PLATFORM V2.0</div>
            </div>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="p-1 text-slate-400 transition-colors hover:text-white lg:hidden" aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <div className="mb-6 shrink-0 px-2">
          <span className={`inline-block w-full rounded-lg border px-3 py-1.5 text-center text-[10px] font-black tracking-wider ${roleConfig.color}`}>
            ● {roleConfig.label}
          </span>
        </div>

        <nav className="flex flex-col gap-1 overflow-y-auto pr-1">
          {navItems.map((item) => {
            const active = activeTab === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => { onTabChange(item.name); setSidebarOpen(false); }}
                className={`flex shrink-0 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition-all ${
                  active ? 'border border-white/10 bg-white/10 text-white shadow-xs' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <span className={active ? 'text-emerald-400' : 'text-slate-400'}>{item.icon}</span>
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-4 flex shrink-0 items-center justify-between border-t border-slate-800/80 px-2 pt-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white shadow-sm ${roleConfig.avatarBg}`}>
            {avatar}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white">{loggedInName}</div>
            <div className="truncate text-[10px] text-slate-400">{roleConfig.dept}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          title="Log out"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
        >
          <LogOut size={14} />
        </button>
      </div>
    </aside>
  );

  const profileMenuItems: Array<{ label: string; icon: React.ReactNode; modal: ModalType }> = [
    { label: 'Change Password', icon: <Key size={15} />, modal: 'password' },
    { label: 'My Profile', icon: <User size={15} />, modal: 'profile' },
    { label: 'Settings', icon: <Settings size={15} />, modal: 'settings' },
    { label: 'Help & Support', icon: <HelpCircle size={15} />, modal: 'help' },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f8fafc] font-sans text-slate-800">
      {/* Desktop Sidebar */}
      <div className="hidden h-screen w-64 shrink-0 flex-col lg:flex">{sidebarContent}</div>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col">{sidebarContent}</div>
        </div>
      )}

      <main className="h-screen min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#f8fafc]">
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-slate-200/80 bg-white px-3 shadow-sm sm:px-5 md:h-[72px] md:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base md:text-xl">{pageTitle}</h1>
              <div className="hidden text-[10px] font-medium text-slate-400 sm:block md:text-xs">{CURRENT_DATE}</div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-3">
            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => { setShowNotifications((p) => !p); setShowProfile(false); }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <Bell size={16} />
                {unreadCount > 0 && <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-500" />}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-11 z-50 w-[calc(100vw-24px)] max-w-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-80">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
                      <p className="mt-0.5 text-[10px] text-slate-400">{unreadCount} unread</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))}
                      className="cursor-pointer text-[10px] font-semibold text-emerald-600 hover:text-emerald-700"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, unread: false } : item)))}
                        className={`w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-slate-50 ${n.unread ? 'bg-emerald-50/40' : 'bg-white'}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`mt-1 h-2 w-2 shrink-0 rounded-full ${n.color ?? (n.unread ? 'bg-emerald-500' : 'bg-slate-300')}`} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900">{n.title}</div>
                            <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{n.message}</div>
                            <div className="mt-1 text-[10px] text-slate-400">{n.time}</div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => { setShowProfile((p) => !p); setShowNotifications(false); }}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-xs font-extrabold text-white transition-opacity hover:opacity-90 ${roleConfig.avatarBg}`}
              >
                {avatar}
              </button>

              {showProfile && (
                <div className="absolute right-0 top-11 z-50 w-[calc(100vw-24px)] max-w-[260px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-72">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <div className="text-sm font-bold text-slate-900">{loggedInName}</div>
                    <div className="mt-0.5 truncate text-xs text-slate-400">{loggedInEmail}</div>
                    <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-[10px] font-bold ${profileConfig.roleBadgeColor}`}>
                      {profileConfig.roleLabel}
                    </span>
                  </div>
                  <div className="py-2">
                    {profileMenuItems.map((item) => (
                      <button key={item.label} type="button" onClick={() => openModal(item.modal)} className={MENU_ITEM_CLS}>
                        <span className="text-slate-400">{item.icon}</span>
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-slate-100 py-2">
                    <button type="button" onClick={onLogout} className="flex w-full cursor-pointer items-center gap-3 px-5 py-2.5 text-sm text-rose-500 transition-colors hover:bg-rose-50">
                      <Power size={15} /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1400px] space-y-4 p-3 sm:p-5 md:space-y-6 md:p-8">{children}</div>
      </main>

      {activeModal === 'password' && <ChangePasswordModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'profile' && (
        <ProfileModal
          avatar={avatar}
          avatarBg={roleConfig.avatarBg}
          defaultName={roleConfig.name}
          email={loggedInEmail}
          roleText={`${roleConfig.label} (${profileConfig.roleLabel})`}
          dept={roleConfig.dept}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'settings' && <SettingsModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'help' && <HelpModal onClose={() => setActiveModal(null)} />}
    </div>
  );
};

export default DashboardLayout;
