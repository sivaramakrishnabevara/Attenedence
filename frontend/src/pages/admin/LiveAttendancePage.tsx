import React, { useCallback, useEffect, useState } from 'react';
import { Radio, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { AttendanceRecord, DepartmentItem, OfficeLocation } from '../../types';
import { formatISTTime, formatMinutesToHours } from '../../utils/time';

export function LiveAttendancePage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [offices, setOffices] = useState<OfficeLocation[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [status, setStatus] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const fetchLive = useCallback(async () => {
    try {
      const res = await api.get<{ data: AttendanceRecord[] }>('/attendance/live', {
        params: {
          departmentId: departmentId || undefined,
          officeId: officeId || undefined,
          status: status || undefined,
        },
      });
      setRecords(res.data.data);
      setLastUpdated(new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }));
    } catch (err) {
      showToast('error', 'Refresh failed', extractErrorMessage(err));
    }
  }, [departmentId, officeId, status, showToast]);

  useEffect(() => {
    Promise.all([
      api.get<{ data: DepartmentItem[] }>('/departments'),
      api.get<{ data: OfficeLocation[] }>('/offices'),
    ])
      .then(([d, o]) => {
        setDepartments(d.data.data);
        setOffices(o.data.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchLive();
    const interval = setInterval(fetchLive, 10000);
    return () => clearInterval(interval);
  }, [fetchLive]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Live Attendance</h1>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-full">
              <Radio className="h-3 w-3 animate-pulse" />
              Auto-refresh (10s)
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time attendance events for today (Last updated: {lastUpdated || '-'} IST).
          </p>
        </div>
        <Button variant="outline" onClick={fetchLive}>
          <RefreshCw className="h-4 w-4" />
          Refresh Now
        </Button>
      </div>

      <Card className="p-4">
        <div className="grid sm:grid-cols-3 gap-3">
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
            value={officeId}
            onChange={(e) => setOfficeId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Offices</option>
            {offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.office_name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
          </select>
        </div>
      </Card>

      <Card className="p-4">
        {records.length === 0 ? (
          <EmptyState
            title="No live attendance events yet"
            description="Events will appear automatically as employees verify their face and check in."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Office</th>
                  <th className="py-3 px-3">Check In</th>
                  <th className="py-3 px-3">Check Out</th>
                  <th className="py-3 px-3">Hours</th>
                  <th className="py-3 px-3">Face Verification</th>
                  <th className="py-3 px-3">GPS</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-3">
                      <div className="font-semibold">{r.employee_name}</div>
                      <div className="text-xs text-slate-500">{r.emp_id}</div>
                    </td>
                    <td className="py-3 px-3">{r.department_name || '-'}</td>
                    <td className="py-3 px-3">{r.office_name || '-'}</td>
                    <td className="py-3 px-3">{formatISTTime(r.check_in_time)}</td>
                    <td className="py-3 px-3">{formatISTTime(r.check_out_time)}</td>
                    <td className="py-3 px-3">{formatMinutesToHours(r.total_working_minutes)}</td>
                    <td className="py-3 px-3">
                      {r.check_in_face_score !== null ? (
                        <Badge variant="success">Verified ({r.check_in_face_score}%)</Badge>
                      ) : (
                        <Badge variant="neutral">Manual</Badge>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {r.check_in_location_distance !== null
                        ? `${Math.round(r.check_in_location_distance)}m`
                        : 'N/A'}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={r.attendance_status === 'present' ? 'success' : 'warning'}>
                        {r.attendance_status.toUpperCase()}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
