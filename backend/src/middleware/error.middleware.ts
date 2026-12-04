import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: err.issues[0]?.message || 'Invalid request payload',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  // MySQL duplicate entry
  const mysqlErr = err as { code?: string; errno?: number; message?: string };
  if (mysqlErr?.code === 'ER_DUP_ENTRY' || mysqlErr?.errno === 1062) {
    res.status(409).json({
      success: false,
      code: 'DUPLICATE_ENTRY',
      message: 'A record with the same unique identifier already exists.',
    });
    return;
  }

  if (mysqlErr?.code === 'ECONNREFUSED' || mysqlErr?.code === 'PROTOCOL_CONNECTION_LOST') {
    res.status(503).json({
      success: false,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable.',
    });
    return;
  }

  // Multer file upload errors
  if (mysqlErr?.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({
      success: false,
      code: 'FILE_TOO_LARGE',
      message: 'Uploaded file exceeds the maximum allowed size.',
    });
    return;
  }

  console.error('[Unhandled Error]', err instanceof Error ? err.message : 'Unknown error');

  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred. Please try again later.',
  });
}
