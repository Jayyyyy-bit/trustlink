// app/admin/index.tsx
// Admin dashboard: what needs attention (the verification queue), and headline counts for the
// platform. Counts only.
import { useCallback, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { color, font, fontSize, lineHeight, radius, space } from '../../components/ui/tokens';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { FeedButton } from '../../features/home-feed/components/FeedButton';
import { AdminPage, Card, Figure } from '../../features/admin/ui';
import { formatDateTime } from '../../features/admin/format';
import { getDashboard, type Dashboard } from '../../lib/api/admin';
import { ApiError } from '../../lib/api/client';
import { plural } from '../../lib/plural';

function waited(iso: string | null): string {
  if (!iso) return '';
  const hours = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 3600000));
  if (hours < 1) return 'less than an hour';
  if (hours < 48) return plural(hours, 'hour');
  return plural(Math.floor(hours / 24), 'day');
}

const OUTCOME: Record<string, string> = { VERIFIED: 'Approved', REJECTED: 'Rejected' };

export default function AdminDashboardRoute() {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await getDashboard());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load the dashboard.');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (error) {
    return (
      <AdminPage title="Dashboard">
        <ErrorState message={error} onRetry={load} />
      </AdminPage>
    );
  }
  if (!data) {
    return (
      <AdminPage title="Dashboard">
        <SkeletonBlock height={160} width="100%" />
        <SkeletonBlock height={120} width="100%" />
      </AdminPage>
    );
  }

  const v = data.verification;
  const req = data.requirements;
  const quo = data.quotations;
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

  return (
    <AdminPage title="Dashboard" subtitle="How the platform is doing, and what needs you.">
      <Card label="Needs attention">
        <View style={styles.attention}>
          <View style={{ flex: 1, minWidth: 220, gap: space.xs }}>
            <Text style={styles.big}>{v.pending}</Text>
            <Text style={styles.attentionLabel}>
              {v.pending === 0 ? 'No businesses waiting for verification' : `${plural(v.pending, 'business', 'businesses')} waiting for verification`}
            </Text>
            {v.pending > 0 && v.oldestPendingSubmittedAt && (
              <Text style={styles.muted}>The oldest has waited {waited(v.oldestPendingSubmittedAt)}.</Text>
            )}
          </View>
          <FeedButton label={v.pending > 0 ? 'Review the queue' : 'Open verification'} variant="primary" onPress={() => router.push('/admin/verification')} />
        </View>
      </Card>

      <Card label="Businesses">
        <View style={styles.figures}>
          <Figure value={data.businesses.total} label="Total" />
          <Figure value={v.verified} label="Verified" outcome />
          <Figure value={v.pending} label="Pending" />
          <Figure value={v.rejected} label="Rejected" />
          <Figure value={v.expired} label="Verification expired" />
        </View>
      </Card>

      <View style={styles.pair}>
        <Card label="Accounts" style={{ flex: 1, minWidth: 280 }}>
          <View style={styles.figures}>
            <Figure value={data.accounts.business} label="Business accounts" />
            <Figure value={data.accounts.withoutBusiness} label="Not finished onboarding" />
            <Figure value={data.accounts.admin} label="Admins" />
          </View>
        </Card>
        <Card label="Marketplace" style={{ flex: 1, minWidth: 280 }}>
          <View style={styles.figures}>
            <Figure value={req.OPEN ?? 0} label="Open requests" />
            <Figure value={req.AWARDED ?? 0} label="Awarded" outcome />
            <Figure value={sum(quo)} label="Quotations" />
          </View>
        </Card>
      </View>

      <Card label="Recent decisions">
        {data.recentDecisions.length === 0 ? (
          <Text style={styles.muted}>No verification has been decided yet.</Text>
        ) : (
          data.recentDecisions.map((d) => (
            <Pressable
              key={d.id}
              onPress={() => router.push({ pathname: '/admin/verification', params: { id: d.id } })}
              accessibilityRole="link"
              style={({ pressed }) => [styles.decision, pressed ? { backgroundColor: color.surfaceSunken } : null]}
            >
              <Text style={styles.decisionName} numberOfLines={1}>{d.name}</Text>
              <Text style={[styles.decisionStatus, { color: d.status === 'VERIFIED' ? color.primary : color.danger }]}>{OUTCOME[d.status] ?? d.status}</Text>
              <Text style={styles.decisionTime}>{formatDateTime(d.reviewedAt)}</Text>
            </Pressable>
          ))
        )}
      </Card>
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  attention: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.lg },
  big: { fontFamily: font.display, fontSize: fontSize.display, lineHeight: lineHeight.display, color: color.primary },
  attentionLabel: { fontFamily: font.bodySemi, fontSize: fontSize.md, color: color.ink },
  muted: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  decision: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: color.borderFaint, borderRadius: radius.sm },
  decisionName: { flex: 1, fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink },
  decisionStatus: { fontFamily: font.bodyMedium, fontSize: fontSize.sm },
  decisionTime: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
});
