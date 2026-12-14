// features/admin/AdminQueue.tsx
// The verification list: pending businesses waiting to be checked (newest first), plus the ones
// already approved or rejected so a decision can be looked up again.
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { color, font, fontSize, lineHeight, radius, space } from '../../components/ui/tokens';
import { plural } from '../../lib/plural';
import type { QueueItem } from '../../lib/api/admin';
import { businessTypeLabel } from '../business-profile/format';
import { formatDateTime } from './format';
import { AdminPage } from './ui';

export type ReviewTab = 'PENDING' | 'VERIFIED' | 'REJECTED';

const TABS: { key: ReviewTab; label: string }[] = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'VERIFIED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
];

const EMPTY: Record<ReviewTab, { title: string; body: string }> = {
  PENDING: { title: 'The queue is empty', body: 'New submissions appear here as soon as a business finishes onboarding.' },
  VERIFIED: { title: 'Nothing approved yet', body: 'Businesses you approve are listed here.' },
  REJECTED: { title: 'Nothing rejected', body: 'Businesses you reject are listed here with the reason.' },
};

export default function AdminQueue({
  items,
  tab,
  onChangeTab,
  onOpen,
}: {
  items: QueueItem[];
  tab: ReviewTab;
  onChangeTab: (tab: ReviewTab) => void;
  onOpen: (id: string) => void;
}) {
  const decided = tab !== 'PENDING';
  const empty = EMPTY[tab];
  return (
    <AdminPage
      title="Verification"
      subtitle={
        tab === 'PENDING'
          ? items.length === 0 ? 'Nothing is waiting.' : `${plural(items.length, 'business', 'businesses')} waiting for review, newest first.`
          : `${plural(items.length, 'business', 'businesses')}, most recent submission first.`
      }
    >
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable
            key={t.key}
            onPress={() => onChangeTab(t.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: t.key === tab }}
            style={[styles.tab, t.key === tab ? styles.tabOn : null]}
          >
            <Text style={[styles.tabLabel, t.key === tab ? styles.tabLabelOn : null]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{empty.title}</Text>
          <Text style={styles.emptyBody}>{empty.body}</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((b) => (
            <Pressable
              key={b.id}
              onPress={() => onOpen(b.id)}
              accessibilityRole="link"
              style={({ pressed }) => [styles.row, pressed ? styles.rowPressed : null]}
            >
              <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
                <Text style={styles.name} numberOfLines={2}>{b.registeredName}</Text>
                <Text style={styles.meta}>
                  {businessTypeLabel(b.businessType)} · {b.category} · {b.city}
                </Text>
              </View>
              <View style={styles.right}>
                <Text style={styles.submitted}>{formatDateTime(decided && b.reviewedAt ? b.reviewedAt : b.submittedAt)}</Text>
                <Text style={styles.docs}>{decided ? (tab === 'VERIFIED' ? 'approved' : 'rejected') : plural(b.documentCount, 'document')}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  tab: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.xs },
  tabOn: { borderColor: color.primaryBorder, backgroundColor: color.primaryFaint },
  tabLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  tabLabelOn: { color: color.primary },
  list: { borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.borderFaint },
  rowPressed: { backgroundColor: color.surfaceSunken },
  name: { fontFamily: font.bodySemi, fontSize: fontSize.md, lineHeight: lineHeight.md, color: color.ink },
  meta: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  right: { alignItems: 'flex-end', gap: space.xs },
  submitted: { fontFamily: font.mono, fontSize: fontSize.sm, color: color.ink },
  docs: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.primary },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.sm, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs },
  emptyTitle: { fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
});
