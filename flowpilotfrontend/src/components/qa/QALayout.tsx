import React, { lazy, Suspense, useState } from 'react';
import {
  LayoutGrid,
  CheckSquare,
  AlertTriangle,
  Activity,
  FileText,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import { DashboardLayout } from '../common/DashboardLayout';
import { TabLoadingFallback } from '../common/TabLoadingFallback';

const QADashboardView = lazy(() => import('./QADashboardView'));
const QATestCases = lazy(() => import('./QATestCases'));
const QABugReports = lazy(() => import('./QABugReports'));
const QATestCoverage = lazy(() => import('./QATestCoverage'));
const QAReports = lazy(() => import('./QAReports'));
const ScrumStandups = lazy(() =>
  import('../scrummaster/ScrumStandups').then((m) => ({ default: m.ScrumStandups }))
);
const ScrumRetrospective = lazy(() =>
  import('../scrummaster/ScrumRetrospective').then((m) => ({ default: m.ScrumRetrospective }))
);

interface QALayoutProps {
  onLogout?: () => void;
}

export interface QAUser {
  id?: string | number;
  name: string;
  username?: string;
  email?: string;
  department: string;
  role: string;
  avatar: string;
}

const roleConfig = {
  label: 'QA ENGINEER',
  color: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  name: 'QA Engineer',
  dept: 'Quality Assurance',
  avatar: 'QA',
  avatarBg: 'bg-emerald-500',
};

const navItems = [
  { name: 'Dashboard', icon: <LayoutGrid size={18} /> },
  { name: 'Test Cases', icon: <CheckSquare size={18} /> },
  { name: 'Bug Reports', icon: <AlertTriangle size={18} /> },
  { name: 'Test Coverage', icon: <Activity size={18} /> },
  { name: 'Daily Standup', icon: <MessageSquare size={18} /> },
  { name: 'Retrospective', icon: <RotateCcw size={18} /> },
  { name: 'Reports', icon: <FileText size={18} /> },
];

const pageTitles: Record<string, string> = {
  Dashboard: 'QA Dashboard',
  'Test Cases': 'Test Cases',
  'Bug Reports': 'Bug Reports',
  'Test Coverage': 'Test Coverage',
  'Daily Standup': 'Daily Standup',
  Retrospective: 'Sprint Retrospective',
  Reports: 'QA Reports',
};

const notifications = [
  { id: 1, title: 'New test case', message: 'A Scrum task was synced to QA Test Cases.', time: '5 min ago', unread: true, color: 'bg-emerald-500' },
  { id: 2, title: 'Bug updated', message: 'A bug report status was updated.', time: '1 hour ago', unread: false, color: 'bg-amber-500' },
];

export const QALayout: React.FC<QALayoutProps> = ({ onLogout }) => {
  const [activeTab, setActiveTab] = useState('Dashboard');

  return (
    <DashboardLayout
      navItems={navItems}
      roleConfig={roleConfig}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      pageTitle={pageTitles[activeTab] || 'QA Dashboard'}
      onLogout={onLogout}
      notifications={notifications}
      profileConfig={{
        name: localStorage.getItem('name') || 'QA Engineer',
        email: localStorage.getItem('email') || 'qa@flowpilot.io',
        roleLabel: 'QA ENGINEER',
        roleBadgeColor: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
      }}
    >
      <Suspense fallback={<TabLoadingFallback />}>
        {activeTab === 'Dashboard' && <QADashboardView />}
        {activeTab === 'Test Cases' && <QATestCases />}
        {activeTab === 'Bug Reports' && <QABugReports />}
        {activeTab === 'Test Coverage' && <QATestCoverage />}
        {activeTab === 'Daily Standup' && <ScrumStandups />}
        {activeTab === 'Retrospective' && <ScrumRetrospective />}
        {activeTab === 'Reports' && <QAReports />}
      </Suspense>
    </DashboardLayout>
  );
};

export default QALayout;
