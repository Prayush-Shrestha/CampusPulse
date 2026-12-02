import type { RequestHandler } from 'express';
import { prisma } from '../config/prisma.js';
import type { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../types/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ACCESS_COOKIE, verifyAccessToken } from '../utils/tokens.js';

const readAccessToken = (authorization?: string): string | null => {
  if (authorization?.startsWith('Bearer ')) {
    return authorization.slice(7).trim();
  }

  return null;
};

export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const cookieToken = (req.cookies as Record<string, string | undefined> | undefined)?.[
    ACCESS_COOKIE
  ];
  const token = cookieToken ?? readAccessToken(req.headers.authorization);

  if (!token) {
    throw ApiError.unauthorized();
  }

  const payload = verifyAccessToken(token);

  if (!payload) {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      status: true,
      avatarUrl: true,
    },
  });

  if (!user) {
    throw ApiError.unauthorized('Account no longer exists.');
  }

  if (user.status !== 'ACTIVE') {
    throw ApiError.forbidden('This account is not active.');
  }

  req.user = user satisfies AuthUser;
  next();
});

export const requireRoles = (...roles: Role[]): RequestHandler => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }

    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have access to this resource.'));
    }

    return next();
  };
};

export const requireAdmin = requireRoles('ADMIN', 'SUPER_ADMIN');
export const requireStudent = requireRoles('STUDENT', 'CLUB_ADMIN');
export const requireClubLeader = requireRoles('CLUB_ADMIN');
