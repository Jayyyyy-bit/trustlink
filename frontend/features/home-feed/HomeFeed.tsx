// features/home-feed/HomeFeed.tsx
// The authenticated business's main feed. Every section is built once, below, and the phone
// and wide layouts only decide where each one sits — so the two can't drift apart. Phone stacks
// them; at/above breakpoint.desktop they sit in three columns (profile + stats | feed + your
// requests + recently closed | closing soon + how matching works).
// Rebuilt from docs/design/Trustlink Home Feed.dc.html: same cards, same sections, same
// hierarchy as the design.
//
// Every section has a real empty state (EmptyBlock) rather than a heading over blank space.
//
// The top nav chrome (logo, search, primary nav, account block) lives in AppHeader, mounted
// once above this screen by app/_layout.tsx. The category filter row sits in page content and,
// on web, sticks to the top of this screen's own scroll area; the sidebars dock beneath it,
// taking their offset from its measured height.

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import type { ViewStyle } from 'react-native';
import { color, font, fontSize, letterSpacing, radius, space, layout, breakpoint } from '../../components/ui/tokens';
import type { Business, BusinessId, Requirement, MessageThread, Message } from '../../lib/types';
import type { FeedBuyer } from './types';
import { formatCompactCountdown } from './format';
import { ChatWidget } from './components/ChatWidget';
import { CategoryPills } from './components/CategoryPills';
import { ProfileCard } from './components/ProfileCard';
import { ActivityStatsCard } from './components/ActivityStatsCard';
import { CtaBanner } from './components/CtaBanner';
import { EmptyBlock } from './components/EmptyBlock';
import { RequirementCard } from './components/RequirementCard';
import { MyRequirementRow } from './components/MyRequirementRow';
import { ClosedRequirementRow } from './components/ClosedRequirementRow';
import { ClosingSoonItem } from './components/ClosingSoonItem';
import { HowMatchingWorksCard } from './components/HowMatchingWorksCard';

/* ─── Props ─────────────────────────────────────────── */

export interface HomeFeedProps {
  viewer: Business;
  requirements: Requirement[];
  requirementBuyers: Record<BusinessId, FeedBuyer>;
  myRequirements: Requirement[];
  recentlyClosed: Requirement[];
  messageThreads: MessageThread[];
  /** Keyed by MessageThread.id. Only threads the viewer already holds are ever looked up
   *  here — there is no path in this component that constructs a new thread. */
  messagesByThread: Record<string, Message[]>;
  onSubmitQuotation?: (requirementId: string) => void;
  onPostRequirement?: () => void;
  /** Opens the full list of the viewer's own requirements. */
  onManageRequirements?: () => void;
  onSelectRequirement?: (requirementId: string) => void;
  /** Opens the viewer's own business profile (also where verification status is shown). */
  onViewProfile?: () => void;
  /** Opens the profile where capabilities can be edited. */
  onEditCapabilities?: () => void;
  /** Ids of the requirements the viewer has saved. */
  savedIds?: ReadonlySet<string>;
  /** Called with the new state: true to save, false to remove. */
  onToggleSave?: (requirementId: string, save: boolean) => void;
  /** Ids of the requests the viewer already has a live quotation on. */
  quotedIds?: ReadonlySet<string>;
}

const NO_IDS: ReadonlySet<string> = new Set();

/* ─── Sections ──────────────────────────────────────── */

