import { Router } from 'express';
import {
  assignEmployeeToOffice,
  createOffice,
  listOffices,
  updateOffice,
  updateOfficeStatus,
} from '../controllers/offices.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.use(requireAuth, requireAdmin);

router.get('/', asyncHandler(listOffices));
router.post('/', asyncHandler(createOffice));
router.put('/:id', asyncHandler(updateOffice));
router.patch('/:id/status', asyncHandler(updateOfficeStatus));
router.post('/assign-employee', asyncHandler(assignEmployeeToOffice));

export default router;
