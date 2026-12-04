import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import { env } from './config/env';
import { verifyCsrf } from './middleware/auth.middleware';
import { errorHandler } from './middleware/error.middleware';

import authRoutes from './routes/auth.routes';
import employeesRoutes from './routes/employees.routes';
import biometricsRoutes from './routes/biometrics.routes';
import attendanceRoutes from './routes/attendance.routes';
import dashboardRoutes from './routes/dashboard.routes';
import departmentsRoutes from './routes/departments.routes';
import officesRoutes from './routes/offices.routes';
import leavesRoutes from './routes/leaves.routes';
import holidaysRoutes from './routes/holidays.routes';
import reportsRoutes from './routes/reports.routes';
import systemRoutes from './routes/system.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // Serve uploaded profile photos safely
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // CSRF double-submit verification for cookie-authenticated requests
  app.use('/api', verifyCsrf);

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/employees', employeesRoutes);
  app.use('/api/biometrics', biometricsRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/departments', departmentsRoutes);
  app.use('/api/offices', officesRoutes);
  app.use('/api/leaves', leavesRoutes);
  app.use('/api/holidays', holidaysRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api', systemRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      code: 'NOT_FOUND',
      message: 'API endpoint not found.',
    });
  });

  app.use(errorHandler);

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Attendance Backend running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}
