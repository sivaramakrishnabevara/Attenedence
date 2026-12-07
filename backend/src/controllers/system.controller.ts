import { Request, Response } from 'express';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, testDbConnection } from '../config/database';
import { env } from '../config/env';
import { checkFaceApiHealth } from '../services/faceApi.service';
import { logAudit } from '../services/audit.service';
import { UnauthorizedError } from '../utils/errors';

const updateSettingsSchema = z.object({
  organizationName: z.string().trim().min(1).max(150).optional(),
  contactEmail: z.string().trim().email().optional().nullable().or(z.literal('')),
  contactPhone: z.string().trim().max(50).optional().nullable(),
  privacyPolicyText: z.string().trim().max(5000).optional().nullable(),
  officeStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  officeEndTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  lateEntryGraceMinutes: z.coerce.number().int().min(0).max(180),
  minimumWorkingMinutes: z.coerce.number().int().min(60).max(1440),
  timezone: z.string().min(2).max(64).default('Asia/Kolkata'),
  dateFormat: z.string().min(2).max(32).default('DD/MM/YYYY'),
  timeFormat: z.enum(['12h', '24h']).default('12h'),
  gpsVerificationEnabled: z.boolean(),
  defaultOfficeRadiusMeters: z.coerce.number().int().min(10).max(5000),
  maxGpsAccuracyMeters: z.coerce.number().int().min(10).max(2000).default(150),
  workingDays: z.array(z.string()).min(1, 'At least one working day is required'),
});

export async function getPublicBranding(_req: Request, res: Response): Promise<void> {
  try {
    const rows = await query<RowDataPacket[]>(
      'SELECT organization_name, contact_email, contact_phone, privacy_policy_text FROM attendance_settings WHERE id = 1 LIMIT 1'
    );
    res.json({
      success: true,
      data: {
        appName: 'Attendance',
        organizationName: rows[0]?.organization_name || 'Attendance',
        contactEmail: rows[0]?.contact_email || null,
        contactPhone: rows[0]?.contact_phone || null,
        privacyPolicyText: rows[0]?.privacy_policy_text || null,
      },
    });
  } catch {
    res.json({
      success: true,
      data: { appName: 'Attendance', organizationName: 'Attendance' },
    });
  }
}

export async function getSettings(_req: Request, res: Response): Promise<void> {
  const rows = await query<RowDataPacket[]>('SELECT * FROM attendance_settings WHERE id = 1 LIMIT 1');
  const s = rows[0];
  res.json({
    success: true,
    data: {
      organizationName: s.organization_name,
      organizationLogo: s.organization_logo,
      contactEmail: s.contact_email,
      contactPhone: s.contact_phone,
      privacyPolicyText: s.privacy_policy_text,
      officeStartTime: String(s.office_start_time).slice(0, 5),
      officeEndTime: String(s.office_end_time).slice(0, 5),
      lateEntryGraceMinutes: s.late_entry_grace_minutes,
      minimumWorkingMinutes: s.minimum_working_minutes,
      timezone: s.timezone,
      dateFormat: s.date_format,
      timeFormat: s.time_format,
      gpsVerificationEnabled: Boolean(s.gps_verification_enabled),
      defaultOfficeRadiusMeters: s.default_office_radius_meters,
      maxGpsAccuracyMeters: s.max_gps_accuracy_meters,
      workingDays: Array.isArray(s.working_days)
        ? s.working_days
        : JSON.parse(s.working_days || '[]'),
      updatedAt: s.updated_at,
    },
  });
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  const parsed = updateSettingsSchema.parse(req.body);

  await execute(
    `UPDATE attendance_settings
     SET organization_name = COALESCE(?, organization_name),
         contact_email = ?,
         contact_phone = ?,
         privacy_policy_text = ?,
         office_start_time = ?,
         office_end_time = ?,
         late_entry_grace_minutes = ?,
         minimum_working_minutes = ?,
         timezone = ?,
         date_format = ?,
         time_format = ?,
         gps_verification_enabled = ?,
         default_office_radius_meters = ?,
         max_gps_accuracy_meters = ?,
         working_days = ?
     WHERE id = 1`,
    [
      parsed.organizationName || 'Attendance',
      parsed.contactEmail || null,
      parsed.contactPhone || null,
      parsed.privacyPolicyText || null,
      parsed.officeStartTime.length === 5 ? `${parsed.officeStartTime}:00` : parsed.officeStartTime,
      parsed.officeEndTime.length === 5 ? `${parsed.officeEndTime}:00` : parsed.officeEndTime,
      parsed.lateEntryGraceMinutes,
      parsed.minimumWorkingMinutes,
      parsed.timezone,
      parsed.dateFormat,
      parsed.timeFormat,
      parsed.gpsVerificationEnabled ? 1 : 0,
      parsed.defaultOfficeRadiusMeters,
      parsed.maxGpsAccuracyMeters,
      JSON.stringify(parsed.workingDays),
    ]
  );

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'SETTINGS_UPDATED',
    description: 'Updated system and attendance settings.',
  });

  res.json({ success: true, message: 'Settings updated successfully.' });
}

