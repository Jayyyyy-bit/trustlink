// features/business-profile/components/TypeInfo.tsx
// A small pressable "i" beside "Business type", and the explanation it opens. Pressable rather
// than hover, since phones have no hover. The registry named is the one Trustlink checks the
// business against: DTI for a sole proprietorship, SEC for a partnership or corporation, CDA for
// a cooperative (the same rule the document upload uses).
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Info } from 'lucide-react-native';
import { color, font, fontSize, iconSize, lineHeight, radius, space } from '../../../components/ui/tokens';
import type { BusinessType } from '../../../lib/types';

const EXPLANATION: Record<BusinessType, { what: string; registry: string }> = {
  SOLE_PROP: {
    what: 'One person owns and runs the business, and the business is not a separate legal entity from them.',
    registry: 'Registered with the DTI (Department of Trade and Industry). Trustlink checks the DTI certificate.',
  },
  PARTNERSHIP: {
    what: 'Two or more partners own the business together and share its profits and responsibilities.',
    registry: 'Registered with the SEC (Securities and Exchange Commission). Trustlink checks the SEC certificate.',
  },
  CORPORATION: {
    what: 'A separate legal entity owned by its shareholders, able to hold contracts and property in its own name.',
    registry: 'Registered with the SEC (Securities and Exchange Commission). Trustlink checks the SEC certificate.',
  },
  COOPERATIVE: {
    what: 'A business owned and run by its members, who share in what it earns.',
    registry: 'Registered with the CDA (Cooperative Development Authority). Trustlink checks the CDA certificate.',
  },
};

export function TypeInfoButton({ open, onPress }: { open: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={14}
      accessibilityRole="button"
      accessibilityLabel="What does business type mean?"
      accessibilityState={{ expanded: open }}
      style={styles.button}
    >
      <Info size={iconSize.sm} color={open ? color.primary : color.inkFaint} strokeWidth={2} />
    </Pressable>
  );
}

export function TypeInfoPanel({ type }: { type: BusinessType }) {
  const { what, registry } = EXPLANATION[type];
  return (
    <View style={styles.panel} accessibilityRole="summary">
      <Text style={styles.what}>{what}</Text>
      <Text style={styles.registry}>{registry}</Text>
      <Text style={styles.note}>
        Sole proprietorships register with the DTI, partnerships and corporations with the SEC, and cooperatives with the CDA.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { marginLeft: space.xs, alignSelf: 'center' },
  panel: { backgroundColor: color.primaryFaint, borderRadius: radius.md, borderWidth: 1, borderColor: color.primaryBorder, padding: space.md, gap: space.sm },
  what: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.ink },
  registry: { fontFamily: font.bodySemi, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.primary },
  note: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
});
