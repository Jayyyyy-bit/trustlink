// features/saved/SavedRequests.tsx
// Requests the viewer bookmarked, most recently saved first. Same card as the home feed.
// Closed ones stay (so a save never silently vanishes) but lose the Submit button.

import { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { color, font, fontSize, lineHeight, space, radius, layout, breakpoint } from '../../components/ui/tokens';
import type { BusinessId, Requirement } from '../../lib/types';
import type { FeedBuyer } from '../home-feed/types';
import { RequirementCard } from '../home-feed/components/RequirementCard';
import { FeedButton } from '../home-feed/components/FeedButton';

export interface SavedRequestsProps {
  requirements: Requirement[];
  buyers: Record<BusinessId, FeedBuyer>;
  onOpenRequirement?: (requirementId: string) => void;
  onSubmitQuotation?: (requirementId: string) => void;
  /** Removes the bookmark. */
  onUnsave?: (requirementId: string) => void;
  onBrowse?: () => void;
  /** The viewer isn't verified, so quotations aren't open to them yet. */
  quotesLocked?: boolean;
}

export default function SavedRequests({ requirements, buyers, onOpenRequirement, onSubmitQuotation, onUnsave, onBrowse, quotesLocked }: SavedRequestsProps) {
  const { width } = useWindowDimensions();
  const wide = width >= breakpoint.desktop;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, wide ? styles.contentWide : null]}>
      <View style={styles.page}>
        <View style={{ gap: space.xs }}>
          <Text style={styles.title}>Saved</Text>
          <Text style={styles.subtitle}>Requests you bookmarked to come back to. Press Save on any request to add it here.</Text>
        </View>

        {requirements.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nothing saved yet</Text>
            <Text style={styles.emptyBody}>Tap Save on a request that looks interesting and it will wait for you here.</Text>
            <FeedButton label="Browse requests" variant="primary" onPress={onBrowse} />
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            {requirements.map((r) => {
              const buyer = buyers[r.buyerId];
              if (!buyer) return null;
              const closed = r.status !== 'OPEN' || new Date(r.closingAt).getTime() <= now;
              return (
                <RequirementCard
                  key={r.id}
                  requirement={r}
                  buyer={buyer}
                  now={now}
                  saved
                  quoted={false}
                  canSubmit={!closed}
                  quotesLocked={quotesLocked}
                  onToggleSave={() => onUnsave?.(r.id)}
                  onSubmitQuotation={() => onSubmitQuotation?.(r.id)}
                  onSelect={() => onOpenRequirement?.(r.id)}
                />
              );
            })}
          </View>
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
  title: { fontFamily: font.display, fontSize: fontSize.xl, color: color.ink },
  subtitle: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.xl, padding: space.xl, gap: space.sm, alignItems: 'flex-start' },
  emptyTitle: { fontFamily: font.display, fontSize: fontSize.base, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted, marginBottom: space.sm },
});
