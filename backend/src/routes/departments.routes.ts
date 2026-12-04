import { Router } from 'express';
import {
  createDepartment,
  listDepartments,
  updateDepartment,
  updateDepartmentStatus,
} from '../controllers/departments.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.use(requireAuth, requireAdmin);

router.get('/', asyncHandler(listDepartments));
router.post('/', asyncHandler(createDepartment));
router.put('/:id', asyncHandler(updateDepartment));
router.patch('/:id/status', asyncHandler(updateDepartmentStatus));

export default router;
