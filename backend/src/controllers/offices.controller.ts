import { Request, Response } from 'express';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../config/database';
import { logAudit } from '../services/audit.service';
import { NotFoundError } from '../utils/errors';

const officeSchema = z.object({
  officeName: z.string().trim().min(2, 'Office name is required').max(150),
  address: z.string().trim().min(3, 'Address is required').max(500),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  allowedRadiusMeters: z.coerce.number().int().min(10).max(5000).default(50),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

const assignSchema = z.object({
  empId: z.string().trim().min(1),
  officeId: z.coerce.number().int().positive(),
});

export async function listOffices(_req: Request, res: Response): Promise<void> {
  const rows = await query<RowDataPacket[]>(
    `SELECT o.*, COUNT(eoa.emp_id) AS assigned_employees
     FROM office_locations o
     LEFT JOIN employee_office_assignments eoa ON eoa.office_id = o.id
     GROUP BY o.id
     ORDER BY o.office_name ASC`
  );
  res.json({ success: true, data: rows });
}

export async function createOffice(req: Request, res: Response): Promise<void> {
  const parsed = officeSchema.parse(req.body);
  const result = await execute(
    `INSERT INTO office_locations (office_name, address, latitude, longitude, allowed_radius_meters, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      parsed.officeName,
      parsed.address,
      parsed.latitude,
      parsed.longitude,
      parsed.allowedRadiusMeters,
      parsed.status,
    ]
  );

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'OFFICE_CREATED',
    targetId: String(result.insertId),
    description: `Created office location "${parsed.officeName}" (radius ${parsed.allowedRadiusMeters}m).`,
  });

  res.status(201).json({
    success: true,
    message: 'Office location created successfully.',
    data: { id: result.insertId, ...parsed },
  });
}

export async function updateOffice(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const parsed = officeSchema.parse(req.body);

  const result = await execute(
    `UPDATE office_locations
     SET office_name = ?, address = ?, latitude = ?, longitude = ?, allowed_radius_meters = ?, status = ?
     WHERE id = ?`,
    [
      parsed.officeName,
      parsed.address,
      parsed.latitude,
      parsed.longitude,
      parsed.allowedRadiusMeters,
      parsed.status,
      id,
    ]
  );

  if (result.affectedRows === 0) {
    throw new NotFoundError('Office location not found.');
  }

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'OFFICE_UPDATED',
    targetId: String(id),
    description: `Updated office location "${parsed.officeName}".`,
  });

  res.json({ success: true, message: 'Office location updated successfully.' });
}

export async function updateOfficeStatus(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const { status } = z.object({ status: z.enum(['active', 'inactive']) }).parse(req.body);

  const result = await execute('UPDATE office_locations SET status = ? WHERE id = ?', [status, id]);
  if (result.affectedRows === 0) {
    throw new NotFoundError('Office location not found.');
  }

  res.json({ success: true, message: `Office status updated to ${status}.` });
}

export async function assignEmployeeToOffice(req: Request, res: Response): Promise<void> {
  const { empId, officeId } = assignSchema.parse(req.body);

  const [empRows, officeRows] = await Promise.all([
    query<RowDataPacket[]>('SELECT emp_id FROM employees WHERE emp_id = ? LIMIT 1', [empId]),
    query<RowDataPacket[]>('SELECT id, office_name FROM office_locations WHERE id = ? LIMIT 1', [officeId]),
  ]);

  if (!empRows.length) throw new NotFoundError('Employee not found.');
  if (!officeRows.length) throw new NotFoundError('Office location not found.');

  await execute(
    `INSERT INTO employee_office_assignments (emp_id, office_id)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE office_id = VALUES(office_id)`,
    [empId, officeId]
  );

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'EMPLOYEE_OFFICE_ASSIGNED',
    targetId: empId,
    description: `Assigned employee ${empId} to office "${officeRows[0].office_name}".`,
  });

  res.json({ success: true, message: 'Employee assigned to office successfully.' });
}
