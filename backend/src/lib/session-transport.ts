// src/lib/session-transport.ts
// How a refresh token travels. Native apps keep it in the device's secure store and send
// it in the request body. Browsers have no equivalent, so on web it only ever exists in an
// httpOnly cookie: it survives a page reload and page script can never read it.
//
// The web client identifies itself with a custom header. Browsers won't send a custom
// header cross-origin without a CORS preflight, so requiring it before the cookie is
// honoured also stops another site from using the cookie on a visitor's behalf (CSRF).

import type { CorsOptions } from 'cors';
import type { CookieOptions, Request, Response } from 'express';

const REFRESH_COOKIE = 'trustlink_refresh';
const LOCALHOST_ORIGIN = /^http:\/\/localhost(:\d+)?$/;

/** Set COOKIE_SAMESITE=none only when the web app and this API are on different sites. */
const sameSite = process.env.COOKIE_SAMESITE === 'none' ? 'none' : 'lax';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  // Only /auth/* ever needs it, so no other route is sent it.
  path: '/auth',
  sameSite,
  // Browsers reject SameSite=None without Secure.
  secure: sameSite === 'none' || process.env.NODE_ENV === 'production',
};

const configuredOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/** Cookies require named origins — a wildcard is rejected by browsers. */
export const corsOptions: CorsOptions = {
  origin: configuredOrigins.length > 0 ? configuredOrigins : LOCALHOST_ORIGIN,
  credentials: true,
};

export function isWebClient(req: Request): boolean {
  return req.header('x-trustlink-client') === 'web';
}

export function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
}

/** The caller's refresh token: from the cookie on web, from the body everywhere else. */
export function readRefreshToken(req: Request): string | null {
  if (isWebClient(req)) {
    const prefix = `${REFRESH_COOKIE}=`;
    const pair = (req.header('cookie') ?? '').split('; ').find((part) => part.startsWith(prefix));
    return pair?.slice(prefix.length) || null;
  }
  const { refreshToken } = (req.body ?? {}) as { refreshToken?: unknown };
  return typeof refreshToken === 'string' && refreshToken ? refreshToken : null;
}
