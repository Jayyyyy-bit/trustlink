// features/admin/AdminShell.tsx
// The frame around every admin page except the sign-in: a sidebar on wide screens, a scrolling row of
// the same links on narrow ones. System settings is a group; its children are always listed.
import { useEffect, useState, type ReactNode } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Activity, Building2, LayoutDashboard, Link2, LogOut, ScrollText, Settings, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react-native';
import { breakpoint, color, font, fontSize, iconSize, letterSpacing, radius, space } from '../../components/ui/tokens';
import { getDashboard } from '../../lib/api/admin';
import { useAdminLogout } from './AdminHeader';

interface NavLeaf {
  label: string;
  href: string;
  Icon: LucideIcon;
  /** Only this exact path highlights it (the dashboard is a prefix of every other page). */
  exact?: boolean;
}

const MAIN: NavLeaf[] = [
  { label: 'Dashboard', href: '/admin', Icon: LayoutDashboard, exact: true },
  { label: 'Verification', href: '/admin/verification', Icon: ShieldCheck },
  { label: 'Businesses', href: '/admin/businesses', Icon: Building2 },
  { label: 'Audit log', href: '/admin/audit', Icon: ScrollText },
  { label: 'Ledger integrity', href: '/admin/ledger', Icon: Link2 },
];

const SYSTEM: NavLeaf[] = [
  { label: 'System health', href: '/admin/system/health', Icon: Activity },
  { label: 'AI status', href: '/admin/system/ai', Icon: Sparkles },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const isWide = width >= breakpoint.desktop;
  const [pending, setPending] = useState(0);
  const { busy, error, handleLogout } = useAdminLogout();

  // The waiting count rides on the Verification item, so a new submission is visible from anywhere.
  useEffect(() => {
    let stale = false;
    getDashboard().then(
      (d) => {
        if (!stale) setPending(d.verification.pending);
      },
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [pathname]);

  const isActive = (leaf: NavLeaf) => (leaf.exact ? pathname === leaf.href : pathname === leaf.href || pathname.startsWith(`${leaf.href}/`));

  const renderLeaf = (leaf: NavLeaf, nested = false) => {
    const active = isActive(leaf);
    const badge = leaf.href === '/admin/verification' && pending > 0 ? pending : null;
    return (
      <Pressable
        key={leaf.href}
        onPress={() => router.push(leaf.href)}
        accessibilityRole="link"
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [isWide ? styles.item : styles.pill, nested ? styles.itemNested : null, active ? styles.itemActive : null, pressed && !active ? styles.itemPressed : null]}
      >
        <leaf.Icon size={iconSize.md} color={active ? color.primary : color.inkMuted} strokeWidth={1.75} />
        <Text style={[styles.itemLabel, active ? styles.itemLabelActive : null]}>{leaf.label}</Text>
        {badge !== null && (
          <View style={styles.badge}>
            <Text style={styles.badgeLabel}>{badge}</Text>
          </View>
        )}
      </Pressable>
    );
  };

  if (!isWide) {
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.topNav}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            {[...MAIN, ...SYSTEM].map((leaf) => renderLeaf(leaf))}
          </ScrollView>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    );
  }

  return (
    <View style={styles.shell}>
      <View style={styles.sidebar}>
        {MAIN.map((leaf) => renderLeaf(leaf))}
        <View style={styles.group}>
          <View style={styles.groupHeader}>
            <Settings size={iconSize.md} color={color.inkMuted} strokeWidth={1.75} />
            <Text style={styles.groupLabel}>System settings</Text>
          </View>
          {SYSTEM.map((leaf) => renderLeaf(leaf, true))}
        </View>

        <View style={{ flex: 1 }} />
        {error && <Text style={styles.logoutError} accessibilityRole="alert">{error}</Text>}
        <Pressable
          onPress={handleLogout}
          disabled={busy}
          accessibilityRole="button"
          style={({ pressed }) => [styles.item, styles.logout, pressed ? styles.logoutPressed : null, busy ? { opacity: 0.5 } : null]}
        >
          <LogOut size={iconSize.md} color={color.danger} strokeWidth={1.75} />
          <Text style={styles.logoutLabel}>{busy ? 'Logging out…' : 'Log out'}</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row' },
  sidebar: { width: 236, borderRightWidth: 1, borderRightColor: color.border, backgroundColor: color.surface, padding: space.md, gap: space.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md },
  itemNested: { marginLeft: space.lg },
  itemActive: { backgroundColor: color.primaryFaint },
  itemPressed: { backgroundColor: color.surfaceSunken },
  itemLabel: { flex: 1, fontFamily: font.bodyMedium, fontSize: fontSize.base, color: color.inkMuted },
  itemLabelActive: { fontFamily: font.bodySemi, color: color.primary },
  logout: { marginTop: space.lg, borderTopWidth: 1, borderTopColor: color.borderFaint, borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingTop: space.md },
  logoutPressed: { backgroundColor: color.dangerFaint },
  logoutLabel: { flex: 1, fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.danger },
  logoutError: { fontFamily: font.body, fontSize: fontSize.sm, color: color.danger, paddingHorizontal: space.md },
  group: { marginTop: space.lg, gap: space.xs },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.xs },
  groupLabel: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.inkFaint },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: space.xs, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center' },
  badgeLabel: { fontFamily: font.monoMedium, fontSize: fontSize.micro, color: color.onPrimary },
  topNav: { borderBottomWidth: 1, borderBottomColor: color.border, backgroundColor: color.surface },
  pillRow: { padding: space.sm, gap: space.sm },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: color.border },
});
