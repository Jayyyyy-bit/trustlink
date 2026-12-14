import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { color, space } from '../components/ui/tokens';
import { ErrorState } from '../components/ui/ErrorState';
import { SkeletonBlock } from '../components/ui/Skeleton';
import Onboarding from '../features/onboarding/Onboarding';
import type { LocationDraft, BusinessDraft, DocumentsDraft } from '../features/onboarding/Onboarding';
import { NCR_PROVINCE } from '../features/onboarding/ncr';
import { USE_MOCK_DATA } from '../lib/api/flags';
import { ApiError } from '../lib/api/client';
import { createBusiness } from '../lib/api/businesses';
import { getDraft, patchDraft, type DraftData, type DraftStep } from '../lib/api/onboardingDraft';
import type { Business, BusinessType, OnboardingStep, SignupIntent } from '../lib/types';

// Steps, in order: LOCATION (where you operate), BUSINESS (your business), CREDENTIALS
// (documents). See features/onboarding/types.ts.

const SAVE_RETRY_MS = 5000;
const BUSINESS_TYPE_VALUES: BusinessType[] = ['SOLE_PROP', 'PARTNERSHIP', 'CORPORATION', 'COOPERATIVE'];
const INTENT_VALUES: SignupIntent[] = ['FIND_SUPPLIERS', 'FIND_WORK', 'BOTH'];

type PartialLocation = Partial<LocationDraft>;
type PartialBusiness = Partial<BusinessDraft>;

const isLocationComplete = (p: PartialLocation): p is LocationDraft =>
  !!p.city && !!p.province && !!p.signupIntent && !!p.serviceAreas && p.serviceAreas.length > 0;

const isBusinessComplete = (p: PartialBusiness): p is BusinessDraft =>
  !!p.registeredName && !!p.businessType && !!p.category && !!p.contactPerson && !!p.contactMobile && !!p.capabilities && p.capabilities.length > 0;

/** Turns what the server stored into the two partial drafts and the step to land on. Anything
 *  that no longer makes sense (a step whose earlier step isn't filled in) falls back to the
 *  first step that is missing something. */
function restore(data: DraftData, savedStep: DraftStep): { location: PartialLocation; business: PartialBusiness; step: DraftStep } {
  const location: PartialLocation = {};
  if (data.city) {
    location.city = data.city;
    location.province = NCR_PROVINCE;
    location.serviceAreas = [data.city, ...(data.serviceAreas ?? []).filter((a) => a !== data.city)];
  }
  location.signupIntent = INTENT_VALUES.find((v) => v === data.signupIntent) ?? 'BOTH';

  const business: PartialBusiness = {};
  if (data.registeredName) business.registeredName = data.registeredName;
  const type = BUSINESS_TYPE_VALUES.find((v) => v === data.businessType);
  if (type) business.businessType = type;
  if (data.category) business.category = data.category;
  if (data.contactPerson) business.contactPerson = data.contactPerson;
  if (data.contactMobile) business.contactMobile = data.contactMobile;
  if (data.capabilities?.length) business.capabilities = data.capabilities;

  let step = savedStep;
  if (step !== 'LOCATION' && !isLocationComplete(location)) step = 'LOCATION';
  if (step === 'CREDENTIALS' && !isBusinessComplete(business)) step = 'BUSINESS';
  return { location, business, step };
}

