import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { loadSource } from '../../../shared/__tests__/loadSource.mts';
import { hookHarness } from '../../../shared/__tests__/hookHarness.mts';

test('profile tabs preserve activity selection, render replies and retry the active stream', async () => {
  const h = hookHarness();
  let tab = 'posts';
  let postRetries = 0, replyRetries = 0;
  const comment = { _id: 'reply', quote: 'original', text: 'My reply\nSecond line' };
  const base = { isFetching: false, isPending: false, isError: false, isFetchingNextPage: false,
    hasNextPage: false, fetchNextPage() {}, queryKey: ['test'], error: null };
  const { ProfileContent } = loadSource('src/features/profile/components/ProfileContent.tsx', {
    react: h.react,
    'react-native': { FlatList: 'FlatList', Pressable: 'Pressable', RefreshControl: 'RefreshControl', View: 'View' },
    'expo-router': { useLocalSearchParams: () => ({ tab }), useRouter: () => ({ setParams: (params: { tab: string }) => { tab = params.tab; } }) },
    'expo-status-bar': { StatusBar: 'StatusBar' },
    '../../../shared/components/Typography': { Text: 'Text' },
    '../../../shared/components/RequestState': { RequestState: 'RequestState' },
    '../../../shared/components/ListSkeleton': { ListSkeleton: 'ListSkeleton' },
    '../../../shared/hooks/useTheme': { useThemeColors: () => ({ colors: {} }) },
    '../../feed/public': { QuoteFeedItem: 'QuoteFeedItem', useQuoteInteractions: () => ({ handlers: {}, sheets: null }) },
    '../hooks/useProfileQuotes': { useProfileQuotes: () => ({ ...base, quotes: [{ _id: 'post' }], refetch: () => postRetries++ }) },
    '../hooks/useProfileReplies': { useProfileReplies: () => ({ ...base, comments: [comment], refetch: () => replyRetries++ }) },
    './ProfileTabs': { ProfileTabs: 'ProfileTabs' },
    './ProfileReplyCard': { ProfileReplyCard: 'ProfileReplyCard' },
  });
  const render = () => {
    const screen = h.render(() => ProfileContent({ profile: { _id: 'user', username: 'writer', isSelf: false },
      top: null, header: null, tabs: ['posts', 'replies', 'requotes'], onRefreshProfile: async () => {} }));
    const container = React.Children.toArray(screen.props.children).at(-1) as React.ReactElement<any>;
    return container.props.children;
  };
  let list = render();
  const tabs = list.props.renderItem({ item: { kind: 'tabs' } });
  assert.equal(tabs.props.value, 'posts');
  tabs.props.onChange('replies');
  list = render();
  assert.equal(list.props.accessibilityLabel, 'Profile replies');
  assert.equal(list.props.data[1].kind, 'reply');
  const reply = list.props.renderItem({ item: list.props.data[1] });
  assert.equal(reply.type, 'ProfileReplyCard');
  assert.equal(reply.props.comment.text, 'My reply\nSecond line');
  await list.props.refreshControl.props.onRefresh();
  assert.equal(replyRetries, 1);
  assert.equal(postRetries, 0);
  tabs.props.onChange('requotes');
  assert.equal(render().props.renderItem({ item: { kind: 'tabs' } }).props.value, 'requotes');
});

test('user replies API retains cursor, cancellation and optional authentication', async () => {
  let path = '';
  let options: any;
  const controller = new AbortController();
  const page = { comments: [], pagination: { cursor: null, hasMore: false } };
  const { commentsApi } = loadSource('src/core/api/v1/comments.api.ts', {
    '../client': { apiRequest: async (url: string, opts: unknown) => { path = url; options = opts; return page; } },
    './comments.contract': { parseComments: (value: unknown) => value },
  }, { URLSearchParams });
  assert.equal(await commentsApi.byUser('user/id', { cursor: 'a+b/=', signal: controller.signal }), page);
  assert.equal(path, '/comments/by-user/user%2Fid?limit=20&cursor=a%2Bb%2F%3D');
  assert.equal(options.authenticated, 'optional');
  assert.equal(options.signal, controller.signal);
});
