import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  LayoutGrid,
  Users,
  FolderKanban,
  Shield,
  FileText,
  Settings,
  Layers,
} from 'lucide-react';

import { DashboardLayout } from '../common/DashboardLayout';
import { TabLoadingFallback } from '../common/TabLoadingFallback';
import { clearAuthStorage, getAuthToken } from '../../utils/auth';
import { apiUrl } from '../../config/api';

const SuperAdminDashboard = lazy(() =>
  import('./SuperAdminDashboard').then((m) => ({ default: m.SuperAdminDashboard }))
);
const SuperAdminUsers = lazy(() => import('./SuperAdminUsers'));
const SuperAdminAuditLogs = lazy(() => import('./SuperAdminAuditLogs'));
const SuperAdminSettings = lazy(() => import('./SuperAdminSettings'));
const SuperAdminDepartments = lazy(() =>
  import('./SuperAdminDepartments').then((m) => ({
    default: (m as any).default ?? (m as any).SuperAdminDepartments,
  }))
);
const SuperAdminRoles = lazy(() =>
  import('./SuperAdminRoles').then((m) => ({
    default: (m as any).default ?? (m as any).SuperAdminRoles,
  }))
);
const SuperAdminProjects = lazy(() =>
  import('./SuperAdminProjects').then((m) => ({
    default: (m as any).default ?? (m as any).SuperAdminProjects,
  }))
);

// Generate initials from logged-in user's name
const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/);

  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }

  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const navItems = [
  {
    name: 'Overview',
    icon: <LayoutGrid size={18} />,
  },
  {
    name: 'User Management',
    icon: <Users size={18} />,
  },
  {
    name: 'Departments',
    icon: <FolderKanban size={18} />,
  },
  {
    name: 'Roles & Permissions',
    icon: <Shield size={18} />,
  },
  {
    name: 'All Projects',
    icon: <Layers size={18} />,
  },
  {
    name: 'Audit Logs',
    icon: <FileText size={18} />,
  },
  {
    name: 'System Settings',
    icon: <Settings size={18} />,
  },
];

const pageTitles: Record<string, string> = {
  Overview: 'System Overview',
  'User Management': 'User Management',
  Departments: 'Departments',
  'Roles & Permissions': 'Roles & Permissions',
  'All Projects': 'All Projects',
  'Audit Logs': 'Audit Logs',
  'System Settings': 'System Settings',
};

interface Props {
  onLogout?: () => void;
}

const notifications = [
  {
    id: 1,
    title: 'New user registered',
    message: 'Rohit Varma added to Leadership.',
    time: '2 min ago',
    unread: true,
    color: 'bg-emerald-500',
  },
  {
    id: 2,
    title: 'Role assigned',
    message: 'Business Analyst role assigned to Rohit Varma.',
    time: '18 min ago',
    unread: true,
    color: 'bg-purple-400',
  },
  {
    id: 3,
    title: 'System health check',
    message: 'All services running normally.',
    time: '1 hour ago',
    unread: false,
    color: 'bg-slate-300',
  },
  {
    id: 4,
    title: 'Audit log alert',
    message: 'Unusual login attempt detected.',
    time: '2 hours ago',
    unread: true,
    color: 'bg-rose-500',
  },
];

const baseProfileConfig = {
  email: 'superadmin@flowpilot.com',
  roleLabel: 'Super Administrator',
  roleBadgeColor: 'bg-rose-100 text-rose-600',
};

// ============================================================
// SESSION SETTINGS
// ============================================================

interface SuperAdminSettingsData {
  automaticSessionTimeout: boolean;
  sessionTimeout: string;
  sessionTimeoutMinutes?: number;
}

const DEFAULT_SESSION_SETTINGS: SuperAdminSettingsData = {
  automaticSessionTimeout: true,
  sessionTimeout: '30',
  sessionTimeoutMinutes: 30,
};

