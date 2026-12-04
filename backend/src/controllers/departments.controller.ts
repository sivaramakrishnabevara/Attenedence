import { Request, Response } from 'express';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../config/database';
import { logAudit } from '../services/audit.service';
import { getISTDateString } from '../utils/timezone';
import { ConflictError, NotFoundError } from '../utils/errors';

const deptSchema = z.object({
  departmentName: z.string().trim().min(2, 'Department name is required').max(120),
  description: z.string().trim().max(500).optional().nullable(),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

export async function listDepartments(_req: Request, res: Response): Promise<void> {
  const todayIST = getISTDateString();

  const rows = await query<RowDataPacket[]>(
    `SELECT d.*,
            COUNT(DISTINCT e.id) AS total_employees,
            COUNT(DISTINCT CASE WHEN e.employment_status = 'active' THEN e.id END) AS active_employees,
            COUNT(DISTINCT CASE WHEN a.attendance_date = ? AND a.attendance_status IN ('present', 'late') THEN a.emp_id END) AS present_today
     FROM departments d
     LEFT JOIN employees e ON e.department_id = d.id
     LEFT JOIN attendance a ON a.emp_id = e.emp_id
     GROUP BY d.id
     ORDER BY d.department_name ASC`,
    [todayIST]
  );

  const data = rows.map((r) => ({
    id: r.id,
    departmentName: r.department_name,
    description: r.description,
    status: r.status,
    totalEmployees: Number(r.total_employees || 0),
    activeEmployees: Number(r.active_employees || 0),
    presentToday: Number(r.present_today || 0),
    attendancePercentage:
      Number(r.active_employees) > 0
        ? Math.round((Number(r.present_today) / Number(r.active_employees)) * 1000) / 10
        : 0,
    createdAt: r.created_at,
  }));

  res.json({ success: true, data });
}

export async function createDepartment(req: Request, res: Response): Promise<void> {
  const { departmentName, description, status } = deptSchema.parse(req.body);

  const existing = await query<RowDataPacket[]>(
    'SELECT id FROM departments WHERE LOWER(department_name) = ? LIMIT 1',
    [departmentName.toLowerCase()]
  );
  if (existing.length > 0) {
    throw new ConflictError('A department with this name already exists.');
  }

  const result = await execute(
    'INSERT INTO departments (department_name, description, status) VALUES (?, ?, ?)',
    [departmentName, description || null, status]
  );

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'DEPARTMENT_CREATED',
    targetId: String(result.insertId),
    description: `Created department "${departmentName}".`,
  });

  res.status(201).json({
    success: true,
    message: 'Department created successfully.',
    data: { id: result.insertId, departmentName, description, status },
  });
}

export async function updateDepartment(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const { departmentName, description, status } = deptSchema.parse(req.body);

  const dup = await query<RowDataPacket[]>(
    'SELECT id FROM departments WHERE LOWER(department_name) = ? AND id != ? LIMIT 1',
    [departmentName.toLowerCase(), id]
  );
  if (dup.length > 0) {
    throw new ConflictError('Another department already uses this name.');
  }

  const result = await execute(
    'UPDATE departments SET department_name = ?, description = ?, status = ? WHERE id = ?',
    [departmentName, description || null, status, id]
  );

  if (result.affectedRows === 0) {
    throw new NotFoundError('Department not found.');
  }

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'DEPARTMENT_UPDATED',
    targetId: String(id),
    description: `Updated department "${departmentName}".`,
  });

  res.json({ success: true, message: 'Department updated successfully.' });
}

export async function updateDepartmentStatus(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const { status } = z.object({ status: z.enum(['active', 'inactive']) }).parse(req.body);

  const result = await execute('UPDATE departments SET status = ? WHERE id = ?', [status, id]);
  if (result.affectedRows === 0) {
    throw new NotFoundError('Department not found.');
  }

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'DEPARTMENT_STATUS_UPDATED',
    targetId: String(id),
    description: `Set department ${id} status to ${status}.`,
  });

  res.json({ success: true, message: `Department ${status === 'active' ? 'activated' : 'deactivated'}.` });
}
