// src/routes/auth.ts
// signup / login / refresh / logout. Signup only ever creates a bare account (no
// business, effectively UNVERIFIED) — a business is attached later, when onboarding is
// submitted. That submit (POST /businesses) is authenticated, so signup starts a session
// exactly as login does.

import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type { Pool, PoolClient } from 'pg';
import { pool } from '../db/pool';
import { hashPassword, verifyPassword } from '../lib/passwords';
import { clearRefreshCookie, isWebClient, readRefreshToken, setRefreshCookie } from '../lib/session-transport';
import { generateRefreshToken, hashRefreshToken, signAccessToken } from '../lib/tokens';

export const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

interface AccountRow {
  id: string;
  email: string;
  password_hash: string;
}

interface RefreshTokenRow {
  id: string;
  account_id: string;
  expires_at: Date;
  revoked_at: Date | null;
}

interface Session {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  expiresIn: number;
}

/** Signs an access token and records a new refresh token for the account. */
async function startSession(db: Pool | PoolClient, accountId: string): Promise<Session> {
  const { token: accessToken, expiresIn } = signAccessToken(accountId);
  const { token: refreshToken, tokenHash, expiresAt } = generateRefreshToken();

  await db.query(
    'INSERT INTO refresh_tokens (id, account_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)',
    [randomUUID(), accountId, tokenHash, expiresAt],
  );

  return { accessToken, refreshToken, refreshExpiresAt: expiresAt, expiresIn };
}

/** The token fields for a signup/login response. On web the refresh token goes into an
 *  httpOnly cookie and is left out of the body, so page script never sees it. */
function deliverSession(req: Request, res: Response, session: Session) {
  const { accessToken, refreshToken, refreshExpiresAt, expiresIn } = session;
  if (isWebClient(req)) {
    setRefreshCookie(res, refreshToken, refreshExpiresAt);
    return { accessToken, expiresIn };
  }
  return { accessToken, refreshToken, expiresIn };
}

authRouter.post('/signup', async (req, res) => {
  const { email, password } = req.body as { email?: unknown; password?: unknown };

  if (typeof email !== 'string' || !EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'A valid email is required' });
    return;
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  const { rows: existing } = await pool.query<{ id: string }>('SELECT id FROM accounts WHERE email = $1', [
    normalizedEmail,
  ]);
  if (existing.length > 0) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  const passwordHash = await hashPassword(password);
  const id = randomUUID();

  // One transaction: if the session can't be created, neither is the account, so the
  // caller can simply retry instead of hitting a 409.
  let session: Session;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('INSERT INTO accounts (id, email, password_hash) VALUES ($1, $2, $3)', [
      id,
      normalizedEmail,
      passwordHash,
    ]);
    session = await startSession(client, id);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  res.status(201).json({ id, email: normalizedEmail, businessStatus: 'UNVERIFIED', ...deliverSession(req, res, session) });
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body as { email?: unknown; password?: unknown };

  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  const { rows } = await pool.query<AccountRow>(
    'SELECT id, email, password_hash FROM accounts WHERE email = $1',
    [normalizedEmail],
  );
  const account = rows[0];

  if (!account) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const passwordMatches = await verifyPassword(password, account.password_hash);
  if (!passwordMatches) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  res.json(deliverSession(req, res, await startSession(pool, account.id)));
});

authRouter.post('/refresh', async (req, res) => {
  const refreshToken = readRefreshToken(req);

  if (!refreshToken) {
    // On web a missing cookie isn't a malformed request, it's simply no session.
    if (isWebClient(req)) {
      res.status(401).json({ error: 'No active session' });
      return;
    }
    res.status(400).json({ error: 'refreshToken is required' });
    return;
  }

  const tokenHash = hashRefreshToken(refreshToken);
  const { rows } = await pool.query<RefreshTokenRow>(
    'SELECT id, account_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1',
    [tokenHash],
  );
  const row = rows[0];

  if (!row || row.revoked_at !== null || row.expires_at.getTime() <= Date.now()) {
    if (isWebClient(req)) clearRefreshCookie(res);
    res.status(401).json({ error: 'Invalid or expired refresh token' });
    return;
  }

  const { token: accessToken, expiresIn } = signAccessToken(row.account_id);
  res.json({ accessToken, expiresIn });
});

authRouter.post('/logout', async (req, res) => {
  const refreshToken = readRefreshToken(req);

  if (!refreshToken) {
    if (isWebClient(req)) {
      res.status(204).send();
      return;
    }
    res.status(400).json({ error: 'refreshToken is required' });
    return;
  }

  const tokenHash = hashRefreshToken(refreshToken);
  await pool.query(
    'UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL',
    [tokenHash],
  );

  if (isWebClient(req)) clearRefreshCookie(res);
  res.status(204).send();
});
