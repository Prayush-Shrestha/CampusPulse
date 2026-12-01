import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import type { AuthUser } from '../types/auth.js';
import { ApiError } from '../utils/ApiError.js';
import {
  createRefreshToken,
  hashRefreshToken,
  setAuthCookies,
  signAccessToken,
} from '../utils/tokens.js';
import type { Response } from 'express';
import { recordAudit } from './audit.service.js';

const safeUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  status: true,
  studentId: true,
  department: true,
  yearLevel: true,
  phone: true,
  avatarUrl: true,
  bio: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface SessionContext {
  userAgent?: string;
  ipAddress?: string;
}

const issueSession = async (
  user: {
    id: string;
    role: AuthUser['role'];
    email: string;
    firstName: string;
    lastName: string;
    status: AuthUser['status'];
    avatarUrl: string | null;
  },
  context: SessionContext,
): Promise<{ accessToken: string; refreshToken: string }> => {
  const accessToken = signAccessToken(user);
  const refreshToken = createRefreshToken();
  const refreshTtl = env.REFRESH_TOKEN_TTL;

  const days = /^(\d+)d$/i.exec(refreshTtl);
  const hours = /^(\d+)h$/i.exec(refreshTtl);
  const minutes = /^(\d+)m$/i.exec(refreshTtl);
  const ttlMs = days
    ? Number(days[1]) * 86_400_000
    : hours
      ? Number(hours[1]) * 3_600_000
      : minutes
        ? Number(minutes[1]) * 60_000
        : 7 * 86_400_000;

  await prisma.refreshToken.create({
    data: {
      tokenHash: hashRefreshToken(refreshToken),
      userId: user.id,
      expiresAt: new Date(Date.now() + ttlMs),
      userAgent: context.userAgent?.slice(0, 500) ?? null,
      ipAddress: context.ipAddress?.slice(0, 64) ?? null,
    },
  });

  return { accessToken, refreshToken };
};

export const login = async (
  email: string,
  password: string,
  context: SessionContext,
  res: Response,
): Promise<{ user: Omit<AuthUser, 'status'> & { status: string }; accessToken: string }> => {
  const account = await prisma.user.findUnique({
    where: { email },
    select: { ...safeUserSelect, passwordHash: true },
  });

  if (!account) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  const passwordMatches = await bcrypt.compare(password, account.passwordHash);

  if (!passwordMatches) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  if (account.status !== 'ACTIVE') {
    throw ApiError.forbidden(
      account.status === 'SUSPENDED'
        ? 'This account is suspended. Contact a campus administrator.'
        : 'This account is inactive. Contact a campus administrator.',
    );
  }

  if (account.role !== 'ADMIN' && account.role !== 'SUPER_ADMIN') {
    throw ApiError.forbidden('This portal is restricted to campus administrators.');
  }

  const session = await issueSession(account, context);

  await prisma.user.update({
    where: { id: account.id },
    data: { lastLoginAt: new Date() },
  });

  await recordAudit({
    userId: account.id,
    action: 'ADMIN_LOGIN',
    entityType: 'User',
    entityId: account.id,
    metadata: { role: account.role },
    ipAddress: context.ipAddress,
  });

  setAuthCookies(res, session.accessToken, session.refreshToken);

  const { passwordHash: _passwordHash, ...safeUser } = account;
  return {
    user: safeUser,
    accessToken: session.accessToken,
  };
};

export const refreshSession = async (
  rawRefreshToken: string | undefined,
  context: SessionContext,
  res: Response,
): Promise<{ user: AuthUser; accessToken: string }> => {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized('No refresh session was found.');
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(rawRefreshToken) },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          status: true,
          avatarUrl: true,
        },
      },
    },
  });

  if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.');
  }

  if (stored.user.status !== 'ACTIVE') {
    throw ApiError.forbidden('This account is not active.');
  }

  if (stored.user.role !== 'ADMIN' && stored.user.role !== 'SUPER_ADMIN') {
    throw ApiError.forbidden('This portal is restricted to campus administrators.');
  }

  const session = await issueSession(stored.user, context);

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  setAuthCookies(res, session.accessToken, session.refreshToken);

  return {
    user: stored.user,
    accessToken: session.accessToken,
  };
};

export const logout = async (rawRefreshToken: string | undefined): Promise<void> => {
  if (!rawRefreshToken) {
    return;
  }

  await prisma.refreshToken.updateMany({
    where: {
      tokenHash: hashRefreshToken(rawRefreshToken),
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
};

export const getCurrentUser = async (userId: string): Promise<AuthUser> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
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

  return user;
};
