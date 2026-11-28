import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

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
}: ConfirmDialogProps) {
  const { colors } = useThemeColors('app');

  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      visible={visible}
      onRequestClose={loading ? () => undefined : onCancel}
    >
      <View className="flex-1 items-center justify-center bg-black/55 px-4">
        <Pressable
          className="absolute inset-0"
          onPress={loading ? undefined : onCancel}
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
        />
        <View
          accessibilityViewIsModal
          accessibilityLabel={title}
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
          <View className="mt-6 flex-row justify-end gap-3">
            <Pressable
              onPress={onCancel}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              style={{ borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth }}
              className="h-11 min-w-[88px] items-center justify-center rounded-full px-4 active:opacity-70 disabled:opacity-50"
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
              className="h-11 min-w-[88px] flex-row items-center justify-center gap-2 rounded-full px-5 active:opacity-80 disabled:opacity-50"
            >
              {loading ? <ActivityIndicator size="small" color={destructive ? '#FFFFFF' : colors.buttonText} /> : null}
              <Text style={{ color: destructive ? '#FFFFFF' : colors.buttonText }} className="text-[14px] font-bold">
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
