import React, { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { LeaveRequest } from '../../types';

export function AdminLeavesPage() {
  const { showToast } = useToast();
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [reviewing, setReviewing] = useState<{ item: LeaveRequest; action: 'approve' | 'reject' } | null>(null);
  const [remarks, setRemarks] = useState('');

  const fetchLeaves = useCallback(async () => {
    try {
      const res = await api.get<{ data: LeaveRequest[] }>('/leaves', {
        params: { status: statusFilter || undefined },
      });
      setLeaves(res.data.data);
    } catch (err) {
      showToast('error', 'Load failed', extractErrorMessage(err));
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    try {
      await api.patch(`/leaves/${reviewing.item.id}/${reviewing.action}`, { remarks });
      showToast('success', 'Updated', `Leave request ${reviewing.action}d.`);
      setReviewing(null);
      setRemarks('');
      fetchLeaves();
    } catch (err) {
      showToast('error', 'Action failed', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Leave Requests</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Review, approve, or reject employee leave requests.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
        >
          <option value="">All Requests</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <Card className="p-4">
        {leaves.length === 0 ? (
          <EmptyState title="No leave requests" description="Employee leave applications will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Dates</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {leaves.map((lv) => (
                  <tr key={lv.id}>
                    <td className="py-3 px-3">
                      <div className="font-semibold">{lv.employee_name}</div>
                      <div className="text-xs text-slate-500">{lv.emp_id} • {lv.department_name || '-'}</div>
                    </td>
                    <td className="py-3 px-3 capitalize">{lv.leave_type}</td>
                    <td className="py-3 px-3">{lv.from_date} to {lv.to_date}</td>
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
                    <td className="py-3 px-3 text-right">
                      {lv.status === 'pending' && (
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => {
                              setRemarks('');
                              setReviewing({ item: lv, action: 'approve' });
                            }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              setRemarks('');
                              setReviewing({ item: lv, action: 'reject' });
                            }}
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        title={`${reviewing?.action === 'approve' ? 'Approve' : 'Reject'} Leave Request`}
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {reviewing?.item.employee_name} ({reviewing?.item.from_date} to {reviewing?.item.to_date})
          </p>
          <div>
            <label className="block text-xs font-medium mb-1">Admin Remarks (optional)</label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReviewing(null)}>
              Cancel
            </Button>
            <Button type="submit" variant={reviewing?.action === 'reject' ? 'danger' : 'primary'}>
              Confirm
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
