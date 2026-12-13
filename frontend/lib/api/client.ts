// lib/api/client.ts
// Typed fetch wrapper for the backend in backend/. Every call attaches the access token
// and, when there isn't one or it gets a 401, renews it once via POST /auth/refresh. Auth
// endpoints themselves (`skipAuth`) never do that — a bad login/signup is a real 401, not an
// expired session.
//
// If renewal is refused the session is over: tokens are dropped and `onSessionEnd` listeners
// fire. A renewal that fails for any other reason (offline, server down) proves nothing
// about the session, so it's left intact.

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

const ACCESS_TOKEN_KEY = 'trustlink.accessToken';
const REFRESH_TOKEN_KEY = 'trustlink.refreshToken';

// Native keeps both tokens in the device's secure store. Web has no equivalent, so there the
// refresh token lives in an httpOnly cookie that the backend sets and only the browser can
// read (see backend/src/lib/session-transport.ts). The access token is held in memory; a
// page reload drops it and the cookie gets a new one.
const IS_WEB = Platform.OS === 'web';
let webAccessToken: string | null = null;

async function getAccessToken(): Promise<string | null> {
  return IS_WEB ? webAccessToken : SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

async function setAccessToken(token: string): Promise<void> {
  if (IS_WEB) webAccessToken = token;
  else await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
}

export interface AuthTokens {
  accessToken: string;
  /** Absent on web, where the backend puts it in a cookie instead. */
  refreshToken?: string;
}

export async function storeTokens(tokens: AuthTokens): Promise<void> {
  await setAccessToken(tokens.accessToken);
  if (!IS_WEB && tokens.refreshToken) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
  }
}

async function clearTokens(): Promise<void> {
  if (IS_WEB) {
    webAccessToken = null;
    return;
  }
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}

const sessionEndListeners = new Set<() => void>();

/** Calls `listener` whenever the session turns out to be gone. Returns an unsubscribe. */
export function onSessionEnd(listener: () => void): () => void {
  sessionEndListeners.add(listener);
  return () => {
    sessionEndListeners.delete(listener);
  };
}

async function endSession(): Promise<ApiError> {
  await clearTokens();
  sessionEndListeners.forEach((listener) => listener());
  return new ApiError(401, 'Your session has ended. Log in again.');
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Skips the access token and the 401-refresh retry, and lets the browser send and store
   *  the refresh cookie — for /auth/* itself. */
  skipAuth?: boolean;
}

async function rawRequest<T>(path: string, options: ApiRequestOptions, accessToken: string | null): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(IS_WEB ? { 'X-TrustLink-Client': 'web' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    // Only /auth/* sets or reads the refresh cookie.
    ...(IS_WEB && options.skipAuth ? { credentials: 'include' as const } : {}),
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const message = data && typeof data.error === 'string' ? data.error : `Request failed with status ${res.status}`;
    throw new ApiError(res.status, message);
  }

  return data as T;
}

// Concurrent 401s share one refresh call instead of each firing their own.
let refreshInFlight: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshToken = IS_WEB ? undefined : await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      if (!IS_WEB && !refreshToken) throw new ApiError(401, 'No refresh token available');

      const data = await rawRequest<{ accessToken: string; expiresIn: number }>(
        '/auth/refresh',
        { method: 'POST', body: { refreshToken }, skipAuth: true },
        null,
      );
      await setAccessToken(data.accessToken);
      return data.accessToken;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

const isUnauthorized = (err: unknown) => err instanceof ApiError && err.status === 401;

async function renewSession(): Promise<string> {
  try {
    return await refreshAccessToken();
  } catch (err) {
    throw isUnauthorized(err) ? await endSession() : err;
  }
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  if (options.skipAuth) return rawRequest<T>(path, options, null);

  const storedToken = await getAccessToken();
  if (storedToken) {
    try {
      return await rawRequest<T>(path, options, storedToken);
    } catch (err) {
      if (!isUnauthorized(err)) throw err;
    }
  }

  const newToken = await renewSession();
  try {
    return await rawRequest<T>(path, options, newToken);
  } catch (err) {
    // Refused even with a brand-new token, e.g. the account no longer exists.
    throw isUnauthorized(err) ? await endSession() : err;
  }
}
