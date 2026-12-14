// features/business-profile/components/LabelValueRow.tsx
import type { ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { color, font, fontSize, space } from '../../../components/ui/tokens';

export function LabelValueRow({
  label,
  value,
  accessory,
  valueColor = color.ink,
}: {
  label: string;
  value: string;
  /** Sits right after the label, e.g. an info button. */
  accessory?: ReactNode;
  valueColor?: string;
}) {
  return (
    <View style={styles.labelValueRow}>
      <View style={styles.labelWrap}>
        <Text style={styles.labelValueLabel}>{label}</Text>
        {accessory}
      </View>
      <Text style={[styles.labelValueValue, { color: valueColor }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  labelValueRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  labelValueLabel: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  labelWrap: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  // Labels recede (regular, muted); values carry weight (semibold).
  labelValueValue: { flexShrink: 1, fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink, textAlign: 'right' },
});