function useSections(props: HomeFeedProps) {
  const { viewer, requirements, myRequirements, recentlyClosed, requirementBuyers } = props;

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const [categoryFilter, setCategoryFilter] = useState('All');
  const saved = props.savedIds ?? NO_IDS;
  const quoted = props.quotedIds ?? NO_IDS;
  const verified = viewer.credibility.status === 'VERIFIED';

  const categoryNames = Array.from(new Set(requirements.map((r) => r.category)));
  const categories = ['All', ...categoryNames].map((name) => ({
    name,
    count: name === 'All' ? requirements.length : requirements.filter((r) => r.category === name).length,
  }));
  const filtered = requirements.filter((r) => categoryFilter === 'All' || r.category === categoryFilter);
  const matchedCount = filtered.filter((r) => Boolean(r.matchReason)).length;

  const closingSoon = requirements
    .map((r) => ({ requirement: r, ...formatCompactCountdown(r.closingAt, now) }))
    .filter((r) => !r.closed && r.hoursLeft < 24)
    .sort((a, b) => a.hoursLeft - b.hoursLeft)
    .slice(0, 4);

  const buyerName = (id: BusinessId) => requirementBuyers[id]?.displayName ?? requirementBuyers[id]?.registeredName ?? '';

  // A filter row with nothing to filter is noise: only "All".
  const pills =
    categories.length > 1 ? (
      <CategoryPills categories={categories} active={categoryFilter} onSelect={setCategoryFilter} />
    ) : null;

  const profile = <ProfileCard viewer={viewer} onViewProfile={props.onViewProfile} />;
  const stats = <ActivityStatsCard viewer={viewer} />;
  const cta = (
    <CtaBanner
      status={viewer.credibility.status}
      onPostRequirement={props.onPostRequirement}
      onViewVerification={props.onViewProfile}
    />
  );

  const opportunities = (
    <View style={{ gap: space.md }}>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeading}>Business Opportunities</Text>
        {filtered.length > 0 && (
          <Text style={styles.microLabel}>{`${filtered.length} Open · ${matchedCount} Matched to You`}</Text>
        )}
      </View>
      {filtered.length === 0 ? (
        <EmptyBlock
          title="No open requests right now"
          body={
            verified
              ? 'Requests from other businesses that match yours appear here as soon as they are posted. Keeping your capabilities up to date helps us match you.'
              : 'Requests from other businesses appear here as they are posted. Sending quotations opens once your verification is complete.'
          }
          actionLabel={verified ? 'Update your capabilities' : undefined}
          onAction={props.onEditCapabilities}
        />
      ) : (
        filtered.map((r) => (
          <RequirementCard
            key={r.id}
            requirement={r}
            buyer={requirementBuyers[r.buyerId]}
            now={now}
            saved={saved.has(r.id)}
            quoted={quoted.has(r.id)}
            quotesLocked={!verified}
            onToggleSave={() => props.onToggleSave?.(r.id, !saved.has(r.id))}
            onSubmitQuotation={() => props.onSubmitQuotation?.(r.id)}
            onSelect={() => props.onSelectRequirement?.(r.id)}
          />
        ))
      )}
    </View>
  );

  const mine = (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeading}>Your requests</Text>
        {myRequirements.length > 0 && (
          <Pressable onPress={props.onManageRequirements} accessibilityRole="link">
            <Text style={styles.manageAllLink}>Manage all</Text>
          </Pressable>
        )}
      </View>
      {myRequirements.length === 0 ? (
        <EmptyBlock
          title="You haven't posted a request yet"
          body={
            verified
              ? 'Post one and the verified businesses that match it are notified. Quotations stay sealed until it closes.'
              : 'Posting opens once your verification is complete.'
          }
          actionLabel={verified ? 'Post a request' : 'View verification status'}
          onAction={verified ? props.onPostRequirement : props.onViewProfile}
        />
      ) : (
        <View style={{ gap: space.md }}>
          {myRequirements.map((r) => (
            <MyRequirementRow key={r.id} requirement={r} now={now} onOpen={() => props.onSelectRequirement?.(r.id)} />
          ))}
        </View>
      )}
    </View>
  );

  const closed = (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeading}>Recently closed on Trustlink</Text>
        <Text style={styles.microLabel}>Last 7 days</Text>
      </View>
      {recentlyClosed.length === 0 ? (
        <EmptyBlock
          title="Nothing has closed in the last 7 days"
          body="When a buyer closes a request, its outcome is published here so you can see what actually gets awarded in your category."
        />
      ) : (
        <>
          <Text style={styles.mutedSmall}>
            Outcomes are published once a buyer closes a request, so you can see what actually gets awarded in your
            category.
          </Text>
          <View style={{ gap: space.md, marginTop: space.sm }}>
            {recentlyClosed.map((r) => (
              <ClosedRequirementRow key={r.id} requirement={r} buyerName={buyerName(r.buyerId)} now={now} />
            ))}
          </View>
        </>
      )}
    </View>
  );

  const closing = (
    <View style={styles.statsCard}>
      <Text style={styles.microLabel}>Closing within 24 hours</Text>
      {closingSoon.length === 0 ? (
        <Text style={[styles.mutedSmall, { marginTop: space.sm }]}>Nothing you can quote closes in the next 24 hours.</Text>
      ) : (
        <View>
          {closingSoon.map(({ requirement }) => (
            <ClosingSoonItem
              key={requirement.id}
              requirement={requirement}
              buyerName={buyerName(requirement.buyerId)}
              now={now}
              onSelect={() => props.onSelectRequirement?.(requirement.id)}
            />
          ))}
        </View>
      )}
    </View>
  );

  const matching = <HowMatchingWorksCard onEditCapabilities={props.onEditCapabilities} />;

  return { now, pills, profile, stats, cta, opportunities, mine, closed, closing, matching };
}

