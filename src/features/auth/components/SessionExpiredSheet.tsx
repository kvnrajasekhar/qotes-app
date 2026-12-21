import { useReducedMotion } from '../../../core/navigation/ReducedMotion';
import { type Href, useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { useAuth } from '../auth/AuthProvider';
import { buildLoginRoute, recoveryReturnTo } from '../lib/returnTo';

/**
 * Non-dismissible E-401 modal shown when token refresh fails terminally.
 * Guides the user back to /auth/login with a returnTo parameter for the current path.
 */
export function SessionExpiredSheet() {
  const reducedMotion = useReducedMotion();
  const { sessionExpired, clearSessionExpired, recoverySaveFailed, retryRecoverySave } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const { colors } = useThemeColors('app');
  const { height } = useWindowDimensions();

  if (!sessionExpired) return null;

  const handleLogin = () => {
    const loginHref = buildLoginRoute(recoveryReturnTo(pathname, params));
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
        <ScrollView
          keyboardShouldPersistTaps="handled"
          accessibilityViewIsModal
          accessibilityLabel="Session expired"
          style={{
            backgroundColor: colors.background,
            borderColor: colors.border,
            borderWidth: StyleSheet.hairlineWidth,
            maxHeight: height * 0.85,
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
            Your session has ended. Sign in with the same account to resume your saved text drafts.
          </Text>
          <Text style={{ color: colors.textMuted }} className="mt-3 text-sm">
            Unsaved profile photos need to be selected again.
          </Text>
          {recoverySaveFailed && <View className="mt-4 gap-2">
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>
              Some drafts are only kept in memory. Keep this app open and retry saving before you close it.
            </Text>
            <Pressable accessibilityRole="button" onPress={retryRecoverySave} className="min-h-11 min-w-11 justify-center">
              <Text style={{ color: colors.text }}>Retry saving drafts</Text>
            </Pressable>
          </View>}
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
        </ScrollView>
      </View>
    </Modal>
  );
}
