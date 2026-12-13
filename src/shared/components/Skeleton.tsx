import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, View, type DimensionValue } from 'react-native';
import { useReducedMotion } from '../../core/navigation/ReducedMotion';
import { useThemeColors } from '../hooks/useTheme';

export function SkeletonBlock({
  width = '100%',
  height = 16,
  circle = false,
}: {
  width?: DimensionValue;
  height?: number;
  circle?: boolean;
}) {
  const { colors } = useThemeColors('app');
  return <View style={{ width, height, borderRadius: circle ? 999 : 4, backgroundColor: colors.surface }} />;
}

export function SkeletonRegion({
  children,
  label = 'Loading content',
}: {
  children: ReactNode;
  label?: string;
}) {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    opacity.setValue(1);
    if (reducedMotion) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        }),
      ]),
    );
    pulse.start();
    return () => {
      pulse.stop();
      opacity.setValue(1);
    };
  }, [opacity, reducedMotion]);
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ opacity }}
      >
        {children}
      </Animated.View>
    </View>
  );
}
