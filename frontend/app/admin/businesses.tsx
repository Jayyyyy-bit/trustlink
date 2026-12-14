// app/admin/businesses.tsx
// Every business on the platform, searchable by name and filterable by verification status.
// Read-only: opening one shows the same record the verification screen does.
import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { color, font, fontSize, lineHeight, radius, space } from '../../components/ui/tokens';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { AdminPage } from '../../features/admin/ui';
import { formatDay } from '../../features/admin/format';
import { businessStatusLabel } from '../../features/business-profile/format';
import { businessTypeLabel } from '../../features/business-profile/format';
import { listBusinesses, type DirectoryStatus, type QueueItem } from '../../lib/api/admin';
import { ApiError } from '../../lib/api/client';
import { plural } from '../../lib/plural';

const FILTERS: { key: DirectoryStatus; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'VERIFIED', label: 'Verified' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'EXPIRED', label: 'Expired' },
];

export default function AdminBusinessesRoute() {
  const router = useRouter();
  const [status, setStatus] = useState<DirectoryStatus>('ALL');
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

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

  return (
    <AdminPage title="Businesses" subtitle={items ? `${plural(items.length, 'business', 'businesses')}${items.length === 200 ? ' (showing the first 200)' : ''}.` : undefined}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Search by business name"
        placeholderTextColor={color.inkFaint}
        style={styles.search}
        accessibilityLabel="Search businesses"
      />
      <View style={styles.tabs}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.key}
            onPress={() => {
              setItems(null);
              setStatus(f.key);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: f.key === status }}
            style={[styles.tab, f.key === status ? styles.tabOn : null]}
          >
            <Text style={[styles.tabLabel, f.key === status ? styles.tabLabelOn : null]}>{f.label}</Text>
          </Pressable>
        ))}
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
        <View style={styles.list}>
          {items.map((b) => (
            <Pressable
              key={b.id}
              onPress={() => router.push({ pathname: '/admin/verification', params: { id: b.id } })}
              accessibilityRole="link"
              style={({ pressed }) => [styles.row, pressed ? { backgroundColor: color.surfaceSunken } : null]}
            >
              <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
                <Text style={styles.name} numberOfLines={2}>{b.registeredName}</Text>
                <Text style={styles.meta}>
                  {businessTypeLabel(b.businessType)} · {b.category} · {b.city}
                </Text>
              </View>
              <View style={styles.right}>
                <Text style={[styles.status, b.status === 'VERIFIED' ? { color: color.primary } : b.status === 'REJECTED' || b.status === 'EXPIRED' ? { color: color.danger } : null]}>
                  {businessStatusLabel(b.status)}
                </Text>
                <Text style={styles.date}>joined {formatDay(b.submittedAt)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  search: { borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface, paddingHorizontal: space.md, paddingVertical: space.md, fontFamily: font.body, fontSize: fontSize.base, color: color.ink },
  tabs: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  tab: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.xs },
  tabOn: { borderColor: color.primaryBorder, backgroundColor: color.primaryFaint },
  tabLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  tabLabelOn: { color: color.primary },
  list: { borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.borderFaint },
  name: { fontFamily: font.bodySemi, fontSize: fontSize.md, lineHeight: lineHeight.md, color: color.ink },
  meta: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  right: { alignItems: 'flex-end', gap: space.xs },
  status: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.ink },
  date: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.sm, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs },
  emptyTitle: { fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
});
