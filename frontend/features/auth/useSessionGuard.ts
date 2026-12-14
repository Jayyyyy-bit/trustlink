// features/auth/useSessionGuard.ts
// Sends the user to the login modal the moment their session turns out to be gone, instead
// of letting them fill in a screen whose submit can only fail. The same GET /me check says
// who is logged in, so it also feeds the app header. Mounted once, by the root layout.

import { useEffect, useRef, useState } from 'react';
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
  // Which login a dead session should go back to depends on where the user was.
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    if (!ready) return;
    return onSessionEnd(() => {
      if (pathnameRef.current.startsWith('/admin')) {
        router.replace({ pathname: '/admin/login', params: { session: 'ended' } });
      } else {
        router.replace({ pathname: '/', params: { auth: 'login', session: 'ended' } });
      }
    });
  }, [ready, router]);

  useEffect(() => {
    if (!ready || USE_MOCK_DATA) return;
    // `/` is the only screen that doesn't need an account. It's also where a different
    // account can log in, so never carry the previous one's business past it.
    // The admin sign-in is the same: it has no session to check, and checking would only
    // bounce a signed-out visitor straight back to it.
    if (pathname === '/' || pathname === '/admin/login') {
      setBusiness(null);
      return;
    }
    const inAdminArea = pathname === '/admin' || pathname.startsWith('/admin/');
    let stale = false;
    getMe().then(
      (me) => {
        if (stale) return;
        // An admin account has no business and no place in the business app: the review queue
        // is its home.
        if (me.isAdmin && !inAdminArea) {
          router.replace('/admin');
          return;
        }
        setBusiness(me.business);
      },
      () => {}, // Same as checkSession: a dead session redirects, anything else isn't ours to report.
    );
    return () => {
      stale = true;
    };
  }, [ready, pathname, router]);

  return business;
}
