import { Router } from 'express';
import {
  exportCsv,
  exportExcel,
  exportPdf,
  getDailyReport,
  getEmployeeReport,
  getMonthlyReport,
  getWeeklyReport,
  getYearlyReport,
} from '../controllers/reports.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

const router = Router();

const asyncHandler =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);

router.use(requireAuth, requireAdmin);

router.get('/daily', asyncHandler(getDailyReport));
router.get('/weekly', asyncHandler(getWeeklyReport));
router.get('/monthly', asyncHandler(getMonthlyReport));
router.get('/yearly', asyncHandler(getYearlyReport));
router.get('/employee/:empId', asyncHandler(getEmployeeReport));
router.get('/export/excel', asyncHandler(exportExcel));
router.get('/export/csv', asyncHandler(exportCsv));
router.get('/export/pdf', asyncHandler(exportPdf));

export default router;
