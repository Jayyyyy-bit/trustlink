// lib/api/businesses.ts
// Typed calls onto backend/src/routes/businesses.ts. Every input/output shape is built
// from the canonical types in lib/types/index.ts — never redefined here.

import { apiFetch } from './client';
import type { Business, BusinessId } from '../types';

export type CreateBusinessInput = Omit<Business, 'id' | 'credibility' | 'profileCompletionPct' | 'memberSinceYear'>;

/** Called once, when onboarding's CREDENTIALS step submits. Leaves the business PENDING —
 *  moving to VERIFIED is a manual step on the backend, not something this call triggers. */
export function createBusiness(input: CreateBusinessInput): Promise<Business> {
  return apiFetch<Business>('/businesses', { method: 'POST', body: input });
}

const BATCH_SIZE = 50;

/** Public profiles for several businesses, keyed by id. One request per 50 ids rather than one
 *  per business. A business that doesn't exist is just missing from the result. */
export async function getBusinesses(ids: BusinessId[]): Promise<Record<BusinessId, Business>> {
  const unique = Array.from(new Set(ids));
  const chunks: BusinessId[][] = [];
  for (let i = 0; i < unique.length; i += BATCH_SIZE) chunks.push(unique.slice(i, i + BATCH_SIZE));
  const pages = await Promise.all(
    chunks.map((chunk) => apiFetch<Business[]>(`/businesses?ids=${chunk.map(encodeURIComponent).join(',')}`)),
  );
  return Object.fromEntries(pages.flat().map((b) => [b.id, b]));
}

export function getBusiness(id: BusinessId): Promise<Business> {
  return apiFetch<Business>(`/businesses/${encodeURIComponent(id)}`);
}

/** PATCH /businesses/me. The server only accepts capabilities and service areas here; name,
 *  city and contact are not editable yet. */
export function updateMyBusiness(input: { capabilities?: string[]; serviceAreas?: string[] }): Promise<Business> {
  return apiFetch<Business>('/businesses/me', { method: 'PATCH', body: input });
}