export async function listNotifications(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const recipientId = req.user.role === 'admin' ? String(req.user.id) : req.user.empId!;

  const rows = await query<RowDataPacket[]>(
    `SELECT * FROM notifications
     WHERE recipient_id = ? AND recipient_role = ?
     ORDER BY created_at DESC
     LIMIT 50`,
    [recipientId, req.user.role]
  );

  const unreadCount = rows.filter((n) => !n.is_read).length;
  res.json({ success: true, unreadCount, data: rows });
}

export async function markNotificationRead(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const id = Number(req.params.id);
  const recipientId = req.user.role === 'admin' ? String(req.user.id) : req.user.empId!;

  await execute(
    'UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_id = ? AND recipient_role = ?',
    [id, recipientId, req.user.role]
  );
  res.json({ success: true });
}

export async function markAllNotificationsRead(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const recipientId = req.user.role === 'admin' ? String(req.user.id) : req.user.empId!;

  await execute(
    'UPDATE notifications SET is_read = 1 WHERE recipient_id = ? AND recipient_role = ?',
    [recipientId, req.user.role]
  );
  res.json({ success: true });
}

export async function getAuditLogs(req: Request, res: Response): Promise<void> {
  const limit = Math.min(200, Number(req.query.limit || 100));
  const rows = await query<RowDataPacket[]>(
    'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?',
    [limit]
  );
  res.json({ success: true, data: rows });
}

export async function getSystemHealth(_req: Request, res: Response): Promise<void> {
  const checkedAt = new Date().toISOString();

  const dbStatus = await testDbConnection();

  const isLocalFaceApi = env.FACE_API_MODE === 'local';
  let faceApi = {
    online: false,
    status: 'offline',
    registeredVectors: 0,
    databaseConnected: false,
    storageBackend: isLocalFaceApi ? 'MySQL' : 'PostgreSQL (pgvector)',
    detectionModel: isLocalFaceApi ? 'OpenCV YuNet' : 'External FastAPI Service',
    recognitionModel: isLocalFaceApi ? 'OpenCV SFace' : '128-d pgvector (threshold 0.48)',
    responseTimeMs: 0,
  };

  const faceStart = Date.now();
  try {
    const health = await checkFaceApiHealth();
    const isOk = health.status === 'ok' && health.database_connected !== false;
    faceApi = {
      online: isOk,
      status: health.status,
      registeredVectors: health.registered_vectors,
      databaseConnected: health.database_connected !== false,
      storageBackend: health.storage_backend || (isLocalFaceApi ? 'MySQL' : 'PostgreSQL (pgvector)'),
      detectionModel: health.detection_model || (isLocalFaceApi ? 'OpenCV YuNet' : 'External FastAPI Service'),
      recognitionModel: health.recognition_model || (isLocalFaceApi ? 'OpenCV SFace' : '128-d pgvector (threshold 0.48)'),
      responseTimeMs: Date.now() - faceStart,
    };
  } catch {
    faceApi = {
      online: false,
      status: 'offline',
      registeredVectors: 0,
      databaseConnected: false,
      storageBackend: isLocalFaceApi ? 'MySQL' : 'PostgreSQL (pgvector)',
      detectionModel: isLocalFaceApi ? 'OpenCV YuNet' : 'External FastAPI Service',
      recognitionModel: isLocalFaceApi ? 'OpenCV SFace' : '128-d pgvector (threshold 0.48)',
      responseTimeMs: Date.now() - faceStart,
    };
  }

  let overallStatus: 'All Systems Operational' | 'Partial Service Disruption' | 'Service Unavailable' =
    'All Systems Operational';

  if (!dbStatus.connected && !faceApi.online) {
    overallStatus = 'Service Unavailable';
  } else if (!dbStatus.connected || !faceApi.online) {
    overallStatus = 'Partial Service Disruption';
  }

  res.json({
    success: true,
    overallStatus,
    checkedAt,
    faceApiMode: env.FACE_API_MODE === 'production' ? 'Production' : 'Local Development',
    faceApiUrl: env.FACE_API_BASE_URL,
    services: {
      frontend: {
        status: 'online',
      },
      backend: {
        status: 'online',
        version: '1.0.0',
        responseTimeMs: 1,
      },
      database: {
        status: dbStatus.connected ? 'connected' : 'disconnected',
        databaseName: env.DB_NAME,
        responseTimeMs: dbStatus.latencyMs,
      },
      faceRecognitionApi: {
        status: faceApi.online ? 'online' : 'offline',
        apiStatus: faceApi.status,
        registeredVectors: faceApi.registeredVectors,
        storageBackend: faceApi.storageBackend,
        detectionModel: faceApi.detectionModel,
        recognitionModel: faceApi.recognitionModel,
        responseTimeMs: faceApi.responseTimeMs,
      },
    },
  });
}
