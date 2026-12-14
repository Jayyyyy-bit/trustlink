// lib/api/verification.ts
// The signed-in business's own verification state, onto GET /businesses/me/verification and
// POST /businesses/resubmit. Kept out of lib/types: it is only ever the caller's own.

import { apiFetch } from './client';
import type { BusinessStatus } from '../types';

export interface MyVerification {
  status: BusinessStatus;
  /** Set only while REJECTED, and only ever sent to the business itself. */
  rejectionReason: string | null;
  rejectedAt: string | null;
  documentsReplacedSinceRejection: number;
  /** A document was replaced since the rejection, so it can go back for review. */
  canResubmit: boolean;
}

export function getMyVerification(): Promise<MyVerification> {
  return apiFetch<MyVerification>('/businesses/me/verification');
}

export function resubmitBusiness(): Promise<{ status: BusinessStatus; submittedAt: string }> {
  return apiFetch('/businesses/resubmit', { method: 'POST' });
}
