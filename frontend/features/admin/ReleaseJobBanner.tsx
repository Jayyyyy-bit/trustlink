// features/admin/ReleaseJobBanner.tsx
// Top of the admin dashboard. The release job is what opens sealed quotations at their closing time;
// if it stops, nothing opens and nobody is told. So this checks it every 30 seconds while the
// dashboard is open and, when the job has not run for over 90 seconds (or is not scheduled at all),
// shows a red banner that cannot be dismissed. Shows nothing while the job is healthy.
import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { OctagonAlert } from 'lucide-react-native';
import { color, font, fontSize, iconSize, lineHeight, radius, space } from '../../components/ui/tokens';
import { getSystemHealth, type SystemHealth } from '../../lib/api/admin';
import { formatDateTime } from './format';

const CHECK_EVERY_MS = 30_000;

export function ReleaseJobBanner() {
  const router = useRouter();
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [unreachable, setUnreachable] = useState(false);

  const check = useCallback(async () => {
    try {
      setHealth(await getSystemHealth());
      setUnreachable(false);
    } catch {
      // If the check itself fails we cannot say the job is fine, so say that instead.
      setUnreachable(true);
    }
  }, []);
  useEffect(() => {
    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [check]);

  const job = health?.releaseJob;
  let message: string | null = null;
  if (unreachable && !job) {
    message = "Could not check the release job. If the server is down, sealed quotations are not opening.";
  } else if (job && !job.started) {
    message = 'The release job is not scheduled on this server. Sealed quotations will not open at their closing time.';
  } else if (job?.stalled) {
    message = job.lastRunAt
      ? `The release job has not run since ${formatDateTime(job.lastRunAt)}. It should run every 30 seconds. Sealed quotations are not opening.`
      : 'The release job has not run since the server started. Sealed quotations are not opening.';
  }
  if (!message) return null;

  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <OctagonAlert size={iconSize.lg} color={color.danger} strokeWidth={1.75} />
      <View style={{ flex: 1, minWidth: 220, gap: space.xs }}>
        <Text style={styles.title}>Sealed quotations are not opening</Text>
        <Text style={styles.body}>{message}</Text>
        {job?.lastError ? <Text style={styles.detail}>Last error: {job.lastError}</Text> : null}
      </View>
      <Pressable onPress={() => router.push('/admin/system/health')} accessibilityRole="link" style={styles.link}>
        <Text style={styles.linkLabel}>Open system health</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.lg, borderWidth: 1, borderColor: color.danger, backgroundColor: color.dangerFaint, borderRadius: radius.xl, padding: space.xl },
  title: { fontFamily: font.display, fontSize: fontSize.lg, lineHeight: lineHeight.lg, color: color.danger },
  body: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  detail: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkMuted },
  link: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: color.danger },
  linkLabel: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.danger },
});
