import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import {
  changePasswordController,
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
  updateProfileController,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many sign-in attempts. Please try again later.',
    errors: [],
  },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many accounts have been created from this device. Try again later.',
    errors: [],
  },
});

authRouter.post('/register', registerLimiter, registerController);
authRouter.post('/login', authLimiter, loginController);
authRouter.post('/refresh', refreshController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', authenticate, meController);
authRouter.patch('/me', authenticate, updateProfileController);
authRouter.post('/change-password', authLimiter, authenticate, changePasswordController);
