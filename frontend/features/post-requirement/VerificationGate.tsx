// features/post-requirement/VerificationGate.tsx
// Shown instead of the post form when the poster's business isn't VERIFIED. The backend
// refuses a publish from an unverified business (requireVerifiedBusiness), so letting them
// fill in the whole form first only to be refused at the end wastes their time. The link goes
// to the business profile, the one place the verification status and its dates are shown.

import { View, Text, StyleSheet } from 'react-native';
import { font, fontSize, lineHeight, letterSpacing, space, radius, layout, color } from '../../components/ui/tokens';
import type { BusinessStatus } from '../../lib/types';
import { ActionButton } from './components/ActionButton';

const COPY: Record<BusinessStatus, { title: string; body: string }> = {
  PENDING: {
    title: 'Posting opens once your verification is complete',
    body: 'We are checking your documents, usually within one working day. You can browse requests in the meantime.',
  },
  UNVERIFIED: {
    title: 'Posting opens once your business is verified',
    body: 'Finish setting up your business and submit your documents. Posting opens as soon as they are checked.',
  },
  REJECTED: {
    title: 'Posting is closed while your verification is not approved',
    body: 'Your business was not verified, so it cannot post requests yet. Open your verification status to see where it stands.',
  },
  EXPIRED: {
    title: 'Posting is closed until your verification is renewed',
    body: 'Your verification has expired and is due for a re-check. Posting reopens once it is renewed.',
  },
  VERIFIED: { title: '', body: '' },
};

export function VerificationGate({
  status,
  onViewStatus,
  onBack,
}: {
  status: BusinessStatus;
  onViewStatus: () => void;
  onBack: () => void;
}) {
  const { title, body } = COPY[status];
  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.label}>Verification</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
        <View style={styles.actions}>
          <ActionButton label="View verification status" variant="primary" onPress={onViewStatus} />
          <ActionButton label="Back to home" variant="outline" onPress={onBack} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas, alignItems: 'center', padding: layout.screenPadding, paddingTop: space.xxxl },
  card: { width: '100%', maxWidth: layout.maxWidth, borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, padding: space.xl, gap: space.md },
  label: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.inkFaint },
  title: { fontFamily: font.display, fontSize: fontSize.xl, lineHeight: lineHeight.xl, color: color.ink },
  body: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
});