export default function OnboardingRoute() {
  const router = useRouter();
  const [step, setStep] = useState<OnboardingStep>('LOCATION');
  const [location, setLocation] = useState<PartialLocation>({});
  const [business, setBusiness] = useState<PartialBusiness>({});
  const [documents, setDocuments] = useState<DocumentsDraft | null>(null);
  const [created, setCreated] = useState<Business | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(USE_MOCK_DATA);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const submitting = useRef(false);

  /* ─── Draft: load on open ─────────────────────────── */

  const loadDraft = useCallback(async () => {
    if (USE_MOCK_DATA) return;
    setLoadError(null);
    try {
      const draft = await getDraft();
      if (draft) {
        const restored = restore(draft.data, draft.step);
        setLocation(restored.location);
        setBusiness(restored.business);
        setStep(restored.step);
      }
      setLoaded(true);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load your progress.');
    }
  }, []);

  useEffect(() => {
    loadDraft();
  }, [loadDraft]);

  /* ─── Draft: save as they go ──────────────────────── */
  // Saves go out one at a time, and anything asked for while one is in flight is merged and
  // sent right after. If one fails (connection dropped), it stays queued and is retried on the
  // next save and on a timer, so a flaky connection costs nothing but a quiet notice.

  const pending = useRef<{ step?: DraftStep; data: DraftData }>({ data: {} });
  const flushing = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      while (pending.current.step !== undefined || Object.keys(pending.current.data).length > 0) {
        const body = pending.current;
        pending.current = { data: {} };
        try {
          await patchDraft(body);
          setSaveFailed(false);
        } catch (err) {
          // The server refused this content (not the connection): resending can't help.
          if (err instanceof ApiError && err.status >= 400 && err.status < 500) continue;
          pending.current = { step: pending.current.step ?? body.step, data: { ...body.data, ...pending.current.data } };
          setSaveFailed(true);
          if (retryTimer.current) clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(flush, SAVE_RETRY_MS);
          return;
        }
      }
    } finally {
      flushing.current = false;
    }
  }, []);

  const queueSave = useCallback(
    (body: { step?: DraftStep; data?: DraftData }) => {
      if (USE_MOCK_DATA) return;
      pending.current = { step: body.step ?? pending.current.step, data: { ...pending.current.data, ...body.data } };
      flush();
    },
    [flush],
  );

  useEffect(() => () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
  }, []);

  const saveLocation = useCallback(
    (patch: PartialLocation) => {
      setLocation((prev) => ({ ...prev, ...patch }));
      queueSave({ data: patch });
    },
    [queueSave],
  );

  const saveBusiness = useCallback(
    (patch: PartialBusiness) => {
      setBusiness((prev) => ({ ...prev, ...patch }));
      queueSave({ data: patch });
    },
    [queueSave],
  );

  const goTo = (next: DraftStep, data?: DraftData) => {
    setStep(next);
    queueSave({ step: next, data });
  };

  /* ─── Rendering ───────────────────────────────────── */

  if (loadError) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas, padding: space.lg }}>
        <ErrorState message={loadError} onRetry={loadDraft} />
      </View>
    );
  }

  if (!loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas, padding: space.xl, gap: space.md }}>
        <SkeletonBlock width={280} height={32} />
        <SkeletonBlock width="100%" height={120} />
        <SkeletonBlock width="100%" height={220} />
      </View>
    );
  }

  const notice = saveFailed ? "Couldn't save your progress just now. Keep going — we'll keep trying." : null;

  if (step === 'ARRIVAL' && created && documents) {
    return <Onboarding step="ARRIVAL" business={created} documents={documents} onEnterApp={() => router.replace('/home')} />;
  }

  // Never show a step whose earlier steps are empty (e.g. a stale link into a later step).
  const visibleStep: OnboardingStep =
    step === 'ARRIVAL' || !isLocationComplete(location) ? 'LOCATION' : step === 'CREDENTIALS' && !isBusinessComplete(business) ? 'BUSINESS' : step;

  let content;
  if (visibleStep === 'CREDENTIALS' && isLocationComplete(location) && isBusinessComplete(business)) {
    const loc = location;
    const biz = business;
    content = (
      <Onboarding
        step="CREDENTIALS"
        business={biz}
        notice={notice}
        onSubmit={async (draft) => {
          if (submitting.current) return;
          submitting.current = true;
          setSubmitError(null);

          if (USE_MOCK_DATA) {
            // Hashing, verification, and persistence are server-side. This mock stands in
            // for that response — the assembled Business is a placeholder.
            setCreated({
              id: 'biz-pending',
              registeredName: biz.registeredName,
              displayName: null,
              businessType: biz.businessType,
              category: biz.category,
              city: loc.city,
              province: loc.province,
              contactPerson: biz.contactPerson,
              contactMobile: biz.contactMobile,
              capabilities: biz.capabilities,
              serviceAreas: loc.serviceAreas,
              credibility: {
                status: 'PENDING',
                verifiedAt: null,
                recheckDueAt: null,
                tier: null,
                requirementsPosted: 0,
                requirementsAwarded: 0,
                quotationsSubmitted: 0,
                quotationsAwarded: 0,
              },
              profileCompletionPct: 100,
              memberSinceYear: new Date().getFullYear(),
            });
            setDocuments(draft);
            setStep('ARRIVAL');
            submitting.current = false;
            return;
          }

          try {
            const made = await createBusiness({
              registeredName: biz.registeredName,
              displayName: null,
              businessType: biz.businessType,
              category: biz.category,
              city: loc.city,
              province: loc.province,
              contactPerson: biz.contactPerson,
              contactMobile: biz.contactMobile,
              capabilities: biz.capabilities,
              serviceAreas: loc.serviceAreas,
            });
            // The server deleted the draft with this; don't send a save that would fail.
            pending.current = { data: {} };
            setCreated(made);
            setDocuments(draft);
            setStep('ARRIVAL');
          } catch (err) {
            setSubmitError(err instanceof ApiError ? err.message : 'Could not submit your business for verification. Try again.');
          } finally {
            submitting.current = false;
          }
        }}
        onBack={() => goTo('BUSINESS')}
      />
    );
  } else if (visibleStep === 'BUSINESS') {
    content = (
      <Onboarding
        step="BUSINESS"
        initial={business}
        notice={notice}
        onSave={saveBusiness}
        onContinue={(draft) => {
          setBusiness(draft);
          goTo('CREDENTIALS', draft);
        }}
        onBack={() => goTo('LOCATION')}
      />
    );
  } else {
    content = (
      <Onboarding
        step="LOCATION"
        initial={location}
        notice={notice}
        onSave={saveLocation}
        onContinue={(draft) => {
          setLocation(draft);
          goTo('BUSINESS', draft);
        }}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {content}
      {submitError && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: space.lg, zIndex: 10 }}>
          <ErrorState message={submitError} />
        </View>
      )}
    </View>
  );
}
