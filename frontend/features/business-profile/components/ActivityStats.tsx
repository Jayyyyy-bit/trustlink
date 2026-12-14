// features/business-profile/components/ActivityStats.tsx
import { View, Text, StyleSheet } from 'react-native';
import { color, font, fontSize, letterSpacing, lineHeight, radius, space } from '../../../components/ui/tokens';
import type { CredibilityBlock } from '../../../lib/types';
import { sharedStyles } from '../sharedStyles';
import { SectionLabel } from './SectionLabel';

export function ActivityStats({ credibility, isOwner }: { credibility: CredibilityBlock; isOwner: boolean }) {
  const items = [
    { label: 'Requests posted', value: credibility.requirementsPosted, outcome: false },
    { label: 'Requests awarded', value: credibility.requirementsAwarded, outcome: true },
    { label: 'Quotations submitted', value: credibility.quotationsSubmitted, outcome: false },
    { label: 'Quotations awarded', value: credibility.quotationsAwarded, outcome: true },
  ];
  return (
    <View style={sharedStyles.block}>
      <View style={sharedStyles.blockHeaderRow}>
        <SectionLabel>Trustlink activity</SectionLabel>
        <View style={{ flex: 1 }} />
        {isOwner && <Text style={styles.mutedMicro}>Counted by Trustlink · not editable</Text>}
      </View>
      <View style={styles.statsGrid}>
        {items.map((it) => {
          // Awards are the outcomes that count, so a non-zero one is shown in navy; the volume
          // figures (posted, submitted) stay neutral.
          const won = it.outcome && it.value > 0;
          return (
          <View key={it.label} style={[styles.statTile, won ? styles.statTileWon : null]}>
            <Text style={[styles.statValue, won ? styles.statValueWon : null]}>{it.value}</Text>
            <Text style={[styles.statLabel, it.outcome ? styles.statLabelOutcome : null]}>{it.label}</Text>
          </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  statTile: { flexGrow: 1, minWidth: 130, backgroundColor: color.surfaceSunken, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.lg },
  // Figures read first, labels second.
  statValue: { fontFamily: font.display, fontSize: fontSize.display, lineHeight: lineHeight.display, letterSpacing: letterSpacing.tight, color: color.ink },
  statTileWon: { backgroundColor: color.primaryFaint, borderWidth: 1, borderColor: color.primaryBorder },
  statValueWon: { color: color.primary },
  statLabelOutcome: { fontFamily: font.bodyMedium },
  statLabel: { marginTop: space.xs, fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  mutedMicro: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkFaint },
});
