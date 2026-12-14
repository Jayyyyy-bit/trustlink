// app/admin/businesses.tsx
// Every business on the platform. Counts by status on top (live), then search and a status filter,
// then the list. Read-only: opening one shows the same record the verification screen does.
import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Search } from 'lucide-react-native';
import { color, font, fontSize, iconSize, layout, lineHeight, radius, space } from '../../components/ui/tokens';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { AdminPage, Segmented, StatusChip } from '../../features/admin/ui';
import { KpiTile } from '../../features/admin/charts';
import { formatDay } from '../../features/admin/format';
import { businessStatusLabel, businessTypeLabel } from '../../features/business-profile/format';
import { getDashboard, listBusinesses, type Dashboard, type DirectoryStatus, type QueueItem } from '../../lib/api/admin';
import { ApiError } from '../../lib/api/client';
import { plural } from '../../lib/plural';

export default function AdminBusinessesRoute() {
  const router = useRouter();
  const [status, setStatus] = useState<DirectoryStatus>('ALL');
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [counts, setCounts] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // The counts are decoration; if they fail the list still works.
  useEffect(() => {
    getDashboard().then(setCounts, () => {});
  }, [attempt]);

  // Search runs shortly after typing stops, so it isn't one request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  useEffect(() => {
    let stale = false;
    setError(null);
    listBusinesses(status, query).then(
      (rows) => {
        if (!stale) setItems(rows);
      },
      (err) => {
        if (!stale) setError(err instanceof ApiError ? err.message : 'Could not load businesses.');
      },
    );
    return () => {
      stale = true;
    };
  }, [status, query, attempt]);

  const v = counts?.verification;
  const pct = (n: number) => (counts && counts.businesses.total > 0 ? `${Math.round((n / counts.businesses.total) * 100)}% of all businesses` : ' ');
  const withCount = (label: string, n: number | undefined) => (n === undefined ? label : `${label} ${n}`);

  return (
    <AdminPage title="Businesses" subtitle="Everyone who has signed up as a business, and where their verification stands.">
      {counts && v && (
        <View style={styles.row}>
          <KpiTile label="Total" value={counts.businesses.total} hint={`${plural(counts.accounts.withoutBusiness, 'account')} still onboarding`} />
          <KpiTile label="Verified" value={v.verified} hint={pct(v.verified)} tone="ok" />
          <KpiTile label="Pending" value={v.pending} hint={pct(v.pending)} />
          <KpiTile label="Rejected or expired" value={v.rejected + v.expired} hint={pct(v.rejected + v.expired)} tone={v.rejected + v.expired > 0 ? 'bad' : undefined} />
        </View>
      )}

      <View style={styles.controls}>
        <View style={styles.search}>
          <Search size={iconSize.md} color={color.inkFaint} strokeWidth={1.75} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Search by business name"
            placeholderTextColor={color.inkFaint}
            style={styles.searchInput}
            accessibilityLabel="Search businesses"
          />
        </View>
        <Segmented
          value={status}
          onChange={(key) => {
            setItems(null);
            setStatus(key);
          }}
          options={[
            { key: 'ALL', label: 'All' },
            { key: 'PENDING', label: withCount('Pending', v?.pending) },
            { key: 'VERIFIED', label: withCount('Verified', v?.verified) },
            { key: 'REJECTED', label: withCount('Rejected', v?.rejected) },
            { key: 'EXPIRED', label: withCount('Expired', v?.expired) },
          ]}
        />
      </View>

      {error ? (
        <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : !items ? (
        <SkeletonBlock height={220} width="100%" />
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No businesses match</Text>
          <Text style={styles.emptyBody}>Try a different name or status.</Text>
        </View>
      ) : (
        <View>
          <Text style={styles.count}>{`${plural(items.length, 'business', 'businesses')}${items.length === 200 ? ', showing the first 200' : ''}`}</Text>
          <View style={styles.list}>
            {items.map((b, i) => (
              <Pressable
                key={b.id}
                onPress={() => router.push({ pathname: '/admin/verification', params: { id: b.id } })}
                accessibilityRole="link"
                accessibilityLabel={`${b.registeredName}, ${businessStatusLabel(b.status)}. Open record.`}
                style={({ pressed }) => [styles.item, i === items.length - 1 ? { borderBottomWidth: 0 } : null, pressed ? { backgroundColor: color.surfaceSunken } : null]}
              >
                <View style={styles.main}>
                  <Text style={styles.name} numberOfLines={2}>{b.registeredName}</Text>
                  <Text style={styles.meta} numberOfLines={2}>
                    {businessTypeLabel(b.businessType)} · {b.category} · {b.city}
                  </Text>
                </View>
                <View style={styles.right}>
                  <StatusChip status={b.status} label={businessStatusLabel(b.status)} />
                  <Text style={styles.date}>joined {formatDay(b.submittedAt)}</Text>
                </View>
                <ChevronRight size={iconSize.md} color={color.inkFaint} strokeWidth={1.75} />
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  controls: { gap: space.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: layout.minTouchTarget, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface, paddingHorizontal: space.md },
  searchInput: { flex: 1, paddingVertical: space.md, fontFamily: font.body, fontSize: fontSize.base, color: color.ink },
  count: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint, marginBottom: space.sm },
  list: { borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md, minHeight: layout.minTouchTarget, paddingHorizontal: space.xl, paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: color.borderFaint },
  main: { flex: 1, flexBasis: 220, minWidth: 0, gap: space.xs },
  name: { fontFamily: font.bodySemi, fontSize: fontSize.md, lineHeight: lineHeight.md, color: color.ink },
  meta: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  right: { alignItems: 'flex-end', gap: space.xs },
  date: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.xl, paddingHorizontal: space.xl, paddingVertical: space.xxl, gap: space.xs },
  emptyTitle: { fontFamily: font.bodySemi, fontSize: fontSize.md, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted },
});
