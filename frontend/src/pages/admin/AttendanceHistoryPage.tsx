import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Search } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { AttendanceRecord, DepartmentItem } from '../../types';
import { formatISTTime, formatMinutesToHours } from '../../utils/time';

export function AttendanceHistoryPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [correcting, setCorrecting] = useState<AttendanceRecord | null>(null);
  const [corrStatus, setCorrStatus] = useState('present');
  const [corrRemarks, setCorrRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.get<{ data: AttendanceRecord[] }>('/attendance/history', {
        params: {
          search: search || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          departmentId: departmentId || undefined,
          status: statusFilter || undefined,
        },
      });
      setRecords(res.data.data);
    } catch (err) {
      showToast('error', 'Load failed', extractErrorMessage(err));
    }
  }, [search, startDate, endDate, departmentId, statusFilter, showToast]);

  useEffect(() => {
    api.get<{ data: DepartmentItem[] }>('/departments').then((r) => setDepartments(r.data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const openCorrection = (r: AttendanceRecord) => {
    setCorrecting(r);
    setCorrStatus(r.attendance_status);
    setCorrRemarks('');
  };

  const handleCorrectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correcting) return;
    setSaving(true);
    try {
      await api.patch(`/attendance/${correcting.id}/correction`, {
        attendanceStatus: corrStatus,
        remarks: corrRemarks,
      });
      showToast('success', 'Corrected', 'Attendance updated and recorded in audit logs.');
      setCorrecting(null);
      fetchHistory();
    } catch (err) {
      showToast('error', 'Correction failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Attendance History</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Search historical attendance records and perform audited manual corrections.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Emp ID or Name..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.departmentName}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="half_day">Half Day</option>
            <option value="absent">Absent</option>
            <option value="on_leave">On Leave</option>
          </select>
        </div>
      </Card>

      <Card className="p-4">
        {records.length === 0 ? (
          <EmptyState title="No records found" description="Try adjusting your date range or filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Check In</th>
                  <th className="py-3 px-3">Check Out</th>
                  <th className="py-3 px-3">Hours</th>
                  <th className="py-3 px-3">Source</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Correction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-3 font-medium">{r.attendance_date}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold">{r.employee_name}</div>
                      <div className="text-xs text-slate-500">{r.emp_id}</div>
                    </td>
                    <td className="py-3 px-3">{r.department_name || '-'}</td>
                    <td className="py-3 px-3">{formatISTTime(r.check_in_time)}</td>
                    <td className="py-3 px-3">{formatISTTime(r.check_out_time)}</td>
                    <td className="py-3 px-3">{formatMinutesToHours(r.total_working_minutes)}</td>
                    <td className="py-3 px-3">
                      {r.attendance_source === 'manual_correction' ? (
                        <Badge variant="warning">Manual Correction</Badge>
                      ) : (
                        <Badge variant="info">Biometric</Badge>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          r.attendance_status === 'present'
                            ? 'success'
                            : r.attendance_status === 'late'
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {r.attendance_status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => openCorrection(r)}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Correct
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(correcting)}
        onClose={() => setCorrecting(null)}
        title={`Manual Correction — ${correcting?.emp_id} (${correcting?.attendance_date})`}
      >
        <form onSubmit={handleCorrectSubmit} className="space-y-4">
          <p className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl">
            Manual corrections are clearly labeled and permanently logged in Audit Logs.
          </p>
          <div>
            <label className="block text-xs font-medium mb-1">Updated Status</label>
            <select
              value={corrStatus}
              onChange={(e) => setCorrStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half_day">Half Day</option>
              <option value="absent">Absent</option>
              <option value="on_leave">On Leave</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reason for Correction (Required)</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={corrRemarks}
              onChange={(e) => setCorrRemarks(e.target.value)}
              placeholder="Explain why this attendance record is being manually adjusted..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCorrecting(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Correction'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
