import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { color, space } from '../components/ui/tokens';
import { ErrorState } from '../components/ui/ErrorState';
import { SkeletonBlock } from '../components/ui/Skeleton';
import MyRequirements from '../features/my-requirements/MyRequirements';
import { ApiError } from '../lib/api/client';
import { getMe } from '../lib/api/me';
import { listMyRequirements } from '../lib/api/requirements';
import type { Business, Requirement } from '../lib/types';

export default function MyRequirementsRoute() {
  const router = useRouter();
  const [data, setData] = useState<{ viewer: Business | null; requirements: Requirement[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [me, requirements] = await Promise.all([getMe(), listMyRequirements()]);
      setData({ viewer: me.business, requirements });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your requests.');
    }
  }, []);

  // On focus: a request posted from here or elsewhere should be there on return.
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
  if (!data) return <ListSkeleton />;
  if (!data.viewer) return <Redirect href="/onboarding" />;

  return (
    <MyRequirements
      requirements={data.requirements}
      onPostRequirement={() => router.push('/post-requirement')}
      onOpenRequirement={(id) => {
        const ref = data.requirements.find((r) => r.id === id)?.ref;
        if (ref) router.push({ pathname: '/requirement', params: { ref } });
      }}
    />
  );
}

function ListSkeleton() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.canvas }} contentContainerStyle={{ padding: space.lg, gap: space.md }}>
      <SkeletonBlock height={32} width={200} />
      <SkeletonBlock height={96} width="100%" />
      <SkeletonBlock height={96} width="100%" />
    </ScrollView>
  );
}
