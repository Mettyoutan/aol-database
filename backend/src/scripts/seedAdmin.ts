import bcrypt from 'bcryptjs';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import '../config/env.js';
import { executeSql, pool, queryRows } from '../config/db.js';

interface UserRow extends RowDataPacket {
  user_id: number;
  username: string;
  email: string;
  role: 'user' | 'admin';
}

const seedEnvSchema = z.object({
  SEED_ADMIN_USERNAME: z.string().trim().min(3).max(50),
  SEED_ADMIN_EMAIL: z.string().trim().email().max(255),
  SEED_ADMIN_PASSWORD: z.string().min(8),
  SEED_DEMO_USERNAME: z.string().trim().min(3).max(50).default('pengirim'),
  SEED_DEMO_EMAIL: z.string().trim().email().max(255).default('pengirim@logistics.local'),
  SEED_DEMO_PASSWORD: z.string().min(8).default('Pengirim123!'),
});

async function upsertUserAccount(
  username: string,
  email: string,
  password: string,
  role: 'admin' | 'user',
): Promise<void> {
  const existing = await queryRows<UserRow[]>(
    'SELECT user_id, username, email, role FROM users WHERE username = ? OR email = ? LIMIT 1',
    [username, email],
  );

  const passwordHash = await bcrypt.hash(password, 12);

  if (existing.length > 0) {
    const user = existing[0];
    await executeSql(
      'UPDATE users SET username = ?, email = ?, password_hash = ?, role = ? WHERE user_id = ?',
      [username, email, passwordHash, role, user.user_id],
    );
    console.log(`Updated existing ${role} user '${username}' (user_id=${user.user_id}).`);
  } else {
    const result = await executeSql(
      'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [username, email, passwordHash, role],
    );
    console.log(`Created ${role} user '${username}' (user_id=${result.insertId}).`);
  }
}

async function seedAdmin(): Promise<void> {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Missing or invalid SEED_ADMIN_* variables in backend/.env: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`,
    );
  }

  const {
    SEED_ADMIN_USERNAME,
    SEED_ADMIN_EMAIL,
    SEED_ADMIN_PASSWORD,
    SEED_DEMO_USERNAME,
    SEED_DEMO_EMAIL,
    SEED_DEMO_PASSWORD,
  } = parsed.data;

  await upsertUserAccount(SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, 'admin');
  await upsertUserAccount(SEED_DEMO_USERNAME, SEED_DEMO_EMAIL, SEED_DEMO_PASSWORD, 'user');
}

seedAdmin()
  .catch((err) => {
    console.error('Failed to seed admin user:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
