import React, { useState, lazy, Suspense, useCallback } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Header } from './components/common/Header';
import { HeroSection } from './components/HeroSection';
import { ProblemSection } from './components/ProblemSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { ModulesSection } from './components/ModulesSection';
import { PipelineSection } from './components/PipelineSection';
import { RolesSection } from './components/RolesSection';
import { ArchitectureSection } from './components/ArchitectureSection';
import { CollaborationSection } from './components/CollaborationSection';
import { AnalyticsSection } from './components/AnalyticsSection';
import { TestimonialsSection } from './components/TestimonialsSection';
import { RoadmapSection } from './components/RoadmapSection';
import { SecuritySection } from './components/SecuritySection';
// import { PricingSection } from './components/PricingSection';
import { BottomCTASection } from './components/BottomCTASection';
import { Footer } from './components/common/Footer';
import {
  USER_ROLES,
  ROLE_DASHBOARD_PATHS,
  ROUTE_PATHS,
  type UserRole,
} from './routes/routes';
import {
  clearAuthStorage,
  getAuthenticatedSession,
  getDashboardPathForRole,
} from './utils/auth';

// ============================================
// LAZY-LOADED COMPONENTS & DASHBOARDS
// Code-split to drastically speed up initial page load
// ============================================
const DemoModal = lazy(() => import('./components/DemoModal').then(m => ({ default: m.DemoModal })));
const DocsPage = lazy(() => import('./components/DocsPage').then(m => ({ default: m.DocsPage })));
const AboutPage = lazy(() => import('./components/AboutPage').then(m => ({ default: m.AboutPage })));
const LoginPage = lazy(() => import('./components/common/LoginPage').then(m => ({ default: m.LoginPage })));
const ResetPasswordPage = lazy(() => import('./components/ResetPasswordPage').then(m => ({ default: m.ResetPasswordPage })));
const SuperAdminLayout = lazy(() => import('./components/superadmin/SuperAdminLayout').then(m => ({ default: m.SuperAdminLayout })));
const AdminLayout = lazy(() => import('./components/admin/AdminLayout').then(m => ({ default: m.AdminLayout })));
const PMLayout = lazy(() => import('./components/pm/PMLayout').then(m => ({ default: m.PMLayout })));
const ScrumMasterLayout = lazy(() => import('./components/scrummaster/ScrumMasterLayout').then(m => ({ default: m.ScrumMasterLayout })));
const DeveloperLayout = lazy(() => import('./components/developer/DeveloperLayout').then(m => ({ default: m.DeveloperLayout })));
const QALayout = lazy(() => import('./components/qa/QALayout').then(m => ({ default: m.QALayout })));
const ViewerLayout = lazy(() => import('./components/viewer/ViewerLayout').then(m => ({ default: m.ViewerLayout })));

// Sleek loading placeholder while dynamic chunks load
function PageLoadingFallback() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-900 text-white">
      <div className="relative flex items-center justify-center">
        <div className="w-14 h-14 rounded-full border-4 border-teal-500/20 border-t-teal-400 animate-spin" />
        <div className="absolute w-6 h-6 rounded-full bg-teal-500/20 animate-ping" />
      </div>
      <p className="mt-4 text-xs font-bold tracking-widest text-slate-400 uppercase">
        Loading Flowpilot...
      </p>
    </div>
  );
}

interface ProtectedRoleRouteProps {
  allowedRole: UserRole;
  children: React.ReactElement;
}

/**
 * Ensures only an authenticated user with a valid JWT and matching role can access the route.
 * Redirects unauthenticated users to `/login` and mismatched roles to their own workspace.
 */
function ProtectedRoleRoute({ allowedRole, children }: ProtectedRoleRouteProps) {
  const session = getAuthenticatedSession();
  if (!session) {
    return <Navigate to={ROUTE_PATHS.LOGIN} replace />;
  }
  if (session.role !== allowedRole) {
    return <Navigate to={getDashboardPathForRole(session.role)} replace />;
  }
  return <Suspense fallback={<PageLoadingFallback />}>{children}</Suspense>;
}

/**
 * Redirects authenticated users visiting `/dashboard` to their canonical role route.
 */
function DashboardRedirect() {
  const session = getAuthenticatedSession();
  if (!session) {
    return <Navigate to={ROUTE_PATHS.LOGIN} replace />;
  }
  return <Navigate to={getDashboardPathForRole(session.role)} replace />;
}

/**
 * Renders the login screen, or redirects straight to the user's dashboard if already signed in.
 */
