// app/admin/audit.tsx
// Every admin decision: who, when, which business, the outcome and, for a rejection, the reason.
// Newest first, filterable by admin and by outcome. Read-only by construction: the table behind it
// refuses UPDATE, DELETE and TRUNCATE, and the API has no route that writes to it except the
// decision itself.
import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { color, font, fontSize, layout, lineHeight, radius, space } from '../../components/ui/tokens';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { FeedButton } from '../../features/home-feed/components/FeedButton';
import { AdminPage, Segmented, StatusChip } from '../../features/admin/ui';
import { formatDateTime } from '../../features/admin/format';
import { getAudit, type AuditEntry, type AuditPage } from '../../lib/api/admin';
import { ApiError } from '../../lib/api/client';
import { plural } from '../../lib/plural';

type OutcomeFilter = 'ALL' | 'APPROVED' | 'REJECTED';

export default function AdminAuditRoute() {
  const router = useRouter();
  const [outcome, setOutcome] = useState<OutcomeFilter>('ALL');
  const [admin, setAdmin] = useState<string>('ALL');
  const [page, setPage] = useState<AuditPage | null>(null);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const filter = { admin: admin === 'ALL' ? undefined : admin, outcome: outcome === 'ALL' ? undefined : outcome };

  useEffect(() => {
    let stale = false;
    setError(null);
    getAudit(filter).then(
      (p) => {
        if (stale) return;
        setPage(p);
        setEntries(p.entries);
      },
      (err) => {
        if (!stale) setError(err instanceof ApiError ? err.message : 'Could not load the audit log.');
      },
    );
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome, admin, attempt]);

  const loadMore = useCallback(async () => {
    const last = entries[entries.length - 1];
    if (!last) return;
    setLoadingMore(true);
    try {
      const next = await getAudit({ ...filter, before: last.sequence });
      setEntries((cur) => [...cur, ...next.entries]);
      setPage((cur) => (cur ? { ...cur, hasMore: next.hasMore } : cur));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load more.');
    } finally {
      setLoadingMore(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, outcome, admin]);

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    setPage(null);
    set(v);
  };

  return (
    <AdminPage title="Audit log" subtitle="Every approval and rejection, newest first. Nothing here can be edited or deleted.">
      <View style={styles.filters}>
        <Segmented
          value={outcome}
          onChange={reset(setOutcome)}
          options={[
            { key: 'ALL' as OutcomeFilter, label: 'All outcomes' },
            { key: 'APPROVED' as OutcomeFilter, label: 'Approved' },
            { key: 'REJECTED' as OutcomeFilter, label: 'Rejected' },
          ]}
        />
        {page && page.admins.length > 1 && (
          <Segmented
            value={admin}
            onChange={reset(setAdmin)}
            options={[{ key: 'ALL', label: 'All admins' }, ...page.admins.map((a) => ({ key: a.id, label: a.email }))]}
          />
        )}
      </View>

      {error ? (
        <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : !page ? (
        <SkeletonBlock height={240} width="100%" />
      ) : entries.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{page.total === 0 && outcome === 'ALL' && admin === 'ALL' ? 'No decision has been recorded yet' : 'Nothing matches these filters'}</Text>
          <Text style={styles.emptyBody}>Each approval or rejection appears here the moment it is made.</Text>
        </View>
      ) : (
        <View>
          <Text style={styles.count}>{`${plural(page.total, 'decision')}${outcome !== 'ALL' || admin !== 'ALL' ? ' match' : ''}`}</Text>
          <View style={styles.list}>
            {entries.map((e, i) => (
              <View key={e.id} style={[styles.row, i === entries.length - 1 ? { borderBottomWidth: 0 } : null]}>
                <View style={styles.main}>
                  <Pressable onPress={() => router.push({ pathname: '/admin/verification', params: { id: e.businessId } })} accessibilityRole="link" style={{ minHeight: layout.minTouchTarget - space.md, justifyContent: 'center' }}>
                    <Text style={styles.name} numberOfLines={2}>{e.businessName}</Text>
                  </Pressable>
                  {e.reason ? <Text style={styles.reason}>“{e.reason}”</Text> : null}
                  <Text style={styles.by}>
                    by {e.adminEmail}
                    {e.backfilled ? ' · reconstructed from the business record' : ''}
                  </Text>
                </View>
                <View style={styles.right}>
                  <StatusChip status={e.outcome === 'APPROVED' ? 'VERIFIED' : 'REJECTED'} label={e.outcome === 'APPROVED' ? 'Approved' : 'Rejected'} />
                  <Text style={styles.time}>{formatDateTime(e.at)}</Text>
                  <Text style={styles.seq}>{`#${e.sequence}`}</Text>
                </View>
              </View>
            ))}
          </View>
          {page.hasMore && (
            <View style={{ marginTop: space.lg, alignItems: 'flex-start' }}>
              <FeedButton label={loadingMore ? 'Loading…' : 'Load older decisions'} variant="outline" disabled={loadingMore} onPress={loadMore} />
            </View>
          )}
        </View>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  filters: { gap: space.md },
  count: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint, marginBottom: space.sm },
  list: { borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, paddingHorizontal: space.xl, paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: color.borderFaint },
  main: { flex: 1, flexBasis: 260, minWidth: 0, gap: space.xs },
  name: { fontFamily: font.bodySemi, fontSize: fontSize.md, lineHeight: lineHeight.md, color: color.ink },
  reason: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  by: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  right: { alignItems: 'flex-end', gap: space.xs },
  time: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkMuted },
  seq: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.xl, paddingHorizontal: space.xl, paddingVertical: space.xxl, gap: space.xs },
  emptyTitle: { fontFamily: font.bodySemi, fontSize: fontSize.md, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted },
});
