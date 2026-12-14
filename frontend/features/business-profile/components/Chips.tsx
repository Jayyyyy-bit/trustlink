// features/business-profile/components/Chips.tsx
// The chip family — a static display chip and its removable, editable-field variant —
// kept together as one cohesive unit since the removable chip is just the static chip
// plus its own remove glyph.
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { color, font, fontSize, iconSize, radius, space } from '../../../components/ui/tokens';

function XGlyph() {
  return <X size={iconSize.xs} color={color.inkMuted} strokeWidth={2} />;
}

export function StaticChip({ label, outline = false }: { label: string; outline?: boolean }) {
  return (
    <View style={[styles.staticChip, outline ? styles.staticChipOutline : null]}>
      <Text style={[styles.staticChipLabel, outline ? styles.staticChipLabelOutline : null]}>{label}</Text>
    </View>
  );
}

export function RemovableChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <View style={styles.removableChip}>
      <Text style={styles.removableChipLabel}>{label}</Text>
      <Pressable onPress={onRemove} hitSlop={8} style={styles.removableChipButton}>
        <XGlyph />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  toggleChip: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, backgroundColor: color.surface, paddingHorizontal: space.md, paddingVertical: space.xs },
  toggleChipOn: { borderColor: color.primaryBorder, backgroundColor: color.primaryFaint },
  toggleChipLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  toggleChipLabelOn: { color: color.primary },
  staticChip: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs, backgroundColor: color.primaryFaint },
  staticChipOutline: { borderRadius: radius.sm, paddingHorizontal: space.sm, backgroundColor: 'transparent', borderWidth: 1, borderColor: color.primaryBorder },
  staticChipLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.primary },
  staticChipLabelOutline: { fontFamily: font.bodyMedium, color: color.primary },
  removableChipLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.ink },
  removableChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderRadius: radius.pill,
    paddingLeft: space.md,
    paddingRight: space.xs,
    paddingVertical: space.xs,
    backgroundColor: color.surfaceSunken,
  },
  removableChipButton: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.border },
});

/** A chip that can be switched on and off, for picking from a fixed list. `locked` chips are
 *  always on and can't be turned off. */
export function ToggleChip({
  label,
  selected,
  locked = false,
  onPress,
}: {
  label: string;
  selected: boolean;
  locked?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={locked ? undefined : onPress}
      disabled={locked}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: locked }}
      style={[styles.toggleChip, selected ? styles.toggleChipOn : null]}
    >
      <Text style={[styles.toggleChipLabel, selected ? styles.toggleChipLabelOn : null]}>{locked ? `${label} · your base` : label}</Text>
    </Pressable>
  );
}
