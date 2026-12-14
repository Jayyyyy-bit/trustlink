// features/business-profile/components/FactsRow.tsx
import { View, Text, StyleSheet } from 'react-native';
import { color, font, fontSize, space } from '../../../components/ui/tokens';
import type { Business } from '../../../lib/types';
import { businessTypeLabel } from '../format';

export function FactsRow({ business }: { business: Business }) {
  return (
    <View style={styles.factsRow}>
      <Text style={[styles.factText, styles.factStrong]}>{businessTypeLabel(business.businessType)}</Text>
      <Text style={[styles.factText, styles.factStrong]}>{business.category}</Text>
      <Text style={styles.factText}>{business.city}, {business.province}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  factsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  factText: { fontFamily: font.body, fontSize: fontSize.base, color: color.inkMuted },
  // What the business is reads heavier than where it is.
  factStrong: { fontFamily: font.bodySemi, color: color.ink },
});
