import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { color, space } from '../components/ui/tokens';
import { ErrorState } from '../components/ui/ErrorState';
import { SkeletonBlock } from '../components/ui/Skeleton';
import SavedRequests from '../features/saved/SavedRequests';
import type { FeedBuyer } from '../features/home-feed/types';
import { ApiError } from '../lib/api/client';
import { getBusiness } from '../lib/api/businesses';
import { getMe } from '../lib/api/me';
import { listSavedRequirements, unsaveRequirement } from '../lib/api/requirements';
import type { Business, BusinessId, Requirement } from '../lib/types';

interface SavedData {
  viewer: Business | null;
  requirements: Requirement[];
  buyers: Record<BusinessId, FeedBuyer>;
}

export default function SavedRoute() {
  const router = useRouter();
  const [data, setData] = useState<SavedData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [me, requirements] = await Promise.all([getMe(), listSavedRequirements()]);
      const buyerIds = Array.from(new Set(requirements.map((r) => r.buyerId)));
      const buyers = await Promise.all(buyerIds.map((id) => getBusiness(id)));
      setData({ viewer: me.business, requirements, buyers: Object.fromEntries(buyers.map((b) => [b.id, b])) });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your saved requests.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas, padding: space.lg }}>
        <ErrorState message={error} onRetry={load} />
      </View>
    );
  }
  if (!data) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: color.canvas }} contentContainerStyle={{ padding: space.lg, gap: space.md }}>
        <SkeletonBlock height={32} width={160} />
        <SkeletonBlock height={220} width="100%" />
      </ScrollView>
    );
  }
  if (!data.viewer) return <Redirect href="/onboarding" />;

  const refOf = (id: string) => data.requirements.find((r) => r.id === id)?.ref;

  return (
    <SavedRequests
      requirements={data.requirements}
      buyers={data.buyers}
      onBrowse={() => router.push('/home')}
      onOpenRequirement={(id) => {
        const ref = refOf(id);
        if (ref) router.push({ pathname: '/requirement', params: { ref } });
      }}
      onSubmitQuotation={(id) => {
        const ref = refOf(id);
        if (ref) router.push({ pathname: '/submit-quotation', params: { ref } });
      }}
      onUnsave={async (id) => {
        const ref = refOf(id);
        if (!ref) return;
        const before = data;
        // Drop it from the list straight away; put it back if the server refuses.
        setData({ ...data, requirements: data.requirements.filter((r) => r.id !== id) });
        try {
          await unsaveRequirement(ref);
        } catch {
          setData(before);
        }
      }}
    />
  );
}
