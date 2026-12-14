import { useReducedMotion } from '../../core/navigation/ReducedMotion';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './Typography';

import { useThemeColors } from '../hooks/useTheme';

export type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  errorMessage?: string;
  onConfirm: () => void;
  onCancel: () => void;
  alternativeLabel?: string;
  onAlternative?: () => void;
};

/**
 * Accessible confirmation modal following the monochrome + danger design system.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  errorMessage,
  onConfirm,
  onCancel,
  alternativeLabel,
  onAlternative,
}: ConfirmDialogProps) {
  const { colors } = useThemeColors('app');
  const reducedMotion = useReducedMotion();
  const { height } = useWindowDimensions();

  return (
    <Modal
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      statusBarTranslucent
      visible={visible}
      onRequestClose={loading ? () => undefined : onCancel}
    >
      <View className="flex-1 items-center justify-center bg-black/55 px-4">
        <Pressable
          className="min-h-11 min-w-11 absolute inset-0"
          onPress={loading ? undefined : onCancel}
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
        />
        <ScrollView
          accessibilityViewIsModal
          accessibilityLabel={title}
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
            className="text-[18px] font-bold leading-6 tracking-tight"
          >
            {title}
          </Text>
          <Text style={{ color: colors.textMuted }} className="mt-2 text-[14px] leading-5">
            {message}
          </Text>
          {errorMessage ? (
            <Text accessibilityRole="alert" style={{ color: colors.danger }} className="mt-3 text-[13px] leading-5">
              {errorMessage}
            </Text>
          ) : null}
          <View className="mt-6 flex-row flex-wrap justify-end gap-3">
            {alternativeLabel && onAlternative && <Pressable onPress={onAlternative} disabled={loading}
              accessibilityRole="button" className="min-h-11 min-w-11 justify-center px-4">
              <Text style={{ color: colors.text }} className="text-sm font-semibold">{alternativeLabel}</Text>
            </Pressable>}
            <Pressable
              onPress={onCancel}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              style={{ borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth }}
              className="min-h-11 min-w-11 h-11 min-w-[88px] items-center justify-center rounded-full px-4 active:opacity-70 disabled:opacity-50"
            >
              <Text style={{ color: colors.text }} className="text-[14px] font-semibold">
                {cancelLabel}
              </Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              accessibilityState={{ disabled: loading, busy: loading }}
              style={{ backgroundColor: destructive ? '#B91C1C' : colors.buttonBg }}
              className="min-h-11 min-w-11 h-11 min-w-[88px] flex-row items-center justify-center gap-2 rounded-full px-6 active:opacity-80 disabled:opacity-50"
            >
              {loading ? <ActivityIndicator size="small" color={destructive ? '#FFFFFF' : colors.buttonText} /> : null}
              <Text style={{ color: destructive ? '#FFFFFF' : colors.buttonText }} className="text-[14px] font-bold">
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
