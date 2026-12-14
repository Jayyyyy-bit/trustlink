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

/** Logs out on purpose: tells the backend to revoke the refresh token (POST /auth/logout),
 *  then drops the tokens held here. If the backend can't be reached this throws and keeps the
 *  session — on web the refresh cookie would otherwise survive and quietly log the user
 *  back in on the next reload. A 4xx means the backend already considers it gone. Unlike
 *  `endSession`, this doesn't notify `onSessionEnd` listeners: the caller decides where
 *  to go next. */
export async function logout(): Promise<void> {
  const refreshToken = IS_WEB ? undefined : await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  if (IS_WEB || refreshToken) {
    try {
      await rawRequest('/auth/logout', { method: 'POST', body: { refreshToken }, skipAuth: true }, null);
    } catch (err) {
      if (!(err instanceof ApiError) || err.status >= 500) throw err;
    }
  }
  await clearTokens();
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
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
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

/** Runs `send` with the access token, renewing the session once if it is refused. */
async function withSession<T>(send: (accessToken: string | null) => Promise<T>): Promise<T> {
  const storedToken = await getAccessToken();
  if (storedToken) {
    try {
      return await send(storedToken);
    } catch (err) {
      if (!isUnauthorized(err)) throw err;
    }
  }

  const newToken = await renewSession();
  try {
    return await send(newToken);
  } catch (err) {
    // Refused even with a brand-new token, e.g. the account no longer exists.
    throw isUnauthorized(err) ? await endSession() : err;
  }
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  if (options.skipAuth) return rawRequest<T>(path, options, null);
  return withSession((token) => rawRequest<T>(path, options, token));
}

// fetch can't report how much of a request body has gone out, so uploads use XMLHttpRequest.
function uploadRequest<T>(
  path: string,
  body: Blob,
  contentType: string,
  accessToken: string | null,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE_URL}${path}`);
    xhr.setRequestHeader('Content-Type', contentType);
    if (IS_WEB) xhr.setRequestHeader('X-TrustLink-Client', 'web');
    if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      let data: { error?: unknown } | null = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        // Not JSON (e.g. a proxy's error page): fall through to the generic message below.
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data as T);
      } else {
        reject(new ApiError(xhr.status, typeof data?.error === 'string' ? data.error : `Request failed with status ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error('Network request failed'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));

    if (signal.aborted) {
      reject(new DOMException('Upload cancelled', 'AbortError'));
      return;
    }
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}

/** POSTs a file as the raw request body, reporting progress from 0 to 1. */
export function apiUpload<T>(
  path: string,
  body: Blob,
  contentType: string,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<T> {
  return withSession((token) => uploadRequest<T>(path, body, contentType, token, onProgress, signal));
}

async function blobRequest(path: string, accessToken: string | null): Promise<Blob> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      ...(IS_WEB ? { 'X-TrustLink-Client': 'web' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });
  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const data = JSON.parse(await res.text());
      if (data && typeof data.error === 'string') message = data.error;
    } catch {
      // Not JSON: keep the generic message.
    }
    throw new ApiError(res.status, message);
  }
  return res.blob();
}

/** GETs a binary response (a file) with the access token. */
export function apiBlob(path: string): Promise<Blob> {
  return withSession((token) => blobRequest(path, token));
}
