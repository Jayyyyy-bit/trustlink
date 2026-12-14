// features/onboarding/components/LocationScreen.tsx
// Step 1, "Where you operate": what brought you here, the base city (with a map pin), and
// any other cities you'd travel to for work. The base city is asked once, here, and is always
// the first service area. There is no welcome screen, so the heading carries its job.

import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Check, MapPin } from 'lucide-react-native';
import { font, fontSize, iconSize, lineHeight, space, radius, elevation, color } from '../../../components/ui/tokens';
import type { SignupIntent } from '../../../lib/types';
import { sharedStyles } from '../sharedStyles';
import { SIGNUP_INTENTS } from '../format';
import { NCR_PROVINCE, NCR_CITIES } from '../ncr';
import type { LocationProps } from '../types';
import { ScreenTitle } from './ScreenTitle';
import { SummaryBanner } from './SummaryBanner';
import { FormSection } from './FormSection';
import { FormDivider } from './FormDivider';
import { CitySelect } from './CitySelect';
import { LocationMap } from './LocationMap';

export function LocationScreen({ initial, onContinue, onSave, reportContinue }: LocationProps & { reportContinue: (fn: () => void) => void }) {
  const [signupIntent, setSignupIntent] = useState<SignupIntent>(initial?.signupIntent ?? 'BOTH');
  const [city, setCity] = useState(initial?.city ?? '');
  // Beyond the base city, which is always a service area and isn't asked about again.
  const [extraAreas, setExtraAreas] = useState<string[]>(
    () => initial?.serviceAreas?.filter((a) => a !== initial.city) ?? [],
  );
  const [attempted, setAttempted] = useState(false);

  const otherCities = NCR_CITIES.filter((c) => c !== city);
  const allSelected = city !== '' && extraAreas.length === otherCities.length;

  function chooseIntent(value: SignupIntent) {
    setSignupIntent(value);
    onSave?.({ signupIntent: value });
  }

  function chooseCity(next: string) {
    // The old base city was only a service area because the business was based there.
    const kept = extraAreas.filter((a) => a !== city && a !== next);
    setCity(next);
    setExtraAreas(kept);
    onSave?.({ city: next, province: NCR_PROVINCE, serviceAreas: [next, ...kept] });
  }

  function setAreas(next: string[]) {
    setExtraAreas(next);
    onSave?.({ serviceAreas: [city, ...next] });
  }

  const toggleArea = (area: string) => setAreas(extraAreas.includes(area) ? extraAreas.filter((x) => x !== area) : [...extraAreas, area]);

  const handleContinue = () => {
    if (!city) {
      setAttempted(true);
      return;
    }
    onContinue({ signupIntent, city, province: NCR_PROVINCE, serviceAreas: [city, ...extraAreas] });
  };

  reportContinue(handleContinue);

  return (
    <View style={styles.stepContent}>
      <ScreenTitle title="Welcome to Trustlink. Where do you operate?" />
      {attempted && !city && <SummaryBanner message="Still needed before you continue: the city you are based in." />}

      <View style={styles.intentBlock}>
        <Text style={sharedStyles.fieldLabel}>What brought you here?</Text>
        <Text style={sharedStyles.fieldCaption}>
          This just orders what shows up in your first feed — you can look for both any time, and it is never shown on your profile.
        </Text>
        <View style={styles.segmentGroup}>
          {SIGNUP_INTENTS.map((opt) => {
            const active = signupIntent === opt.value;
            return (
              <Pressable key={opt.value} onPress={() => chooseIntent(opt.value)} style={[styles.segment, active ? styles.segmentActive : null]}>
                <Text style={[styles.segmentLabel, active ? styles.segmentLabelActive : null]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FormSection heading="Where you're based">
        <View style={styles.twoColRow}>
          <View style={styles.twoCol}>
            <Text style={sharedStyles.fieldLabel}>City</Text>
            <CitySelect value={city} onSelect={chooseCity} />
          </View>
          <View style={styles.twoCol}>
            <Text style={sharedStyles.fieldLabel}>Province</Text>
            <View style={[styles.input, styles.fixedField]}>
              <Text style={styles.fixedValue}>{NCR_PROVINCE} (NCR)</Text>
            </View>
            <Text style={styles.quietNote}>Trustlink only covers Metro Manila for now.</Text>
          </View>
        </View>
        <View style={{ marginTop: space.md }}>
          <LocationMap city={city} />
        </View>
      </FormSection>

      <FormDivider />

      <FormSection heading="Where you work">
        <View style={styles.cardHeaderRow}>
          <Text style={sharedStyles.fieldLabel}>Service areas</Text>
          <View style={{ flex: 1 }} />
          {city !== '' && (
            <Pressable onPress={() => setAreas(allSelected ? [] : otherCities)} hitSlop={space.sm}>
              <Text style={styles.selectAll}>{allSelected ? 'Clear' : 'Select all of Metro Manila'}</Text>
            </Pressable>
          )}
        </View>
        {city === '' ? (
          <Text style={sharedStyles.fieldCaption}>Choose the city you are based in first. It becomes your first service area, and you can add others here.</Text>
        ) : (
          <>
            <Text style={sharedStyles.fieldCaption}>{city} is already included, since you're based there. Add any other cities you'd travel to for work.</Text>
            <View style={styles.pillGroupWrap}>
              <View style={[styles.pill, styles.pillBase]}>
                <View style={styles.pillContentRow}>
                  <MapPin size={iconSize.xs} color={color.onPrimary} strokeWidth={2} />
                  <Text style={[styles.pillLabel, styles.pillLabelBase]}>{city} · your base</Text>
                </View>
              </View>
              {otherCities.map((a) => {
                const on = extraAreas.includes(a);
                return (
                  <Pressable key={a} onPress={() => toggleArea(a)} style={[styles.pill, on ? styles.pillActive : null]}>
                    <View style={styles.pillContentRow}>
                      {on && <Check size={iconSize.xs} color={color.primary} strokeWidth={2.5} />}
                      <Text style={[styles.pillLabel, on ? styles.pillLabelActive : null]}>{a}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </FormSection>
    </View>
  );
}

const styles = StyleSheet.create({
  stepContent: { gap: space.lg },
  intentBlock: { ...elevation.cardRaised, borderRadius: radius.xl, backgroundColor: color.surface, padding: space.md, gap: space.sm },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' },
  quietNote: { marginTop: space.xs, fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkFaint },

  input: { marginTop: space.xs, backgroundColor: color.canvas, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm, fontFamily: font.body, fontSize: fontSize.base, color: color.ink },
  fixedField: { backgroundColor: color.surfaceSunken },
  fixedValue: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted },

  twoColRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  twoCol: { flexGrow: 1, flexBasis: 200, minWidth: 160 },

  segmentGroup: { flexDirection: 'row', marginTop: space.sm, backgroundColor: color.surfaceSunken, borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, padding: 2 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm, paddingVertical: space.sm, borderRadius: radius.pill },
  segmentActive: { backgroundColor: color.primary },
  segmentLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  segmentLabelActive: { fontFamily: font.bodySemi, color: color.onPrimary },

  pillGroupWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  pill: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: color.primaryFaint, borderColor: color.primary },
  pillBase: { backgroundColor: color.primary, borderColor: color.primary },
  pillContentRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pillLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted, textAlign: 'center' },
  pillLabelActive: { color: color.primary },
  pillLabelBase: { color: color.onPrimary },
  selectAll: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.primary },
});
