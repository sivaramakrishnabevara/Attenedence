import { Router } from 'express';
import {
  applyLeave,
  approveLeave,
  cancelLeave,
  listAllLeaves,
  listMyLeaves,
  rejectLeave,
} from '../controllers/leaves.controller';
import { requireAdmin, requireAuth, requireEmployee } from '../middleware/auth.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.get('/', requireAuth, requireAdmin, asyncHandler(listAllLeaves));
router.get('/my', requireAuth, requireEmployee, asyncHandler(listMyLeaves));
router.post('/', requireAuth, requireEmployee, asyncHandler(applyLeave));
router.patch('/:id/approve', requireAuth, requireAdmin, asyncHandler(approveLeave));
router.patch('/:id/reject', requireAuth, requireAdmin, asyncHandler(rejectLeave));
router.patch('/:id/cancel', requireAuth, requireEmployee, asyncHandler(cancelLeave));

export default router;