export const SuperAdminLayout: React.FC<Props> = ({
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState('Overview');
  const loggedInName = localStorage.getItem('name') || 'User';
  const loggedInEmail = localStorage.getItem('email') || baseProfileConfig.email;
  const loggedInAvatar = getInitials(loggedInName);

  const roleConfig = {
    label: 'SUPER ADMINISTRATOR',
    color: 'border-rose-500/30 bg-rose-500/10 text-rose-400',
    name: loggedInName,
    dept: 'Leadership',
    avatar: loggedInAvatar,
    avatarBg: 'bg-rose-500',
  };

  const profileConfig = {
    ...baseProfileConfig,
    name: loggedInName,
    email: loggedInEmail,
  };

  // ============================================================
  // AUTOMATIC FIXED SESSION TIMEOUT
  // ============================================================

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    // ----------------------------------------------------------
    // LOGOUT FUNCTION
    // ----------------------------------------------------------

    const logoutSuperAdmin = () => {
      clearAuthStorage();

      if (onLogout) {
        onLogout();
      } else {
        window.location.reload();
      }
    };

    const scheduleFromSettings = (settings: SuperAdminSettingsData) => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      if (!settings.automaticSessionTimeout) {
        return;
      }

      const timeoutMinutes = Number(
        settings.sessionTimeoutMinutes ?? settings.sessionTimeout
      );

      if (!timeoutMinutes || timeoutMinutes <= 0) {
        return;
      }

      timeoutId = setTimeout(() => {
        logoutSuperAdmin();
      }, timeoutMinutes * 60 * 1000);
    };

    const startTimer = async () => {
      try {
        const token = getAuthToken();
        if (!token) {
          scheduleFromSettings(DEFAULT_SESSION_SETTINGS);
          return;
        }
        const res = await fetch(apiUrl('/api/superadmin/settings'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as Partial<SuperAdminSettingsData>;
          scheduleFromSettings({
            automaticSessionTimeout: data.automaticSessionTimeout ?? DEFAULT_SESSION_SETTINGS.automaticSessionTimeout,
            sessionTimeout: String(data.sessionTimeoutMinutes ?? data.sessionTimeout ?? 30),
            sessionTimeoutMinutes: data.sessionTimeoutMinutes,
          });
          return;
        }
      } catch {
        // Fallback safely to default timeout
      }
      scheduleFromSettings(DEFAULT_SESSION_SETTINGS);
    };

    void startTimer();

    const handleSettingsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<Partial<SuperAdminSettingsData>>).detail;
      if (detail) {
        scheduleFromSettings({
          automaticSessionTimeout: detail.automaticSessionTimeout ?? DEFAULT_SESSION_SETTINGS.automaticSessionTimeout,
          sessionTimeout: String(detail.sessionTimeoutMinutes ?? detail.sessionTimeout ?? 30),
          sessionTimeoutMinutes: detail.sessionTimeoutMinutes,
        });
      } else {
        void startTimer();
      }
    };

    window.addEventListener(
      'superadmin-settings-updated',
      handleSettingsUpdated
    );

    // ----------------------------------------------------------
    // CLEANUP
    // ----------------------------------------------------------

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      window.removeEventListener(
        'superadmin-settings-updated',
        handleSettingsUpdated
      );
    };
  }, [onLogout]);

  // ============================================================
  // PAGE CONTENT
  // ============================================================

  const renderContent = () => {
    switch (activeTab) {
      case 'User Management':
        return <SuperAdminUsers />;

      case 'Departments':
        return <SuperAdminDepartments />;

      case 'Roles & Permissions':
        return <SuperAdminRoles />;

      case 'All Projects':
        return <SuperAdminProjects />;

      case 'Audit Logs':
        return <SuperAdminAuditLogs />;

      case 'System Settings':
        return <SuperAdminSettings />;

      case 'Overview':
      default:
        return (
          <SuperAdminDashboard
            onNavigate={(tab) =>
              setActiveTab(tab)
            }
          />
        );
    }
  };

  return (
    <DashboardLayout
      navItems={navItems}
      roleConfig={roleConfig}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      pageTitle={
        pageTitles[activeTab] ??
        'System Overview'
      }
      onLogout={onLogout}
      notifications={notifications}
      profileConfig={profileConfig}
    >
      <Suspense fallback={<TabLoadingFallback />}>
        {renderContent()}
      </Suspense>
    </DashboardLayout>
  );
};

export default SuperAdminLayout;