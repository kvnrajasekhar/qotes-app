import { useAppFonts } from './useAppFonts';
import { AppShell } from './navigation/AppShell';
import { nativeOrientation } from './navigation/orientation';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { type Href, Stack, useGlobalSearchParams, usePathname, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from './queryClient';
import { observeConnectivity } from './network/connectivity';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '../features/auth/auth/AuthProvider';
import { SessionExpiredSheet } from '../features/auth/components/SessionExpiredSheet';
import { buildLoginRoute, resolveReturnTo } from '../features/auth/lib/returnTo';
import { ReducedMotionProvider, useReducedMotion } from './navigation/ReducedMotion';
import { renderWebScreen } from './navigation/WebScreenTransition';
import { useTheme } from '../shared/hooks/useTheme';
import { GlobalErrorToast } from '../shared/components/GlobalErrorToast';

SplashScreen.preventAutoHideAsync();

const queryClient = createQueryClient();

export default function RootLayout() {
  useEffect(observeConnectivity, []);
  const fontsReady = useAppFonts();
  if (!fontsReady) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ReducedMotionProvider>
          <AuthProvider>
            <AuthGate />
            <SessionExpiredSheet />
            <GlobalErrorToast />
          </AuthProvider>
        </ReducedMotionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function AuthGate() {
  const { token, isReady, sessionExpired } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const { colors } = useTheme(segments[0] === 'auth' || segments[0] === '(auth)' ? 'auth' : 'app');
  const { returnTo } = useGlobalSearchParams<{ returnTo?: string }>();

  useEffect(() => {
    if (isReady) void SplashScreen.hideAsync();
  }, [isReady]);

  useEffect(() => {
    if (!isReady || sessionExpired) return;

    const currentSegment = segments[0] as string | undefined;
    const childSegment = segments[1] as string | undefined;
    // Login lives at /auth (and /auth/login); recovery screens live in the (auth) route group.
    const inAuthFlow = currentSegment === 'auth' || currentSegment === '(auth)';
    const guestFeedOrProfile =
      currentSegment === '(tabs)' &&
      (childSegment === undefined || childSegment === 'index' || childSegment === 'profile');
    const publicQuoteDetail = currentSegment === 'quote' && segments.length === 2;
    const publicUserProfile = currentSegment === 'u' && segments.length === 2;
    const publicSearch = currentSegment === 'search';
    const publicLegal = currentSegment === 'settings' && childSegment === 'legal';

    if (!token) {
      const guestAccessible =
        inAuthFlow ||
        guestFeedOrProfile ||
        publicQuoteDetail ||
        publicUserProfile ||
        publicLegal ||
        publicSearch;
      if (!guestAccessible) {
        router.replace(
          (!currentSegment || currentSegment === 'index' ? '/(tabs)' : buildLoginRoute(pathname)) as Href,
        );
      }
    } else if ((inAuthFlow && !pathname.includes('reset-password') && !pathname.includes('forgotpassword') && !pathname.includes('forgot-password')) || !currentSegment) {
      router.replace(resolveReturnTo(returnTo) as Href);
    }
  }, [isReady, sessionExpired, token, segments, pathname, returnTo, router]);

  if (!isReady) return null;
  return (
    <AppShell bare={segments[0] === "auth" || segments[0] === "(auth)"}>
      <Stack
        screenLayout={Platform.OS === 'web' ? renderWebScreen : undefined}
        screenOptions={{
          headerShown: false,
          orientation: nativeOrientation,
          animation: reducedMotion ? 'none' : 'fade',
          animationDuration: reducedMotion ? 0 : 320,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen
          name="compose"
          options={{ presentation: 'modal', animation: reducedMotion ? 'none' : 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="requote/[id]"
          options={{ presentation: 'modal', animation: reducedMotion ? 'none' : 'slide_from_bottom' }}
        />
      </Stack>
    </AppShell>
  );
}
