import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { color, space } from '../components/ui/tokens';
import { ErrorState } from '../components/ui/ErrorState';
import HomeFeed from '../features/home-feed/HomeFeed';
import { HomeFeedSkeleton } from '../features/home-feed/HomeFeedSkeleton';
import type { FeedBuyer } from '../features/home-feed/types';
import { ApiError } from '../lib/api/client';
import { getMe } from '../lib/api/me';
import {
  listMyRequirements,
  listRecentlyClosed,
  listRequirements,
  listSavedRequirements,
  saveRequirement,
  unsaveRequirement,
} from '../lib/api/requirements';
import { getBusinesses } from '../lib/api/businesses';
import { getMyQuotations } from '../lib/api/quotations';
import type { Business, BusinessId, Requirement } from '../lib/types';

interface HomeData {
  /** Null when the account hasn't finished onboarding. */
  viewer: Business | null;
  requirements: Requirement[];
  myRequirements: Requirement[];
  recentlyClosed: Requirement[];
  savedIds: Set<string>;
  /** Requests the viewer has a live (not withdrawn) quotation on. */
  quotedIds: Set<string>;
  requirementBuyers: Record<BusinessId, FeedBuyer>;
}

export default function HomeRoute() {
  const router = useRouter();
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [me, requirements, myRequirements, recentlyClosed, saved, mine] = await Promise.all([
        getMe(),
        listRequirements(),
        listMyRequirements(),
        listRecentlyClosed(),
        listSavedRequirements(),
        getMyQuotations(),
      ]);
      const buyerIds = Array.from(new Set([...requirements, ...recentlyClosed].map((r) => r.buyerId)));
      setData({
        viewer: me.business,
        requirements,
        myRequirements,
        recentlyClosed,
        savedIds: new Set(saved.map((r) => r.id)),
        quotedIds: new Set(mine.quotations.filter((q) => q.status !== 'WITHDRAWN').map((q) => q.requirementId)),
        requirementBuyers: await getBusinesses(buyerIds),
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your home feed.');
    }
  }, []);

  // On focus, not mount: this screen stays mounted underneath the others, so coming back
  // after posting a requirement has to pick it up.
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
      <ScrollView style={{ flex: 1, backgroundColor: color.canvas }}>
        <HomeFeedSkeleton />
      </ScrollView>
    );
  }

  if (!data.viewer) return <Redirect href="/onboarding" />;

  // Every list on this screen can be opened, not only the feed.
  const refToByRequirementId = new Map(
    [...data.requirements, ...data.myRequirements, ...data.recentlyClosed].map((r) => [r.id, r.ref]),
  );

  const toggleSave = async (requirementId: string, save: boolean) => {
    const ref = refToByRequirementId.get(requirementId);
    if (!ref) return;
    const setSaved = (on: boolean) =>
      setData((prev) => {
        if (!prev) return prev;
        const savedIds = new Set(prev.savedIds);
        if (on) savedIds.add(requirementId);
        else savedIds.delete(requirementId);
        return { ...prev, savedIds };
      });
    // Show the change straight away; undo it if the server refuses.
    setSaved(save);
    try {
      await (save ? saveRequirement(ref) : unsaveRequirement(ref));
    } catch {
      setSaved(!save);
    }
  };

  return (
    <HomeFeed
      viewer={data.viewer}
      requirements={data.requirements}
      requirementBuyers={data.requirementBuyers}
      myRequirements={data.myRequirements}
      recentlyClosed={data.recentlyClosed}
      // No messaging endpoint yet. A thread only exists after an award, and nothing can be
      // awarded yet either, so "no conversations" is the true state.
      messageThreads={[]}
      messagesByThread={{}}
      savedIds={data.savedIds}
      quotedIds={data.quotedIds}
      onToggleSave={toggleSave}
      onManageRequirements={() => router.push('/requirements')}
      onViewProfile={() => router.push({ pathname: '/business', params: { id: data.viewer!.id } })}
      onEditCapabilities={() => router.push({ pathname: '/business', params: { id: data.viewer!.id } })}
      onPostRequirement={() => router.push('/post-requirement')}
      onSelectRequirement={(requirementId) => {
        const ref = refToByRequirementId.get(requirementId);
        if (ref) router.push({ pathname: '/requirement', params: { ref } });
      }}
      onSubmitQuotation={(requirementId) => {
        const ref = refToByRequirementId.get(requirementId);
        if (ref) router.push({ pathname: '/submit-quotation', params: { ref } });
      }}
    />
  );
}
