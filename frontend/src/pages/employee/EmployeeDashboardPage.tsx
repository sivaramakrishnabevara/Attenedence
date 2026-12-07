import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, Clock, MapPin, ScanFace } from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { AttendanceRecord } from '../../types';
import { formatISTTime, formatMinutesToHours } from '../../utils/time';

export function EmployeeDashboardPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    date: string;
    employee: any;
    todayAttendance: AttendanceRecord | null;
    faceStatus: 'registered' | 'not_registered' | 'unavailable';
    registeredAngles: number;
    unreadNotifications: number;
  } | null>(null);

  useEffect(() => {
    api
      .get('/dashboard/employee')
      .then((res) => setData(res.data))
      .catch((err) => showToast('error', 'Load failed', extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  const emp = data.employee;
  const att = data.todayAttendance;

  return (
    <div className="space-y-6">
      {/* Welcome Card */}
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {emp?.profile_image ? (
            <img
              src={emp.profile_image}
              alt={emp.name}
              className="h-14 w-14 rounded-2xl object-cover border border-slate-200"
            />
          ) : (
            <div className="h-14 w-14 rounded-2xl bg-[#059669] text-white flex items-center justify-center text-xl font-bold">
              {emp?.name?.charAt(0).toUpperCase() || 'E'}
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Welcome, {emp?.name}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {emp?.emp_id} • {emp?.department_name || 'Unassigned'} • {emp?.designation || 'Employee'}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#059669]" />
                Office: {emp?.office_name || 'Unassigned'}
              </span>
              <span className="inline-flex items-center gap-1">
                <ScanFace className="h-3.5 w-3.5 text-[#3B82F6]" />
                Face:{' '}
                {data.faceStatus === 'registered'
                  ? `Registered (${data.registeredAngles} angles)`
                  : data.faceStatus === 'not_registered'
                    ? 'Not Registered'
                    : 'Status Unavailable'}
              </span>
            </div>
          </div>
        </div>

        <Link to="/employee/mark-attendance">
          <Button size="lg">
            <Camera className="h-4 w-4" />
            {att?.check_in_time && !att?.check_out_time ? 'Go to Check Out' : 'Mark Attendance'}
          </Button>
        </Link>
      </Card>

      {/* Today's Attendance Card */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Today's Attendance ({data.date})
          </h2>
          {att ? (
            <Badge variant={att.attendance_status === 'present' ? 'success' : 'warning'}>
              {att.attendance_status.toUpperCase()}
            </Badge>
          ) : (
            <Badge variant="neutral">Not Checked In</Badge>
          )}
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Clock className="h-4 w-4 text-[#10B981]" />
              <span>Check-In Time</span>
            </div>
            <p className="text-xl font-bold mt-1">{formatISTTime(att?.check_in_time)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Clock className="h-4 w-4 text-[#DC2626]" />
              <span>Check-Out Time</span>
            </div>
            <p className="text-xl font-bold mt-1">{formatISTTime(att?.check_out_time)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 className="h-4 w-4 text-[#059669]" />
              <span>Working Hours</span>
            </div>
            <p className="text-xl font-bold mt-1">
              {formatMinutesToHours(att?.total_working_minutes)}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
