import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, withTransaction } from '../config/database';
import { getEmployeeFaceStatus } from '../services/faceApi.service';
import { createNotification, logAudit } from '../services/audit.service';
import { AppError, ConflictError, NotFoundError } from '../utils/errors';

const createEmployeeSchema = z.object({
  empId: z
    .string()
    .trim()
    .min(2, 'Employee ID is required')
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/, 'Employee ID may only contain letters, numbers, hyphens, and underscores'),
  name: z.string().trim().min(2, 'Full name is required').max(150),
  email: z.string().trim().email('Valid email is required').max(191),
  phone: z.string().trim().max(30).optional().nullable(),
  password: z.string().min(8, 'Temporary password must be at least 8 characters'),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  designation: z.string().trim().max(120).optional().nullable(),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Joining date must be YYYY-MM-DD'),
  officeId: z.coerce.number().int().positive().optional().nullable(),
  employmentStatus: z.enum(['active', 'inactive']).optional().default('active'),
});

const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(191),
  phone: z.string().trim().max(30).optional().nullable(),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  designation: z.string().trim().max(120).optional().nullable(),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  officeId: z.coerce.number().int().positive().optional().nullable(),
  employmentStatus: z.enum(['active', 'inactive']).optional(),
});

export async function getNextEmployeeId(_req: Request, res: Response): Promise<void> {
  const rows = await query<RowDataPacket[]>(
    "SELECT emp_id FROM employees WHERE emp_id REGEXP '^EMP-[0-9]+$' ORDER BY CAST(SUBSTRING(emp_id, 5) AS UNSIGNED) DESC LIMIT 1"
  );

  let nextNumber = 1;
  if (rows.length > 0) {
    const match = String(rows[0].emp_id).match(/^EMP-(\d+)$/);
    if (match) {
      nextNumber = parseInt(match[1], 10) + 1;
    }
  }

  const nextEmpId = `EMP-${String(nextNumber).padStart(3, '0')}`;
  res.json({ success: true, empId: nextEmpId });
}

