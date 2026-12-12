import * as Clipboard from 'expo-clipboard';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Mail,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { SUPPORT_EMAIL } from '../../../shared/lib/env';
import { useDeleteAccount } from '../hooks/useDeleteAccount';

export function SettingsHomeScreen() {
  const router = useRouter();
  const { colors } = useThemeColors('app');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const { deleteAccount, isDeleting, errorMessage, clearError } = useDeleteAccount();

  const handleConfirmDelete = async () => {
    const ok = await deleteAccount();
    if (ok) setConfirmDeleteOpen(false);
  };

  const handleContactSupport = async () => {
    const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Qotes Support')}`;
    try {
      const supported = await Linking.canOpenURL(mailto);
      if (supported) {
        await Linking.openURL(mailto);
        return;
      }
    } catch {
      // Fall back to copying email below
    }
    await Clipboard.setStringAsync(SUPPORT_EMAIL);
    Alert.alert('Support email copied', `Contact us at ${SUPPORT_EMAIL} (copied to clipboard).`);
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-white dark:bg-black">
      <ScrollView className="w-full max-w-md flex-1 self-center px-4" showsVerticalScrollIndicator={false}>
        <View className="h-14 flex-row items-center gap-4">
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="h-11 w-11 items-center justify-center"
          >
            <ChevronLeft size={24} color={colors.text} />
          </Pressable>
          <Text
            accessibilityRole="header"
            className="text-xl font-bold text-neutral-900 dark:text-neutral-100"
          >
            Settings
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/settings/edit-profile')}
          accessibilityRole="button"
          className="h-14 flex-row items-center gap-4 border-b border-neutral-200 dark:border-neutral-800"
        >
          <UserRound size={20} color={colors.text} />
          <Text className="flex-1 text-base text-neutral-900 dark:text-neutral-100">Edit profile</Text>
          <ChevronRight size={20} color={colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/settings/safety' as Href)}
          accessibilityRole="button"
          className="h-14 flex-row items-center gap-4 border-b border-neutral-200 dark:border-neutral-800"
        >
          <ShieldCheck size={20} color={colors.text} />
          <Text className="flex-1 text-base text-neutral-900 dark:text-neutral-100">Safety settings</Text>
          <ChevronRight size={20} color={colors.textMuted} />
        </Pressable>

        <Text
          accessibilityRole="header"
          style={{ color: colors.textMuted }}
          className="mt-6 pb-2 text-[12px] font-semibold uppercase tracking-wider"
        >
          Legal & Support
        </Text>

        <Pressable
          onPress={() => router.push('/settings/legal?doc=privacy' as Href)}
          accessibilityRole="link"
          className="h-14 flex-row items-center gap-4 border-b border-neutral-200 dark:border-neutral-800"
        >
          <ShieldCheck size={20} color={colors.text} />
          <Text className="flex-1 text-base text-neutral-900 dark:text-neutral-100">Privacy Policy</Text>
          <ChevronRight size={20} color={colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/settings/legal?doc=terms' as Href)}
          accessibilityRole="link"
          className="h-14 flex-row items-center gap-4 border-b border-neutral-200 dark:border-neutral-800"
        >
          <FileText size={20} color={colors.text} />
          <Text className="flex-1 text-base text-neutral-900 dark:text-neutral-100">Terms of Service</Text>
          <ChevronRight size={20} color={colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/settings/legal?doc=guidelines' as Href)}
          accessibilityRole="link"
          className="h-14 flex-row items-center gap-4 border-b border-neutral-200 dark:border-neutral-800"
        >
          <FileText size={20} color={colors.text} />
          <Text className="flex-1 text-base text-neutral-900 dark:text-neutral-100">
            Community Guidelines
          </Text>
          <ChevronRight size={20} color={colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => void handleContactSupport()}
          accessibilityRole="button"
          accessibilityLabel={`Contact support at ${SUPPORT_EMAIL}`}
          className="h-14 flex-row items-center gap-4 border-b border-neutral-200 dark:border-neutral-800"
        >
          <Mail size={20} color={colors.text} />
          <Text className="flex-1 text-base text-neutral-900 dark:text-neutral-100">Contact support</Text>
          <ChevronRight size={20} color={colors.textMuted} />
        </Pressable>

        <Text
          accessibilityRole="header"
          style={{ color: colors.textMuted }}
          className="mt-6 pb-2 text-[12px] font-semibold uppercase tracking-wider"
        >
          Account
        </Text>

        <Pressable
          onPress={() => {
            clearError();
            setConfirmDeleteOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Delete account"
          className="h-14 flex-row items-center gap-4 border-b border-neutral-200 dark:border-neutral-800 active:opacity-70"
        >
          <Trash2 size={20} color={colors.danger} />
          <Text style={{ color: colors.danger }} className="flex-1 text-base font-medium">
            Delete account
          </Text>
          <ChevronRight size={20} color={colors.textMuted} />
        </Pressable>
      </ScrollView>

      <ConfirmDialog
        visible={confirmDeleteOpen}
        title="Delete your account?"
        message="This permanently deletes your profile, quotes, reactions, and saved bookmarks. This action cannot be undone."
        confirmLabel="Delete account"
        destructive
        loading={isDeleting}
        errorMessage={errorMessage}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!isDeleting) {
            clearError();
            setConfirmDeleteOpen(false);
          }
        }}
      />
    </SafeAreaView>
  );
}
