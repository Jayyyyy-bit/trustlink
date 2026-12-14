// components/ui/AppHeader.tsx
// Top navigation chrome: logo, search, primary nav (with count badges), account block.
// Mounted once by app/_layout.tsx so every post-login screen gets it — screens themselves
// never render their own header. Extracted from features/home-feed/HomeFeed.tsx, which
// used to own a local copy.

import { useState } from 'react';
import { View, Text, TextInput, Pressable, Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { House, FileText, Calendar, Bookmark, Bell, Search, ChevronDown, Building2, LogOut, type LucideIcon } from 'lucide-react-native';
import {
  color,
  font,
  fontSize,
  letterSpacing,
  space,
  radius,
  layout,
  breakpoint,
  iconSize,
} from './tokens';
import { AvatarChip, initials } from './AvatarChip';
import { logout } from '../../lib/api/client';
import type { Business, BusinessStatus, CredibilityBlock } from '../../lib/types';

const STATUS_LABEL: Record<BusinessStatus, string> = {
  UNVERIFIED: 'Unverified',
  PENDING: 'Pending',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  EXPIRED: 'Expired',
};

/** "Verified · Tier 2", or just the status while no tier has been earned. */
function standingLabel({ status, tier }: CredibilityBlock): string {
  return tier === null ? STATUS_LABEL[status] : `${STATUS_LABEL[status]} · Tier ${tier}`;
}

interface NavItem {
  label: string;
  href: string;
  Icon: LucideIcon;
  badge?: number;
}

export interface AppHeaderProps {
  /** The logged-in business. Null while it loads, or if the account has none yet — the
   *  account block is left out rather than showing a placeholder identity. */
  viewer: Business | null;
  /** Unread count shown on the Notifications nav item's badge. */
  notificationCount?: number;
}

export default function AppHeader({ viewer, notificationCount = 0 }: AppHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const isWide = width >= breakpoint.desktop;
  const name = viewer ? viewer.displayName ?? viewer.registeredName : '';
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const closeMenu = () => {
    if (loggingOut) return;
    setMenuOpen(false);
    setLogoutError(null);
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
    } catch {
      setLoggingOut(false);
      setLogoutError("Couldn't log you out. Check your connection and try again.");
      return;
    }
    setLoggingOut(false);
    setMenuOpen(false);
    router.replace({ pathname: '/', params: { auth: 'login' } });
  };

  const primaryNav: NavItem[] = [
    { label: 'Home', href: '/home', Icon: House },
    { label: 'My Quotations', href: '/quotations', Icon: FileText },
    { label: 'My Requests', href: '/requirements', Icon: Calendar },
    { label: 'Saved', href: '/saved', Icon: Bookmark },
  ];
  const notificationsNav: NavItem = { label: 'Notifications', href: '/notifications', Icon: Bell, badge: notificationCount };

  const renderNavItem = (item: NavItem) => {
    const active = pathname === item.href;
    const tone = active ? color.ink : color.inkMuted;
    return (
      <Pressable key={item.label} style={[styles.navItem, active ? styles.navItemActive : null]} onPress={() => router.push(item.href)}>
        <View style={styles.navIconWrap}>
          <item.Icon size={iconSize.md} color={tone} strokeWidth={1.75} />
          {!!item.badge && (
            <View style={styles.navBadge}>
              <Text style={styles.navBadgeLabel}>{item.badge}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.navLabel, active ? styles.navLabelActive : null]}>{item.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.header} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.logoRow}>
            <View style={styles.logoMark} />
            <Text style={styles.logoText}>Trustlink</Text>
          </View>
        </View>

        <View style={styles.headerCenter}>
          <View style={styles.searchField}>
            <Search size={iconSize.sm} color={color.inkFaint} strokeWidth={1.75} />
            <TextInput
              placeholder="Search requests or businesses"
              placeholderTextColor={color.inkFaint}
              style={styles.searchInput}
            />
          </View>
        </View>

        <View style={styles.headerRight}>
          {isWide && <View style={styles.navRow}>{primaryNav.map(renderNavItem)}</View>}

          {renderNavItem(notificationsNav)}

          {viewer && (
            <Pressable
              style={styles.profileChip}
              onPress={() => setMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Account menu"
              accessibilityState={{ expanded: menuOpen }}
            >
              <AvatarChip label={initials(name)} size={32} />
              <View style={{ minWidth: 0 }}>
                <Text style={styles.profileChipName} numberOfLines={1}>{name}</Text>
                <Text style={[styles.profileChipTier, viewer.credibility.status === 'VERIFIED' ? styles.profileChipVerified : null]}>
                  {standingLabel(viewer.credibility)}
                </Text>
              </View>
              <ChevronDown size={iconSize.sm} color={color.inkMuted} strokeWidth={1.75} />
            </Pressable>
          )}
        </View>
      </View>

      {viewer && (
        <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={closeMenu}>
          <Pressable style={styles.menuBackdrop} onPress={closeMenu} accessibilityLabel="Close account menu">
            {/* A second Pressable so taps inside the menu don't fall through to the backdrop. */}
            <Pressable style={[styles.menu, { top: headerHeight }]} onPress={() => {}}>
              <View style={styles.menuHeader}>
                <Text style={styles.menuName} numberOfLines={2}>{name}</Text>
                <Text style={styles.profileChipTier}>{standingLabel(viewer.credibility)}</Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.menuItem, pressed ? styles.menuItemPressed : null]}
                onPress={() => {
                  setMenuOpen(false);
                  router.push({ pathname: '/business', params: { id: viewer.id } });
                }}
                accessibilityRole="menuitem"
              >
                <Building2 size={iconSize.sm} color={color.inkMuted} strokeWidth={1.75} />
                <Text style={styles.menuItemLabel}>View business profile</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.menuItem, pressed ? styles.menuItemPressed : null, loggingOut ? { opacity: 0.5 } : null]}
                onPress={handleLogout}
                disabled={loggingOut}
                accessibilityRole="menuitem"
              >
                <LogOut size={iconSize.sm} color={color.inkMuted} strokeWidth={1.75} />
                <Text style={styles.menuItemLabel}>{loggingOut ? 'Logging out…' : 'Log out'}</Text>
              </Pressable>
              {logoutError && <Text style={styles.menuError} accessibilityRole="alert">{logoutError}</Text>}
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    width: '100%',
    backgroundColor: color.canvas,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
    zIndex: 50,
  },
  headerRow: {
    width: '100%',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    flexWrap: 'wrap',
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' },
  headerCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRight: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.md, flexWrap: 'wrap' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  logoMark: { width: 18, height: 18, borderRadius: radius.pill, borderWidth: 1.5, borderColor: color.primary },
  logoText: { fontFamily: font.display, fontSize: fontSize.base, color: color.ink },
  searchField: { flexDirection: 'row', alignItems: 'center', gap: space.sm, width: '100%', minWidth: 140, maxWidth: 340, backgroundColor: color.surfaceSunken, borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.sm },
  searchInput: { flex: 1, fontFamily: font.body, fontSize: fontSize.sm, color: color.ink },

  /* nav items: icon above label, count badge pinned to the icon, underline on active */
  navRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  navItem: { alignItems: 'center', paddingHorizontal: space.sm, paddingTop: space.xs, paddingBottom: space.sm, gap: 4, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  navItemActive: { borderBottomColor: color.ink },
  navIconWrap: { width: iconSize.md, height: iconSize.md, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  navLabel: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  navLabelActive: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.ink },
  navBadge: { position: 'absolute', top: -5, right: -7, minWidth: 14, height: 14, borderRadius: radius.pill, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  navBadgeLabel: { fontFamily: font.mono, fontSize: 9, lineHeight: 10, color: color.onPrimary },

  profileChip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minWidth: 0 },
  profileChipName: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.ink },
  profileChipTier: { fontFamily: font.mono, fontSize: 10, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.inkMuted },
  profileChipVerified: { color: color.primary },

  menuBackdrop: { flex: 1 },
  menu: { position: 'absolute', right: layout.screenPadding, width: 260, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, paddingVertical: space.xs, overflow: 'hidden' },
  menuHeader: { paddingHorizontal: space.md, paddingVertical: space.md, gap: 2, borderBottomWidth: 1, borderBottomColor: color.border },
  menuName: { fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  menuItemPressed: { backgroundColor: color.surfaceSunken },
  menuItemLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.ink },
  menuError: { paddingHorizontal: space.md, paddingVertical: space.sm, fontFamily: font.body, fontSize: fontSize.sm, color: color.danger },
});
