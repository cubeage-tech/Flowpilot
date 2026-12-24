import React, { lazy, Suspense, useState } from 'react';
import { LayoutGrid, Layers, Clock, Bell, MessageSquare, RotateCcw } from 'lucide-react';
import { DashboardLayout } from '../common/DashboardLayout';
import { TabLoadingFallback } from '../common/TabLoadingFallback';

const DeveloperDashboardView = lazy(() => import('./DeveloperDashboardView'));
const DeveloperSprintBoard = lazy(() => import('./DeveloperSprintBoard'));
const DeveloperTimeLog = lazy(() => import('./DeveloperTimeLog'));
const DeveloperMentions = lazy(() => import('./DeveloperMentions'));
const ScrumStandups = lazy(() => import('../scrummaster/ScrumStandups').then((m) => ({ default: m.ScrumStandups })));
const ScrumRetrospective = lazy(() => import('../scrummaster/ScrumRetrospective').then((m) => ({ default: m.ScrumRetrospective })));

const roleConfig = {
  label: 'SENIOR FRONTEND DEVELOPER',
  color: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400',
  name: 'Sneha Rao',
  dept: 'Engineering',
  avatar: 'SR',
  avatarBg: 'bg-teal-500',
};

const navItems = [
  { name: 'My Dashboard', icon: <LayoutGrid size={18} /> },
  { name: 'Sprint Board', icon: <Layers size={18} /> },
  { name: 'Daily Standup', icon: <MessageSquare size={18} /> },
  { name: 'Retrospective', icon: <RotateCcw size={18} /> },
  { name: 'Time Log', icon: <Clock size={18} /> },
  { name: 'Mentions', icon: <Bell size={18} /> },
];

const pageTitles: Record<string, string> = {
  'My Dashboard': 'My Dashboard',
  'Sprint Board': 'Sprint Board',
  'Daily Standup': 'Daily Standup',
  'Retrospective': 'Sprint Retrospective',
  'Time Log': 'Time Log',
  'Mentions': 'Mentions',
};

const notifications = [
  { id: 1, title: 'PR approved', message: 'Your latest PR has been approved by the reviewer.', time: '5 min ago', unread: true, color: 'bg-cyan-500' },
  { id: 2, title: 'Sprint review', message: 'Sprint review meeting starts in 30 minutes.', time: '1 hour ago', unread: true, color: 'bg-emerald-500' },
  { id: 3, title: 'Build passed', message: 'Production build completed successfully.', time: '3 hours ago', unread: false, color: 'bg-slate-300' },
  { id: 4, title: 'Mention received', message: 'A teammate mentioned you in a comment thread.', time: 'Today', unread: true, color: 'bg-violet-500' },
];

const profileConfig = {
  name: 'Sneha Rao',
  email: 'sneha.rao@flowpilot.com',
  roleLabel: 'Senior Frontend Developer',
  roleBadgeColor: 'bg-cyan-100 text-cyan-600',
};

interface Props {
  onLogout?: () => void;
}

export const DeveloperLayout: React.FC<Props> = ({ onLogout }) => {
  const [activeTab, setActiveTab] = useState('My Dashboard');

  return (
    <DashboardLayout
      navItems={navItems}
      roleConfig={roleConfig}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      pageTitle={pageTitles[activeTab] ?? 'My Dashboard'}
      onLogout={onLogout}
      notifications={notifications}
      profileConfig={profileConfig}
    >
      <Suspense fallback={<TabLoadingFallback />}>
        {activeTab === 'My Dashboard' && <DeveloperDashboardView />}
        {activeTab === 'Sprint Board' && <DeveloperSprintBoard />}
        {activeTab === 'Daily Standup' && <ScrumStandups readOnly={true} />}
        {activeTab === 'Retrospective' && <ScrumRetrospective readOnly={true} />}
        {activeTab === 'Time Log' && <DeveloperTimeLog />}
        {activeTab === 'Mentions' && <DeveloperMentions />}
      </Suspense>
    </DashboardLayout>
  );
};

export default DeveloperLayout;