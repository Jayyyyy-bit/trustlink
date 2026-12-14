// features/onboarding/components/BusinessScreen.tsx
// Step 2, "Your business": registered name, business type, industry, contact person and
// mobile. Capabilities sit here too, straight after the industry they depend on — they are
// what matching reads, so they can't be dropped, and choosing an industry is what fills the
// list. Text fields save their draft on blur; choices save as soon as they are made.

import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Check } from 'lucide-react-native';
import { font, fontSize, iconSize, lineHeight, space, radius, color } from '../../../components/ui/tokens';
import type { BusinessType } from '../../../lib/types';
import { sharedStyles } from '../sharedStyles';
import { BUSINESS_TYPES, CAPABILITIES_BY_CATEGORY, CAPABILITY_MIN, CAPABILITY_MAX, listOut, registrationDocSpec, formatMobileDisplay } from '../format';
import type { BusinessProps } from '../types';
import { ScreenTitle } from './ScreenTitle';
import { SummaryBanner } from './SummaryBanner';
import { FormSection } from './FormSection';
import { FormDivider } from './FormDivider';
import { Pill } from './Pill';
import { CategoryChips } from './CategoryChips';

export function BusinessScreen({ initial, onContinue, onSave, reportContinue }: BusinessProps & { reportContinue: (fn: () => void) => void }) {
  const [registeredName, setRegisteredName] = useState(initial?.registeredName ?? '');
  const [businessType, setBusinessType] = useState<BusinessType | ''>(initial?.businessType ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [capabilities, setCapabilities] = useState<string[]>(initial?.capabilities ?? []);
  const [capQuery, setCapQuery] = useState('');
  const [contactPerson, setContactPerson] = useState(initial?.contactPerson ?? '');
  // Strip a leading "+63" before stripping the rest of the non-digits, so re-hydrating from
  // a saved "+63 917 555 0142" yields the 10-digit "9175550142" the input expects, not
  // "639175550142" with the country code folded in.
  const [mobileDigits, setMobileDigits] = useState(() => (initial?.contactMobile ?? '').replace(/^\+?63\s*/, '').replace(/[^0-9]/g, ''));
  const [attempted, setAttempted] = useState(false);

  const nameBad = registeredName.trim().length > 0 && registeredName.trim().length < 4;
  const mobileBad = mobileDigits.length > 0 && (mobileDigits.length < 10 || mobileDigits.length > 11);
  const mobileValue = mobileDigits ? `+63 ${formatMobileDisplay(mobileDigits)}` : '';

  const pool = CAPABILITIES_BY_CATEGORY[category] ?? [];
  const q = capQuery.trim().toLowerCase();
  const shownCaps = q ? pool.filter((c) => c.toLowerCase().includes(q)) : pool;
  const atCap = capabilities.length >= CAPABILITY_MAX;

  function chooseType(value: BusinessType) {
    setBusinessType(value);
    onSave?.({ businessType: value });
  }

  function chooseCategory(next: string) {
    // Capabilities belong to an industry: a different one makes the old picks meaningless.
    const kept = capabilities.filter((c) => (CAPABILITIES_BY_CATEGORY[next] ?? []).includes(c));
    setCategory(next);
    setCapabilities(kept);
    setCapQuery('');
    onSave?.({ category: next, capabilities: kept });
  }

  function toggleCapability(c: string) {
    const has = capabilities.includes(c);
    if (!has && capabilities.length >= CAPABILITY_MAX) return;
    const next = has ? capabilities.filter((x) => x !== c) : [...capabilities, c];
    setCapabilities(next);
    onSave?.({ capabilities: next });
  }

  const missing: string[] = [];
  if (!registeredName.trim()) missing.push('your registered business name');
  if (!businessType) missing.push('business type');
  if (!category) missing.push('industry category');
  if (capabilities.length < CAPABILITY_MIN) missing.push(`at least ${CAPABILITY_MIN} capabilities`);
  if (!contactPerson.trim()) missing.push('contact person');
  if (!mobileDigits) missing.push('mobile number');
  const ready = missing.length === 0 && !nameBad && !mobileBad;

  const handleContinue = () => {
    if (!ready || !businessType) {
      setAttempted(true);
      return;
    }
    onContinue({
      registeredName: registeredName.trim(),
      businessType,
      category,
      contactPerson: contactPerson.trim(),
      contactMobile: mobileValue,
      capabilities,
    });
  };

  const docHint = businessType ? registrationDocSpec(businessType).key : null;

  reportContinue(handleContinue);

  return (
    <View style={styles.stepContent}>
      <ScreenTitle title="Tell us about your business" />
      {attempted && missing.length > 0 && <SummaryBanner message={`Still needed before you continue: ${listOut(missing)}.`} />}

      <FormSection heading="About your business">
        <View style={{ gap: space.md }}>
          <View>
            <Text style={sharedStyles.fieldLabel}>Registered business name</Text>
            <Text style={sharedStyles.fieldCaption}>Exactly as it appears on your DTI, SEC or CDA certificate. We check the two against each other.</Text>
            <TextInput
              value={registeredName}
              onChangeText={setRegisteredName}
              onBlur={() => onSave?.({ registeredName: registeredName.trim() })}
              placeholder="Santiago Metal Works and General Merchandise"
              placeholderTextColor={color.inkFaint}
              style={[styles.input, nameBad ? styles.inputError : null]}
            />
            {nameBad && <Text style={styles.errorText}>That looks short for a registered name — check it against the certificate.</Text>}
          </View>

          <View style={styles.twoColRow}>
            <View style={styles.twoCol}>
              <Text style={sharedStyles.fieldLabel}>Business type</Text>
              <View style={styles.optionGrid}>
                {BUSINESS_TYPES.map((t) => (
                  <View key={t.value} style={styles.optionGridItem}>
                    <Pill label={t.label} active={businessType === t.value} onPress={() => chooseType(t.value)} />
                  </View>
                ))}
              </View>
              {!!docHint && <Text style={styles.fieldNote}>We will ask for your {docHint} certificate and BIR registration next.</Text>}
            </View>

            <View style={styles.twoCol}>
              <Text style={sharedStyles.fieldLabel}>Industry category</Text>
              <CategoryChips category={category} onSelect={chooseCategory} />
            </View>
          </View>
        </View>
      </FormSection>

      <FormDivider />

      <FormSection heading="What you provide">
        <View style={styles.cardHeaderRow}>
          <Text style={sharedStyles.fieldLabel}>Capabilities</Text>
          <View style={{ flex: 1 }} />
          <Text style={[styles.capCount, capabilities.length >= CAPABILITY_MIN ? styles.capCountReady : null]}>
            {capabilities.length} of {CAPABILITY_MAX} selected
          </Text>
        </View>
        {category === '' ? (
          <Text style={sharedStyles.fieldCaption}>Choose your industry category above and its capabilities will appear here.</Text>
        ) : (
          <>
            <Text style={sharedStyles.fieldCaption}>Pick between {CAPABILITY_MIN} and {CAPABILITY_MAX}. Choosing everything you could possibly do makes your feed worse, not better.</Text>
            <TextInput
              value={capQuery}
              onChangeText={setCapQuery}
              placeholder={`Search capabilities in ${category}`}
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
                      {on && <Check size={iconSize.xs} color={color.primary} strokeWidth={2.5} />}
                      <Text style={[styles.pillLabel, on ? styles.pillLabelActive : null]}>{c}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {q.length > 0 && shownCaps.length === 0 && (
              <Text style={styles.fieldNote}>Nothing in {category} matches "{capQuery}". Try a broader word.</Text>
            )}
          </>
        )}
      </FormSection>

      <FormDivider />

      <FormSection heading="Business contact">
        <View style={styles.twoColRow}>
          <View style={styles.twoCol}>
            <Text style={sharedStyles.fieldLabel}>Contact person</Text>
            <TextInput
              value={contactPerson}
              onChangeText={setContactPerson}
              onBlur={() => onSave?.({ contactPerson: contactPerson.trim() })}
              placeholder="Maria Santiago"
              placeholderTextColor={color.inkFaint}
              style={styles.input}
            />
            {/* Below the input, not above — keeps this row's input aligned with Mobile
                number's regardless of how many lines either helper text wraps to. */}
            <Text style={[sharedStyles.fieldCaption, { marginTop: space.xs }]}>Who the other business speaks to if you win work or award it.</Text>
          </View>

          <View style={styles.twoCol}>
            <Text style={sharedStyles.fieldLabel}>Mobile number</Text>
            <View style={[styles.input, styles.mobileFieldRow, mobileBad ? styles.inputError : null]}>
              <Text style={styles.mobilePrefix}>+63</Text>
              <TextInput
                value={mobileDigits}
                onChangeText={(v) => setMobileDigits(v.replace(/[^0-9]/g, '').slice(0, 11))}
                onBlur={() => onSave?.({ contactMobile: mobileValue })}
                placeholder="917 555 0142"
                placeholderTextColor={color.inkFaint}
                keyboardType="phone-pad"
                style={styles.mobileInput}
              />
            </View>
            {mobileBad && <Text style={styles.errorText}>That does not look like a Philippine mobile number — 10 digits after +63.</Text>}
            <Text style={styles.quietNote}>Never shown publicly — only shared after an award.</Text>
          </View>
        </View>
      </FormSection>
    </View>
  );
}

const styles = StyleSheet.create({
  stepContent: { gap: space.lg },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' },

  fieldNote: { marginTop: space.xs, fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  errorText: { marginTop: space.xs, fontFamily: font.body, fontSize: fontSize.sm, color: color.danger },
  quietNote: { marginTop: space.xs, fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkFaint },

  input: { marginTop: space.xs, backgroundColor: color.canvas, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm, fontFamily: font.body, fontSize: fontSize.base, color: color.ink },
  inputError: { borderColor: color.dangerBorder },
  searchInput: { marginTop: space.sm, borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.sm, fontFamily: font.body, fontSize: fontSize.sm, color: color.ink, backgroundColor: color.surfaceSunken },

  twoColRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  twoCol: { flexGrow: 1, flexBasis: 200, minWidth: 160 },

  mobileFieldRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  mobilePrefix: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkFaint },
  mobileInput: { flex: 1, minWidth: 0, fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },

  /* even grid — business type uses this instead of natural tag-wrap */
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  optionGridItem: { flexBasis: '48%', flexGrow: 0, flexShrink: 0 },

  pillGroupWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  pill: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: color.primaryFaint, borderColor: color.primary },
  pillBlocked: { opacity: 0.45 },
  pillContentRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pillLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted, textAlign: 'center' },
  pillLabelActive: { color: color.primary },

  capCount: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  capCountReady: { color: color.primary },
});
