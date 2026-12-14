// src/db/create-admin.ts
// Creates an admin account directly in the database: `npm run create-admin -- name@example.com`.
// There is deliberately no route or signup for this. An admin account has no business and can't
// get one (migration 011), so this refuses an email that already exists rather than turning a
// business owner into an admin.
//
// The password is generated and printed once, never stored anywhere readable. To choose your own
// instead, set ADMIN_PASSWORD (at least 12 characters) in the environment for this one command.

import { randomBytes, randomUUID } from 'node:crypto';
import { pool } from './pool';
import { hashPassword } from '../lib/passwords';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function main(): Promise<void> {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !EMAIL_RE.test(email)) {
    console.error('Usage: npm run create-admin -- <email>');
    process.exitCode = 1;
    return;
  }

  const supplied = process.env.ADMIN_PASSWORD;
  if (supplied !== undefined && supplied.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters.');
    process.exitCode = 1;
    return;
  }
  const password = supplied ?? randomBytes(18).toString('base64url'); // 24 characters

  const existing = await pool.query('SELECT 1 FROM accounts WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    console.error(`An account for ${email} already exists. Admins need their own account: use a different email.`);
    process.exitCode = 1;
    return;
  }

  await pool.query('INSERT INTO accounts (id, email, password_hash, is_admin) VALUES ($1, $2, $3, true)', [
    randomUUID(),
    email,
    await hashPassword(password),
  ]);

  console.log(`Created admin account ${email}`);
  if (supplied === undefined) {
    console.log(`Password (shown once, save it now): ${password}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
