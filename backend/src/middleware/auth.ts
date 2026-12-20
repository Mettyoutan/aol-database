import type { Request, Response, NextFunction, CookieOptions } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { AuthUser, JwtPayload } from '../types/auth.js';
import { AppError } from '../utils/errors.js';

const DEFAULT_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function parseDurationToMs(raw: string): number {
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const match = trimmed.match(/^(\d+)\s*(ms|s|m|h|d|w)$/i);
  if (!match) return DEFAULT_COOKIE_MAX_AGE_MS;

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
    w: 7 * 24 * 60 * 60 * 1000,
  };
  return value * (multipliers[unit] ?? 1000);
}

export function signAuthToken(user: AuthUser): string {
  const payload: AuthUser = {
    user_id: user.user_id,
    username: user.username,
    email: user.email,
    role: user.role,
  };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function getAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: parseDurationToMs(env.JWT_EXPIRES_IN),
  };
}

function extractUserFromRequest(req: Request): AuthUser | null {
  const token = req.cookies?.[env.AUTH_COOKIE_NAME] as string | undefined;
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    return {
      user_id: decoded.user_id,
      username: decoded.username,
      email: decoded.email,
      role: decoded.role,
    };
  } catch {
    return null;
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const user = extractUserFromRequest(req);
  if (!user) {
    next(new AppError(401, 'Authentication required. Please log in.', 'UNAUTHORIZED'));
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const user = extractUserFromRequest(req);
  if (!user) {
    next(new AppError(401, 'Authentication required. Please log in.', 'UNAUTHORIZED'));
    return;
  }
  if (user.role !== 'admin') {
    next(new AppError(403, 'Admin privileges are required for this operation.', 'FORBIDDEN'));
    return;
  }
  req.user = user;
  next();
}
