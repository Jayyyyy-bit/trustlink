import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { color, space } from '../components/ui/tokens';
import { ErrorState } from '../components/ui/ErrorState';
import BusinessProfile from '../features/business-profile/BusinessProfile';
import { BusinessProfileSkeleton } from '../features/business-profile/BusinessProfileSkeleton';
import { mockBusiness } from '../features/business-profile/mock';
import { USE_MOCK_DATA } from '../lib/api/flags';
import { ApiError } from '../lib/api/client';
import { getBusiness, updateMyBusiness } from '../lib/api/businesses';
import { getMe } from '../lib/api/me';
import { ResubmitPanel } from '../features/business-profile/components/ResubmitPanel';
import { listBusinessRequirements } from '../lib/api/requirements';
import type { Business, Requirement } from '../lib/types';

export default function BusinessRoute() {
  const { dev, id } = useLocalSearchParams<{ dev?: string; id?: string }>();
  const router = useRouter();

  const [business, setBusiness] = useState<Business | null>(USE_MOCK_DATA ? mockBusiness : null);
  const [error, setError] = useState<string | null>(null);
  // Whether the profile being shown is the signed-in business's own. Decided by the server's
  // answer to "who am I", never by the URL.
  const [openRequirements, setOpenRequirements] = useState<Requirement[] | undefined>(undefined);
  const [own, setOwn] = useState<Business | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const load = useCallback(async () => {
    if (USE_MOCK_DATA || !id) return;
    setError(null);
    setBusiness(null);
    try {
      const [shown, me, open] = await Promise.all([getBusiness(id), getMe(), listBusinessRequirements(id)]);
      setOpenRequirements(open);
      // `shown` is the public view (what the preview must show); `own` also carries your
      // private activity counts, for the owner view.
      setOwn(me.business?.id === shown.id ? me.business : null);
      setBusiness(shown);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load this business profile.');
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load, reloadToken]);

  if (!USE_MOCK_DATA) {
    if (!id) {
      return (
        <View style={{ flex: 1, backgroundColor: color.canvas, padding: space.lg }}>
          <ErrorState message="No business specified." />
        </View>
      );
    }
    if (error) {
      return (
        <View style={{ flex: 1, backgroundColor: color.canvas, padding: space.lg }}>
          <ErrorState message={error} onRetry={() => setReloadToken((n) => n + 1)} />
        </View>
      );
    }
    if (!business) {
      return (
        <ScrollView style={{ flex: 1, backgroundColor: color.canvas }}>
          <BusinessProfileSkeleton />
        </ScrollView>
      );
    }
  }

  const resolved = business ?? mockBusiness;
  // Open requests come from the server only; the mock previews have none.
  const openProps = USE_MOCK_DATA
    ? {}
    : {
        openRequirements,
        onOpenRequirement: (requirementRef: string) => router.push({ pathname: '/requirement', params: { ref: requirementRef } }),
      };

  if (!USE_MOCK_DATA && !dev && own) {
    if (previewing) {
      return <BusinessProfile state="PREVIEW" business={resolved} onExitPreview={() => setPreviewing(false)} {...openProps} />;
    }
    return (
      <BusinessProfile
        state="OWNER"
        business={own}
        {...openProps}
        notice={<ResubmitPanel businessType={own.businessType} onResubmitted={() => setReloadToken((n) => n + 1)} />}
        // The server saves only these two. The rest stays read-only until it can persist them.
        editable={['capsAreas']}
        onSave={async (next) => {
          try {
            await updateMyBusiness({ capabilities: next.capabilities, serviceAreas: next.serviceAreas });
          } catch (err) {
            throw new Error(err instanceof ApiError ? err.message : 'Could not save your changes. Try again.');
          }
        }}
        onPreview={() => setPreviewing(true)}
      />
    );
  }

  if (dev === 'owner') {
    return (
      <BusinessProfile
        state="OWNER"
        business={resolved}
        onPreview={() => router.push({ pathname: '/business', params: { dev: 'preview', id } })}
      />
    );
  }

  if (dev === 'preview') {
    return (
      <BusinessProfile
        state="PREVIEW"
        business={resolved}
        onExitPreview={() => router.push({ pathname: '/business', params: { dev: 'owner', id } })}
      />
    );
  }

  if (dev === 'canmessage') {
    return <BusinessProfile state="VISITOR" business={resolved} canMessage />;
  }

  return <BusinessProfile state="VISITOR" business={resolved} canMessage={false} {...openProps} />;
}
