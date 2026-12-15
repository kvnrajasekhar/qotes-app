import { useReducedMotion } from '../../../core/navigation/ReducedMotion';
import { type Href, usePathname, useRouter } from 'expo-router';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { useAuth } from '../auth/AuthProvider';
import { buildLoginRoute } from '../lib/returnTo';

/**
 * Non-dismissible E-401 modal shown when token refresh fails terminally.
 * Guides the user back to /auth/login with a returnTo parameter for the current path.
 */
export function SessionExpiredSheet() {
  const reducedMotion = useReducedMotion();
  const { sessionExpired, clearSessionExpired } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { colors } = useThemeColors('app');

  if (!sessionExpired) return null;

  const handleLogin = () => {
    const loginHref = buildLoginRoute(pathname);
    clearSessionExpired();
    router.replace(loginHref as Href);
  };

  return (
    <Modal
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      statusBarTranslucent
      visible={sessionExpired}
      onRequestClose={() => undefined}
    >
      <View className="flex-1 items-center justify-center bg-black/60 px-4">
        <View
          accessibilityViewIsModal
          accessibilityLabel="Session expired"
          style={{
            backgroundColor: colors.background,
            borderColor: colors.border,
            borderWidth: StyleSheet.hairlineWidth,
          }}
          className="w-full max-w-sm rounded-xl p-6"
        >
          <Text
            accessibilityRole="header"
            style={{ color: colors.text }}
            className="text-[20px] font-bold leading-7 tracking-tight"
          >
            Session expired
          </Text>
          <Text
            accessibilityLiveRegion="assertive"
            style={{ color: colors.textMuted }}
            className="mt-3 text-[15px] leading-6"
          >
            Your session has ended. Log in again to continue.
          </Text>
          <Pressable
            onPress={handleLogin}
            accessibilityRole="button"
            accessibilityLabel="Log in"
            style={{ backgroundColor: colors.buttonBg }}
            className="min-h-11 min-w-11 mt-6 h-12 items-center justify-center rounded-full active:opacity-80"
          >
            <Text style={{ color: colors.buttonText }} className="text-[15px] font-bold">
              Log in
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
