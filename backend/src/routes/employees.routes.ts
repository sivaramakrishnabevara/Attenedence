import { Router } from 'express';
import {
  createEmployee,
  getEmployee,
  getNextEmployeeId,
  listEmployees,
  resetEmployeePassword,
  updateEmployee,
  updateEmployeeStatus,
} from '../controllers/employees.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';
import { profileUpload } from '../middleware/upload.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.use(requireAuth, requireAdmin);

router.get('/next-id', asyncHandler(getNextEmployeeId));
router.get('/', asyncHandler(listEmployees));
router.post('/', profileUpload.single('profilePhoto'), asyncHandler(createEmployee));
router.get('/:empId', asyncHandler(getEmployee));
router.put('/:empId', profileUpload.single('profilePhoto'), asyncHandler(updateEmployee));
router.patch('/:empId/status', asyncHandler(updateEmployeeStatus));
router.post('/:empId/reset-password', asyncHandler(resetEmployeePassword));

export default router;
