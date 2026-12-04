import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../services/api';

export function EmployeeProfilePage() {
  const { user } = useAuth();
  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Profile</h1>
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-4">
          {user?.profileImage ? (
            <img
              src={user.profileImage}
              alt={user.name}
              className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
            />
          ) : (
            <div className="h-16 w-16 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center text-2xl font-bold">
              {user?.name?.charAt(0).toUpperCase() || 'E'}
            </div>
          )}
          <div>
            <h2 className="text-lg font-bold">{user?.name}</h2>
            <p className="text-sm text-slate-500">{user?.empId}</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm">
          <div><span className="text-xs text-slate-500">Email</span><p className="font-medium">{user?.email}</p></div>
          <div><span className="text-xs text-slate-500">Phone</span><p className="font-medium">{user?.phone || '-'}</p></div>
          <div><span className="text-xs text-slate-500">Department</span><p className="font-medium">{user?.department || '-'}</p></div>
          <div><span className="text-xs text-slate-500">Designation</span><p className="font-medium">{user?.designation || '-'}</p></div>
          <div><span className="text-xs text-slate-500">Assigned Office</span><p className="font-medium">{user?.assignedOffice || 'Unassigned'}</p></div>
          <div><span className="text-xs text-slate-500">Joining Date</span><p className="font-medium">{user?.joiningDate || '-'}</p></div>
        </div>
      </Card>
    </div>
  );
}

export function ChangePasswordPage() {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('error', 'Mismatch', 'New password and confirmation do not match.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      showToast('success', 'Password Updated', 'Your password has been changed.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showToast('error', 'Update failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-md">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Change Password</h1>
      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">New Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <Button type="submit" disabled={saving} className="w-full">
            <KeyRound className="h-4 w-4" />
            {saving ? 'Updating...' : 'Update Password'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
