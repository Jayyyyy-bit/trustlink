// features/onboarding/types.ts
// Draft shapes and step-prop types, split out of Onboarding.tsx so component files can
// import them without pulling in the root component. Re-exported from Onboarding.tsx so
// external imports (app/onboarding.tsx) don't need to change.

import type { Business, BusinessType, SignupIntent, OnboardingStep } from '../../lib/types';
import type { UploadedDocument } from '../../lib/api/documents';

/* Local to onboarding — not shared types. Assembled into a real `Business` by the route
 * only once verification documents are submitted, mirroring QuotationDraftInput.
 *
 * The OnboardingStep ids name what each step holds:
 *   LOCATION    = step 1, "Where you operate"  -> LocationDraft
 *   BUSINESS    = step 2, "Your business"      -> BusinessDraft
 *   CREDENTIALS = step 3, "Credentials"        -> uploads (held server-side, see DocumentsScreen)
 */

export interface LocationDraft {
  signupIntent: SignupIntent;
  /** The base city. Always the first entry of `serviceAreas`. */
  city: string;
  province: string;
  serviceAreas: string[];
}

export interface BusinessDraft {
  registeredName: string;
  businessType: BusinessType;
  category: string;
  contactPerson: string;
  contactMobile: string;
  capabilities: string[];
}

/** What is on the server by the time the step submits: the files themselves were uploaded
 *  one by one as they were picked, so this only records what is there. */
export interface DocumentsDraft {
  /** DTI certificate for a sole proprietorship, SEC for a partnership or corporation, CDA for a cooperative. */
  registrationDoc: UploadedDocument;
  birDoc: UploadedDocument;
  /** Optional — not needed to get verified, relevant only for reaching Tier 3 sooner. */
  mayorsPermit: UploadedDocument | null;
}

/** Called when a field is committed (text on blur, choices on change) so the route can save
 *  the draft. Carries only what changed. */
export type SaveDraft<T> = (patch: Partial<T>) => void;

export interface LocationProps {
  step: Extract<OnboardingStep, 'LOCATION'>;
  initial?: Partial<LocationDraft>;
  onContinue: (draft: LocationDraft) => void;
  onSave?: SaveDraft<LocationDraft>;
}

export interface BusinessProps {
  step: Extract<OnboardingStep, 'BUSINESS'>;
  initial?: Partial<BusinessDraft>;
  onContinue: (draft: BusinessDraft) => void;
  onBack: () => void;
  onSave?: SaveDraft<BusinessDraft>;
}

export interface DocumentsProps {
  step: Extract<OnboardingStep, 'CREDENTIALS'>;
  business: BusinessDraft;
  onSubmit: (draft: DocumentsDraft) => void;
  onBack: () => void;
}

export interface ArrivalProps {
  step: Extract<OnboardingStep, 'ARRIVAL'>;
  business: Business;
  documents: DocumentsDraft;
  onEnterApp: () => void;
}

/** `notice` is a quiet line above the bottom bar, e.g. that progress couldn't be saved. */
export type OnboardingProps = (LocationProps | BusinessProps | DocumentsProps | ArrivalProps) & { notice?: string | null };

export type FormStep = Extract<OnboardingStep, 'LOCATION' | 'BUSINESS' | 'CREDENTIALS'>;

export interface ArrivalTimelineStep {
  title: string;
  when: string;
  body: string;
  done: boolean;
}
