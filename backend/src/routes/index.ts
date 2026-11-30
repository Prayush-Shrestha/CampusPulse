import { Router } from 'express';
import { env } from '../config/env.js';
import { sendSuccess } from '../utils/response.js';

export const apiRouter = Router();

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
