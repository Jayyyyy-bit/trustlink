// features/auth/useSessionGuard.ts
// Sends the user to the login modal the moment their session turns out to be gone, instead
// of letting them fill in a screen whose submit can only fail. The same GET /me check says
// who is logged in, so it also feeds the app header. Mounted once, by the root layout.

import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { onSessionEnd } from '../../lib/api/client';
import { USE_MOCK_DATA } from '../../lib/api/flags';
import { getMe } from '../../lib/api/me';
import type { Business } from '../../lib/types';

/** Asks the backend who we are. Nothing to do with the answer: if the session is gone, the
 *  API client ends it and the guard redirects. Any other failure (offline, server down)
 *  says nothing about the session, so it's left for the screen's own calls to report. */
export function checkSession(): void {
  if (USE_MOCK_DATA) return;
  getMe().catch(() => {});
}

/** Returns the logged-in account's business, re-read on every route change: null until it
 *  loads, and for an account that hasn't finished onboarding.
 *  `ready` must stay false until the root navigator is rendered — routing before then throws. */
export function useSessionGuard(pathname: string, ready: boolean): Business | null {
  const router = useRouter();
  const [business, setBusiness] = useState<Business | null>(null);

  useEffect(() => {
    if (!ready) return;
    return onSessionEnd(() => {
      router.replace({ pathname: '/', params: { auth: 'login', session: 'ended' } });
    });
  }, [ready, router]);

  useEffect(() => {
    if (!ready || USE_MOCK_DATA) return;
    // `/` is the only screen that doesn't need an account. It's also where a different
    // account can log in, so never carry the previous one's business past it.
    if (pathname === '/') {
      setBusiness(null);
      return;
    }
    let stale = false;
    getMe().then(
      (me) => {
        if (!stale) setBusiness(me.business);
      },
      () => {}, // Same as checkSession: a dead session redirects, anything else isn't ours to report.
    );
    return () => {
      stale = true;
    };
  }, [ready, pathname]);

  return business;
}
