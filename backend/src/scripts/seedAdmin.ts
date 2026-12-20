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
});

async function seedAdmin(): Promise<void> {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Missing or invalid SEED_ADMIN_* variables in backend/.env: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`,
    );
  }

  const { SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = parsed.data;

  const existing = await queryRows<UserRow[]>(
    'SELECT user_id, username, email, role FROM users WHERE username = ? OR email = ? LIMIT 1',
    [SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL],
  );

  const passwordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 12);

  if (existing.length > 0) {
    const user = existing[0];
    await executeSql(
      'UPDATE users SET username = ?, email = ?, password_hash = ?, role = ? WHERE user_id = ?',
      [SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, passwordHash, 'admin', user.user_id],
    );
    console.log(`Updated existing admin user '${SEED_ADMIN_USERNAME}' (user_id=${user.user_id}).`);
  } else {
    const result = await executeSql(
      'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, passwordHash, 'admin'],
    );
    console.log(`Created admin user '${SEED_ADMIN_USERNAME}' (user_id=${result.insertId}).`);
  }
}

seedAdmin()
  .catch((err) => {
    console.error('Failed to seed admin user:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
