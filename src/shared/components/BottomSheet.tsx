import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../core/navigation/ReducedMotion';

type BottomSheetProps = { visible: boolean; onClose: () => void; children: ReactNode;
  heightRatio?: number; accessibilityLabel?: string };

export function BottomSheet({ visible, onClose, children, heightRatio, accessibilityLabel }: BottomSheetProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const desktop = width >= 768;
  return (
    <Modal transparent animationType={reducedMotion ? 'none' : 'fade'} statusBarTranslucent visible={visible} onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: desktop ? 'center' : 'flex-end', paddingHorizontal: desktop ? 16 : 0 }}>
        <Pressable className="min-h-11 min-w-11 absolute inset-0 bg-black/50" onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View accessibilityViewIsModal accessibilityLabel={accessibilityLabel}
          style={{ width: '100%', maxWidth: 640, alignSelf: 'center', maxHeight: height * 0.85,
            height: heightRatio ? height * Math.min(heightRatio, 0.85) : undefined,
            paddingBottom: desktop ? 16 : insets.bottom + 16 }}
          className="rounded-xl border border-hairline bg-page dark:border-hairline-dark dark:bg-page-dark">
          {heightRatio ? <View className="flex-1">{children}</View> :
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 16 }}>{children}</ScrollView>}
        </View>
      </View>
    </Modal>
  );
}
