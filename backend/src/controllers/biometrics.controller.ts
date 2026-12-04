import { Request, Response } from 'express';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { query } from '../config/database';
import {
  checkFaceApiHealth,
  deleteEmployeeFace,
  getEmployeeFaceStatus,
  registerEmployeeFace,
  verifyEmployeeFace,
} from '../services/faceApi.service';
import { createNotification, logAudit } from '../services/audit.service';
import { AppError, ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/errors';

const registerFaceSchema = z.object({
  empId: z.string().trim().min(1, 'Employee ID is required'),
  images: z
    .array(z.string().min(20, 'Invalid image data'))
    .min(1, 'At least 1 image is required')
    .max(5, 'Maximum 5 images allowed'),
});

const verifyFaceSchema = z.object({
  image: z.string().min(20, 'Live camera image is required'),
});

export async function getBiometricsHealth(_req: Request, res: Response): Promise<void> {
  const start = Date.now();
  const health = await checkFaceApiHealth();
  res.json({
    success: true,
    health,
    responseTimeMs: Date.now() - start,
  });
}

export async function getBiometricStatus(req: Request, res: Response): Promise<void> {
  const empId = String(req.params.empId || '').trim();
  if (!empId) {
    throw new AppError('Employee ID is required', 400);
  }

  // Employees can only check their own biometric status
  if (req.user?.role === 'employee' && req.user.empId !== empId) {
    throw new ForbiddenError('You can only access your own biometric status.');
  }

  const status = await getEmployeeFaceStatus(empId);
  res.json({ success: true, data: status });
}

export async function registerBiometrics(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'admin') {
    throw new ForbiddenError('Only administrators can register employee faces.');
  }

  const { empId, images } = registerFaceSchema.parse(req.body);

  const rows = await query<RowDataPacket[]>(
    'SELECT emp_id, name, employment_status FROM employees WHERE emp_id = ? LIMIT 1',
    [empId]
  );

  if (!rows.length) {
    throw new NotFoundError(`Employee ${empId} not found.`);
  }

  const emp = rows[0];
  if (emp.employment_status !== 'active') {
    throw new AppError('Cannot register face for an inactive employee.', 400, 'INACTIVE_EMPLOYEE');
  }

  const result = await registerEmployeeFace(emp.emp_id, emp.name, images);

  await logAudit({
    actorId: String(req.user.id),
    actorRole: 'admin',
    action: 'FACE_REGISTERED',
    targetId: emp.emp_id,
    description: `Registered ${result.registered_angles} face angle(s) for employee ${emp.emp_id} (${emp.name}).`,
  });

  await createNotification({
    recipientId: emp.emp_id,
    recipientRole: 'employee',
    title: 'Face Registration Completed',
    message: `Your biometric face profile (${result.registered_angles} angles) has been registered by an administrator.`,
  });

  res.json({
    success: true,
    message: 'Face Registered Successfully',
    data: result,
  });
}

export async function verifyBiometrics(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError('Employee authentication required.');
  }

  const { image } = verifyFaceSchema.parse(req.body);
  const result = await verifyEmployeeFace(req.user.empId, image);

  res.json({
    success: true,
    data: result,
  });
}

export async function deleteBiometrics(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'admin') {
    throw new ForbiddenError('Only administrators can delete face registrations.');
  }

  const empId = String(req.params.empId || '').trim();
  if (!empId) {
    throw new AppError('Employee ID is required', 400);
  }

  const result = await deleteEmployeeFace(empId);

  await logAudit({
    actorId: String(req.user.id),
    actorRole: 'admin',
    action: 'FACE_DELETED',
    targetId: empId,
    description: `Deleted ${result.deleted} face vector(s) for employee ${empId}.`,
  });

  res.json({
    success: true,
    message: 'Face registration deleted successfully.',
    data: result,
  });
}
