import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { color, layout, space } from '../components/ui/tokens';
import { ErrorState } from '../components/ui/ErrorState';
import { SkeletonBlock } from '../components/ui/Skeleton';
import PostRequirement from '../features/post-requirement/PostRequirement';
import type {
  RequirementDetailsDraft,
  RequirementDeliveryDraft,
  RequirementClosingDraft,
} from '../features/post-requirement/PostRequirement';
import { VerificationGate } from '../features/post-requirement/VerificationGate';
import { mockPoster } from '../features/post-requirement/mock';
import { USE_MOCK_DATA } from '../lib/api/flags';
import { ApiError } from '../lib/api/client';
import { getMe } from '../lib/api/me';
import { createRequirement } from '../lib/api/requirements';
import type { Business, PostRequirementState, Requirement } from '../lib/types';

export default function PostRequirementRoute() {
  const router = useRouter();
  const [step, setStep] = useState<PostRequirementState>('DETAILS');
  const [details, setDetails] = useState<RequirementDetailsDraft | null>(null);
  const [delivery, setDelivery] = useState<RequirementDeliveryDraft | null>(null);
  const [closing, setClosing] = useState<RequirementClosingDraft | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const publishing = useRef(false);
  // Undefined while loading, null when the account hasn't finished onboarding.
  const [poster, setPoster] = useState<Business | null | undefined>(USE_MOCK_DATA ? mockPoster : undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadPoster = useCallback(async () => {
    if (USE_MOCK_DATA) return;
    setLoadError(null);
    try {
      setPoster((await getMe()).business);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load your business.');
    }
  }, []);

  useEffect(() => {
    loadPoster();
  }, [loadPoster]);

  if (loadError) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas, padding: space.lg }}>
        <ErrorState message={loadError} onRetry={loadPoster} />
      </View>
    );
  }

  if (poster === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas, alignItems: 'center', padding: layout.screenPadding }}>
        <View style={{ width: '100%', maxWidth: layout.maxWidth, gap: space.lg, paddingTop: space.xxxl }}>
          <SkeletonBlock width="60%" height={space.xxxl} />
          <SkeletonBlock width="100%" height={space.section} />
          <SkeletonBlock width="100%" height={layout.minTouchTarget} />
          <SkeletonBlock width="100%" height={layout.minTouchTarget} />
        </View>
      </View>
    );
  }

  if (poster === null) return <Redirect href="/onboarding" />;

  // Blocked here, not at publish: the backend only lets a VERIFIED business post.
  if (poster.credibility.status !== 'VERIFIED') {
    return (
      <VerificationGate
        status={poster.credibility.status}
        action="post"
        onViewStatus={() => router.push({ pathname: '/business', params: { id: poster.id } })}
        onBack={() => router.replace('/home')}
      />
    );
  }

  if (step === 'DELIVERY' && details) {
    return (
      <PostRequirement
        state="DELIVERY"
        poster={poster}
        details={details}
        initial={delivery ?? undefined}
        onContinue={(draft) => {
          setDelivery(draft);
          setStep('CLOSING');
        }}
        onBack={() => setStep('DETAILS')}
      />
    );
  }

  if (step === 'CLOSING' && details && delivery) {
    return (
      <PostRequirement
        state="CLOSING"
        poster={poster}
        details={details}
        delivery={delivery}
        initial={closing ?? undefined}
        onContinue={(draft) => {
          setClosing(draft);
          setStep('REVIEW');
        }}
        onBack={() => setStep('DELIVERY')}
      />
    );
  }

  if (step === 'REVIEW' && details && delivery && closing) {
    return (
      <View style={{ flex: 1 }}>
        <PostRequirement
          state="REVIEW"
          poster={poster}
          details={details}
          delivery={delivery}
          closing={closing}
          onBack={() => setStep('CLOSING')}
          onPublish={async (input) => {
            if (publishing.current) return;
            publishing.current = true;
            setPublishError(null);

            const deliverySite = {
              name: `${input.deliveryCity} delivery site`,
              address: input.deliveryAddress,
              accessHours: 'Not yet specified',
              accessNote: 'Add access hours and notes any time before closing.',
            };
            const deliveryWindow = `${input.deliveryWindowFrom} — ${input.deliveryWindowTo}`;

            if (USE_MOCK_DATA) {
              // Matching, alerting, and ledger recording are server-side. This mock stands in
              // for that response — the reference below is a placeholder, never derived from
              // `input` on the device.
              const requirement: Requirement = {
                id: 'req-new',
                ref: 'RQ-2026-0001',
                buyerId: poster.id,
                status: 'OPEN',
                category: input.category,
                title: input.title,
                scope: input.scope,
                specifications: input.specifications,
                quantity: input.quantity,
                budgetMin: input.budgetMin,
                budgetMax: input.budgetMax,
                deliverySite,
                deliveryWindow,
                attachments: input.attachments,
                closingAt: input.closingAt,
                publishedAt: new Date().toISOString(),
                quotationCount: 0,
                lastQuotationAt: null,
                awardedQuotationId: null,
              };
              setDetails(null);
              setDelivery(null);
              setClosing(null);
              setStep('DETAILS');
              publishing.current = false;
              router.push({ pathname: '/requirement', params: { ref: requirement.ref } });
              return;
            }

            try {
              const requirement = await createRequirement({
                category: input.category,
                title: input.title,
                scope: input.scope,
                specifications: input.specifications,
                quantity: input.quantity,
                budgetMin: input.budgetMin,
                budgetMax: input.budgetMax,
                deliverySite,
                deliveryWindow,
                attachments: input.attachments,
                closingAt: input.closingAt,
              });
              setDetails(null);
              setDelivery(null);
              setClosing(null);
              setStep('DETAILS');
              router.push({ pathname: '/requirement', params: { ref: requirement.ref, dev: 'sealed' } });
            } catch (err) {
              setPublishError(err instanceof ApiError ? err.message : 'Could not publish this request. Try again.');
            } finally {
              publishing.current = false;
            }
          }}
        />
        {publishError && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: space.lg, zIndex: 10 }}>
            <ErrorState message={publishError} />
          </View>
        )}
      </View>
    );
  }

  return (
    <PostRequirement
      state="DETAILS"
      poster={poster}
      initial={details ?? undefined}
      onContinue={(draft) => {
        setDetails(draft);
        setStep('DELIVERY');
      }}
    />
  );
}
