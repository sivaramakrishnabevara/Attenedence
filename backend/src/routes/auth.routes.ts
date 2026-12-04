import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  adminLogin,
  changePassword,
  employeeLogin,
  forgotPassword,
  getMe,
  logout,
  resetPassword,
} from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'TOO_MANY_REQUESTS',
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
});

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.post('/admin/login', loginLimiter, asyncHandler(adminLogin));
router.post('/employee/login', loginLimiter, asyncHandler(employeeLogin));
router.post('/logout', asyncHandler(logout));
router.get('/me', requireAuth, asyncHandler(getMe));
router.post('/change-password', requireAuth, asyncHandler(changePassword));
router.post('/forgot-password', loginLimiter, asyncHandler(forgotPassword));
router.post('/reset-password', loginLimiter, asyncHandler(resetPassword));

export default router;
