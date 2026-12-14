import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
} from '@expo-google-fonts/dm-sans';
import { DMMono_400Regular, DMMono_500Medium } from '@expo-google-fonts/dm-mono';
import AppHeader from '../components/ui/AppHeader';
import AdminHeader from '../features/admin/AdminHeader';
import { useSessionGuard } from '../features/auth/useSessionGuard';
import { USE_MOCK_DATA } from '../lib/api/flags';
import { mockViewer, mockAlerts } from '../features/home-feed/mock';

SplashScreen.preventAutoHideAsync();

/** Pre-login screens carry no chrome: the landing page (`/`, wherever it ends up living)
 *  and anything under onboarding. */
function isPreLoginRoute(pathname: string): boolean {
  return pathname === '/' || pathname.startsWith('/onboarding');
}

/** The admin area: its own header, its own sign-in, none of the business app around it. */
function isAdminArea(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BricolageGrotesque_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMMono_400Regular,
    DMMono_500Medium,
  });
  const pathname = usePathname();
  const business = useSessionGuard(pathname, loaded || error !== null);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <View style={{ flex: 1 }}>
      {isAdminArea(pathname) ? (
        // The admin area has its own minimal header, and the sign-in page none at all.
        pathname === '/admin/login' ? null : <AdminHeader />
      ) : !isPreLoginRoute(pathname) && (
        <AppHeader
          viewer={USE_MOCK_DATA ? mockViewer : business}
          // No notifications endpoint yet, so there's no real count to show.
          notificationCount={USE_MOCK_DATA ? mockAlerts.filter((a) => !a.read).length : 0}
        />
      )}
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }} />
      </View>
    </View>
  );
}