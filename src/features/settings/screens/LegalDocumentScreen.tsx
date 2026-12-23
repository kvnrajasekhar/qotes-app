import { showGlobalErrorToast, showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { ChevronLeft, ExternalLink, Mail } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { LEGAL_URLS, SUPPORT_EMAIL } from '../../../shared/lib/env';

export type LegalDocKind = 'privacy' | 'terms' | 'guidelines';

type Section = { heading: string; body: string };

const DOCUMENTS: Record<LegalDocKind, { title: string; updated: string; sections: Section[] }> = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: November 2026',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'When you create a Qotes account, we collect your username, email address, and optional profile details (first name, last name, bio, and profile avatar). Quotes, reactions, requotes, and bookmarks you create are stored to provide the service.',
      },
      {
        heading: 'How We Use & Store Data',
        body: 'On mobile, credentials use secure device storage. On web, session data uses browser storage and a protected refresh cookie. Qotes does not sell your personal data or use third-party advertising trackers.',
      },
      {
        heading: 'Account Deletion & Your Rights',
        body: 'You can permanently delete your account at any time from Settings → Delete account. Deletion removes your profile, quotes, and saved bookmarks from our servers and clears all local credentials and caches.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated: November 2026',
    sections: [
      {
        heading: 'Using Qotes',
        body: 'Qotes is a plain-text quote sharing platform. You are responsible for the quotes, attributions, and commentary you post and for keeping your account credentials secure.',
      },
      {
        heading: 'Content & Attribution',
        body: 'Please attribute quotes accurately and respect intellectual property rights. We may remove content or suspend accounts that violate these terms or our Community Guidelines.',
      },
      {
        heading: 'Termination',
        body: 'You may stop using Qotes and delete your account at any time in Settings. We reserve the right to suspend accounts involved in abuse, spam, or unlawful activity.',
      },
    ],
  },
  guidelines: {
    title: 'Community Guidelines',
    updated: 'Last updated: November 2026',
    sections: [
      {
        heading: 'Respectful Discourse',
        body: 'Harassment, bullying, hate speech, threats of violence, and impersonation are strictly prohibited on Qotes.',
      },
      {
        heading: 'Authentic Sharing',
        body: 'Do not post spam, automated bulk content, or deliberately misleading attributions.',
      },
      {
        heading: 'Safety Tools',
        body: 'If you encounter abusive content or accounts, use the in-app Report option on any quote or profile, or Block the user to immediately remove their quotes from your feeds.',
      },
    ],
  },
};

export function LegalDocumentScreen({ doc }: { doc: LegalDocKind }) {
  const router = useRouter();
  const { colors, isDark } = useThemeColors('app');
  const content = DOCUMENTS[doc];
  const externalUrl = LEGAL_URLS[doc];

  const handleOpenExternal = async () => {
    if (!externalUrl) return;
    try {
      await Linking.openURL(externalUrl);
    } catch {
      showGlobalErrorToast('Unable to open link. Please try again.');
    }
  };

  const handleSupport = async () => {
    const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Qotes Support (${content.title})`)}`;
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
    showGlobalNotice(`Contact us at ${SUPPORT_EMAIL} (copied to clipboard).`);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-page dark:bg-page-dark">
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View className="border-b border-hairline dark:border-hairline-dark">
        <View className="h-14 w-full max-w-[640px] flex-row items-center gap-3 self-center px-2">
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="min-h-11 min-w-11 h-11 w-11 items-center justify-center active:opacity-60"
          >
            <ChevronLeft size={24} color={colors.text} />
          </Pressable>
          <Text accessibilityRole="header" style={{ color: colors.text }} className="text-[18px] font-bold">
            {content.title}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        className="w-full max-w-[640px] self-center px-6 pt-6"
      >
        <Text style={{ color: colors.textMuted }} className="text-[13px]">
          {content.updated}
        </Text>

        <View className="mt-6 gap-6">
          {content.sections.map((section) => (
            <View key={section.heading} className="gap-2">
              <Text accessibilityRole="header" style={{ color: colors.text }} className="text-[16px] font-bold">
                {section.heading}
              </Text>
              <Text style={{ color: colors.textMuted }} className="text-[14px] leading-6">
                {section.body}
              </Text>
            </View>
          ))}
        </View>

        <View className="mt-8 gap-3 border-t border-hairline pt-6 dark:border-hairline-dark">
          {externalUrl ? (
            <Pressable
              onPress={() => void handleOpenExternal()}
              accessibilityRole="link"
              accessibilityLabel={`Open ${content.title} in browser`}
              style={{ borderColor: colors.border, borderWidth: 1 }}
              className="min-h-11 min-w-11 h-12 flex-row items-center justify-center gap-2 rounded-full active:opacity-70"
            >
              <ExternalLink size={16} color={colors.text} />
              <Text style={{ color: colors.text }} className="text-[14px] font-semibold">
                Open in browser
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => void handleSupport().catch(() => showGlobalErrorToast("Could not open support. Please try again."))}
            accessibilityRole="button"
            accessibilityLabel={`Contact support at ${SUPPORT_EMAIL}`}
            style={{ backgroundColor: colors.surface }}
            className="min-h-11 min-w-11 h-12 flex-row items-center justify-center gap-2 rounded-full active:opacity-70"
          >
            <Mail size={16} color={colors.text} />
            <Text style={{ color: colors.text }} className="text-[14px] font-semibold">
              Contact support ({SUPPORT_EMAIL})
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
