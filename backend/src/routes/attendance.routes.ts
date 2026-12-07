import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  checkGeofenceStatus,
  checkIn,
  checkOut,
  correctAttendance,
  getAttendanceHistory,
  getLiveAttendance,
  getMonthlySummary,
  getMyHistory,
  getTodayAttendance,
} from '../controllers/attendance.controller';
import { requireAdmin, requireAuth, requireEmployee } from '../middleware/auth.middleware';

const router = Router();

const attendanceLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'TOO_MANY_REQUESTS',
    message: 'Too many attendance requests. Please wait a moment and try again.',
  },
});

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.post('/check-in', requireAuth, requireEmployee, attendanceLimiter, asyncHandler(checkIn));
router.post('/check-out', requireAuth, requireEmployee, attendanceLimiter, asyncHandler(checkOut));
router.get('/today', requireAuth, requireEmployee, asyncHandler(getTodayAttendance));
router.get('/geofence-status', requireAuth, requireEmployee, asyncHandler(checkGeofenceStatus));
router.get('/my-history', requireAuth, requireEmployee, asyncHandler(getMyHistory));
router.get('/monthly-summary', requireAuth, requireEmployee, asyncHandler(getMonthlySummary));

router.get('/history', requireAuth, requireAdmin, asyncHandler(getAttendanceHistory));
router.get('/live', requireAuth, requireAdmin, asyncHandler(getLiveAttendance));
router.patch('/:id/correction', requireAuth, requireAdmin, asyncHandler(correctAttendance));

export default router;
