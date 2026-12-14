// features/my-requirements/MyRequirements.tsx
// Everything the viewer's business has posted, in one place: open ones first (the ones that
// still need attention), then closed and awarded. Reuses the home feed's "Your requests" row
// so a request looks the same wherever it appears. Quotation counts only — contents stay
// sealed until closing, and are read on the request's own page.

import { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { color, font, fontSize, lineHeight, space, radius, layout, breakpoint } from '../../components/ui/tokens';
import type { Requirement } from '../../lib/types';
import { MyRequirementRow } from '../home-feed/components/MyRequirementRow';
import { FeedButton } from '../home-feed/components/FeedButton';

export interface MyRequirementsProps {
  requirements: Requirement[];
  onPostRequirement?: () => void;
  onOpenRequirement?: (requirementId: string) => void;
}

export default function MyRequirements({ requirements, onPostRequirement, onOpenRequirement }: MyRequirementsProps) {
  const { width } = useWindowDimensions();
  const wide = width >= breakpoint.desktop;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const open = requirements.filter((r) => r.status === 'OPEN');
  const rest = requirements.filter((r) => r.status !== 'OPEN');

  const section = (heading: string, items: Requirement[]) =>
    items.length > 0 && (
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>
          {heading} <Text style={styles.sectionCount}>{items.length}</Text>
        </Text>
        <View style={{ gap: space.md }}>
          {items.map((r) => (
            <MyRequirementRow key={r.id} requirement={r} now={now} onOpen={() => onOpenRequirement?.(r.id)} />
          ))}
        </View>
      </View>
    );

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, wide ? styles.contentWide : null]}>
      <View style={styles.page}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1, minWidth: 220, gap: space.xs }}>
            <Text style={styles.title}>My requests</Text>
            <Text style={styles.subtitle}>
              What you have asked suppliers to quote on. Quotations stay sealed until a request closes.
            </Text>
          </View>
          <FeedButton label="Post a request" variant="primary" onPress={onPostRequirement} />
        </View>

        {requirements.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>You haven&apos;t posted a request yet</Text>
            <Text style={styles.emptyBody}>
              Describe what you need and when you need it. Verified suppliers that match will be notified.
            </Text>
            <FeedButton label="Post your first request" variant="primary" onPress={onPostRequirement} />
          </View>
        ) : (
          <>
            {section('Open', open)}
            {section('Closed', rest)}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  content: { paddingHorizontal: layout.screenPadding, paddingVertical: space.xl },
  contentWide: { alignItems: 'center' },
  page: { width: '100%', maxWidth: layout.maxWidthDashboard, gap: space.xl },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.lg, flexWrap: 'wrap' },
  title: { fontFamily: font.display, fontSize: fontSize.xl, color: color.ink },
  subtitle: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  section: { gap: space.md },
  sectionHeading: { fontFamily: font.display, fontSize: fontSize.base, color: color.ink },
  sectionCount: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.xl, padding: space.xl, gap: space.sm, alignItems: 'flex-start' },
  emptyTitle: { fontFamily: font.display, fontSize: fontSize.base, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted, marginBottom: space.sm },
});
