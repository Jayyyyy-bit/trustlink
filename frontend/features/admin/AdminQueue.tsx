// features/admin/AdminQueue.tsx
// The verification list: pending businesses waiting to be checked (newest first), plus the ones
// already approved or rejected so a decision can be looked up again. Each row says who it is, what
// state it is in and how long it has been waiting, and the whole row is the tap target.
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { color, font, fontSize, iconSize, layout, lineHeight, radius, space } from '../../components/ui/tokens';
import { plural } from '../../lib/plural';
import type { QueueItem } from '../../lib/api/admin';
import { businessTypeLabel } from '../business-profile/format';
import { formatDateTime } from './format';
import { AdminPage, Segmented } from './ui';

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

/** "Waiting 3 days", "Waiting 5 hours". */
function waitingLabel(iso: string): string {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 3600000));
  if (hours < 1) return 'Waiting less than an hour';
  if (hours < 48) return `Waiting ${plural(hours, 'hour')}`;
  return `Waiting ${plural(Math.floor(hours / 24), 'day')}`;
}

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
      <Segmented value={tab} onChange={onChangeTab} options={TABS.map((t) => ({ key: t.key, label: t.label }))} />

      {items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{empty.title}</Text>
          <Text style={styles.emptyBody}>{empty.body}</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((b, i) => {
            const approved = tab === 'VERIFIED';
            const when = decided && b.reviewedAt ? b.reviewedAt : b.submittedAt;
            return (
              <Pressable
                key={b.id}
                onPress={() => onOpen(b.id)}
                accessibilityRole="link"
                accessibilityLabel={`${b.registeredName}, ${decided ? (approved ? 'approved' : 'rejected') : 'pending'}. Open review.`}
                style={({ pressed }) => [styles.row, i === items.length - 1 ? styles.rowLast : null, pressed ? styles.rowPressed : null]}
              >
                <View style={styles.main}>
                  <Text style={styles.name} numberOfLines={2}>{b.registeredName}</Text>
                  {b.previouslyRejected && <Text style={styles.resub}>Resubmission · rejected before</Text>}
                  <Text style={styles.meta} numberOfLines={2}>
                    {businessTypeLabel(b.businessType)} · {b.category} · {b.city}
                  </Text>
                </View>
                <View style={styles.status}>
                  <Text style={[styles.statusLabel, decided ? { color: approved ? color.primary : color.danger } : null]}>
                    {decided ? (approved ? 'Approved' : 'Rejected') : waitingLabel(b.submittedAt)}
                  </Text>
                  <Text style={styles.statusMeta}>
                    {decided ? formatDateTime(when) : `${plural(b.documentCount, 'document')} · ${formatDateTime(when)}`}
                  </Text>
                </View>
                <ChevronRight size={iconSize.md} color={color.inkFaint} strokeWidth={1.75} />
              </Pressable>
            );
          })}
        </View>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md, minHeight: layout.minTouchTarget, paddingHorizontal: space.xl, paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: color.borderFaint },
  rowLast: { borderBottomWidth: 0 },
  rowPressed: { backgroundColor: color.surfaceSunken },
  main: { flex: 1, flexBasis: 220, minWidth: 0, gap: space.xs },
  name: { fontFamily: font.bodySemi, fontSize: fontSize.md, lineHeight: lineHeight.md, color: color.ink },
  resub: { fontFamily: font.monoMedium, fontSize: fontSize.micro, lineHeight: lineHeight.micro, color: color.danger },
  meta: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  status: { alignItems: 'flex-end', gap: space.xs },
  statusLabel: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.ink },
  statusMeta: { fontFamily: font.mono, fontSize: fontSize.micro, lineHeight: lineHeight.micro, color: color.inkFaint },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.xl, paddingHorizontal: space.xl, paddingVertical: space.xxl, gap: space.xs },
  emptyTitle: { fontFamily: font.bodySemi, fontSize: fontSize.md, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted },
});
