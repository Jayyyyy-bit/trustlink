// app/admin/verification.tsx
// Admin verification review. /admin/verification is the queue (pending, approved, rejected);
// /admin/verification?id=<businessId> is one business under review. Only accounts with the admin role can use it. A signed-in business account is refused
// here (and by the backend regardless, see backend/src/routes/admin.ts); someone with no session
// is sent to the admin sign-in.
import { useCallback, useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { color, font, fontSize, lineHeight, radius, space } from '../../components/ui/tokens';
import { FeedButton } from '../../features/home-feed/components/FeedButton';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import AdminQueue from '../../features/admin/AdminQueue';
import AdminReview from '../../features/admin/AdminReview';
import { approveBusiness, getReviewDetail, listBusinesses, rejectBusiness, type QueueItem, type ReviewDetail } from '../../lib/api/admin';
import type { ReviewTab } from '../../features/admin/AdminQueue';
import { ApiError } from '../../lib/api/client';
import { getMe } from '../../lib/api/me';

export default function AdminRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [detail, setDetail] = useState<ReviewDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<ReviewTab>('PENDING');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setActionError(null);
    try {
      const me = await getMe();
      setAdmin(me.isAdmin);
      if (!me.isAdmin) return;
      if (id) {
        setDetail(null);
        setDetail(await getReviewDetail(id));
      } else {
        setQueue(await listBusinesses(tab));
      }
    } catch (err) {
      // A dead session is normally sent to the sign-in by the session guard; this covers the
      // moment before that lands.
      if (err instanceof ApiError && err.status === 401) {
        setNeedsLogin(true);
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Could not load the review screen.');
    }
  }, [id, tab]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function decide(action: () => Promise<void>) {
    if (!id) return;
    setBusy(true);
    setActionError(null);
    try {
      await action();
      setDetail(await getReviewDetail(id));
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not save that decision.');
    } finally {
      setBusy(false);
    }
  }

  if (needsLogin) return <Redirect href="/admin/login" />;
  if (admin === false) {
    return (
      <View style={styles.refused}>
        <View style={styles.refusedCard}>
          <Text style={styles.refusedTitle}>This area is for Trustlink administrators</Text>
          <Text style={styles.refusedBody}>Your account is a business account, so it can't open the verification review.</Text>
          <FeedButton label="Back to home" variant="outline" onPress={() => router.replace('/home')} />
        </View>
      </View>
    );
  }
  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas, padding: space.lg }}>
        <ErrorState message={error} onRetry={load} />
      </View>
    );
  }

  if (id) {
    if (!detail) return <Loading />;
    return (
      <AdminReview
        key={detail.id + detail.status}
        detail={detail}
        busy={busy}
        error={actionError}
        onBack={() => {
          setQueue(null);
          if (router.canGoBack()) router.back();
          else router.replace('/admin/verification');
        }}
        onApprove={() => decide(() => approveBusiness(id))}
        onReject={(reason) => decide(() => rejectBusiness(id, reason))}
      />
    );
  }

  if (!queue) return <Loading />;
  return (
    <AdminQueue
      items={queue}
      tab={tab}
      onChangeTab={(next) => {
        setQueue(null);
        setTab(next);
      }}
      onOpen={(businessId) => router.push({ pathname: '/admin/verification', params: { id: businessId } })}
    />
  );
}

function Loading() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.canvas }} contentContainerStyle={{ padding: space.lg, gap: space.md }}>
      <SkeletonBlock height={32} width={240} />
      <SkeletonBlock height={220} width="100%" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  refused: { flex: 1, backgroundColor: color.canvas, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  refusedCard: { width: '100%', maxWidth: 440, borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.xl, padding: space.xl, gap: space.sm, alignItems: 'flex-start' },
  refusedTitle: { fontFamily: font.display, fontSize: fontSize.lg, color: color.ink },
  refusedBody: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted, marginBottom: space.sm },
});
