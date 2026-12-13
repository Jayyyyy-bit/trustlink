// features/auth/useSessionGuard.ts
// Sends the user to the login modal the moment their session turns out to be gone, instead
// of letting them fill in a screen whose submit can only fail. Mounted once, by the root
// layout.

import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { onSessionEnd } from '../../lib/api/client';
import { USE_MOCK_DATA } from '../../lib/api/flags';
import { getMe } from '../../lib/api/me';

/** Asks the backend who we are. Nothing to do with the answer: if the session is gone, the
 *  API client ends it and the guard redirects. Any other failure (offline, server down)
 *  says nothing about the session, so it's left for the screen's own calls to report. */
export function checkSession(): void {
  if (USE_MOCK_DATA) return;
  getMe().catch(() => {});
}

/** `ready` must stay false until the root navigator is rendered — routing before then throws. */
export function useSessionGuard(pathname: string, ready: boolean): void {
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    return onSessionEnd(() => {
      router.replace({ pathname: '/', params: { auth: 'login', session: 'ended' } });
    });
  }, [ready, router]);

  // `/` is the only screen that doesn't need an account.
  useEffect(() => {
    if (ready && pathname !== '/') checkSession();
  }, [ready, pathname]);
}