/* ─── Layouts ───────────────────────────────────────── */

const stickyOnWeb: ViewStyle =
  Platform.OS === 'web' ? ({ position: 'sticky', top: 0 } as unknown as ViewStyle) : {};

function Stack({ children }: { children: ReactNode }) {
  return <View style={styles.page}>{children}</View>;
}

function WideColumns({ s }: { s: ReturnType<typeof useSections> }) {
  const [pillsHeight, setPillsHeight] = useState(0);
  const sidebarTop: ViewStyle = Platform.OS === 'web' ? { top: s.pills ? pillsHeight : 0 } : {};
  return (
    <>
      {s.pills && (
        <View style={[styles.categorySticky, stickyOnWeb]} onLayout={(e) => setPillsHeight(e.nativeEvent.layout.height)}>
          <View style={styles.pageWide}>{s.pills}</View>
        </View>
      )}
      <View style={styles.pageWide}>
        <View style={styles.columnsWide}>
          <View style={[styles.sideColumn, stickyOnWeb, sidebarTop]}>
            {s.profile}
            {s.stats}
          </View>
          <View style={styles.mainColumnWide}>
            {s.cta}
            {s.opportunities}
            {s.mine}
            {s.closed}
          </View>
          <View style={[styles.sideColumn, stickyOnWeb, sidebarTop]}>
            {s.closing}
            {s.matching}
          </View>
        </View>
      </View>
    </>
  );
}

/* ─── Root component ────────────────────────────────── */

export default function HomeFeed(props: HomeFeedProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= breakpoint.desktop;
  const s = useSections(props);

  return (
    <View style={styles.root}>
      <ScrollView style={styles.root} contentContainerStyle={styles.scrollContent}>
        {isWide ? (
          <WideColumns s={s} />
        ) : (
          <Stack>
            {s.pills}
            {s.profile}
            {s.stats}
            {s.cta}
            {s.opportunities}
            {s.mine}
            {s.closed}
            {s.closing}
            {s.matching}
          </Stack>
        )}
      </ScrollView>
      <ChatWidget
        threads={props.messageThreads}
        messagesByThread={props.messagesByThread}
        viewerId={props.viewer.id}
        now={s.now}
      />
    </View>
  );
}

/* ─── Styles ─────────────────────────────────────────── */

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  scrollContent: { paddingBottom: space.section },
  page: { width: '100%', paddingHorizontal: layout.screenPadding, gap: space.lg, paddingTop: space.lg },
  pageWide: { width: '100%', maxWidth: layout.maxWidthDashboard, marginHorizontal: 'auto', paddingHorizontal: layout.screenPadding },
  categorySticky: { backgroundColor: color.canvas, borderBottomWidth: 1, borderBottomColor: color.border, zIndex: 40 },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xxl, paddingVertical: space.xl },
  sideColumn: { flex: 1, minWidth: layout.sideColumnMinWidth, maxWidth: 340, gap: space.lg },
  mainColumnWide: { flex: 3, minWidth: 0, gap: space.lg },
  sectionBlock: { gap: space.md, marginTop: space.xl, paddingTop: space.xl, borderTopWidth: 1, borderTopColor: color.border },

  /* section headers */
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  sectionHeading: { fontFamily: font.display, fontSize: fontSize.xl, color: color.ink },
  manageAllLink: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  microLabel: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.inkFaint },
  mutedSmall: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },

  statsCard: { borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, padding: space.xl },
});
