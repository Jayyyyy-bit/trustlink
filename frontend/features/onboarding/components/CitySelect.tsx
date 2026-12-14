// features/onboarding/components/CitySelect.tsx
// Dropdown of Metro Manila's cities. The list opens in the page flow, pushing what's below
// it down, rather than floating: StepTransition clips its children, so an overlay would be
// cut off.

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import { color, font, fontSize, iconSize, layout, lineHeight, radius, space } from '../../../components/ui/tokens';
import { NCR_CITIES } from '../ncr';

const LIST_MAX_HEIGHT = layout.minTouchTarget * 5;

export function CitySelect({ value, onSelect }: { value: string; onSelect: (city: string) => void }) {
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <View>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={value ? `City, ${value}` : 'City, choose one'}
        accessibilityState={{ expanded: open }}
        style={[styles.field, open ? styles.fieldOpen : null]}
      >
        <Text style={[styles.value, value ? null : styles.placeholder]}>{value || 'Choose a city'}</Text>
        <Chevron size={iconSize.md} color={color.inkMuted} strokeWidth={1.75} />
      </Pressable>
      {open && (
        <ScrollView style={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {NCR_CITIES.map((city) => {
            const selected = city === value;
            return (
              <Pressable
                key={city}
                onPress={() => {
                  onSelect(city);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.option, pressed || selected ? styles.optionActive : null]}
              >
                <Text style={[styles.optionLabel, selected ? styles.optionLabelActive : null]}>{city}</Text>
                {selected && <Check size={iconSize.sm} color={color.primary} strokeWidth={2} />}
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: space.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, backgroundColor: color.canvas, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  fieldOpen: { borderColor: color.primary },
  value: { flex: 1, fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  placeholder: { color: color.inkFaint },
  list: { marginTop: space.xs, maxHeight: LIST_MAX_HEIGHT, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface },
  option: { minHeight: layout.minTouchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.md },
  optionActive: { backgroundColor: color.primaryFaint },
  optionLabel: { fontFamily: font.body, fontSize: fontSize.base, color: color.ink },
  optionLabelActive: { fontFamily: font.bodyMedium, color: color.primary },
});
