// features/business-profile/components/CapsAreasEdit.tsx
// Capabilities and service areas are picked from fixed lists, the same ones onboarding offers:
// the capabilities of the business's own industry, and the cities of Metro Manila. The base city
// is locked in. The server enforces the same rules (src/lib/catalog.ts).
import { View, Text, StyleSheet } from 'react-native';
import { color, font, fontSize, letterSpacing, lineHeight, radius, space } from '../../../components/ui/tokens';
import { sharedStyles } from '../sharedStyles';
import { FieldLabel } from './FieldLabel';
import { ActionButton } from './ActionButton';
import { ToggleChip } from './Chips';

export function CapsAreasEdit({
  capsDraft,
  areasDraft,
  capabilityPool,
  cityPool,
  baseCity,
  capMin,
  capMax,
  onToggleCap,
  onToggleArea,
  onSave,
  onCancel,
}: {
  capsDraft: string[];
  areasDraft: string[];
  /** Everything this business's industry offers. */
  capabilityPool: string[];
  cityPool: string[];
  /** Always in the service areas and can't be removed. */
  baseCity: string;
  capMin: number;
  capMax: number;
  onToggleCap: (capability: string) => void;
  onToggleArea: (city: string) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const tooFew = capsDraft.length < capMin;
  const tooMany = capsDraft.length > capMax;
  const hint = tooFew
    ? `Choose at least ${capMin} capabilities.`
    : tooMany
      ? `Choose at most ${capMax} capabilities.`
      : null;
  // A saved value that isn't in the list any more (older data) stays visible so it can be removed.
  const caps = [...capabilityPool, ...capsDraft.filter((c) => !capabilityPool.includes(c))];
  const areas = [...cityPool, ...areasDraft.filter((a) => !cityPool.includes(a))];

  return (
    <View style={sharedStyles.block}>
      <Text style={styles.editHint}>
        Capabilities and service areas decide which requests Trustlink matches and recommends to you.
      </Text>

      <View style={styles.labelRow}>
        <FieldLabel>Capabilities</FieldLabel>
        <Text style={[styles.count, tooFew || tooMany ? styles.countOff : null]}>{capsDraft.length} of {capMax} selected</Text>
      </View>
      <View style={sharedStyles.chipsWrap}>
        {caps.map((c) => (
          <ToggleChip key={c} label={c} selected={capsDraft.includes(c)} onPress={() => onToggleCap(c)} />
        ))}
      </View>

      <FieldLabel>Service areas</FieldLabel>
      <View style={sharedStyles.chipsWrap}>
        {areas.map((a) => (
          <ToggleChip key={a} label={a} selected={areasDraft.includes(a)} locked={a === baseCity} onPress={() => onToggleArea(a)} />
        ))}
      </View>

      {hint && <Text style={styles.hint}>{hint}</Text>}
      <View style={sharedStyles.editActionsRow}>
        <ActionButton label="Save changes" variant="primary" disabled={tooFew || tooMany || areasDraft.length === 0} onPress={onSave} />
        <ActionButton label="Cancel" variant="text" onPress={onCancel} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  editHint: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted, backgroundColor: color.primaryFaint, borderRadius: radius.md, padding: space.md },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  count: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.inkFaint },
  countOff: { color: color.danger },
  hint: { fontFamily: font.body, fontSize: fontSize.sm, color: color.danger },
});
