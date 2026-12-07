import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { AttendanceRecord, DepartmentItem, OfficeLocation } from '../../types';
import { formatISTTime, formatMinutesToHours } from '../../utils/time';

export function ReportsPage() {
  const { showToast } = useToast();
  const [reportType, setReportType] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [empId, setEmpId] = useState('');
  const [status, setStatus] = useState('');

  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [offices, setOffices] = useState<OfficeLocation[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState({
    totalEmployees: 0,
    totalRecords: 0,
    presentDays: 0,
    lateDays: 0,
    absentDays: 0,
    leaveRequestsCount: 0,
    totalWorkingHours: 0,
  });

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

  const buildQueryParams = useCallback(() => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (departmentId) params.departmentId = departmentId;
    if (officeId) params.officeId = officeId;
    if (empId) params.empId = empId.trim();
    if (status) params.status = status;
    return params;
  }, [startDate, endDate, departmentId, officeId, empId, status]);

  const fetchReport = useCallback(async () => {
    try {
      const res = await api.get(`/reports/${reportType}`, { params: buildQueryParams() });
      setRecords(res.data.records || []);
      setSummary(res.data.summary);
    } catch (err) {
      showToast('error', 'Report error', extractErrorMessage(err));
    }
  }, [reportType, buildQueryParams, showToast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const triggerExport = (format: 'excel' | 'csv' | 'pdf') => {
    const qs = new URLSearchParams(buildQueryParams()).toString();
    const base = import.meta.env.VITE_API_BASE_URL || '/api';
    window.open(`${base}/reports/export/${format}?${qs}`, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Attendance Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate filtered reports and export to Excel (.xlsx), CSV, or PDF.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => triggerExport('excel')}>
            <FileSpreadsheet className="h-4 w-4 text-[#10B981]" />
            Excel
          </Button>
          <Button variant="outline" onClick={() => triggerExport('csv')}>
            <Download className="h-4 w-4 text-[#059669]" />
            CSV
          </Button>
          <Button variant="outline" onClick={() => triggerExport('pdf')}>
            <FileText className="h-4 w-4 text-[#DC2626]" />
            PDF
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 no-print">
        <div className="grid sm:grid-cols-3 lg:grid-cols-7 gap-3">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium"
          >
            <option value="daily">Daily Report</option>
            <option value="weekly">Weekly Report</option>
            <option value="monthly">Monthly Report</option>
            <option value="yearly">Yearly Report</option>
          </select>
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
          <input
            type="text"
            value={empId}
            onChange={(e) => setEmpId(e.target.value.toUpperCase())}
            placeholder="Emp ID (optional)"
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm uppercase"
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
            <option value="absent">Absent</option>
          </select>
        </div>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="p-4">
          <span className="text-xs text-slate-500">Active Employees</span>
          <p className="text-xl font-bold mt-1">{summary.totalEmployees}</p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-slate-500">Records</span>
          <p className="text-xl font-bold mt-1">{summary.totalRecords}</p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-slate-500">Present Days</span>
          <p className="text-xl font-bold text-[#10B981] mt-1">{summary.presentDays}</p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-slate-500">Late Days</span>
          <p className="text-xl font-bold text-[#F59E0B] mt-1">{summary.lateDays}</p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-slate-500">Approved Leaves</span>
          <p className="text-xl font-bold text-[#3B82F6] mt-1">{summary.leaveRequestsCount}</p>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-slate-500">Total Hours</span>
          <p className="text-xl font-bold text-[#059669] mt-1">{summary.totalWorkingHours}h</p>
        </Card>
      </div>

      {/* Report Table */}
      <Card className="p-4">
        {records.length === 0 ? (
          <EmptyState
            title="No report data"
            description="No attendance records match the selected filters."
          />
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
                  <th className="py-3 px-3">Score</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-3">{r.attendance_date}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold">{r.employee_name}</div>
                      <div className="text-xs text-slate-500">{r.emp_id}</div>
                    </td>
                    <td className="py-3 px-3">{r.department_name || '-'}</td>
                    <td className="py-3 px-3">{formatISTTime(r.check_in_time)}</td>
                    <td className="py-3 px-3">{formatISTTime(r.check_out_time)}</td>
                    <td className="py-3 px-3">{formatMinutesToHours(r.total_working_minutes)}</td>
                    <td className="py-3 px-3">
                      {r.check_in_face_score !== null ? `${r.check_in_face_score}%` : '-'}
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
