import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BadgeCheck, Eye, EyeOff, Lock, UserCheck } from 'lucide-react';
import { Logo } from '../../components/common/Logo';
import { Button, Card, Modal } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../services/api';

export function EmployeeLoginPage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [empId, setEmpId] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmpId, setForgotEmpId] = useState('');
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/auth/employee/login', { empId, password, rememberMe });
      await refreshUser();
      showToast('success', 'Welcome back', 'Signed in to Attendance.');
      navigate('/employee/dashboard');
    } catch (err) {
      showToast('error', 'Login failed', extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ message: string }>('/auth/forgot-password', {
        identifier: forgotEmpId,
        role: 'employee',
      });
      setForgotMsg(res.data.message);
    } catch (err) {
      setForgotMsg(extractErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-slate-950 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-block">
            <Logo />
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            Employee Login
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sign in with your Employee ID to mark attendance and view records.
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Employee ID
              </label>
              <div className="relative">
                <BadgeCheck className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={empId}
                  onChange={(e) => setEmpId(e.target.value)}
                  placeholder="EMP-001"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#059669]"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#059669]"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotMsg(null);
                  setForgotOpen(true);
                }}
                className="text-[#059669] hover:underline font-medium"
              >
                Forgot password?
              </button>
            </div>

            <Button type="submit" disabled={submitting} className="w-full py-2.5">
              <UserCheck className="h-4 w-4" />
              {submitting ? 'Signing in...' : 'Employee Login'}
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Administrator?{' '}
          <Link to="/admin/login" className="text-[#059669] font-medium hover:underline">
            Go to Admin Login
          </Link>
        </p>
      </div>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Password Reset Request">
        <form onSubmit={handleForgot} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Enter your Employee ID to notify an administrator for a password reset.
          </p>
          <input
            type="text"
            required
            value={forgotEmpId}
            onChange={(e) => setForgotEmpId(e.target.value)}
            placeholder="EMP-001"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm uppercase"
          />
          {forgotMsg && (
            <div className="rounded-xl bg-[#ECFDF5] dark:bg-blue-950/40 border border-emerald-200 dark:border-blue-800 p-3 text-xs text-slate-700 dark:text-slate-300">
              {forgotMsg}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>
              Close
            </Button>
            <Button type="submit">Notify Administrator</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
