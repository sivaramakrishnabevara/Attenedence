import { Request, Response } from 'express';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../config/database';
import { createNotification, logAudit } from '../services/audit.service';
import { AppError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/errors';

const applyLeaveSchema = z.object({
  leaveType: z.enum(['casual', 'sick', 'personal', 'other']),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(5, 'Please provide a reason (min 5 characters)').max(1000),
});

const reviewLeaveSchema = z.object({
  remarks: z.string().trim().max(500).optional().nullable(),
});

export async function listAllLeaves(req: Request, res: Response): Promise<void> {
  const status = req.query.status ? String(req.query.status) : null;
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status) {
    conditions.push('lr.status = ?');
    params.push(status);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await query<RowDataPacket[]>(
    `SELECT lr.*, e.name AS employee_name, d.department_name, a.name AS reviewed_by_name
     FROM leave_requests lr
     JOIN employees e ON e.emp_id = lr.emp_id
     LEFT JOIN departments d ON d.id = e.department_id
     LEFT JOIN admins a ON a.id = lr.reviewed_by
     ${whereClause}
     ORDER BY lr.created_at DESC`,
    params
  );
  res.json({ success: true, data: rows });
}

export async function listMyLeaves(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError();
  }
  const rows = await query<RowDataPacket[]>(
    `SELECT lr.*, a.name AS reviewed_by_name
     FROM leave_requests lr
     LEFT JOIN admins a ON a.id = lr.reviewed_by
     WHERE lr.emp_id = ?
     ORDER BY lr.created_at DESC`,
    [req.user.empId]
  );
  res.json({ success: true, data: rows });
}

export async function applyLeave(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError();
  }
  const empId = req.user.empId;
  const { leaveType, fromDate, toDate, reason } = applyLeaveSchema.parse(req.body);

  if (fromDate > toDate) {
    throw new AppError('From Date cannot be after To Date.', 400, 'INVALID_DATE_RANGE');
  }

  // Prevent overlapping approved leave requests
  const overlaps = await query<RowDataPacket[]>(
    `SELECT id FROM leave_requests
     WHERE emp_id = ? AND status = 'approved' AND from_date <= ? AND to_date >= ?
     LIMIT 1`,
    [empId, toDate, fromDate]
  );

  if (overlaps.length > 0) {
    throw new ConflictError('You already have an approved leave overlapping these dates.');
  }

  const result = await execute(
    `INSERT INTO leave_requests (emp_id, leave_type, from_date, to_date, reason, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`,
    [empId, leaveType, fromDate, toDate, reason]
  );

  await logAudit({
    actorId: empId,
    actorRole: 'employee',
    action: 'LEAVE_APPLIED',
    targetId: String(result.insertId),
    description: `Employee ${empId} applied for ${leaveType} leave from ${fromDate} to ${toDate}.`,
  });

  res.status(201).json({
    success: true,
    message: 'Leave request submitted successfully.',
    data: { id: result.insertId },
  });
}

export async function approveLeave(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'admin') throw new ForbiddenError();
  const id = Number(req.params.id);
  const { remarks } = reviewLeaveSchema.parse(req.body || {});

  const rows = await query<RowDataPacket[]>('SELECT * FROM leave_requests WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw new NotFoundError('Leave request not found.');
  const lv = rows[0];

  if (lv.status !== 'pending') {
    throw new AppError('Only pending leave requests can be approved.', 400);
  }

  // Double-check overlap against other approved leaves
  const overlaps = await query<RowDataPacket[]>(
    `SELECT id FROM leave_requests
     WHERE emp_id = ? AND id != ? AND status = 'approved' AND from_date <= ? AND to_date >= ?
     LIMIT 1`,
    [lv.emp_id, id, lv.to_date, lv.from_date]
  );
  if (overlaps.length > 0) {
    throw new ConflictError('Overlaps with an existing approved leave request.');
  }

  await execute(
    `UPDATE leave_requests
     SET status = 'approved', admin_remarks = ?, reviewed_by = ?, reviewed_at = NOW(3)
     WHERE id = ?`,
    [remarks || null, req.user.id, id]
  );

  await logAudit({
    actorId: String(req.user.id),
    actorRole: 'admin',
    action: 'LEAVE_APPROVED',
    targetId: lv.emp_id,
    description: `Approved leave #${id} for ${lv.emp_id} (${lv.from_date} to ${lv.to_date}).`,
  });

  await createNotification({
    recipientId: lv.emp_id,
    recipientRole: 'employee',
    title: 'Leave Approved',
    message: `Your ${lv.leave_type} leave from ${lv.from_date} to ${lv.to_date} has been approved.`,
  });

  res.json({ success: true, message: 'Leave request approved.' });
}

export async function rejectLeave(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'admin') throw new ForbiddenError();
  const id = Number(req.params.id);
  const { remarks } = reviewLeaveSchema.parse(req.body || {});

  const rows = await query<RowDataPacket[]>('SELECT * FROM leave_requests WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw new NotFoundError('Leave request not found.');
  const lv = rows[0];

  if (lv.status !== 'pending') {
    throw new AppError('Only pending leave requests can be rejected.', 400);
  }

  await execute(
    `UPDATE leave_requests
     SET status = 'rejected', admin_remarks = ?, reviewed_by = ?, reviewed_at = NOW(3)
     WHERE id = ?`,
    [remarks || null, req.user.id, id]
  );

  await logAudit({
    actorId: String(req.user.id),
    actorRole: 'admin',
    action: 'LEAVE_REJECTED',
    targetId: lv.emp_id,
    description: `Rejected leave #${id} for ${lv.emp_id} (${lv.from_date} to ${lv.to_date}).`,
  });

  await createNotification({
    recipientId: lv.emp_id,
    recipientRole: 'employee',
    title: 'Leave Rejected',
    message: `Your ${lv.leave_type} leave from ${lv.from_date} to ${lv.to_date} was rejected.${remarks ? ` Remarks: ${remarks}` : ''}`,
  });

  res.json({ success: true, message: 'Leave request rejected.' });
}

export async function cancelLeave(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    throw new UnauthorizedError();
  }
  const id = Number(req.params.id);
  const rows = await query<RowDataPacket[]>(
    'SELECT * FROM leave_requests WHERE id = ? AND emp_id = ? LIMIT 1',
    [id, req.user.empId]
  );
  if (!rows.length) throw new NotFoundError('Leave request not found.');
  if (rows[0].status !== 'pending') {
    throw new AppError('Only pending leave requests can be cancelled.', 400);
  }

  await execute("UPDATE leave_requests SET status = 'cancelled' WHERE id = ?", [id]);
  res.json({ success: true, message: 'Leave request cancelled.' });
}
