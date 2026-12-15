import { nativeOrientation } from './orientation';
import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { useThemeColors } from '../../shared/hooks/useTheme';
import { useReducedMotion } from './ReducedMotion';
import { renderWebScreen } from './WebScreenTransition';

export default function AuthLayout() {
  const { colors } = useThemeColors('auth');
  const reducedMotion = useReducedMotion();
  return (
    <Stack
      screenLayout={Platform.OS === 'web' ? renderWebScreen : undefined}
      screenOptions={{
        headerShown: false,
        orientation: nativeOrientation,
        animation: reducedMotion ? 'none' : 'fade',
        animationDuration: reducedMotion ? 0 : 320,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
