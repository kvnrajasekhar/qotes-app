import { Link, usePathname, type Href } from 'expo-router';
import { Bell, Bookmark, Compass, Home, PenLine, Search, Settings, User, Users } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Text } from '../../shared/components/Typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../features/auth';
import { SuggestedWritersList } from '../../features/feed';
import { useUnreadCount } from '../../features/notifications';
import { useThemeColors } from '../../shared/hooks/useTheme';
import { shellLayout } from './layout';

const links = [
  { href: '/', label: 'Home', Icon: Home },
  { href: '/following', label: 'Following', Icon: Users },
  { href: '/discover', label: 'Discover', Icon: Compass },
  { href: '/search', label: 'Search', Icon: Search },
  { href: '/notifications', label: 'Activity', Icon: Bell },
  { href: '/collections', label: 'Bookmarks', Icon: Bookmark },
  { href: '/profile', label: 'Profile', Icon: User },
  { href: '/settings', label: 'Settings', Icon: Settings },
] as const;

export function AppShell({ children, bare }: { children: ReactNode; bare: boolean }) {
  const { width } = useWindowDimensions();
  const layout = shellLayout(width);
  const pathname = usePathname();
  const { token } = useAuth();
  const unread = useUnreadCount(layout.wide && !bare);
  const { colors } = useThemeColors('app');
  const wide = layout.wide && !bare;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: bare ? undefined : 1280, alignSelf: 'center', gap: wide ? 32 : 0 }}>
        {wide && (
          <SafeAreaView key="navigation" edges={['top', 'bottom', 'left']} style={{ width: layout.navWidth }}>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
              <Text accessibilityRole="header" style={{ color: colors.text }} className="mb-4 text-2xl font-semibold">{layout.labels ? 'Qotes' : 'Q'}</Text>
              {links.map(({ href, label, Icon }) => {
                const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
                const count = href === '/notifications' && token && unread > 0 ? ` (${unread > 99 ? '99+' : unread})` : '';
                return <Link key={href} href={href as Href} asChild>
                  <Pressable className="min-h-11 min-w-11" accessibilityRole="link" accessibilityLabel={label + count}
                    accessibilityState={{ selected: active }}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12,
                      borderLeftWidth: active ? 2 : 0, borderColor: colors.text, paddingLeft: 8 }}>
                    <Icon size={24} color={colors.text} strokeWidth={active ? 2.5 : 1.75} />
                    {layout.labels && <Text style={{ color: colors.text, fontWeight: active ? '600' : '400' }}>{label}{count}</Text>}
                  </Pressable>
                </Link>;
              })}
              <Link href={token ? '/compose' : '/auth'} asChild>
                <Pressable className="min-h-11 min-w-11" accessibilityRole="link" accessibilityLabel={token ? 'Write a quote' : 'Sign in'}
                  style={{ minHeight: 48, backgroundColor: colors.buttonBg, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 16 }}>
                  {layout.labels ? <Text style={{ color: colors.buttonText }}>{token ? 'Write a quote' : 'Sign in'}</Text> : <PenLine size={24} color={colors.buttonText} />}
                </Pressable>
              </Link>
            </ScrollView>
          </SafeAreaView>
        )}
        <View key="main" style={{ flex: 1, minWidth: 0, maxWidth: wide ? 640 : undefined,
          borderLeftWidth: wide ? 1 : 0, borderRightWidth: wide ? 1 : 0, borderColor: colors.surface }}>
          {children}
        </View>
        {wide && layout.aside && (
          <SafeAreaView key="aside" edges={['top', 'bottom', 'right']} style={{ width: 320 }}>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 32 }}>
              <Link href="/search" asChild><Pressable accessibilityRole="link" className="min-h-11 min-w-11 min-h-11 justify-center rounded-lg border px-4" style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.text }}>Search Qotes</Text>
              </Pressable></Link>
              {token ? <SuggestedWritersList /> : <Text style={{ color: colors.textMuted }}>A place for words worth keeping. Sign in to follow writers and save quotes.</Text>}
              <Link href="/settings/legal?doc=privacy" style={{ color: colors.textMuted, minHeight: 44 }}>Privacy and terms</Link>
            </ScrollView>
          </SafeAreaView>
        )}
      </View>
    </View>
  );
}
