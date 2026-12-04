import { Request, Response } from 'express';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../config/database';
import { logAudit } from '../services/audit.service';
import { ConflictError, NotFoundError } from '../utils/errors';

const holidaySchema = z.object({
  holidayName: z.string().trim().min(2, 'Holiday name is required').max(150),
  holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  description: z.string().trim().max(500).optional().nullable(),
});

export async function listHolidays(req: Request, res: Response): Promise<void> {
  const year = req.query.year ? String(req.query.year) : null;
  const rows = year
    ? await query<RowDataPacket[]>(
        'SELECT * FROM holidays WHERE YEAR(holiday_date) = ? ORDER BY holiday_date ASC',
        [Number(year)]
      )
    : await query<RowDataPacket[]>('SELECT * FROM holidays ORDER BY holiday_date ASC');

  res.json({ success: true, data: rows });
}

export async function createHoliday(req: Request, res: Response): Promise<void> {
  const { holidayName, holidayDate, description } = holidaySchema.parse(req.body);

  const existing = await query<RowDataPacket[]>(
    'SELECT id FROM holidays WHERE holiday_date = ? LIMIT 1',
    [holidayDate]
  );
  if (existing.length > 0) {
    throw new ConflictError('A holiday already exists on this date.');
  }

  const result = await execute(
    'INSERT INTO holidays (holiday_name, holiday_date, description) VALUES (?, ?, ?)',
    [holidayName, holidayDate, description || null]
  );

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'HOLIDAY_CREATED',
    targetId: String(result.insertId),
    description: `Added holiday "${holidayName}" on ${holidayDate}.`,
  });

  res.status(201).json({
    success: true,
    message: 'Holiday added successfully.',
    data: { id: result.insertId, holidayName, holidayDate, description },
  });
}

export async function updateHoliday(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const { holidayName, holidayDate, description } = holidaySchema.parse(req.body);

  const dup = await query<RowDataPacket[]>(
    'SELECT id FROM holidays WHERE holiday_date = ? AND id != ? LIMIT 1',
    [holidayDate, id]
  );
  if (dup.length > 0) {
    throw new ConflictError('Another holiday already exists on this date.');
  }

  const result = await execute(
    'UPDATE holidays SET holiday_name = ?, holiday_date = ?, description = ? WHERE id = ?',
    [holidayName, holidayDate, description || null, id]
  );

  if (result.affectedRows === 0) {
    throw new NotFoundError('Holiday not found.');
  }

  res.json({ success: true, message: 'Holiday updated successfully.' });
}

export async function deleteHoliday(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const result = await execute('DELETE FROM holidays WHERE id = ?', [id]);
  if (result.affectedRows === 0) {
    throw new NotFoundError('Holiday not found.');
  }

  await logAudit({
    actorId: String(req.user?.id || 'system'),
    actorRole: 'admin',
    action: 'HOLIDAY_DELETED',
    targetId: String(id),
    description: `Deleted holiday #${id}.`,
  });

  res.json({ success: true, message: 'Holiday removed successfully.' });
}
