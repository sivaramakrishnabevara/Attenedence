import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  LogOut as LogOutIcon,
  ScanFace,
  UserCheck,
  UserMinus,
  Users,
  UserX,
} from 'lucide-react';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { AttendanceRecord } from '../../types';
import { formatISTTime, formatMinutesToHours } from '../../utils/time';

interface DashboardStats {
  totalEmployees: number;
  activeEmployees: number;
  presentToday: number;
  absentToday: number;
  lateArrivals: number;
  onLeave: number;
  checkedOut: number;
  faceRegistered: number | null;
  faceNotRegistered: number | null;
  faceApiAvailable: boolean;
  attendancePercentage: number;
}

export function AdminDashboardPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<AttendanceRecord[]>([]);
  const [charts, setCharts] = useState<{
    dailyTrend: any[];
    departmentBreakdown: any[];
    verificationStats: any[];
  }>({ dailyTrend: [], departmentBreakdown: [], verificationStats: [] });

  useEffect(() => {
    Promise.all([api.get('/dashboard/admin'), api.get('/dashboard/charts')])
      .then(([dashRes, chartRes]) => {
        setStats(dashRes.data.stats);
        setRecent(dashRes.data.recentAttendance || []);
        setCharts(chartRes.data.data);
      })
      .catch((err) => {
        showToast('error', 'Failed to load dashboard', extractErrorMessage(err));
      })
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <Card key={i} className="p-4">
              <Skeleton className="h-4 w-24 mb-3" />
              <Skeleton className="h-8 w-16" />
            </Card>
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-6"><Skeleton className="h-64 w-full" /></Card>
          <Card className="p-6"><Skeleton className="h-64 w-full" /></Card>
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'Total Employees', value: stats.totalEmployees, icon: Users, color: 'text-[#2563EB]' },
    { label: 'Active Employees', value: stats.activeEmployees, icon: UserCheck, color: 'text-[#6366F1]' },
    { label: 'Present Today', value: stats.presentToday, icon: CheckCircle2, color: 'text-[#16A34A]' },
    { label: 'Absent Today', value: stats.absentToday, icon: UserX, color: 'text-[#DC2626]' },
    { label: 'Late Arrivals', value: stats.lateArrivals, icon: Clock, color: 'text-[#F59E0B]' },
    { label: 'On Leave', value: stats.onLeave, icon: UserMinus, color: 'text-purple-600' },
    { label: 'Checked Out', value: stats.checkedOut, icon: LogOutIcon, color: 'text-slate-600 dark:text-slate-300' },
    {
      label: 'Face Registered',
      value: stats.faceApiAvailable ? stats.faceRegistered : 'Unavailable',
      icon: ScanFace,
      color: 'text-[#16A34A]',
    },
    {
      label: 'Face Not Registered',
      value: stats.faceApiAvailable ? stats.faceNotRegistered : 'Unavailable',
      icon: AlertCircle,
      color: 'text-[#F59E0B]',
    },
    {
      label: 'Attendance %',
      value: `${stats.attendancePercentage}%`,
      icon: CheckCircle2,
      color: 'text-[#2563EB]',
    },
  ];

  const donutData = [
    { name: 'Present', value: stats.presentToday, color: '#16A34A' },
    { name: 'Absent', value: stats.absentToday, color: '#DC2626' },
    { name: 'On Leave', value: stats.onLeave, color: '#6366F1' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Admin Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Real-time attendance overview and biometric analytics.
        </p>
      </div>

      {/* 10 Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {c.label}
                </span>
                <Icon className={`h-4 w-4 ${c.color}`} />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{c.value}</p>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Daily Attendance Trend (Last 14 Days)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.dailyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="present" name="Present" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="late" name="Late" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Today's Distribution
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
                >
                  {donutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Department-Wise Attendance Today
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.departmentBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="totalEmployees" name="Total" fill="#6366F1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="presentCount" name="Present" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Face Verification Attempts (Success vs Failed)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.verificationStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="successCount" name="Verified" stroke="#16A34A" strokeWidth={2} />
                <Line type="monotone" dataKey="failureCount" name="Rejected" stroke="#DC2626" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Attendance Table */}
      <Card className="p-5">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
          Recent Attendance Today
        </h3>
        {recent.length === 0 ? (
          <EmptyState
            title="No attendance records today"
            description="Attendance entries will appear here as employees check in."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Check In</th>
                  <th className="py-3 px-3">Check Out</th>
                  <th className="py-3 px-3">Hours</th>
                  <th className="py-3 px-3">Face Score</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recent.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {r.employee_name}
                      </div>
                      <div className="text-xs text-slate-500">{r.emp_id}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {r.department_name || 'Unassigned'}
                    </td>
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
                              : 'neutral'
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
