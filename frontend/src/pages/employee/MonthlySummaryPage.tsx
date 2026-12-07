import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatMinutesToHours } from '../../utils/time';

interface MonthlyData {
  year: number;
  month: number;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  leaveDays: number;
  holidaysCount: number;
  totalWorkingMinutes: number;
  attendancePercentage: number;
  records: any[];
  holidays: { holiday_date: string; holiday_name: string }[];
  approvedLeaves: string[];
  workingDays: string[];
}

export function MonthlySummaryPage() {
  const { showToast } = useToast();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [data, setData] = useState<MonthlyData | null>(null);

  useEffect(() => {
    api
      .get<{ data: MonthlyData }>('/attendance/monthly-summary', { params: { year, month } })
      .then((res) => setData(res.data.data))
      .catch((err) => showToast('error', 'Load failed', extractErrorMessage(err)));
  }, [year, month, showToast]);

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay();

  const recordMap = new Map(data?.records.map((r) => [r.attendance_date, r]) || []);
  const holidayMap = new Map(data?.holidays.map((h) => [h.holiday_date, h.holiday_name]) || []);
  const leaveSet = new Set(data?.approvedLeaves || []);
  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Monthly Summary</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Attendance statistics and monthly calendar.
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i + 1} value={i + 1}>
                {new Date(2025, i, 1).toLocaleString('en-IN', { month: 'long' })}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            <Card className="p-3.5"><span className="text-[11px] text-slate-500">Working Days</span><p className="text-lg font-bold">{data.totalWorkingDays}</p></Card>
            <Card className="p-3.5"><span className="text-[11px] text-slate-500">Present</span><p className="text-lg font-bold text-[#10B981]">{data.presentDays}</p></Card>
            <Card className="p-3.5"><span className="text-[11px] text-slate-500">Absent</span><p className="text-lg font-bold text-[#DC2626]">{data.absentDays}</p></Card>
            <Card className="p-3.5"><span className="text-[11px] text-slate-500">Late</span><p className="text-lg font-bold text-[#F59E0B]">{data.lateDays}</p></Card>
            <Card className="p-3.5"><span className="text-[11px] text-slate-500">Leave</span><p className="text-lg font-bold text-[#3B82F6]">{data.leaveDays}</p></Card>
            <Card className="p-3.5"><span className="text-[11px] text-slate-500">Holidays</span><p className="text-lg font-bold text-cyan-600">{data.holidaysCount}</p></Card>
            <Card className="p-3.5"><span className="text-[11px] text-slate-500">Hours</span><p className="text-lg font-bold">{formatMinutesToHours(data.totalWorkingMinutes)}</p></Card>
            <Card className="p-3.5"><span className="text-[11px] text-slate-500">Attendance %</span><p className="text-lg font-bold text-[#059669]">{data.attendancePercentage}%</p></Card>
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap gap-4 text-xs mb-4">
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-500" /> Present</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-500" /> Late</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-red-500" /> Absent</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-indigo-500" /> Leave</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-cyan-500" /> Holiday</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-300 dark:bg-slate-700" /> Weekend / Off</span>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const ds = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const rec = recordMap.get(ds);
                const holiday = holidayMap.get(ds);
                const isLeave = leaveSet.has(ds);
                const weekdayName = new Date(`${ds}T00:00:00Z`).toLocaleString('en-US', {
                  weekday: 'long',
                  timeZone: 'UTC',
                });
                const isWeekend = !data.workingDays.includes(weekdayName);

                let style = 'bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300';
                let label = '';

                if (holiday) {
                  style = 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300';
                  label = holiday;
                } else if (isWeekend) {
                  style = 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-500';
                  label = 'Off';
                } else if (rec?.attendance_status === 'present') {
                  style = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
                  label = 'Present';
                } else if (rec?.attendance_status === 'late') {
                  style = 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
                  label = 'Late';
                } else if (isLeave) {
                  style = 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300';
                  label = 'Leave';
                } else if (ds <= todayStr) {
                  style = 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300';
                  label = 'Absent';
                }

                return (
                  <div
                    key={ds}
                    className={`rounded-xl p-2 min-h-[58px] flex flex-col justify-between text-left ${style}`}
                  >
                    <span className="text-xs font-bold">{day}</span>
                    {label && <span className="text-[10px] truncate font-medium">{label}</span>}
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
