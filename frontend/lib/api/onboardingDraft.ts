// lib/api/onboardingDraft.ts
// The onboarding draft, onto backend/src/routes/draft.ts: what the user has filled in so far
// and which step they were on, so a reload or a dropped connection resumes the form.
// Step ids are the OnboardingStep values; see features/onboarding/types.ts for what each holds.

import { apiFetch } from './client';
import type { OnboardingStep } from '../types';

export type DraftStep = Extract<OnboardingStep, 'LOCATION' | 'BUSINESS' | 'CREDENTIALS'>;

/** Every field a draft may hold, all optional: it is whatever has been filled in so far. */
export interface DraftData {
  signupIntent?: string;
  city?: string;
  province?: string;
  serviceAreas?: string[];
  registeredName?: string;
  businessType?: string;
  category?: string;
  contactPerson?: string;
  contactMobile?: string;
  capabilities?: string[];
}

export interface OnboardingDraft {
  step: DraftStep;
  data: DraftData;
  updatedAt: string;
}

/** Null when nothing has been saved yet (or the business already exists). */
export function getDraft(): Promise<OnboardingDraft | null> {
  return apiFetch<OnboardingDraft | null>('/businesses/draft');
}

/** Merges `data` into the saved draft and, if given, moves it to `step`. */
export function patchDraft(body: { step?: DraftStep; data?: DraftData }): Promise<OnboardingDraft> {
  return apiFetch<OnboardingDraft>('/businesses/draft', { method: 'PATCH', body });
}
