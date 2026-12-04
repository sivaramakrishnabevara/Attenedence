import { Router } from 'express';
import {
  getAuditLogs,
  getPublicBranding,
  getSettings,
  getSystemHealth,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateSettings,
} from '../controllers/system.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.get('/public/branding', asyncHandler(getPublicBranding));
router.get('/health', asyncHandler(getSystemHealth));

router.get('/notifications', requireAuth, asyncHandler(listNotifications));
router.patch('/notifications/read-all', requireAuth, asyncHandler(markAllNotificationsRead));
router.patch('/notifications/:id/read', requireAuth, asyncHandler(markNotificationRead));

router.get('/settings', requireAuth, asyncHandler(getSettings));
router.put('/settings', requireAuth, requireAdmin, asyncHandler(updateSettings));
router.get('/audit-logs', requireAuth, requireAdmin, asyncHandler(getAuditLogs));

export default router;
