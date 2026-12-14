// features/business-profile/components/VerifiedPanel.tsx
import { View, Text, StyleSheet } from 'react-native';
import { BadgeCheck } from 'lucide-react-native';
import { font, fontSize, color, space, radius, iconSize } from '../../../components/ui/tokens';
import type { CredibilityBlock } from '../../../lib/types';
import { formatDate, statusTone, businessStatusLabel, tierLabel } from '../format';
import { sharedStyles } from '../sharedStyles';
import { Pill } from './Pill';
import { LabelValueRow } from './LabelValueRow';
import { SectionLabel } from './SectionLabel';

function panelTitle(status: CredibilityBlock['status']): string {
  switch (status) {
    case 'VERIFIED': return 'Verified business';
    case 'PENDING': return 'Verification in progress';
    case 'UNVERIFIED': return 'Not yet verified';
    case 'REJECTED': return 'Verification not approved';
    case 'EXPIRED': return 'Verification expired';
  }
}

export function VerifiedPanel({ credibility, isOwner }: { credibility: CredibilityBlock; isOwner: boolean }) {
  const tier = credibility.tier;
  const verified = credibility.status === 'VERIFIED';
  const failed = credibility.status === 'REJECTED' || credibility.status === 'EXPIRED';
  // Navy means checked and in good standing, red a check that failed or lapsed; a check still in
  // progress (or not started) stays neutral so it never looks verified.
  const titleColor = failed ? color.danger : verified ? color.primary : color.ink;
  return (
    <View style={sharedStyles.sideBlock}>
      <View style={styles.verifiedHeaderRow}>
        {verified && <BadgeCheck size={iconSize.md} color={color.primary} strokeWidth={2} />}
        <Pill label={businessStatusLabel(credibility.status)} tone={statusTone(credibility.status)} />
        <Text style={[styles.sideTitle, { color: titleColor }]}>{panelTitle(credibility.status)}</Text>
      </View>
      <View style={{ gap: space.xs, marginTop: space.sm }}>
        <LabelValueRow
          label="Trust tier"
          value={tier === null ? 'Unrated' : `${tierLabel(tier)} of 3`}
          valueColor={color.primary}
        />
        <View style={styles.tierBar} accessibilityLabel={tier === null ? 'No trust tier yet' : `Trust tier ${tier} of 3`}>
          {[1, 2, 3].map((n) => (
            <View key={n} style={[styles.tierSegment, tier !== null && n <= tier ? styles.tierSegmentOn : null]} />
          ))}
        </View>
        <LabelValueRow label="Verified" value={credibility.verifiedAt ? formatDate(credibility.verifiedAt) : '—'} />
        <LabelValueRow label="Next re-check" value={credibility.recheckDueAt ? formatDate(credibility.recheckDueAt) : '—'} />
      </View>
      <Text style={sharedStyles.sideBody}>
        {isOwner
          ? 'Trustlink checked these records against the issuing agencies. To correct any of them, submit a re-verification.'
          : 'Trustlink checks registration, tax, and permit records against the issuing agencies. It verifies documents, not performance.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sideTitle: { fontFamily: font.display, fontSize: fontSize.md, color: color.ink },
  verifiedHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tierBar: { flexDirection: 'row', gap: space.xs, marginBottom: space.xs },
  tierSegment: { flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: color.border },
  tierSegmentOn: { backgroundColor: color.primary },
});
