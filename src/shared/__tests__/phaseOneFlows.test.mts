import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { loadSource } from './loadSource.mts';
import { hookHarness } from './hookHarness.mts';

test('cached pagination failures expose the right retry independently of pull-to-refresh', () => {
  const h = hookHarness(); let next = 0, refresh = 0;
  const { LazyFlatList } = loadSource('src/shared/components/LazyFlatList.tsx', {
    react: h.react, 'react-native': { FlatList: 'FlatList', Pressable: 'Pressable', RefreshControl: 'RefreshControl', View: 'View' },
    './Typography': { Text: 'Text' }, '../hooks/useTheme': { useThemeColors: () => ({ colors: {} }) },
    './ListSkeleton': { ListSkeleton: 'Skeleton' }, './RequestState': { RequestState: 'RequestState' },
  });
  const props = { data: [{ id: 'cached' }], renderItem() {}, keyExtractor: (item: { id: string }) => item.id,
    isLoading: false, isError: true, error: new Error('Offline'), hasNextPage: true, isFetchingNextPage: false,
    fetchNextPage: () => next++, refetch: () => refresh++, empty: null };
  for (const isFetchNextPageError of [true, false]) {
    const list = h.render(() => LazyFlatList({ ...props, isFetchNextPageError }));
    assert.equal(list.props.refreshControl.type, 'RefreshControl');
    assert.equal(list.props.data[0].id, 'cached');
    const retry = list.props.ListFooterComponent;
    assert.equal(retry.type, 'RequestState');
    retry.props.onRetry(); list.props.onEndReached();
  }
  assert.equal(next, 1); assert.equal(refresh, 1);
});

test('saved plain requotes copy the displayed original but remove the saved requote identity', async () => {
  const { SavedQuoteCard } = loadSource('src/features/collections/components/SavedQuoteCard.tsx', {
    'react-native': { View: 'View' }, '../../feed/public': { EmbeddedQuote: 'EmbeddedQuote', QuoteActionBar: 'QuoteActionBar' },
  });
  const original = { _id: 'original', text: 'Full quote\n智慧 🌱', author: 'Speaker' };
  const echo = { _id: 'echo', text: '', author: 'Anonymous', isRequote: true, parent: original,
    reactions: {}, savesCount: 1, repostsCount: 0 };
  let removed = '', copied = '';
  const card = SavedQuoteCard({ quote: echo, handlers: { onToggleSave: (quote: typeof echo) => { removed = quote._id; } } });
  const children = React.Children.toArray(card.props.children) as React.ReactElement<any>[];
  const barProps = children.at(-1)!.props;
  assert.equal(children[0].props.quote._id, 'original');
  const h = hookHarness();
  const Icon = () => null;
  const { QuoteActionBar } = loadSource('src/features/feed/components/QuoteActionBar.tsx', {
    react: h.react, 'react-native': { View: 'View', Pressable: 'Pressable', useWindowDimensions: () => ({ width: 390, fontScale: 1 }) },
    'expo-clipboard': { setStringAsync: async (text: string) => { copied = text; } },
    'lucide-react-native': { Bookmark: Icon, Check: Icon, Clipboard: Icon, Repeat2: Icon },
    '../../../shared/components/Typography': { Text: 'Text' },
    '../../../shared/stores/global-error-toast.store': { showGlobalNotice() {}, showGlobalErrorToast() {} },
    '../../../shared/hooks/useTheme': { useThemeColors: () => ({ colors: {}, isDark: false }) },
    '../../reactions': { EMOTION_BY_TYPE: {}, InsightfulIcon: Icon },
    '../types/feed.types': { REACTION_TYPES: [] }, '../utils/format': { formatCount: String },
  }, { setTimeout: () => 1, clearTimeout() {} });
  const bar = h.render(() => QuoteActionBar.type(barProps));
  const actions = React.Children.toArray(bar.props.children) as React.ReactElement<any>[];
  await actions.at(-1)!.props.onPress(); actions[1].props.onPress();
  assert.equal(copied, 'Full quote\n智慧 🌱 — Speaker'); assert.equal(removed, 'echo');
});

test('changing either reset-link parameter remounts the form instead of retaining expired state', () => {
  const stub = {};
  const { ResetPasswordScreen } = loadSource('src/features/auth/screens/ResetPasswordScreen.tsx', {
    'react-native': {}, '../../../shared/components/Typography': stub, '../../../shared/hooks/useTheme': stub,
    '../api/authApi': stub, '../api/passwordApi': stub, '../components/AuthLayout': stub,
    '../components/auth/Field': stub, '../components/auth/NoticeCard': stub, '../components/auth/PasswordToggle': stub,
    '../components/auth/PrimaryButton': stub, '../lib/passwordValidation': stub,
  });
  const old = ResetPasswordScreen({ userId: 'alice', token: 'expired' });
  assert.notEqual(old.key, ResetPasswordScreen({ userId: 'alice', token: 'fresh' }).key);
  assert.notEqual(old.key, ResetPasswordScreen({ userId: 'bob', token: 'expired' }).key);
  assert.equal(old.type, ResetPasswordScreen({ userId: 'alice', token: 'fresh' }).type);
});

