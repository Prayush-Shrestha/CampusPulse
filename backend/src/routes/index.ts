import { Router } from 'express';
import { env } from '../config/env.js';
import { sendSuccess } from '../utils/response.js';
import { adminRouter } from './admin.routes.js';
import { authRouter } from './auth.routes.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/admin', adminRouter);

apiRouter.get('/', (_req, res) => {
  return sendSuccess(
    res,
    {
      name: 'CampusPulse API',
      version: 'v1',
      environment: env.NODE_ENV,
    },
    'CampusPulse API is running',
  );
});
