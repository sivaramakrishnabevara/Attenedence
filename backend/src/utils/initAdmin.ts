import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { RowDataPacket } from 'mysql2/promise';
import { pool, query, execute } from '../config/database';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function initAdmin(): Promise<void> {
  const name = process.env.ADMIN_NAME || 'Administrator';
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email || !password) {
    console.error('ERROR: ADMIN_EMAIL and ADMIN_PASSWORD must be set in backend/.env to initialize the first admin.');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('ERROR: ADMIN_PASSWORD must be at least 8 characters long.');
    process.exit(1);
  }

  try {
    const existing = await query<RowDataPacket[]>(
      'SELECT id, email FROM admins WHERE email = ? LIMIT 1',
      [email]
    );

    const passwordHash = await bcrypt.hash(password, 12);

    if (existing.length > 0) {
      console.log(`Admin account already exists for ${email}. Skipping creation.`);
    } else {
      await execute(
        `INSERT INTO admins (name, email, password_hash, role, status)
         VALUES (?, ?, ?, 'super_admin', 'active')`,
        [name, email, passwordHash]
      );
      console.log(`Super Admin initialized successfully for ${email}.`);
    }
  } finally {
    await pool.end();
  }
}

initAdmin().catch((err) => {
  console.error('Failed to initialize admin:', err.message);
  process.exit(1);
});
