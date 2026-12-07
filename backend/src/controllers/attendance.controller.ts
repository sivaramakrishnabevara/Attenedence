import { Request, Response } from 'express';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, withTransaction } from '../config/database';
import { getEmployeeFaceStatus, verifyEmployeeFace } from '../services/faceApi.service';
import { createNotification, logAudit } from '../services/audit.service';
import { calculateHaversineDistanceMeters, isValidCoordinate } from '../utils/haversine';
import { getISTDateString, getISTTimeString, timeStringToMinutes } from '../utils/timezone';
import { AppError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/errors';

const attendanceActionSchema = z.object({
  image: z.string().min(20, 'Live camera image is required'),
  location: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
      accuracy: z.number().nonnegative(),
      timestamp: z.number().optional(),
    })
    .optional()
    .nullable(),
});

const correctionSchema = z.object({
  checkInTime: z.string().nullable().optional(),
  checkOutTime: z.string().nullable().optional(),
  attendanceStatus: z.enum(['present', 'late', 'half_day', 'absent', 'on_leave', 'holiday']),
  remarks: z.string().trim().min(5, 'Correction reason (minimum 5 characters) is required'),
});

interface GpsValidationResult {
  enabled: boolean;
  verified: boolean | null;
  distanceMeters: number | null;
  latitude: number | null;
  longitude: number | null;
  officeName: string | null;
}

async function getSettingsRow(): Promise<RowDataPacket> {
  const rows = await query<RowDataPacket[]>('SELECT * FROM attendance_settings WHERE id = 1 LIMIT 1');
  if (!rows.length) {
    throw new AppError('Attendance settings not initialized.', 500);
  }
  return rows[0];
}

async function validateGpsIfEnabled(
  empId: string,
  location: z.infer<typeof attendanceActionSchema>['location'],
  settings: RowDataPacket
): Promise<GpsValidationResult> {
  const gpsEnabled = Boolean(settings.gps_verification_enabled);

  // Always check assigned office name for display
  const officeRows = await query<RowDataPacket[]>(
    `SELECT o.id, o.office_name, o.latitude, o.longitude, o.allowed_radius_meters, o.status
     FROM employee_office_assignments eoa
     JOIN office_locations o ON o.id = eoa.office_id
     WHERE eoa.emp_id = ? LIMIT 1`,
    [empId]
  );

  const office = officeRows[0];

  if (!gpsEnabled) {
    return {
      enabled: false,
      verified: null,
      distanceMeters: null,
      latitude: location?.latitude ?? null,
      longitude: location?.longitude ?? null,
      officeName: office?.office_name ?? null,
    };
  }

  if (!office || office.status !== 'active') {
    throw new AppError(
      'GPS verification is enabled, but you do not have an active assigned office location. Please contact an administrator.',
      400,
      'NO_ASSIGNED_OFFICE'
    );
  }

  if (!location || !isValidCoordinate(location.latitude, location.longitude)) {
    throw new AppError(
      'GPS location permission is required to mark attendance.',
      400,
      'GPS_REQUIRED'
    );
  }

  // Check reading freshness (max 5 minutes old)
  if (location.timestamp && Math.abs(Date.now() - location.timestamp) > 5 * 60 * 1000) {
    throw new AppError(
      'GPS reading is stale. Please refresh your location and try again.',
      400,
      'GPS_STALE'
    );
  }

  const maxAccuracy = Number(settings.max_gps_accuracy_meters ?? 150);
  if (location.accuracy > maxAccuracy) {
    throw new AppError(
      `GPS accuracy (${Math.round(location.accuracy)}m) is insufficient (maximum allowed ${maxAccuracy}m). Please move to an open area and try again.`,
      400,
      'GPS_LOW_ACCURACY'
    );
  }

  const distance = calculateHaversineDistanceMeters(
    location.latitude,
    location.longitude,
    Number(office.latitude),
    Number(office.longitude)
  );

  const allowedRadius = Number(office.allowed_radius_meters ?? settings.default_office_radius_meters ?? 50);

  if (distance > allowedRadius) {
    throw new AppError(
      `You are outside the allowed office location. Attendance cannot be marked. (Distance: ${Math.round(distance)}m, Allowed: ${allowedRadius}m)`,
      403,
      'OUTSIDE_OFFICE_RADIUS',
      { distanceMeters: distance, allowedRadiusMeters: allowedRadius, officeName: office.office_name }
    );
  }

  return {
    enabled: true,
    verified: true,
    distanceMeters: distance,
    latitude: location.latitude,
    longitude: location.longitude,
    officeName: office.office_name,
  };
}