test('a public profile keeps cached content on refresh error and retains a labelled retry', () => {
  const h = hookHarness(); let retried = 0;
  let profile: unknown = { _id: 'writer', username: 'writer', displayName: 'Writer', isSelf: false };
  const mocks: Record<string, unknown> = {
    react: h.react, 'react-native': { Pressable: 'Pressable', View: 'View' },
    '@tanstack/react-query': { useQueryClient: () => ({}), useMutation: () => ({ isPending: false }) },
    'expo-status-bar': { StatusBar: 'StatusBar' },
    'expo-router': { useRouter: () => ({}) }, '../../../shared/components/Typography': { Text: 'Text' },
    '../../auth': { useAuth: () => ({ token: 'session' }), buildLoginRoute: String }, '../../feed': {},
    '../hooks/useUserProfile': { useUserProfile: () => ({ profile, isLoading: false, isError: true,
      error: new Error('Network unavailable'), refetch: () => retried++ }) },
    '../hooks/useFollowToggle': { useFollowToggle: () => ({}) },
  };
  for (const name of ['ProfileSkeleton', 'FollowButton', 'ProfileContent', 'ProfileHeader', 'ProfileTopBar', 'ScreenStatus'])
    mocks['../components/' + name] = { [name]: name };
  for (const name of ['ConfirmDialog', 'BottomSheet', 'ReportSheet', 'RequestState']) mocks['../../../shared/components/' + name] = { [name]: name };
  mocks['../../../core/api/v1/safety.api'] = {}; mocks['../hooks/profileKeys'] = {};
  const { PublicUserProfileScreen } = loadSource('src/features/profile/screens/PublicUserProfileScreen.tsx', mocks);
  const screen = h.render(() => PublicUserProfileScreen({ username: 'writer' }));
  const content = (React.Children.toArray(screen.props.children) as React.ReactElement<any>[])[0];
  assert.equal(content.type, 'ProfileContent'); assert.equal(content.props.profile, profile);
  const recovery = content.props.notice;
  assert.equal(recovery.type, 'RequestState'); assert.equal(recovery.props.hasContent, true);
  recovery.props.onRetry(); assert.equal(retried, 1);
  profile = undefined;
  const initial = h.render(() => PublicUserProfileScreen({ username: 'writer' }));
  const initialRecovery = (React.Children.toArray(initial.props.children) as React.ReactElement<any>[]).find((node) => node.type === 'RequestState')!;
  assert.equal(initialRecovery.type, 'RequestState'); assert.equal(initialRecovery.props.hasContent, undefined);
});

test('failed recovery remains scrollable, offers retry, and returns to the original edit context', () => {
  let retried = 0, cleared = false, destination = '';
  const routes = loadSource('src/features/auth/lib/returnTo.ts', {}, { URLSearchParams });
  const { SessionExpiredSheet } = loadSource('src/features/auth/components/SessionExpiredSheet.tsx', {
    '../../../core/navigation/ReducedMotion': { useReducedMotion: () => true },
    'expo-router': { usePathname: () => '/compose', useGlobalSearchParams: () => ({ mode: 'edit', quoteId: 'a' }),
      useRouter: () => ({ replace: (href: string) => { destination = href; } }) },
    'react-native': { Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView', View: 'View',
      StyleSheet: { hairlineWidth: 1 }, useWindowDimensions: () => ({ height: 568 }) },
    '../../../shared/components/Typography': { Text: 'Text' },
    '../../../shared/hooks/useTheme': { useThemeColors: () => ({ colors: {} }) },
    '../auth/AuthProvider': { useAuth: () => ({ sessionExpired: true, recoverySaveFailed: true,
      clearSessionExpired: () => { cleared = true; }, retryRecoverySave: () => retried++ }) },
    '../lib/returnTo': routes,
  });
  const tree = SessionExpiredSheet(); const elements: React.ReactElement<any>[] = [];
  function walk(node: unknown) {
    if (!React.isValidElement(node)) return;
    elements.push(node as React.ReactElement<any>);
    React.Children.toArray((node.props as { children?: React.ReactNode }).children).forEach(walk);
  }
  walk(tree);
  const panel = elements.find((node) => node.type === 'ScrollView')!;
  assert.equal(panel.props.style.maxHeight, 568 * 0.85);
  const buttons = elements.filter((node) => node.type === 'Pressable');
  buttons[0].props.onPress(); assert.equal(retried, 1);
  buttons[1].props.onPress(); assert.equal(cleared, true);
  assert.match(decodeURIComponent(destination), /returnTo=\/compose\?mode=edit&quoteId=a$/);
});
