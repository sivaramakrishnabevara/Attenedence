import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../config/database';
import {
  clearAuthCookies,
  setAuthCookies,
  signAuthToken,
} from '../middleware/auth.middleware';
import { createNotification, logAudit } from '../services/audit.service';
import { AppError, NotFoundError, UnauthorizedError } from '../utils/errors';

const adminLoginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

const employeeLoginSchema = z.object({
  empId: z.string().trim().min(1, 'Employee ID is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or Employee ID is required'),
  role: z.enum(['admin', 'employee']),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

export async function adminLogin(req: Request, res: Response): Promise<void> {
  const { email, password, rememberMe } = adminLoginSchema.parse(req.body);
  const normalizedEmail = email.trim().toLowerCase();

  const rows = await query<RowDataPacket[]>(
    'SELECT id, name, email, password_hash, role, status, profile_image FROM admins WHERE email = ? LIMIT 1',
    [normalizedEmail]
  );

  if (!rows.length) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  const admin = rows[0];
  if (admin.status !== 'active') {
    throw new UnauthorizedError('Your administrator account is inactive.');
  }

  const valid = await bcrypt.compare(password, admin.password_hash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  const userPayload = {
    id: admin.id,
    role: 'admin' as const,
    subRole: admin.role,
    email: admin.email,
    name: admin.name,
  };

  const token = signAuthToken(userPayload, rememberMe);
  const csrfToken = crypto.randomBytes(24).toString('hex');
  setAuthCookies(res, token, csrfToken, rememberMe);

  await logAudit({
    actorId: String(admin.id),
    actorRole: 'admin',
    action: 'ADMIN_LOGIN',
    description: `Administrator ${admin.email} logged in.`,
  });

  res.json({
    success: true,
    user: {
      id: admin.id,
      role: 'admin',
      subRole: admin.role,
      name: admin.name,
      email: admin.email,
      profileImage: admin.profile_image,
    },
  });
}

export async function employeeLogin(req: Request, res: Response): Promise<void> {
  const { empId, password, rememberMe } = employeeLoginSchema.parse(req.body);
  const normalizedEmpId = empId.trim().toUpperCase();

  const rows = await query<RowDataPacket[]>(
    `SELECT e.id, e.emp_id, e.name, e.email, e.phone, e.password_hash, e.designation,
            e.joining_date, e.profile_image, e.employment_status, d.department_name
     FROM employees e
     LEFT JOIN departments d ON d.id = e.department_id
     WHERE UPPER(e.emp_id) = ? LIMIT 1`,
    [normalizedEmpId]
  );

  if (!rows.length) {
    throw new UnauthorizedError('Invalid Employee ID or password.');
  }

  const emp = rows[0];
  if (emp.employment_status !== 'active') {
    throw new UnauthorizedError('Your employee account is inactive. Please contact an administrator.');
  }

  const valid = await bcrypt.compare(password, emp.password_hash);
  if (!valid) {
    throw new UnauthorizedError('Invalid Employee ID or password.');
  }

  const userPayload = {
    id: emp.id,
    role: 'employee' as const,
    empId: emp.emp_id,
    email: emp.email,
    name: emp.name,
  };

  const token = signAuthToken(userPayload, rememberMe);
  const csrfToken = crypto.randomBytes(24).toString('hex');
  setAuthCookies(res, token, csrfToken, rememberMe);

  await logAudit({
    actorId: emp.emp_id,
    actorRole: 'employee',
    action: 'EMPLOYEE_LOGIN',
    description: `Employee ${emp.emp_id} (${emp.name}) logged in.`,
  });

  res.json({
    success: true,
    user: {
      id: emp.id,
      role: 'employee',
      empId: emp.emp_id,
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      designation: emp.designation,
      department: emp.department_name,
      joiningDate: emp.joining_date,
      profileImage: emp.profile_image,
    },
  });
}

export async function logout(req: Request, res: Response): Promise<void> {
  if (req.user) {
    await logAudit({
      actorId: req.user.empId || String(req.user.id),
      actorRole: req.user.role,
      action: 'LOGOUT',
      description: `${req.user.role} ${req.user.email} logged out.`,
    });
  }
  clearAuthCookies(res);
  res.json({ success: true, message: 'Logged out successfully.' });
}

export async function getMe(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Not authenticated');
  }

  if (req.user.role === 'admin') {
    const rows = await query<RowDataPacket[]>(
      'SELECT id, name, email, role, status, profile_image FROM admins WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    if (!rows.length) throw new NotFoundError('Admin not found');
    const a = rows[0];
    res.json({
      success: true,
      user: {
        id: a.id,
        role: 'admin',
        subRole: a.role,
        name: a.name,
        email: a.email,
        profileImage: a.profile_image,
      },
    });
    return;
  }

  const rows = await query<RowDataPacket[]>(
    `SELECT e.id, e.emp_id, e.name, e.email, e.phone, e.designation, e.joining_date,
            e.profile_image, e.employment_status, d.department_name,
            o.office_name, o.allowed_radius_meters
     FROM employees e
     LEFT JOIN departments d ON d.id = e.department_id
     LEFT JOIN employee_office_assignments eoa ON eoa.emp_id = e.emp_id
     LEFT JOIN office_locations o ON o.id = eoa.office_id AND o.status = 'active'
     WHERE e.id = ? LIMIT 1`,
    [req.user.id]
  );

  if (!rows.length) throw new NotFoundError('Employee not found');
  const e = rows[0];
  res.json({
    success: true,
    user: {
      id: e.id,
      role: 'employee',
      empId: e.emp_id,
      name: e.name,
      email: e.email,
      phone: e.phone,
      designation: e.designation,
      department: e.department_name,
      joiningDate: e.joining_date,
      profileImage: e.profile_image,
      assignedOffice: e.office_name || null,
      officeRadiusMeters: e.allowed_radius_meters || null,
    },
  });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

  const table = req.user.role === 'admin' ? 'admins' : 'employees';
  const rows = await query<RowDataPacket[]>(
    `SELECT id, password_hash FROM ${table} WHERE id = ? LIMIT 1`,
    [req.user.id]
  );

  if (!rows.length) throw new NotFoundError('User not found');

  const isMatch = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!isMatch) {
    throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
  }

  const newHash = await bcrypt.hash(newPassword, 12);
  await execute(`UPDATE ${table} SET password_hash = ? WHERE id = ?`, [newHash, req.user.id]);

  await logAudit({
    actorId: req.user.empId || String(req.user.id),
    actorRole: req.user.role,
    action: 'CHANGE_PASSWORD',
    description: 'User changed their account password.',
  });

  res.json({ success: true, message: 'Password updated successfully.' });
}

/**
 * Since SMTP/email delivery is not configured in this deployment,
 * employee forgot-password notifies administrators for an assisted reset,
 * and admin forgot-password explains CLI/super-admin recovery.
 */
export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const { identifier, role } = forgotPasswordSchema.parse(req.body);

  if (role === 'employee') {
    const rows = await query<RowDataPacket[]>(
      'SELECT emp_id, name FROM employees WHERE UPPER(emp_id) = ? OR LOWER(email) = ? LIMIT 1',
      [identifier.toUpperCase(), identifier.toLowerCase()]
    );

    if (rows.length > 0) {
      const emp = rows[0];
      const admins = await query<RowDataPacket[]>(
        "SELECT id FROM admins WHERE status = 'active'"
      );
      for (const admin of admins) {
        await createNotification({
          recipientId: String(admin.id),
          recipientRole: 'admin',
          title: 'Password Reset Requested',
          message: `Employee ${emp.emp_id} (${emp.name}) requested a password reset.`,
        });
      }
      await logAudit({
        actorId: emp.emp_id,
        actorRole: 'employee',
        action: 'PASSWORD_RESET_REQUESTED',
        description: `Employee ${emp.emp_id} submitted an admin-assisted password reset request.`,
      });
    }

    res.json({
      success: true,
      assisted: true,
      message:
        'Email delivery is not configured. If the Employee ID exists, an administrator has been notified to reset your password.',
    });
    return;
  }

  res.json({
    success: true,
    assisted: true,
    message:
      'Email delivery is not configured. Please contact a Super Administrator or run the backend admin initialization/recovery script on the server.',
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const { token, newPassword } = resetPasswordSchema.parse(req.body);
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const rows = await query<RowDataPacket[]>(
    `SELECT id, user_id, user_role, expires_at, used_at
     FROM password_reset_tokens
     WHERE token_hash = ? LIMIT 1`,
    [tokenHash]
  );

  if (!rows.length || rows[0].used_at || new Date(rows[0].expires_at) < new Date()) {
    throw new AppError('Reset token is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
  }

  const record = rows[0];
  const newHash = await bcrypt.hash(newPassword, 12);

  if (record.user_role === 'admin') {
    await execute('UPDATE admins SET password_hash = ? WHERE id = ?', [newHash, Number(record.user_id)]);
  } else {
    await execute('UPDATE employees SET password_hash = ? WHERE emp_id = ?', [newHash, record.user_id]);
  }

  await execute('UPDATE password_reset_tokens SET used_at = NOW(3) WHERE id = ?', [record.id]);

  res.json({ success: true, message: 'Password has been reset successfully.' });
}
