import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2/promise';
import { env } from '../config/env';
import { query } from '../config/database';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

export interface AuthUser {
  id: number;
  role: 'admin' | 'employee';
  subRole?: string;
  empId?: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const AUTH_COOKIE_NAME = 'attendance_token';
export const CSRF_COOKIE_NAME = 'attendance_csrf';

export function signAuthToken(payload: AuthUser, rememberMe = false): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: rememberMe ? '7d' : (env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn']),
  });
}

export function setAuthCookies(res: Response, token: string, csrfToken: string, rememberMe = false): void {
  const isProd = env.NODE_ENV === 'production';
  const maxAge = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000;

  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    maxAge,
    path: '/',
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    maxAge,
    path: '/',
  });
}

export function clearAuthCookies(res: Response): void {
  const isProd = env.NODE_ENV === 'production';
  res.clearCookie(AUTH_COOKIE_NAME, { httpOnly: true, secure: isProd, sameSite: isProd ? 'strict' : 'lax', path: '/' });
  res.clearCookie(CSRF_COOKIE_NAME, { httpOnly: false, secure: isProd, sameSite: isProd ? 'strict' : 'lax', path: '/' });
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      throw new UnauthorizedError('Authentication required. Please log in.');
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthUser;

    if (decoded.role === 'admin') {
      const rows = await query<RowDataPacket[]>(
        'SELECT id, name, email, role, status FROM admins WHERE id = ? LIMIT 1',
        [decoded.id]
      );
      if (!rows.length || rows[0].status !== 'active') {
        throw new UnauthorizedError('Admin account is inactive or no longer exists.');
      }
      req.user = {
        id: rows[0].id,
        role: 'admin',
        subRole: rows[0].role,
        email: rows[0].email,
        name: rows[0].name,
      };
    } else if (decoded.role === 'employee') {
      const rows = await query<RowDataPacket[]>(
        'SELECT id, emp_id, name, email, employment_status FROM employees WHERE id = ? LIMIT 1',
        [decoded.id]
      );
      if (!rows.length || rows[0].employment_status !== 'active') {
        throw new UnauthorizedError('Employee account is inactive or no longer exists.');
      }
      req.user = {
        id: rows[0].id,
        role: 'employee',
        empId: rows[0].emp_id,
        email: rows[0].email,
        name: rows[0].name,
      };
    } else {
      throw new UnauthorizedError('Invalid user role.');
    }

    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid or expired session. Please log in again.'));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    next(new ForbiddenError('Administrator access is required.'));
    return;
  }
  next();
}

export function requireEmployee(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'employee' || !req.user.empId) {
    next(new ForbiddenError('Employee access is required.'));
    return;
  }
  next();
}

/**
 * CSRF protection for cookie-authenticated state-changing requests.
 * Checks X-CSRF-Token header against the double-submit cookie when cookie auth is used.
 */
export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    next();
    return;
  }

  // Allow Bearer-only API clients (no auth cookie) or public login/forgot-password routes
  const hasAuthCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME]);
  if (!hasAuthCookie) {
    next();
    return;
  }

  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers['x-csrf-token'];

  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    next(new ForbiddenError('Invalid CSRF token. Please refresh the page and try again.', 'CSRF_INVALID'));
    return;
  }

  next();
}
