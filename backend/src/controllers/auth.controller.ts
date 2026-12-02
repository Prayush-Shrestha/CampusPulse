import type { Request } from 'express';
import {
  changePassword,
  getCurrentUser,
  login,
  logout,
  refreshSession,
  register,
  updateProfile,
} from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { clearAuthCookies, REFRESH_COOKIE } from '../utils/tokens.js';
import { sendSuccess } from '../utils/response.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';

const sessionContext = (req: Request) => ({
  userAgent: req.get('user-agent') ?? undefined,
  ipAddress: req.ip,
});

const refreshCookie = (req: Request): string | undefined =>
  (req.cookies as Record<string, string | undefined> | undefined)?.[REFRESH_COOKIE];

export const registerController = asyncHandler(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const result = await register(input, sessionContext(req), res);
  return sendSuccess(res, { user: result.user }, 'Student account created', 201);
});

export const loginController = asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body);
  const result = await login(input.email, input.password, sessionContext(req), res);
  return sendSuccess(res, { user: result.user }, 'Signed in successfully');
});

export const refreshController = asyncHandler(async (req, res) => {
  try {
    const result = await refreshSession(refreshCookie(req), sessionContext(req), res);
    return sendSuccess(res, { user: result.user }, 'Session refreshed');
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
});

export const logoutController = asyncHandler(async (req, res) => {
  await logout(refreshCookie(req));
  clearAuthCookies(res);
  return sendSuccess(res, null, 'Signed out successfully');
});

export const meController = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user!.id);
  return sendSuccess(res, { user }, 'Current user profile');
});

export const updateProfileController = asyncHandler(async (req, res) => {
  const input = updateProfileSchema.parse(req.body);
  const user = await updateProfile(req.user!.id, input, req.ip);
  return sendSuccess(res, { user }, 'Profile updated');
});

export const changePasswordController = asyncHandler(async (req, res) => {
  const input = changePasswordSchema.parse(req.body);
  await changePassword(req.user!.id, input, sessionContext(req), res);
  return sendSuccess(res, null, 'Password changed');
});
