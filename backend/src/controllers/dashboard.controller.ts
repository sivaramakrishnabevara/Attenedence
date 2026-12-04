import { Request, Response } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import { query } from '../config/database';
import { getEmployeeFaceStatus } from '../services/faceApi.service';
import { getISTDateString } from '../utils/timezone';
import { UnauthorizedError } from '../utils/errors';

export async function getAdminDashboard(_req: Request, res: Response): Promise<void> {
  const todayIST = getISTDateString();

  const [
    empRows,
    todayAttRows,
    leaveTodayRows,
    recentRows,
  ] = await Promise.all([
    query<RowDataPacket[]>('SELECT emp_id, employment_status FROM employees'),
    query<RowDataPacket[]>(
      'SELECT emp_id, attendance_status, check_out_time FROM attendance WHERE attendance_date = ?',
      [todayIST]
    ),
    query<RowDataPacket[]>(
      "SELECT COUNT(DISTINCT emp_id) AS cnt FROM leave_requests WHERE status = 'approved' AND ? BETWEEN from_date AND to_date",
      [todayIST]
    ),
    query<RowDataPacket[]>(
      `SELECT a.*, e.name AS employee_name, e.profile_image, d.department_name
       FROM attendance a
       JOIN employees e ON e.emp_id = a.emp_id
       LEFT JOIN departments d ON d.id = e.department_id
       WHERE a.attendance_date = ?
       ORDER BY a.check_in_time DESC
       LIMIT 15`,
      [todayIST]
    ),
  ]);

  const totalEmployees = empRows.length;
  const activeEmps = empRows.filter((e) => e.employment_status === 'active');
  const activeEmployees = activeEmps.length;

  let presentToday = 0;
  let lateArrivals = 0;
  let checkedOut = 0;
  for (const row of todayAttRows) {
    if (row.attendance_status === 'present' || row.attendance_status === 'late') {
      presentToday++;
    }
    if (row.attendance_status === 'late') {
      lateArrivals++;
    }
    if (row.check_out_time) {
      checkedOut++;
    }
  }

  const onLeave = Number(leaveTodayRows[0]?.cnt || 0);
  const absentToday = Math.max(0, activeEmployees - presentToday - onLeave);
  const attendancePercentage =
    activeEmployees > 0 ? Math.round((presentToday / activeEmployees) * 1000) / 10 : 0;

  // Check face registration per active employee (never use registered_vectors count!)
  let faceRegistered: number | null = 0;
  let faceNotRegistered: number | null = 0;
  let faceApiAvailable = true;

  const statuses = await Promise.all(
    activeEmps.map(async (e) => {
      try {
        const resStatus = await getEmployeeFaceStatus(e.emp_id);
        return resStatus.registered ? 'registered' : 'not_registered';
      } catch {
        return 'unavailable';
      }
    })
  );

  if (statuses.some((s) => s === 'unavailable')) {
    faceApiAvailable = false;
    faceRegistered = statuses.filter((s) => s === 'registered').length;
    faceNotRegistered = null;
  } else {
    faceRegistered = statuses.filter((s) => s === 'registered').length;
    faceNotRegistered = statuses.filter((s) => s === 'not_registered').length;
  }

  res.json({
    success: true,
    date: todayIST,
    stats: {
      totalEmployees,
      activeEmployees,
      presentToday,
      absentToday,
      lateArrivals,
      onLeave,
      checkedOut,
      faceRegistered,
      faceNotRegistered,
      faceApiAvailable,
      attendancePercentage,
    },
    recentAttendance: recentRows,
  });
}

export async function getDashboardCharts(_req: Request, res: Response): Promise<void> {
  const todayIST = getISTDateString();

  // Last 14 days trend
  const dailyTrend = await query<RowDataPacket[]>(
    `SELECT attendance_date AS date,
            SUM(CASE WHEN attendance_status = 'present' THEN 1 ELSE 0 END) AS present,
            SUM(CASE WHEN attendance_status = 'late' THEN 1 ELSE 0 END) AS late,
            ROUND(AVG(NULLIF(total_working_minutes, 0)) / 60, 2) AS avgHours
     FROM attendance
     WHERE attendance_date >= DATE_SUB(?, INTERVAL 13 DAY)
     GROUP BY attendance_date
     ORDER BY attendance_date ASC`,
    [todayIST]
  );

  // Department-wise today
  const departmentBreakdown = await query<RowDataPacket[]>(
    `SELECT d.department_name AS department,
            COUNT(DISTINCT e.emp_id) AS totalEmployees,
            COUNT(DISTINCT CASE WHEN a.attendance_status IN ('present', 'late') THEN a.emp_id END) AS presentCount
     FROM departments d
     LEFT JOIN employees e ON e.department_id = d.id AND e.employment_status = 'active'
     LEFT JOIN attendance a ON a.emp_id = e.emp_id AND a.attendance_date = ?
     WHERE d.status = 'active'
     GROUP BY d.id, d.department_name`,
    [todayIST]
  );

  // Face verification attempts (last 30 days)
  const verificationStats = await query<RowDataPacket[]>(
    `SELECT DATE(attempted_at) AS date,
            SUM(CASE WHEN attempt_status = 'success' THEN 1 ELSE 0 END) AS successCount,
            SUM(CASE WHEN attempt_status = 'failed' THEN 1 ELSE 0 END) AS failureCount
     FROM attendance_attempts
     WHERE attempted_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
     GROUP BY DATE(attempted_at)
     ORDER BY date ASC`
  );

  res.json({
    success: true,
    data: {
      dailyTrend,
      departmentBreakdown,
      verificationStats,
    },
  });
}

export async function getEmployeeDashboard(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError();
  }
  const empId = req.user.empId;
  const todayIST = getISTDateString();

  const [todayRows, empRows, unreadNotifs] = await Promise.all([
    query<RowDataPacket[]>(
      'SELECT * FROM attendance WHERE emp_id = ? AND attendance_date = ? LIMIT 1',
      [empId, todayIST]
    ),
    query<RowDataPacket[]>(
      `SELECT e.emp_id, e.name, e.email, e.designation, e.profile_image,
              d.department_name, o.office_name
       FROM employees e
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN employee_office_assignments eoa ON eoa.emp_id = e.emp_id
       LEFT JOIN office_locations o ON o.id = eoa.office_id AND o.status = 'active'
       WHERE e.emp_id = ? LIMIT 1`,
      [empId]
    ),
    query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM notifications WHERE recipient_id = ? AND recipient_role = 'employee' AND is_read = 0",
      [empId]
    ),
  ]);

  let faceStatus: 'registered' | 'not_registered' | 'unavailable' = 'unavailable';
  let registeredAngles = 0;
  try {
    const s = await getEmployeeFaceStatus(empId);
    faceStatus = s.registered ? 'registered' : 'not_registered';
    registeredAngles = s.angles;
  } catch {
    faceStatus = 'unavailable';
  }

  res.json({
    success: true,
    date: todayIST,
    employee: empRows[0] || null,
    todayAttendance: todayRows[0] || null,
    faceStatus,
    registeredAngles,
    unreadNotifications: Number(unreadNotifs[0]?.cnt || 0),
  });
}
