// lib/api/requirements.ts
// Typed calls onto backend/src/routes/requirements.ts. Every input/output shape is built
// from the canonical types in lib/types/index.ts — never redefined here.

import { apiFetch } from './client';
import type { Quotation, Requirement, RequirementRef } from '../types';

export type CreateRequirementInput = Pick<
  Requirement,
  | 'category'
  | 'title'
  | 'scope'
  | 'specifications'
  | 'quantity'
  | 'budgetMin'
  | 'budgetMax'
  | 'deliverySite'
  | 'deliveryWindow'
  | 'attachments'
  | 'closingAt'
>;

/** The open feed — never includes the caller's own requirements. */
export function listRequirements(): Promise<Requirement[]> {
  return apiFetch<Requirement[]>('/requirements');
}

/** Everything the caller's own business has posted, newest first. */
export function listMyRequirements(): Promise<Requirement[]> {
  return apiFetch<Requirement[]>('/requirements/mine');
}

/** Other buyers' requirements that closed in the last 7 days, most recent first. */
export function listRecentlyClosed(): Promise<Requirement[]> {
  return apiFetch<Requirement[]>('/requirements/closed');
}

/** One business's requests that are still open, soonest closing first (for its profile). */
export function listBusinessRequirements(businessId: string): Promise<Requirement[]> {
  return apiFetch<Requirement[]>(`/requirements/by-business/${encodeURIComponent(businessId)}`);
}

/** What the caller has bookmarked, most recently saved first. Closed ones stay in. */
export function listSavedRequirements(): Promise<Requirement[]> {
  return apiFetch<Requirement[]>('/requirements/saved');
}

export function saveRequirement(ref: RequirementRef): Promise<void> {
  return apiFetch<void>(`/requirements/${encodeURIComponent(ref)}/save`, { method: 'PUT' });
}

export function unsaveRequirement(ref: RequirementRef): Promise<void> {
  return apiFetch<void>(`/requirements/${encodeURIComponent(ref)}/save`, { method: 'DELETE' });
}

/** Create + publish are one step on the backend — there is no draft-save route. */
export function createRequirement(input: CreateRequirementInput): Promise<Requirement> {
  return apiFetch<Requirement>('/requirements', { method: 'POST', body: input });
}

/** The owner sees quotation contents only once closing has passed — everyone else, and the
 *  owner before closing, gets back a plain `Requirement` with no `quotations` field. */
export function getRequirement(
  ref: RequirementRef,
): Promise<Requirement | (Requirement & { quotations: Quotation[] })> {
  return apiFetch(`/requirements/${encodeURIComponent(ref)}`);
}
