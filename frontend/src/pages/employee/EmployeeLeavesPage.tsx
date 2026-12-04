import React, { useCallback, useEffect, useState } from 'react';
import { Plus, XCircle } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { LeaveRequest } from '../../types';

export function EmployeeLeavesPage() {
  const { showToast } = useToast();
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'casual' | 'sick' | 'personal' | 'other'>('casual');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchLeaves = useCallback(async () => {
    try {
      const res = await api.get<{ data: LeaveRequest[] }>('/leaves/my');
      setLeaves(res.data.data);
    } catch (err) {
      showToast('error', 'Load failed', extractErrorMessage(err));
    }
  }, [showToast]);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/leaves', { leaveType, fromDate, toDate, reason });
      showToast('success', 'Submitted', 'Leave request submitted.');
      setModalOpen(false);
      setFromDate('');
      setToDate('');
      setReason('');
      fetchLeaves();
    } catch (err) {
      showToast('error', 'Failed', extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: number) => {
    try {
      await api.patch(`/leaves/${id}/cancel`);
      showToast('success', 'Cancelled', 'Leave request cancelled.');
      fetchLeaves();
    } catch (err) {
      showToast('error', 'Failed', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Leave Requests</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Apply for leave and track approval status.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Apply Leave
        </Button>
      </div>

      <Card className="p-4">
        {leaves.length === 0 ? (
          <EmptyState title="No leave requests" description="You have not submitted any leave requests." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">From</th>
                  <th className="py-3 px-3">To</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Remarks</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {leaves.map((lv) => (
                  <tr key={lv.id}>
                    <td className="py-3 px-3 capitalize font-medium">{lv.leave_type}</td>
                    <td className="py-3 px-3">{lv.from_date}</td>
                    <td className="py-3 px-3">{lv.to_date}</td>
                    <td className="py-3 px-3 max-w-xs truncate">{lv.reason}</td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          lv.status === 'approved'
                            ? 'success'
                            : lv.status === 'rejected'
                              ? 'danger'
                              : lv.status === 'pending'
                                ? 'warning'
                                : 'neutral'
                        }
                      >
                        {lv.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500">{lv.admin_remarks || '-'}</td>
                    <td className="py-3 px-3 text-right">
                      {lv.status === 'pending' && (
                        <Button size="sm" variant="ghost" onClick={() => handleCancel(lv.id)}>
                          <XCircle className="h-3.5 w-3.5 text-red-500" />
                          Cancel
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Apply for Leave">
        <form onSubmit={handleApply} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Leave Type</label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="casual">Casual Leave</option>
              <option value="sick">Sick Leave</option>
              <option value="personal">Personal Leave</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">From Date</label>
              <input
                type="date"
                required
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">To Date</label>
              <input
                type="date"
                required
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reason</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