export async function listEmployees(req: Request, res: Response): Promise<void> {
  const search = String(req.query.search || '').trim();
  const departmentId = req.query.departmentId ? Number(req.query.departmentId) : null;
  const status = String(req.query.status || '').trim();

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    conditions.push('(e.emp_id LIKE ? OR e.name LIKE ? OR e.email LIKE ? OR e.designation LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (departmentId) {
    conditions.push('e.department_id = ?');
    params.push(departmentId);
  }
  if (status === 'active' || status === 'inactive') {
    conditions.push('e.employment_status = ?');
    params.push(status);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await query<RowDataPacket[]>(
    `SELECT e.id, e.emp_id, e.name, e.email, e.phone, e.department_id, e.designation,
            e.joining_date, e.profile_image, e.employment_status, e.created_at,
            d.department_name,
            o.id AS office_id, o.office_name
     FROM employees e
     LEFT JOIN departments d ON d.id = e.department_id
     LEFT JOIN employee_office_assignments eoa ON eoa.emp_id = e.emp_id
     LEFT JOIN office_locations o ON o.id = eoa.office_id
     ${whereClause}
     ORDER BY e.created_at DESC`,
    params
  );

  // Fetch biometric status for each employee; if Face API is unreachable, mark as 'unavailable'
  const enriched = await Promise.all(
    rows.map(async (emp) => {
      let faceStatus: 'registered' | 'not_registered' | 'unavailable' = 'unavailable';
      let registeredAngles = 0;

      try {
        const statusRes = await getEmployeeFaceStatus(emp.emp_id);
        faceStatus = statusRes.registered ? 'registered' : 'not_registered';
        registeredAngles = statusRes.angles;
      } catch {
        faceStatus = 'unavailable';
        registeredAngles = 0;
      }

      return {
        id: emp.id,
        empId: emp.emp_id,
        name: emp.name,
        email: emp.email,
        phone: emp.phone,
        departmentId: emp.department_id,
        departmentName: emp.department_name || 'Unassigned',
        designation: emp.designation,
        joiningDate: emp.joining_date,
        profileImage: emp.profile_image,
        employmentStatus: emp.employment_status,
        officeId: emp.office_id || null,
        officeName: emp.office_name || 'Unassigned',
        faceStatus,
        registeredAngles,
        createdAt: emp.created_at,
      };
    })
  );

  res.json({ success: true, data: enriched });
}

export async function getEmployee(req: Request, res: Response): Promise<void> {
  const empId = String(req.params.empId || '').trim();
  const rows = await query<RowDataPacket[]>(
    `SELECT e.id, e.emp_id, e.name, e.email, e.phone, e.department_id, e.designation,
            e.joining_date, e.profile_image, e.employment_status, e.created_at,
            d.department_name, o.id AS office_id, o.office_name
     FROM employees e
     LEFT JOIN departments d ON d.id = e.department_id
     LEFT JOIN employee_office_assignments eoa ON eoa.emp_id = e.emp_id
     LEFT JOIN office_locations o ON o.id = eoa.office_id
     WHERE e.emp_id = ? LIMIT 1`,
    [empId]
  );

  if (!rows.length) {
    throw new NotFoundError(`Employee ${empId} not found.`);
  }

  const emp = rows[0];
  let faceStatus: 'registered' | 'not_registered' | 'unavailable' = 'unavailable';
  let registeredAngles = 0;

  try {
    const statusRes = await getEmployeeFaceStatus(emp.emp_id);
    faceStatus = statusRes.registered ? 'registered' : 'not_registered';
    registeredAngles = statusRes.angles;
  } catch {
    faceStatus = 'unavailable';
  }

  res.json({
    success: true,
    data: {
      id: emp.id,
      empId: emp.emp_id,
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      departmentId: emp.department_id,
      departmentName: emp.department_name,
      designation: emp.designation,
      joiningDate: emp.joining_date,
      profileImage: emp.profile_image,
      employmentStatus: emp.employment_status,
      officeId: emp.office_id || null,
      officeName: emp.office_name || null,
      faceStatus,
      registeredAngles,
      createdAt: emp.created_at,
    },
  });
}

export async function createEmployee(req: Request, res: Response): Promise<void> {
  const parsed = createEmployeeSchema.parse(req.body);
  const normalizedEmpId = parsed.empId.toUpperCase();
  const normalizedEmail = parsed.email.toLowerCase();

  const existing = await query<RowDataPacket[]>(
    'SELECT emp_id, email FROM employees WHERE UPPER(emp_id) = ? OR LOWER(email) = ? LIMIT 1',
    [normalizedEmpId, normalizedEmail]
  );

  if (existing.length > 0) {
    throw new ConflictError('An employee with this Employee ID or Email already exists.');
  }

  const passwordHash = await bcrypt.hash(parsed.password, 12);
  const profileImagePath = req.file ? `/uploads/profiles/${req.file.filename}` : null;

  await withTransaction(async (conn) => {
    await conn.execute(
      `INSERT INTO employees
       (emp_id, name, email, phone, password_hash, department_id, designation, joining_date, profile_image, employment_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        normalizedEmpId,
        parsed.name,
        normalizedEmail,
        parsed.phone || null,
        passwordHash,
        parsed.departmentId || null,
        parsed.designation || null,
        parsed.joiningDate,
        profileImagePath,
        parsed.employmentStatus,
      ]
    );

    if (parsed.officeId) {
      await conn.execute(
        `INSERT INTO employee_office_assignments (emp_id, office_id)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE office_id = VALUES(office_id)`,
        [normalizedEmpId, parsed.officeId]
      );
    }
  });

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'EMPLOYEE_CREATED',
    targetId: normalizedEmpId,
    description: `Created employee ${normalizedEmpId} (${parsed.name}).`,
  });

  res.status(201).json({
    success: true,
    message: 'Employee created successfully.',
    data: { empId: normalizedEmpId, name: parsed.name, email: normalizedEmail },
  });
}

export async function updateEmployee(req: Request, res: Response): Promise<void> {
  const empId = String(req.params.empId || '').trim();
  const parsed = updateEmployeeSchema.parse(req.body);
  const normalizedEmail = parsed.email.toLowerCase();

  const existing = await query<RowDataPacket[]>(
    'SELECT id, emp_id, profile_image FROM employees WHERE emp_id = ? LIMIT 1',
    [empId]
  );
  if (!existing.length) {
    throw new NotFoundError(`Employee ${empId} not found.`);
  }

  const dupEmail = await query<RowDataPacket[]>(
    'SELECT emp_id FROM employees WHERE LOWER(email) = ? AND emp_id != ? LIMIT 1',
    [normalizedEmail, empId]
  );
  if (dupEmail.length > 0) {
    throw new ConflictError('Another employee already uses this email address.');
  }

  const profileImagePath = req.file
    ? `/uploads/profiles/${req.file.filename}`
    : existing[0].profile_image;

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE employees
       SET name = ?, email = ?, phone = ?, department_id = ?, designation = ?,
           joining_date = ?, profile_image = ?,
           employment_status = COALESCE(?, employment_status)
       WHERE emp_id = ?`,
      [
        parsed.name,
        normalizedEmail,
        parsed.phone || null,
        parsed.departmentId || null,
        parsed.designation || null,
        parsed.joiningDate,
        profileImagePath,
        parsed.employmentStatus ?? null,
        empId,
      ]
    );

    if (parsed.officeId) {
      await conn.execute(
        `INSERT INTO employee_office_assignments (emp_id, office_id)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE office_id = VALUES(office_id)`,
        [empId, parsed.officeId]
      );
    } else if (parsed.officeId === null) {
      await conn.execute('DELETE FROM employee_office_assignments WHERE emp_id = ?', [empId]);
    }
  });

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'EMPLOYEE_UPDATED',
    targetId: empId,
    description: `Updated employee ${empId} (${parsed.name}).`,
  });

  res.json({ success: true, message: 'Employee updated successfully.' });
}

