import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  Camera,
  Clock,
  FileCheck2,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatISTClock, formatISTDateLabel } from '../utils/time';
import { Logo } from '../components/common/Logo';

const employeeNav = [
  { to: '/employee/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/employee/mark-attendance', label: 'Mark Attendance', icon: Camera },
  { to: '/employee/my-attendance', label: 'My Attendance', icon: History },
  { to: '/employee/monthly-summary', label: 'Monthly Summary', icon: CalendarDays },
  { to: '/employee/leaves', label: 'Leave Requests', icon: FileCheck2 },
  { to: '/employee/notifications', label: 'Notifications', icon: Bell },
  { to: '/employee/profile', label: 'My Profile', icon: User },
  { to: '/employee/change-password', label: 'Change Password', icon: KeyRound },
];

export function EmployeeLayout() {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clock, setClock] = useState(formatISTClock());
  const [dateLabel, setDateLabel] = useState(formatISTDateLabel());

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(formatISTClock());
      setDateLabel(formatISTDateLabel());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/employee/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-slate-950">
      <aside className="hidden lg:flex w-64 flex-col bg-white dark:bg-slate-900 border-r border-[#E2E8F0] dark:border-slate-800 text-[#475569] dark:text-slate-200 shrink-0">
        <div className="h-16 flex items-center px-4 border-b border-[#E2E8F0] dark:border-slate-800">
          <Logo />
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {employeeNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#059669] text-white shadow-sm'
                      : 'text-[#475569] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/80 hover:text-[#0F172A] dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="p-3 border-t border-[#E2E8F0] dark:border-slate-800">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-red-950/40"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-200 flex flex-col h-full z-10 border-r border-[#E2E8F0] dark:border-slate-800">
            <div className="h-16 flex items-center justify-between px-4 border-b border-[#E2E8F0] dark:border-slate-800">
              <Logo />
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
              {employeeNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                        isActive ? 'bg-[#059669] text-white' : 'text-[#475569] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-800">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-400"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400 bg-[#F8FAFC] border border-[#E2E8F0] dark:border-slate-700 dark:bg-slate-800 px-3 py-1.5 rounded-full">
              <Clock className="h-3.5 w-3.5 text-[#059669]" />
              <span className="hidden sm:inline">{dateLabel}</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{clock} IST</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="h-8 w-8 rounded-full bg-[#3B82F6] text-white flex items-center justify-center text-xs font-bold">
                {user?.name?.charAt(0).toUpperCase() || 'E'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                  {user?.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{user?.empId}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
