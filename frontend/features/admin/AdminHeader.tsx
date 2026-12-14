// features/admin/AdminHeader.tsx
// The admin area's header: the mark and a label saying where you are, at the left edge. Log out
// lives at the bottom of the sidebar on wide screens; on a phone, where there is no sidebar, it
// stays here at the right. Deliberately nothing else — no search, no Home, My Quotations, Saved or Notifications — because none of the
// business app exists for an admin account.
import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { breakpoint, color, font, fontSize, layout, letterSpacing, space } from '../../components/ui/tokens';
import { logout } from '../../lib/api/client';

/** Signs out and returns to the admin sign-in. Shared by the header (phone) and the sidebar (wide). */
export function useAdminLogout() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await logout();
    } catch {
      setBusy(false);
      setError("Couldn't log you out. Check your connection and try again.");
      return;
    }
    setBusy(false);
    router.replace('/admin/login');
  }

  return { busy, error, handleLogout };
}

export default function AdminHeader() {
  const { width } = useWindowDimensions();
  const { busy, error, handleLogout } = useAdminLogout();
  const showLogout = width < breakpoint.desktop;

  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <View style={styles.brand}>
          <View style={styles.mark} />
          <Text style={styles.name}>Trustlink</Text>
          <Text style={styles.tag}>Admin</Text>
        </View>
        {showLogout && (
          <View style={styles.right}>
            {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
            <Pressable onPress={handleLogout} disabled={busy} accessibilityRole="button" style={busy ? { opacity: 0.5 } : null}>
              <Text style={styles.logout}>{busy ? 'Logging out…' : 'Log out'}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: color.canvas, borderBottomWidth: 1, borderBottomColor: color.border },
  row: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  mark: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: color.primary },
  name: { fontFamily: font.display, fontSize: fontSize.md, color: color.ink },
  tag: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.primary, marginLeft: space.xs },
  right: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  logout: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.danger },
  error: { fontFamily: font.body, fontSize: fontSize.sm, color: color.danger },
});
