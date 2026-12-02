import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import type { AuthUser } from '../types/auth.js';
import { ApiError } from '../utils/ApiError.js';
import {
  createRefreshToken,
  durationToMs,
  hashRefreshToken,
  setAuthCookies,
  signAccessToken,
} from '../utils/tokens.js';
import { recordAudit } from './audit.service.js';
import type {
  ChangePasswordInput,
  RegisterInput,
  UpdateProfileInput,
} from '../validators/auth.validator.js';

export const safeUserSelect = {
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

type SessionUser = {
  id: string;
  role: AuthUser['role'];
  email: string;
  firstName: string;
  lastName: string;
  status: AuthUser['status'];
  avatarUrl: string | null;
};

const issueSession = async (
  user: SessionUser,
  context: SessionContext,
): Promise<{ accessToken: string; refreshToken: string }> => {
  const accessToken = signAccessToken(user);
  const refreshToken = createRefreshToken();
  const ttlMs = durationToMs(env.REFRESH_TOKEN_TTL, 7 * 86_400_000);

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

export const register = async (
  input: RegisterInput,
  context: SessionContext,
  res: Response,
) => {
  const [emailMatch, studentIdMatch] = await Promise.all([
    prisma.user.findUnique({ where: { email: input.email }, select: { id: true } }),
    input.studentId
      ? prisma.user.findUnique({
          where: { studentId: input.studentId },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  if (emailMatch) {
    throw ApiError.conflict('An account with this email address already exists.');
  }

  if (studentIdMatch) {
    throw ApiError.conflict('This student ID is already registered.');
  }

  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      role: 'STUDENT',
      status: 'ACTIVE',
      studentId: input.studentId ?? null,
      department: input.department ?? null,
      yearLevel: input.yearLevel ?? null,
      phone: input.phone ?? null,
      lastLoginAt: new Date(),
    },
    select: safeUserSelect,
  });

  const session = await issueSession(user, context);
  setAuthCookies(res, session.accessToken, session.refreshToken);

  await recordAudit({
    userId: user.id,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user.id,
    metadata: { role: user.role },
    ipAddress: context.ipAddress,
  });

  await recordAudit({
    userId: user.id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user.id,
    metadata: { role: user.role, method: 'registration' },
    ipAddress: context.ipAddress,
  });

  return { user, accessToken: session.accessToken };
};

export const login = async (
  email: string,
  password: string,
  context: SessionContext,
  res: Response,
) => {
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

  const session = await issueSession(account, context);

  await prisma.user.update({
    where: { id: account.id },
    data: { lastLoginAt: new Date() },
  });

  await recordAudit({
    userId: account.id,
    action: 'USER_LOGIN',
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
) => {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized('No refresh session was found.');
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(rawRefreshToken) },
    include: { user: { select: safeUserSelect } },
  });

  if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.');
  }

  if (stored.user.status !== 'ACTIVE') {
    throw ApiError.forbidden('This account is not active.');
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

export const getCurrentUser = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: safeUserSelect,
  });

  if (!user) {
    throw ApiError.unauthorized('Account no longer exists.');
  }

  return user;
};

export const updateProfile = async (
  userId: string,
  input: UpdateProfileInput,
  ipAddress?: string,
) => {
  if (input.studentId) {
    const existing = await prisma.user.findFirst({
      where: { studentId: input.studentId, id: { not: userId } },
      select: { id: true },
    });

    if (existing) {
      throw ApiError.conflict('This student ID is already registered to another account.');
    }
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: input,
    select: safeUserSelect,
  });

  await recordAudit({
    userId,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: userId,
    metadata: { fields: Object.keys(input) },
    ipAddress,
  });

  return user;
};

export const changePassword = async (
  userId: string,
  input: ChangePasswordInput,
  context: SessionContext,
  res: Response,
) => {
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { ...safeUserSelect, passwordHash: true },
  });

  if (!account) {
    throw ApiError.unauthorized('Account no longer exists.');
  }

  const matches = await bcrypt.compare(input.currentPassword, account.passwordHash);

  if (!matches) {
    throw ApiError.badRequest('Your current password is incorrect.');
  }

  const passwordHash = await bcrypt.hash(input.newPassword, env.BCRYPT_SALT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  const session = await issueSession(account, context);
  setAuthCookies(res, session.accessToken, session.refreshToken);

  await recordAudit({
    userId,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: userId,
    ipAddress: context.ipAddress,
  });
};
