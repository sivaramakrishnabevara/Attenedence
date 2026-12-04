import { Router } from 'express';
import {
  deleteBiometrics,
  getBiometricsHealth,
  getBiometricStatus,
  registerBiometrics,
  verifyBiometrics,
} from '../controllers/biometrics.controller';
import { requireAdmin, requireAuth, requireEmployee } from '../middleware/auth.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.get('/health', requireAuth, asyncHandler(getBiometricsHealth));
router.get('/status/:empId', requireAuth, asyncHandler(getBiometricStatus));
router.post('/register', requireAuth, requireAdmin, asyncHandler(registerBiometrics));
router.post('/verify', requireAuth, requireEmployee, asyncHandler(verifyBiometrics));
router.delete('/:empId', requireAuth, requireAdmin, asyncHandler(deleteBiometrics));

export default router;
