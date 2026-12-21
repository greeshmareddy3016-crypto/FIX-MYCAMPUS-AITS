import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { LandingPage } from '@/src/pages/LandingPage';
import { AuthPage } from '@/src/pages/AuthPage';
import { DashboardPage } from '@/src/pages/DashboardPage';
import { ReportIssuePage } from '@/src/pages/ReportIssuePage';
import { MyComplaintsPage } from '@/src/pages/MyComplaintsPage';
import { ComplaintDetailPage } from '@/src/pages/ComplaintDetailPage';
import { OperationalIssuesPage } from '@/src/pages/OperationalIssuesPage';
import { AdminDashboardPage } from '@/src/pages/AdminDashboardPage';
import { StaffDashboardPage } from '@/src/pages/StaffDashboardPage';
import { RestrictedGrievancePage } from '@/src/pages/RestrictedGrievancePage';
import { NotificationsPage } from '@/src/pages/NotificationsPage';
import { ProfilePage } from '@/src/pages/ProfilePage';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/auth?next=${next}`} replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />

            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <DashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="/report"
              element={
                <RequireAuth>
                  <ReportIssuePage defaultVisibility="operational" />
                </RequireAuth>
              }
            />
            <Route
              path="/report-confidential"
              element={
                <RequireAuth>
                  <ReportIssuePage defaultVisibility="restricted" />
                </RequireAuth>
              }
            />
            <Route
              path="/complaints"
              element={
                <RequireAuth>
                  <MyComplaintsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/complaints/:complaintId"
              element={
                <RequireAuth>
                  <ComplaintDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="/operational"
              element={
                <RequireAuth>
                  <OperationalIssuesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/grievances"
              element={
                <RequireAuth>
                  <RestrictedGrievancePage />
                </RequireAuth>
              }
            />
            <Route
              path="/staff"
              element={
                <RequireAuth>
                  <StaffDashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAuth>
                  <AdminDashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="/notifications"
              element={
                <RequireAuth>
                  <NotificationsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