async function recordAttempt(params: {
  empId: string;
  actionType: 'check_in' | 'check_out';
  faceMatch: boolean;
  faceScore?: number | null;
  faceDistance?: number | null;
  locationVerified: boolean | null;
  attemptStatus: 'success' | 'failed';
  failureReason?: string | null;
}): Promise<void> {
  await execute(
    `INSERT INTO attendance_attempts
     (emp_id, action_type, face_match, face_score, face_distance, location_verified, attempt_status, failure_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      params.empId,
      params.actionType,
      params.faceMatch ? 1 : 0,
      params.faceScore ?? null,
      params.faceDistance ?? null,
      params.locationVerified === null ? null : params.locationVerified ? 1 : 0,
      params.attemptStatus,
      params.failureReason ?? null,
    ]
  );
}

export async function checkIn(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError('Employee authentication required.');
  }
  const empId = req.user.empId;
  const { image, location } = attendanceActionSchema.parse(req.body);

  // 1. Verify employee exists and is active
  const empRows = await query<RowDataPacket[]>(
    'SELECT emp_id, name, employment_status FROM employees WHERE emp_id = ? LIMIT 1',
    [empId]
  );
  if (!empRows.length) throw new NotFoundError('Employee record not found.');
  if (empRows[0].employment_status !== 'active') {
    throw new ForbiddenError('Inactive employees cannot mark attendance.');
  }

  const todayIST = getISTDateString();

  // 2. Check existing attendance for today
  const existingRows = await query<RowDataPacket[]>(
    'SELECT id, check_in_time FROM attendance WHERE emp_id = ? AND attendance_date = ? LIMIT 1',
    [empId, todayIST]
  );
  if (existingRows.length && existingRows[0].check_in_time) {
    throw new ConflictError('You have already checked in today.');
  }

  // 3. Check biometric registration status
  const faceStatus = await getEmployeeFaceStatus(empId);
  if (!faceStatus.registered) {
    await recordAttempt({
      empId,
      actionType: 'check_in',
      faceMatch: false,
      locationVerified: null,
      attemptStatus: 'failed',
      failureReason: 'Face not registered',
    });
    throw new AppError(
      'No registered biometric face found. Please contact your administrator to register your face first.',
      400,
      'FACE_NOT_REGISTERED'
    );
  }

  const settings = await getSettingsRow();

  // 4. Validate GPS if enabled
  let gpsResult: GpsValidationResult;
  try {
    gpsResult = await validateGpsIfEnabled(empId, location, settings);
  } catch (err) {
    await recordAttempt({
      empId,
      actionType: 'check_in',
      faceMatch: false,
      locationVerified: false,
      attemptStatus: 'failed',
      failureReason: err instanceof Error ? err.message : 'GPS validation failed',
    });
    throw err;
  }

  // 5. Verify Face via existing Face Recognition API
  const verifyRes = await verifyEmployeeFace(empId, image);
  if (!verifyRes.match) {
    await recordAttempt({
      empId,
      actionType: 'check_in',
      faceMatch: false,
      faceScore: verifyRes.score,
      faceDistance: verifyRes.distance ?? null,
      locationVerified: gpsResult.verified,
      attemptStatus: 'failed',
      failureReason: verifyRes.reason,
    });
    throw new AppError(verifyRes.reason, 401, 'FACE_MISMATCH', {
      score: verifyRes.score,
      distance: verifyRes.distance,
    });
  }

  // 6. Determine status (present vs late) using IST time
  const nowUtc = new Date();
  const currentISTMinutes = timeStringToMinutes(getISTTimeString(nowUtc));
  const startMinutes = timeStringToMinutes(String(settings.office_start_time));
  const graceMinutes = Number(settings.late_entry_grace_minutes ?? 15);
  const status = currentISTMinutes > startMinutes + graceMinutes ? 'late' : 'present';

  // 7. Save check-in inside a MySQL transaction
  await withTransaction(async (conn) => {
    const [dupCheck] = await conn.execute<RowDataPacket[]>(
      'SELECT id FROM attendance WHERE emp_id = ? AND attendance_date = ? FOR UPDATE',
      [empId, todayIST]
    );
    if (dupCheck.length > 0) {
      throw new ConflictError('Duplicate check-in prevented.');
    }

    await conn.execute(
      `INSERT INTO attendance
       (emp_id, attendance_date, check_in_time, attendance_status,
        check_in_face_score, check_in_face_distance,
        check_in_latitude, check_in_longitude, check_in_location_distance,
        attendance_source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'biometric')`,
      [
        empId,
        todayIST,
        nowUtc,
        status,
        verifyRes.score,
        verifyRes.distance ?? null,
        gpsResult.latitude,
        gpsResult.longitude,
        gpsResult.distanceMeters,
      ]
    );
  });

  await recordAttempt({
    empId,
    actionType: 'check_in',
    faceMatch: true,
    faceScore: verifyRes.score,
    faceDistance: verifyRes.distance ?? null,
    locationVerified: gpsResult.verified,
    attemptStatus: 'success',
  });

  await createNotification({
    recipientId: empId,
    recipientRole: 'employee',
    title: 'Check-In Successful',
    message: `Checked in on ${todayIST} (${status.toUpperCase()}).`,
  });

  res.status(201).json({
    success: true,
    message: 'Check-In Successful',
    subMessage: 'Face Verified Successfully',
    data: {
      empId,
      name: empRows[0].name,
      attendanceDate: todayIST,
      checkInTime: nowUtc.toISOString(),
      attendanceStatus: status,
      faceScore: verifyRes.score,
      faceDistance: verifyRes.distance ?? null,
      officeLocation: gpsResult.officeName,
      locationDistanceMeters: gpsResult.distanceMeters,
    },
  });
}

export async function checkOut(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError('Employee authentication required.');
  }
  const empId = req.user.empId;
  const { image, location } = attendanceActionSchema.parse(req.body);

  const empRows = await query<RowDataPacket[]>(
    'SELECT emp_id, name, employment_status FROM employees WHERE emp_id = ? LIMIT 1',
    [empId]
  );
  if (!empRows.length) throw new NotFoundError('Employee record not found.');
  if (empRows[0].employment_status !== 'active') {
    throw new ForbiddenError('Inactive employees cannot mark attendance.');
  }

  const todayIST = getISTDateString();

  const existingRows = await query<RowDataPacket[]>(
    'SELECT id, check_in_time, check_out_time, attendance_status FROM attendance WHERE emp_id = ? AND attendance_date = ? LIMIT 1',
    [empId, todayIST]
  );

  if (!existingRows.length || !existingRows[0].check_in_time) {
    throw new AppError('You must check in before checking out.', 400, 'NO_CHECK_IN');
  }

  if (existingRows[0].check_out_time) {
    throw new ConflictError('You have already checked out today.');
  }

  const settings = await getSettingsRow();

  let gpsResult: GpsValidationResult;
  try {
    gpsResult = await validateGpsIfEnabled(empId, location, settings);
  } catch (err) {
    await recordAttempt({
      empId,
      actionType: 'check_out',
      faceMatch: false,
      locationVerified: false,
      attemptStatus: 'failed',
      failureReason: err instanceof Error ? err.message : 'GPS validation failed',
    });
    throw err;
  }

  const verifyRes = await verifyEmployeeFace(empId, image);
  if (!verifyRes.match) {
    await recordAttempt({
      empId,
      actionType: 'check_out',
      faceMatch: false,
      faceScore: verifyRes.score,
      faceDistance: verifyRes.distance ?? null,
      locationVerified: gpsResult.verified,
      attemptStatus: 'failed',
      failureReason: verifyRes.reason,
    });
    throw new AppError(verifyRes.reason, 401, 'FACE_MISMATCH', {
      score: verifyRes.score,
      distance: verifyRes.distance,
    });
  }

  const nowUtc = new Date();
  const checkInDate = new Date(existingRows[0].check_in_time);
  const totalWorkingMinutes = Math.max(
    0,
    Math.round((nowUtc.getTime() - checkInDate.getTime()) / 60000)
  );

  await withTransaction(async (conn) => {
    const [lockedRows] = await conn.execute<RowDataPacket[]>(
      'SELECT id, check_out_time FROM attendance WHERE id = ? FOR UPDATE',
      [existingRows[0].id]
    );
    if (!lockedRows.length || lockedRows[0].check_out_time) {
      throw new ConflictError('Duplicate check-out prevented.');
    }

    await conn.execute(
      `UPDATE attendance
       SET check_out_time = ?,
           total_working_minutes = ?,
           check_out_face_score = ?,
           check_out_face_distance = ?,
           check_out_latitude = ?,
           check_out_longitude = ?,
           check_out_location_distance = ?
       WHERE id = ?`,
      [
        nowUtc,
        totalWorkingMinutes,
        verifyRes.score,
        verifyRes.distance ?? null,
        gpsResult.latitude,
        gpsResult.longitude,
        gpsResult.distanceMeters,
        existingRows[0].id,
      ]
    );
  });

  await recordAttempt({
    empId,
    actionType: 'check_out',
    faceMatch: true,
    faceScore: verifyRes.score,
    faceDistance: verifyRes.distance ?? null,
    locationVerified: gpsResult.verified,
    attemptStatus: 'success',
  });

  await createNotification({
    recipientId: empId,
    recipientRole: 'employee',
    title: 'Check-Out Successful',
    message: `Checked out on ${todayIST}. Total working time: ${Math.floor(totalWorkingMinutes / 60)}h ${totalWorkingMinutes % 60}m.`,
  });

  res.json({
    success: true,
    message: 'Check-Out Successful',
    subMessage: 'Have a Great Day!',
    data: {
      empId,
      name: empRows[0].name,
      attendanceDate: todayIST,
      checkOutTime: nowUtc.toISOString(),
      totalWorkingMinutes,
      faceScore: verifyRes.score,
      faceDistance: verifyRes.distance ?? null,
      officeLocation: gpsResult.officeName,
      locationDistanceMeters: gpsResult.distanceMeters,
    },
  });
}

export async function getTodayAttendance(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError();
  }
  const todayIST = getISTDateString();

  const rows = await query<RowDataPacket[]>(
    'SELECT * FROM attendance WHERE emp_id = ? AND attendance_date = ? LIMIT 1',
    [req.user.empId, todayIST]
  );

  res.json({
    success: true,
    date: todayIST,
    data: rows[0] || null,
  });
}

export async function checkGeofenceStatus(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError();
  }
  const empId = req.user.empId;
  const settings = await getSettingsRow();
  const gpsEnabled = Boolean(settings.gps_verification_enabled);

  const officeRows = await query<RowDataPacket[]>(
    `SELECT o.id, o.office_name, o.address, o.latitude, o.longitude, o.allowed_radius_meters, o.status
     FROM employee_office_assignments eoa
     JOIN office_locations o ON o.id = eoa.office_id
     WHERE eoa.emp_id = ? LIMIT 1`,
    [empId]
  );

  const office = officeRows[0] || null;
  const allowedRadiusMeters = Number(
    office?.allowed_radius_meters ?? settings.default_office_radius_meters ?? 50
  );

  const lat = req.query.lat !== undefined ? Number(req.query.lat) : null;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : null;

  let distanceMeters: number | null = null;
  let withinRadius: boolean | null = null;

  if (office && office.status === 'active' && lat !== null && lng !== null && isValidCoordinate(lat, lng)) {
    distanceMeters = calculateHaversineDistanceMeters(
      lat,
      lng,
      Number(office.latitude),
      Number(office.longitude)
    );
    withinRadius = distanceMeters <= allowedRadiusMeters;
  }

  res.json({
    success: true,
    data: {
      gpsEnabled,
      hasActiveOffice: Boolean(office && office.status === 'active'),
      officeName: office?.office_name || null,
      allowedRadiusMeters,
      distanceMeters,
      withinRadius,
    },
  });
}

export async function getMyHistory(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError();
  }
  const startDate = req.query.startDate ? String(req.query.startDate) : null;
  const endDate = req.query.endDate ? String(req.query.endDate) : null;

  const conditions = ['emp_id = ?'];
  const params: unknown[] = [req.user.empId];

  if (startDate) {
    conditions.push('attendance_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('attendance_date <= ?');
    params.push(endDate);
  }

  const rows = await query<RowDataPacket[]>(
    `SELECT * FROM attendance WHERE ${conditions.join(' AND ')} ORDER BY attendance_date DESC LIMIT 120`,
    params
  );

  res.json({ success: true, data: rows });
}

export async function getMonthlySummary(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError();
  }
  const empId = req.user.empId;
  const nowIST = getISTDateString();
  const [defaultYear, defaultMonth] = nowIST.split('-').map(Number);

  const year = Number(req.query.year || defaultYear);
  const month = Number(req.query.month || defaultMonth);

  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const [attendanceRows, holidayRows, leaveRows, settings] = await Promise.all([
    query<RowDataPacket[]>(
      'SELECT * FROM attendance WHERE emp_id = ? AND attendance_date BETWEEN ? AND ? ORDER BY attendance_date ASC',
      [empId, startDate, endDate]
    ),
    query<RowDataPacket[]>(
      'SELECT holiday_date, holiday_name FROM holidays WHERE holiday_date BETWEEN ? AND ?',
      [startDate, endDate]
    ),
    query<RowDataPacket[]>(
      "SELECT from_date, to_date, leave_type FROM leave_requests WHERE emp_id = ? AND status = 'approved' AND from_date <= ? AND to_date >= ?",
      [empId, endDate, startDate]
    ),
    getSettingsRow(),
  ]);

  const workingDays: string[] = Array.isArray(settings.working_days)
    ? settings.working_days
    : JSON.parse(settings.working_days || '["Monday","Tuesday","Wednesday","Thursday","Friday"]');

  let presentDays = 0;
  let lateDays = 0;
  let totalWorkingMinutes = 0;
  for (const row of attendanceRows) {
    if (row.attendance_status === 'present') presentDays++;
    if (row.attendance_status === 'late') {
      lateDays++;
      presentDays++;
    }
    totalWorkingMinutes += Number(row.total_working_minutes || 0);
  }

  const holidayDates = new Set(holidayRows.map((h) => String(h.holiday_date)));
  let leaveDays = 0;
  const leaveDates = new Set<string>();
  for (const lv of leaveRows) {
    const cur = new Date(`${lv.from_date}T00:00:00Z`);
    const end = new Date(`${lv.to_date}T00:00:00Z`);
    while (cur <= end) {
      const ds = cur.toISOString().slice(0, 10);
      if (ds >= startDate && ds <= endDate && !holidayDates.has(ds)) {
        leaveDates.add(ds);
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }
  leaveDays = leaveDates.size;

  // Count working days up to today (if current month) or full month
  const capDate = endDate < nowIST ? endDate : nowIST;
  let totalWorkingDaysSoFar = 0;
  const attDates = new Set(attendanceRows.map((a) => String(a.attendance_date)));

  for (let d = 1; d <= lastDay; d++) {
    const ds = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (ds > capDate) break;
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(
      new Date(`${ds}T00:00:00Z`)
    );
    if (workingDays.includes(weekday) && !holidayDates.has(ds)) {
      totalWorkingDaysSoFar++;
    }
  }

  const absentDays = Math.max(
    0,
    totalWorkingDaysSoFar - presentDays - leaveDays
  );

  const attendancePercentage =
    totalWorkingDaysSoFar > 0
      ? Math.round((presentDays / totalWorkingDaysSoFar) * 1000) / 10
      : 0;

  res.json({
    success: true,
    data: {
      year,
      month,
      totalWorkingDays: totalWorkingDaysSoFar,
      presentDays,
      absentDays,
      lateDays,
      leaveDays,
      holidaysCount: holidayRows.length,
      totalWorkingMinutes,
      attendancePercentage,
      records: attendanceRows,
      holidays: holidayRows,
      approvedLeaves: Array.from(leaveDates),
      workingDays,
    },
  });
}

export async function getAttendanceHistory(req: Request, res: Response): Promise<void> {
  const startDate = req.query.startDate ? String(req.query.startDate) : null;
  const endDate = req.query.endDate ? String(req.query.endDate) : null;
  const departmentId = req.query.departmentId ? Number(req.query.departmentId) : null;
  const empId = req.query.empId ? String(req.query.empId).trim() : null;
  const status = req.query.status ? String(req.query.status).trim() : null;
  const search = req.query.search ? String(req.query.search).trim() : null;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (startDate) {
    conditions.push('a.attendance_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('a.attendance_date <= ?');
    params.push(endDate);
  }
  if (departmentId) {
    conditions.push('e.department_id = ?');
    params.push(departmentId);
  }
  if (empId) {
    conditions.push('a.emp_id = ?');
    params.push(empId);
  }
  if (status) {
    conditions.push('a.attendance_status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(e.emp_id LIKE ? OR e.name LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await query<RowDataPacket[]>(
    `SELECT a.*, e.name AS employee_name, e.profile_image, d.department_name, o.office_name
     FROM attendance a
     JOIN employees e ON e.emp_id = a.emp_id
     LEFT JOIN departments d ON d.id = e.department_id
     LEFT JOIN employee_office_assignments eoa ON eoa.emp_id = e.emp_id
     LEFT JOIN office_locations o ON o.id = eoa.office_id
     ${whereClause}
     ORDER BY a.attendance_date DESC, a.check_in_time DESC
     LIMIT 500`,
    params
  );

  res.json({ success: true, data: rows });
}

export async function getLiveAttendance(req: Request, res: Response): Promise<void> {
  const date = req.query.date ? String(req.query.date) : getISTDateString();
  const departmentId = req.query.departmentId ? Number(req.query.departmentId) : null;
  const officeId = req.query.officeId ? Number(req.query.officeId) : null;
  const status = req.query.status ? String(req.query.status) : null;

  const conditions = ['a.attendance_date = ?'];
  const params: unknown[] = [date];

  if (departmentId) {
    conditions.push('e.department_id = ?');
    params.push(departmentId);
  }
  if (officeId) {
    conditions.push('eoa.office_id = ?');
    params.push(officeId);
  }
  if (status) {
    conditions.push('a.attendance_status = ?');
    params.push(status);
  }

  const rows = await query<RowDataPacket[]>(
    `SELECT a.*, e.name AS employee_name, e.profile_image, d.department_name, o.office_name
     FROM attendance a
     JOIN employees e ON e.emp_id = a.emp_id
     LEFT JOIN departments d ON d.id = e.department_id
     LEFT JOIN employee_office_assignments eoa ON eoa.emp_id = e.emp_id
     LEFT JOIN office_locations o ON o.id = eoa.office_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY a.updated_at DESC`,
    params
  );

  res.json({ success: true, date, data: rows });
}

export async function correctAttendance(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'admin') {
    throw new ForbiddenError('Only administrators can correct attendance.');
  }

  const id = Number(req.params.id);
  const parsed = correctionSchema.parse(req.body);

  const rows = await query<RowDataPacket[]>('SELECT * FROM attendance WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) {
    throw new NotFoundError('Attendance record not found.');
  }

  const original = rows[0];
  const newCheckIn = parsed.checkInTime ? new Date(parsed.checkInTime) : original.check_in_time;
  const newCheckOut = parsed.checkOutTime !== undefined
    ? (parsed.checkOutTime ? new Date(parsed.checkOutTime) : null)
    : original.check_out_time;

  let workingMinutes = original.total_working_minutes;
  if (newCheckIn && newCheckOut) {
    workingMinutes = Math.max(
      0,
      Math.round((new Date(newCheckOut).getTime() - new Date(newCheckIn).getTime()) / 60000)
    );
  }

  await execute(
    `UPDATE attendance
     SET check_in_time = ?,
         check_out_time = ?,
         total_working_minutes = ?,
         attendance_status = ?,
         attendance_source = 'manual_correction',
         remarks = ?
     WHERE id = ?`,
    [newCheckIn, newCheckOut, workingMinutes, parsed.attendanceStatus, parsed.remarks, id]
  );

  await logAudit({
    actorId: String(req.user.id),
    actorRole: 'admin',
    action: 'ATTENDANCE_MANUAL_CORRECTION',
    targetId: original.emp_id,
    description: `Manual correction for ${original.emp_id} on ${original.attendance_date}. Original status=${original.attendance_status}, New status=${parsed.attendanceStatus}. Reason: ${parsed.remarks}`,
  });

  await createNotification({
    recipientId: original.emp_id,
    recipientRole: 'employee',
    title: 'Attendance Record Corrected',
    message: `Your attendance for ${original.attendance_date} was manually updated to ${parsed.attendanceStatus} by an administrator. Reason: ${parsed.remarks}`,
  });

  res.json({ success: true, message: 'Attendance corrected and logged in audit trail.' });
}
