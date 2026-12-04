import { Router } from 'express';
import {
  getAdminDashboard,
  getDashboardCharts,
  getEmployeeDashboard,
} from '../controllers/dashboard.controller';
import { requireAdmin, requireAuth, requireEmployee } from '../middleware/auth.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.get('/admin', requireAuth, requireAdmin, asyncHandler(getAdminDashboard));
router.get('/charts', requireAuth, requireAdmin, asyncHandler(getDashboardCharts));
router.get('/employee', requireAuth, requireEmployee, asyncHandler(getEmployeeDashboard));

export default router;
