import { Router } from 'express';
import bcrypt from 'bcryptjs';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { executeSql, queryRows } from '../config/db.js';
import { env } from '../config/env.js';
import { getAuthCookieOptions, requireAuth, signAuthToken } from '../middleware/auth.js';
import type { AuthUser, UserRole } from '../types/auth.js';
import { AppError } from '../utils/errors.js';

const router = Router();

const BCRYPT_ROUNDS = 12;

interface PublicUserRow extends RowDataPacket {
  user_id: number;
  username: string;
  email: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

interface AuthUserRow extends PublicUserRow {
  password_hash: string;
}

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters.')
    .max(50, 'Username must be at most 50 characters.')
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      'Username may only contain letters, numbers, underscores, and hyphens.',
    ),
  email: z
    .string()
    .trim()
    .email('Please provide a valid email address.')
    .max(255, 'Email must be at most 255 characters.')
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).optional(),
    username: z.string().trim().min(1).optional(),
    email: z.string().trim().min(1).optional(),
    password: z.string().min(1, 'Password is required.'),
  })
  .refine((data) => Boolean(data.identifier || data.username || data.email), {
    message: 'Username or email identifier is required.',
    path: ['identifier'],
  });

function toPublicUser(row: PublicUserRow) {
  return {
    user_id: row.user_id,
    username: row.username,
    email: row.email,
    role: row.role,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function toAuthPayload(row: Pick<PublicUserRow, 'user_id' | 'username' | 'email' | 'role'>): AuthUser {
  return {
    user_id: row.user_id,
    username: row.username,
    email: row.email,
    role: row.role,
  };
}

router.post('/register', async (_req, _res) => {
  throw new AppError(
    403,
    'Registrasi publik dinonaktifkan sementara. Gunakan akun Demo Pengirim atau Admin.',
    'REGISTRATION_DISABLED',
  );
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.parse(req.body);
  const identifier = (parsed.identifier ?? parsed.username ?? parsed.email)!;
  const password = parsed.password;

  const rows = await queryRows<AuthUserRow[]>(
    `SELECT user_id, username, email, password_hash, role, created_at, updated_at
     FROM users
     WHERE username = ? OR email = ?
     LIMIT 1`,
    [identifier, identifier],
  );

  const userRow = rows[0];
  if (!userRow) {
    throw new AppError(401, 'Invalid username/email or password.', 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
  if (!passwordMatches) {
    throw new AppError(401, 'Invalid username/email or password.', 'INVALID_CREDENTIALS');
  }

  const token = signAuthToken(toAuthPayload(userRow));
  res.cookie(env.AUTH_COOKIE_NAME, token, getAuthCookieOptions());

  res.status(200).json({ user: toPublicUser(userRow) });
});

router.post('/logout', (_req, res) => {
  const { maxAge: _maxAge, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(env.AUTH_COOKIE_NAME, clearOptions);
  res.status(200).json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  const userId = req.user!.user_id;

  const rows = await queryRows<PublicUserRow[]>(
    `SELECT user_id, username, email, role, created_at, updated_at
     FROM users
     WHERE user_id = ?
     LIMIT 1`,
    [userId],
  );

  const userRow = rows[0];
  if (!userRow) {
    const { maxAge: _maxAge, ...clearOptions } = getAuthCookieOptions();
    res.clearCookie(env.AUTH_COOKIE_NAME, clearOptions);
    throw new AppError(401, 'Authentication session is no longer valid.', 'UNAUTHORIZED');
  }

  res.status(200).json({ user: toPublicUser(userRow) });
});

export default router;
