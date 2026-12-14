import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { Role } from '../generated/prisma/client.js';

export const ACCESS_COOKIE = 'campuspulse_access';
export const REFRESH_COOKIE = 'campuspulse_refresh';
const REFRESH_COOKIE_PATH = '/api/v1/auth';
const TOKEN_ISSUER = 'campuspulse';

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  role: Role;
}

export const hashRefreshToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export const createRefreshToken = (): string =>
  randomBytes(48).toString('base64url');

export const signAccessToken = (user: { id: string; role: Role }): string =>
  jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    issuer: TOKEN_ISSUER,
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'],
  });

export const verifyAccessToken = (token: string): AccessTokenPayload | null => {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: TOKEN_ISSUER,
    });

    if (typeof payload === 'string' || !payload.sub) {
      return null;
    }

    return payload as AccessTokenPayload;
  } catch {
    return null;
  }
};

export const durationToMs = (value: string, fallback: number): number => {
  const match = /^(\d+)\s*(s|m|h|d)$/i.exec(value.trim());

  if (!match) {
    return fallback;
  }

  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };

  return amount * (unit ? multipliers[unit] ?? 1 : 1);
};

const baseCookie: CookieOptions = {
  httpOnly: true,
  sameSite: env.COOKIE_SAME_SITE,
  secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
  path: '/',
};

export const setAuthCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string,
): void => {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...baseCookie,
    maxAge: durationToMs(env.ACCESS_TOKEN_TTL, 15 * 60_000),
  });

  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...baseCookie,
    path: REFRESH_COOKIE_PATH,
    maxAge: durationToMs(env.REFRESH_TOKEN_TTL, 7 * 86_400_000),
  });
};

export const clearAuthCookies = (res: Response): void => {
  res.clearCookie(ACCESS_COOKIE, baseCookie);
  res.clearCookie(REFRESH_COOKIE, {
    ...baseCookie,
    path: REFRESH_COOKIE_PATH,
  });
};
