import { StyleSheet, Text, View } from 'react-native';
import { color, font, fontSize, radius, space } from '../../../components/ui/tokens';
import type { BusinessStatus } from '../../../lib/types';
import { FeedButton } from './FeedButton';

/** Posting needs a VERIFIED business, so until then the banner says so and points at the
 *  verification status instead of offering a button that leads to a refusal. */
export function CtaBanner({
  status,
  onPostRequirement,
  onViewVerification,
}: {
  status: BusinessStatus;
  onPostRequirement?: () => void;
  onViewVerification?: () => void;
}) {
  const verified = status === 'VERIFIED';
  return (
    <View style={styles.ctaBanner}>
      <View style={{ flexShrink: 1, minWidth: 200, gap: space.xs }}>
        <Text style={styles.ctaTitle}>
          {verified ? 'Need suppliers, contractors, or business partners?' : 'Posting opens once you are verified'}
        </Text>
        <Text style={styles.ctaSubtitle}>
          {verified
            ? 'Reach verified businesses in your industry.'
            : 'You can browse requests now. Posting one opens as soon as your verification is complete.'}
        </Text>
      </View>
      <View style={styles.ctaActions}>
        {verified ? (
          <FeedButton label="Post a Request" variant="primary" onPress={onPostRequirement} />
        ) : (
          <FeedButton label="View verification status" variant="outline" onPress={onViewVerification} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ctaBanner: { borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface, padding: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, flexWrap: 'wrap' },
  ctaTitle: { fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink },
  ctaSubtitle: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  ctaActions: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
});
