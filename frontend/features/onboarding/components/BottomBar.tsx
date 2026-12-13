// features/onboarding/components/BottomBar.tsx
// Back (from step two onward) on the left, the segmented step indicator centred, Continue
// on the right — the two sides share width equally, so the centre stays centred whether or
// not Back is present. Phones don't have room for all three, so the steps get their own row.

import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { breakpoint, font, fontSize, space, layout, color } from '../../../components/ui/tokens';
import { ActionButton } from './ActionButton';
import { SegmentedSteps } from './SegmentedSteps';
import type { FormStep } from '../types';

export function BottomBar({
  step,
  onBack,
  onContinue,
  continueLabel,
}: {
  step: FormStep;
  onBack?: () => void;
  onContinue: () => void;
  continueLabel: string;
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= breakpoint.desktop;
  return (
    <View style={styles.bottomBar}>
      {!isWide && (
        <View style={styles.stepsRow}>
          <SegmentedSteps step={step} />
        </View>
      )}
      <View style={styles.bottomBarInner}>
        <View style={styles.bottomBarSide}>
          {onBack && (
            <Pressable onPress={onBack} hitSlop={6}>
              <Text style={styles.backLink}>Back</Text>
            </Pressable>
          )}
        </View>
        {isWide && (
          <View style={styles.bottomBarCenter}>
            <SegmentedSteps step={step} />
          </View>
        )}
        <View style={[styles.bottomBarSide, styles.bottomBarSideRight]}>
          <ActionButton label={continueLabel} variant="primary" onPress={onContinue} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomBar: { width: '100%', alignItems: 'center', backgroundColor: color.canvas, borderTopWidth: 1, borderTopColor: color.border },
  bottomBarInner: {
    width: '100%',
    maxWidth: layout.maxWidthWide,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  bottomBarSide: { flex: 1, minWidth: 0, justifyContent: 'center' },
  bottomBarSideRight: { alignItems: 'flex-end' },
  stepsRow: { width: '100%', alignItems: 'center', paddingHorizontal: layout.screenPadding, paddingTop: space.md },
  // Twice a side's share, so the longest step label fits.
  bottomBarCenter: { flex: 2, alignItems: 'center', minWidth: 0 },
  backLink: { fontFamily: font.bodyMedium, fontSize: fontSize.base, color: color.inkMuted },
});
