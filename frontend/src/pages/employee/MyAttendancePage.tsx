import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { Badge, Card, EmptyState } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { AttendanceRecord } from '../../types';
import { formatISTTime, formatMinutesToHours } from '../../utils/time';

export function MyAttendancePage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    api
      .get<{ data: AttendanceRecord[] }>('/attendance/my-history', {
        params: { startDate: startDate || undefined, endDate: endDate || undefined },
      })
      .then((res) => setRecords(res.data.data))
      .catch((err) => showToast('error', 'Load failed', extractErrorMessage(err)));
  }, [startDate, endDate, showToast]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Attendance</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Personal attendance log (IST).
          </p>
        </div>
        <div className="flex gap-2">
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
        </div>
      </div>

      <Card className="p-4">
        {records.length === 0 ? (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="No attendance records"
            description="Your check-in and check-out history will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Check In</th>
                  <th className="py-3 px-3">Check Out</th>
                  <th className="py-3 px-3">Working Hours</th>
                  <th className="py-3 px-3">Face Score</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-3 font-medium">{r.attendance_date}</td>
                    <td className="py-3 px-3">{formatISTTime(r.check_in_time)}</td>
                    <td className="py-3 px-3">{formatISTTime(r.check_out_time)}</td>
                    <td className="py-3 px-3">{formatMinutesToHours(r.total_working_minutes)}</td>
                    <td className="py-3 px-3">
                      {r.check_in_face_score !== null ? `${r.check_in_face_score}%` : '-'}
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
