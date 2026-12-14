// features/business-profile/components/TypeInfo.tsx
// A small pressable "i" beside "Business type", and the one line it opens. Pressable rather
// than hover, since phones have no hover. The registry named is the one Trustlink checks the
// business against: DTI for a sole proprietorship, SEC for a partnership or corporation, CDA for
// a cooperative (the same rule the document upload uses).
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Info } from 'lucide-react-native';
import { color, font, fontSize, iconSize, lineHeight, radius, space } from '../../../components/ui/tokens';
import type { BusinessType } from '../../../lib/types';

const REGISTRY: Record<BusinessType, 'DTI' | 'SEC' | 'CDA'> = {
  SOLE_PROP: 'DTI',
  PARTNERSHIP: 'SEC',
  CORPORATION: 'SEC',
  COOPERATIVE: 'CDA',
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

/** One line: which registry, and that Trustlink checks that certificate. The wording follows who is
 *  looking, since this panel also appears on other businesses' profiles. */
export function TypeInfoPanel({ type, isOwner }: { type: BusinessType; isOwner: boolean }) {
  const registry = REGISTRY[type];
  return (
    <View style={styles.panel} accessibilityRole="summary">
      <Text style={styles.registry}>
        Registered with the {registry}. Trustlink checks {isOwner ? 'your' : 'their'} {registry} certificate.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { marginLeft: space.xs, alignSelf: 'center' },
  panel: { backgroundColor: color.primaryFaint, borderRadius: radius.md, borderWidth: 1, borderColor: color.primaryBorder, padding: space.md },
  registry: { fontFamily: font.bodySemi, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.primary },
});
