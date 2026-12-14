// features/business-profile/components/OpenRequirements.tsx
// The requests this business has open right now, soonest closing first. Public: it's what any
// business could already see in the feed. Counts only — quotation contents stay sealed.
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { color, font, fontSize, lineHeight, radius, space } from '../../../components/ui/tokens';
import type { Requirement } from '../../../lib/types';
import { plural } from '../../../lib/plural';
import { formatBudget, formatCompactCountdown } from '../../home-feed/format';
import { sharedStyles } from '../sharedStyles';
import { SectionLabel } from './SectionLabel';

export function OpenRequirements({
  requirements,
  isOwner,
  onOpen,
}: {
  requirements: Requirement[];
  isOwner: boolean;
  onOpen?: (ref: string) => void;
}) {
  const now = Date.now();
  return (
    <View style={sharedStyles.block}>
      <View style={sharedStyles.blockHeaderRow}>
        <SectionLabel>Open requests</SectionLabel>
        <View style={{ flex: 1 }} />
        {requirements.length > 0 && <Text style={styles.count}>{requirements.length}</Text>}
      </View>

      {requirements.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{isOwner ? 'You have no open requests' : 'No open requests right now'}</Text>
          <Text style={styles.emptyBody}>
            {isOwner
              ? 'Requests you publish appear here while they are open for quotations.'
              : 'When this business posts a request, it appears here while it is open for quotations.'}
          </Text>
        </View>
      ) : (
        <View>
          {requirements.map((r) => {
            const { label } = formatCompactCountdown(r.closingAt, now);
            return (
              <Pressable
                key={r.id}
                onPress={() => onOpen?.(r.ref)}
                accessibilityRole="link"
                style={({ pressed }) => [styles.row, pressed ? styles.rowPressed : null]}
              >
                <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
                  <Text style={styles.title} numberOfLines={2}>{r.title}</Text>
                  <Text style={styles.meta}>
                    {r.category} · {formatBudget(r.budgetMin, r.budgetMax)} · {plural(r.quotationCount, 'quotation')}
                  </Text>
                </View>
                <View style={styles.closes}>
                  <Text style={styles.closesLabel}>Closes in</Text>
                  <Text style={styles.closesValue}>{label}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  count: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.borderFaint },
  rowPressed: { backgroundColor: color.surfaceSunken },
  title: { fontFamily: font.bodySemi, fontSize: fontSize.md, lineHeight: lineHeight.md, color: color.ink },
  meta: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  closes: { alignItems: 'flex-end', gap: space.xs },
  closesLabel: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  closesValue: { fontFamily: font.monoMedium, fontSize: fontSize.sm, color: color.primary },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.sm, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs },
  emptyTitle: { fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
});
