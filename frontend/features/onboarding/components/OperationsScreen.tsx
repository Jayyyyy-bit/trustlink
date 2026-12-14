// features/onboarding/components/OperationsScreen.tsx

import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Check, MapPin } from 'lucide-react-native';
import { font, fontSize, iconSize, lineHeight, space, radius, color } from '../../../components/ui/tokens';
import { sharedStyles } from '../sharedStyles';
import { CAPABILITIES_BY_CATEGORY, CAPABILITY_MIN, CAPABILITY_MAX, listOut } from '../format';
import { NCR_CITIES } from '../ncr';
import type { OperationsProps } from '../types';
import { ScreenTitle } from './ScreenTitle';
import { SummaryBanner } from './SummaryBanner';
import { FormSection } from './FormSection';
import { FormDivider } from './FormDivider';

function CheckGlyph({ tone }: { tone: string }) {
  return <Check size={iconSize.xs} color={tone} strokeWidth={2.5} />;
}

export function OperationsScreen({ identity, initial, onContinue, reportContinue }: OperationsProps & { reportContinue: (fn: () => void) => void }) {
  const [capabilities, setCapabilities] = useState<string[]>(initial?.capabilities ?? []);
  const [capQuery, setCapQuery] = useState('');
  // Beyond the base city, which is always a service area and isn't asked about again.
  const [extraAreas, setExtraAreas] = useState<string[]>(initial?.serviceAreas?.filter((a) => a !== identity.city) ?? []);
  const [attempted, setAttempted] = useState(false);

  const pool = CAPABILITIES_BY_CATEGORY[identity.category] ?? [];
  const q = capQuery.trim().toLowerCase();
  const shownCaps = q ? pool.filter((c) => c.toLowerCase().includes(q)) : pool;
  const atCap = capabilities.length >= CAPABILITY_MAX;

  function toggleCapability(c: string) {
    setCapabilities((prev) => {
      const has = prev.includes(c);
      if (!has && prev.length >= CAPABILITY_MAX) return prev;
      return has ? prev.filter((x) => x !== c) : [...prev, c];
    });
  }

  const otherCities = NCR_CITIES.filter((c) => c !== identity.city);
  const allSelected = extraAreas.length === otherCities.length;

  function toggleArea(v: string) {
    setExtraAreas((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));
  }

  const missing: string[] = [];
  if (capabilities.length < CAPABILITY_MIN) missing.push(`at least ${CAPABILITY_MIN} capabilities`);
  const ready = missing.length === 0;

  const handleContinue = () => {
    if (!ready) {
      setAttempted(true);
      return;
    }
    onContinue({ capabilities, serviceAreas: [identity.city, ...extraAreas] });
  };

  reportContinue(handleContinue);

  return (
    <View style={styles.stepContent}>
      <ScreenTitle title="What you do, and where" />
      {attempted && missing.length > 0 && <SummaryBanner message={`Add ${listOut(missing)} first.`} />}
      <FormSection heading="What you provide">
        <View style={styles.cardHeaderRow}>
          <Text style={sharedStyles.fieldLabel}>Capabilities</Text>
          <View style={{ flex: 1 }} />
          <Text style={[styles.capCount, capabilities.length >= CAPABILITY_MIN ? styles.capCountReady : null]}>
            {capabilities.length} of {CAPABILITY_MAX} selected
          </Text>
        </View>
        <Text style={sharedStyles.fieldCaption}>Pick between {CAPABILITY_MIN} and {CAPABILITY_MAX}. Choosing everything you could possibly do makes your feed worse, not better.</Text>

        <TextInput
          value={capQuery}
          onChangeText={setCapQuery}
          placeholder={`Search capabilities in ${identity.category || 'your category'}`}
          placeholderTextColor={color.inkFaint}
          style={styles.searchInput}
        />

        <View style={styles.pillGroupWrap}>
          {shownCaps.map((c) => {
            const on = capabilities.includes(c);
            const blocked = !on && atCap;
            return (
              <Pressable key={c} onPress={() => toggleCapability(c)} disabled={blocked} style={[styles.pill, on ? styles.pillActive : null, blocked ? styles.pillBlocked : null]}>
                <View style={styles.pillContentRow}>
                  {on && <CheckGlyph tone={color.primary} />}
                  <Text style={[styles.pillLabel, on ? styles.pillLabelActive : null]}>{c}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        {q.length > 0 && shownCaps.length === 0 && (
          <Text style={styles.fieldNote}>Nothing in {identity.category} matches "{capQuery}". Try a broader word.</Text>
        )}
      </FormSection>

      <FormDivider />

      <FormSection heading="Where you work">
        <View style={styles.cardHeaderRow}>
          <Text style={sharedStyles.fieldLabel}>Service areas</Text>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => setExtraAreas(allSelected ? [] : otherCities)} hitSlop={space.sm}>
            <Text style={styles.selectAll}>{allSelected ? 'Clear' : 'Select all of Metro Manila'}</Text>
          </Pressable>
        </View>
        <Text style={sharedStyles.fieldCaption}>{identity.city} is already included, since you're based there. Add any other cities you'd travel to for work.</Text>

        <View style={styles.pillGroupWrap}>
          <View style={[styles.pill, styles.pillBase]}>
            <View style={styles.pillContentRow}>
              <MapPin size={iconSize.xs} color={color.onPrimary} strokeWidth={2} />
              <Text style={[styles.pillLabel, styles.pillLabelBase]}>{identity.city} · your base</Text>
            </View>
          </View>
          {otherCities.map((a) => {
            const on = extraAreas.includes(a);
            return (
              <Pressable key={a} onPress={() => toggleArea(a)} style={[styles.pill, on ? styles.pillActive : null]}>
                <View style={styles.pillContentRow}>
                  {on && <CheckGlyph tone={color.primary} />}
                  <Text style={[styles.pillLabel, on ? styles.pillLabelActive : null]}>{a}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </FormSection>
    </View>
  );
}

const styles = StyleSheet.create({
  stepContent: { gap: space.lg },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' },
  fieldNote: { marginTop: space.xs, fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },

  searchInput: { marginTop: space.sm, borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.sm, fontFamily: font.body, fontSize: fontSize.sm, color: color.ink, backgroundColor: color.surfaceSunken },

  /* pills — natural tag-wrap, plus a blocked state and an inline check glyph that the
   * shared Pill component doesn't support, so this is rendered inline rather than through it */
  pillGroupWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  pill: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: color.primaryFaint, borderColor: color.primary },
  pillBase: { backgroundColor: color.primary, borderColor: color.primary },
  pillBlocked: { opacity: 0.45 },
  pillContentRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pillLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted, textAlign: 'center' },
  pillLabelActive: { color: color.primary },
  pillLabelBase: { color: color.onPrimary },

  /* capability count */
  capCount: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  capCountReady: { color: color.primary },

  selectAll: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.primary },
});
