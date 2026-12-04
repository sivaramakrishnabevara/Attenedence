import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';

import { LandingPage } from './pages/LandingPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';
import { EmployeeLoginPage } from './pages/auth/EmployeeLoginPage';

import { AdminLayout } from './layouts/AdminLayout';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { EmployeesPage } from './pages/admin/EmployeesPage';
import { DepartmentsPage } from './pages/admin/DepartmentsPage';
import { FaceRegistrationPage } from './pages/admin/FaceRegistrationPage';
import { LiveAttendancePage } from './pages/admin/LiveAttendancePage';
import { AttendanceHistoryPage } from './pages/admin/AttendanceHistoryPage';
import { OfficesPage } from './pages/admin/OfficesPage';
import { AdminLeavesPage } from './pages/admin/AdminLeavesPage';
import { HolidaysPage } from './pages/admin/HolidaysPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';
import { SystemHealthPage } from './pages/admin/SystemHealthPage';
import { SettingsPage } from './pages/admin/SettingsPage';

import { EmployeeLayout } from './layouts/EmployeeLayout';
import { EmployeeDashboardPage } from './pages/employee/EmployeeDashboardPage';
import { MarkAttendancePage } from './pages/employee/MarkAttendancePage';
import { MyAttendancePage } from './pages/employee/MyAttendancePage';
import { MonthlySummaryPage } from './pages/employee/MonthlySummaryPage';
import { EmployeeLeavesPage } from './pages/employee/EmployeeLeavesPage';
import {
  ChangePasswordPage,
  EmployeeProfilePage,
} from './pages/employee/ProfileAndPasswordPage';
import { NotificationsPage } from './pages/common/NotificationsPage';

function ProtectedRoute({
  role,
  children,
}: {
  role: 'admin' | 'employee';
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-slate-950 text-sm text-slate-500">
        Loading Attendance...
      </div>
    );
  }
  if (!user || user.role !== role) {
    return <Navigate to={role === 'admin' ? '/admin/login' : '/employee/login'} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/employee/login" element={<EmployeeLoginPage />} />

              {/* Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute role="admin">
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="employees" element={<EmployeesPage />} />
                <Route path="departments" element={<DepartmentsPage />} />
                <Route path="face-registration" element={<FaceRegistrationPage />} />
                <Route path="live-attendance" element={<LiveAttendancePage />} />
                <Route path="attendance-history" element={<AttendanceHistoryPage />} />
                <Route path="offices" element={<OfficesPage />} />
                <Route path="leaves" element={<AdminLeavesPage />} />
                <Route path="holidays" element={<HolidaysPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="audit-logs" element={<AuditLogsPage />} />
                <Route path="system-health" element={<SystemHealthPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              {/* Employee Routes */}
              <Route
                path="/employee"
                element={
                  <ProtectedRoute role="employee">
                    <EmployeeLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<EmployeeDashboardPage />} />
                <Route path="mark-attendance" element={<MarkAttendancePage />} />
                <Route path="my-attendance" element={<MyAttendancePage />} />
                <Route path="monthly-summary" element={<MonthlySummaryPage />} />
                <Route path="leaves" element={<EmployeeLeavesPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="profile" element={<EmployeeProfilePage />} />
                <Route path="change-password" element={<ChangePasswordPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