function LoginRoute() {
  const navigate = useNavigate();
  const session = getAuthenticatedSession();

  if (session) {
    return <Navigate to={getDashboardPathForRole(session.role)} replace />;
  }

  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <LoginPage
        onBackToHome={() => navigate(ROUTE_PATHS.LANDING)}
        onLoginSuccess={(role) => navigate(getDashboardPathForRole(role), { replace: true })}
      />
    </Suspense>
  );
}

function LandingPage() {
  const navigate = useNavigate();
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);

  return (
    <div className="min-h-screen relative text-slate-900">
      {/* Floating Top Navigation */}
      <Header
        onOpenDemo={() => setIsDemoModalOpen(true)}
        onOpenLogin={() => navigate(ROUTE_PATHS.LOGIN)}
      />

      {/* Main Landing Sections */}
      <main>
        <HeroSection onOpenDemo={() => setIsDemoModalOpen(true)} />
        <ProblemSection />
        <HowItWorksSection />
        <ModulesSection />
        <PipelineSection />
        <RolesSection />
        <ArchitectureSection />
        <CollaborationSection />
        <AnalyticsSection />
        <TestimonialsSection />
        <RoadmapSection />
        <SecuritySection />
        {/* <PricingSection /> */}
        <BottomCTASection onOpenDemo={() => setIsDemoModalOpen(true)} />
      </main>

      {/* Modern Footer */}
      <Footer />

      {/* Interactive Demo Video / Onboarding Modal */}
      {isDemoModalOpen && (
        <Suspense fallback={null}>
          <DemoModal
            isOpen={isDemoModalOpen}
            onClose={() => setIsDemoModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}

export function App() {
  const navigate = useNavigate();

  const handleLogout = useCallback(() => {
    clearAuthStorage();
    navigate(ROUTE_PATHS.LOGIN, { replace: true });
  }, [navigate]);

  return (
    <Routes>
      <Route path={ROUTE_PATHS.LANDING} element={<LandingPage />} />
      <Route path={ROUTE_PATHS.DOCS} element={<Suspense fallback={<PageLoadingFallback />}><DocsPage /></Suspense>} />
      <Route path={ROUTE_PATHS.ABOUT} element={<Suspense fallback={<PageLoadingFallback />}><AboutPage /></Suspense>} />
      <Route path={ROUTE_PATHS.LOGIN} element={<LoginRoute />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path={ROUTE_PATHS.DASHBOARD} element={<DashboardRedirect />} />

      <Route
        path={ROLE_DASHBOARD_PATHS[USER_ROLES.SUPER_ADMIN]}
        element={
          <ProtectedRoleRoute allowedRole={USER_ROLES.SUPER_ADMIN}>
            <SuperAdminLayout onLogout={handleLogout} />
          </ProtectedRoleRoute>
        }
      />
      <Route
        path={ROLE_DASHBOARD_PATHS[USER_ROLES.ADMIN]}
        element={
          <ProtectedRoleRoute allowedRole={USER_ROLES.ADMIN}>
            <AdminLayout onLogout={handleLogout} />
          </ProtectedRoleRoute>
        }
      />
      <Route
        path={ROLE_DASHBOARD_PATHS[USER_ROLES.PROJECT_MANAGER]}
        element={
          <ProtectedRoleRoute allowedRole={USER_ROLES.PROJECT_MANAGER}>
            <PMLayout onLogout={handleLogout} />
          </ProtectedRoleRoute>
        }
      />
      <Route
        path={ROLE_DASHBOARD_PATHS[USER_ROLES.SCRUM_MASTER]}
        element={
          <ProtectedRoleRoute allowedRole={USER_ROLES.SCRUM_MASTER}>
            <ScrumMasterLayout onLogout={handleLogout} />
          </ProtectedRoleRoute>
        }
      />
      <Route
        path={ROLE_DASHBOARD_PATHS[USER_ROLES.DEVELOPER]}
        element={
          <ProtectedRoleRoute allowedRole={USER_ROLES.DEVELOPER}>
            <DeveloperLayout onLogout={handleLogout} />
          </ProtectedRoleRoute>
        }
      />
      <Route
        path={ROLE_DASHBOARD_PATHS[USER_ROLES.QA_ENGINEER]}
        element={
          <ProtectedRoleRoute allowedRole={USER_ROLES.QA_ENGINEER}>
            <QALayout onLogout={handleLogout} />
          </ProtectedRoleRoute>
        }
      />
      <Route
        path={ROLE_DASHBOARD_PATHS[USER_ROLES.VIEWER]}
        element={
          <ProtectedRoleRoute allowedRole={USER_ROLES.VIEWER}>
            <ViewerLayout onLogout={handleLogout} />
          </ProtectedRoleRoute>
        }
      />

      <Route path="*" element={<Navigate to={ROUTE_PATHS.LANDING} replace />} />
    </Routes>
  );
}

export default App;
