import { Router } from 'express';
import {
  createHoliday,
  deleteHoliday,
  listHolidays,
  updateHoliday,
} from '../controllers/holidays.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.get('/', requireAuth, asyncHandler(listHolidays));
router.post('/', requireAuth, requireAdmin, asyncHandler(createHoliday));
router.put('/:id', requireAuth, requireAdmin, asyncHandler(updateHoliday));
router.delete('/:id', requireAuth, requireAdmin, asyncHandler(deleteHoliday));

export default router;
