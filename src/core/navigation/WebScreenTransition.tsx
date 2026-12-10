import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useReducedMotion } from './ReducedMotion';

function WebScreenTransition({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const wasFocused = useRef(false);
  useLayoutEffect(() => {
    const entering = focused && !wasFocused.current;
    wasFocused.current = focused;
    if (reducedMotion || !entering) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0);
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [focused, reducedMotion, opacity]);
  return (
    <Animated.View testID="screen-transition" style={{ flex: 1, opacity }}>
      {children}
    </Animated.View>
  );
}

export function renderWebScreen({ children }: { children: ReactNode }) {
  return <WebScreenTransition>{children}</WebScreenTransition>;
}
