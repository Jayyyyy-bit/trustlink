// features/home-feed/components/ClosedRequirementRow.tsx
import { StyleSheet, Text, View } from 'react-native';
import { color, font, fontSize, letterSpacing, radius, space } from '../../../components/ui/tokens';
import type { Requirement } from '../../../lib/types';
import { formatBudget, timeAgoWords } from '../format';

/** CLOSED means the buyer hasn't recorded a decision yet, which isn't the same as no award. */
function outcomeLabel({ status, quotationCount }: Requirement): string {
  const quotations = `${quotationCount} quotation${quotationCount === 1 ? '' : 's'}`;
  if (status === 'AWARDED') return `Awarded · ${quotations}`;
  if (quotationCount === 0) return 'Closed · no quotations received';
  return status === 'CLOSED_NO_AWARD' ? `Closed without award · ${quotations}` : `Awaiting decision · ${quotations}`;
}

export function ClosedRequirementRow({ requirement, buyerName, now }: { requirement: Requirement; buyerName: string; now: number }) {
  const outcome =
    requirement.status === 'AWARDED'
      ? { color: color.primary, border: color.primaryBorder }
      : { color: color.inkFaint, border: color.border };
  const meta = `${buyerName} · ${requirement.deliverySite.address} · ${formatBudget(requirement.budgetMin, requirement.budgetMax)}`;

  return (
    <View style={styles.closedRow}>
      <View style={{ flex: 1, minWidth: 220, gap: space.xs }}>
        <View style={styles.myReqStatusRow}>
          <View style={styles.categoryBadgeMuted}>
            <Text style={styles.categoryBadgeMutedLabel}>{requirement.category}</Text>
          </View>
          <Text style={styles.cardRef}>{requirement.ref} · closed {requirement.publishedAt ? timeAgoWords(requirement.closingAt, now) : ''}</Text>
        </View>
        <Text style={styles.closedTitle}>{requirement.title}</Text>
        <Text style={styles.mutedSmall}>{meta}</Text>
      </View>
      <View style={[styles.outcomeTag, { borderColor: outcome.border }]}>
        <View style={[styles.dot, { backgroundColor: outcome.color }]} />
        <Text style={[styles.outcomeLabel, { color: outcome.color }]}>{outcomeLabel(requirement)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  closedRow: { borderWidth: 1, borderColor: color.borderFaint, borderRadius: radius.xl, backgroundColor: color.surfaceSunken, padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.lg, flexWrap: 'wrap' },
  myReqStatusRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  categoryBadgeMuted: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  categoryBadgeMutedLabel: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.inkMuted },
  cardRef: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  closedTitle: { fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink },
  mutedSmall: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  outcomeTag: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.sm },
  dot: { width: 7, height: 7, borderRadius: radius.pill },
  outcomeLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm },
});
