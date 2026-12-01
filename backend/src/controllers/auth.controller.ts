import type { Request } from 'express';
import type { Response } from 'express';
import { refreshSession, login, logout, getCurrentUser } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { clearAuthCookies, REFRESH_COOKIE } from '../utils/tokens.js';
import { sendSuccess } from '../utils/response.js';
import { loginSchema } from '../validators/auth.validator.js';

const sessionContext = (req: Request) => ({
  userAgent: req.get('user-agent') ?? undefined,
  ipAddress: req.ip,
});

const refreshCookie = (req: Request): string | undefined =>
  (req.cookies as Record<string, string | undefined> | undefined)?.[REFRESH_COOKIE];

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
  return sendSuccess(res, { user }, 'Current administrator');
});

export const adminSessionController = asyncHandler(async (req: Request, res: Response) => {
  return sendSuccess(res, { user: req.user }, 'Current administrator');
});
