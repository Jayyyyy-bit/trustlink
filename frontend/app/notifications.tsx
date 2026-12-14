// app/notifications.tsx
// The header's Notifications link lands here. There is no notifications service yet (no
// backend table or endpoint), so this is an honest empty state rather than made-up entries.
// When the backend exists this screen is where the list goes; the header badge is already
// wired to take a real count (see _layout.tsx).

import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { color, font, fontSize, lineHeight, space, radius, layout } from '../components/ui/tokens';
import { FeedButton } from '../features/home-feed/components/FeedButton';

export default function NotificationsRoute() {
  const router = useRouter();
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.page}>
        <View style={{ gap: space.xs }}>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>Updates about your requests, quotations and verification.</Text>
        </View>
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Nothing here yet</Text>
          <Text style={styles.emptyBody}>
            Notifications are not switched on yet. For now, your requests and quotations show their latest status on My Requests and My Quotations.
          </Text>
          <FeedButton label="Back to home" variant="outline" onPress={() => router.replace('/home')} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  content: { padding: layout.screenPadding, paddingBottom: space.section, alignItems: 'center' },
  page: { width: '100%', maxWidth: layout.maxWidthDashboard, gap: space.lg },
  title: { fontFamily: font.display, fontSize: fontSize.xl, color: color.ink },
  subtitle: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted },
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.xl, padding: space.xl, gap: space.sm, alignItems: 'flex-start' },
  emptyTitle: { fontFamily: font.display, fontSize: fontSize.base, color: color.ink },
  emptyBody: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted, marginBottom: space.sm },
});