export async function updateEmployeeStatus(req: Request, res: Response): Promise<void> {
  const empId = String(req.params.empId || '').trim();
  const { status } = z.object({ status: z.enum(['active', 'inactive']) }).parse(req.body);

  const result = await execute(
    'UPDATE employees SET employment_status = ? WHERE emp_id = ?',
    [status, empId]
  );

  if (result.affectedRows === 0) {
    throw new NotFoundError(`Employee ${empId} not found.`);
  }

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: status === 'active' ? 'EMPLOYEE_ACTIVATED' : 'EMPLOYEE_DEACTIVATED',
    targetId: empId,
    description: `Set employee ${empId} status to ${status}.`,
  });

  res.json({ success: true, message: `Employee status updated to ${status}.` });
}

export async function resetEmployeePassword(req: Request, res: Response): Promise<void> {
  const empId = String(req.params.empId || '').trim();
  const { newPassword } = z
    .object({ newPassword: z.string().min(8, 'Password must be at least 8 characters') })
    .parse(req.body);

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const result = await execute(
    'UPDATE employees SET password_hash = ? WHERE emp_id = ?',
    [passwordHash, empId]
  );

  if (result.affectedRows === 0) {
    throw new NotFoundError(`Employee ${empId} not found.`);
  }

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'EMPLOYEE_PASSWORD_RESET',
    targetId: empId,
    description: `Administrator reset password for employee ${empId}.`,
  });

  await createNotification({
    recipientId: empId,
    recipientRole: 'employee',
    title: 'Password Reset by Administrator',
    message: 'Your account password was reset by an administrator. Please change it after logging in.',
  });

  res.json({ success: true, message: 'Employee password reset successfully.' });
}
