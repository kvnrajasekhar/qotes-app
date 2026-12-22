import { ProfileTopBar } from './ProfileTopBar';
import { RequestState } from '../../../shared/components/RequestState';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, View, type ListRenderItem } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LazyFlatList } from '../../../shared/components/LazyFlatList';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { formatCount } from '../../feed/public';
import { useCurrentIdentity } from '../hooks/useCurrentIdentity';
import { useFollowList } from '../hooks/useFollowList';
import { useFollowToggle } from '../hooks/useFollowToggle';
import type { FollowListKind, FollowListUser } from '../types/profile.types';
import { ScreenStatus } from './ScreenStatus';
import { UserListItem } from './UserListItem';

type FollowListViewProps = { username: string | undefined; kind: FollowListKind };

const TITLE: Record<FollowListKind, string> = { followers: 'Followers', following: 'Following' };
const keyExtractor = (u: FollowListUser) => u._id;

/** Shared implementation behind FollowersScreen and FollowingScreen. */
export function FollowListView({ username, kind }: FollowListViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useThemeColors('app');
  const { identity } = useCurrentIdentity();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const list = useFollowList(username, kind);
  const toggle = useFollowToggle();

  const goBack = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);

  const onToggleFollow = useCallback(
    (user: FollowListUser) => {
      setPendingId(user._id);
      toggle.mutate({ user, follow: !user.isFollowing }, { onSettled: () => setPendingId(null) });
    },
    [toggle],
  );

  const renderItem: ListRenderItem<FollowListUser> = useCallback(
    ({ item }) => (
      <UserListItem
        user={item}
        isSelf={
          identity?.userId === item._id || identity?.username.toLowerCase() === item.username.toLowerCase()
        }
        pending={pendingId === item._id}
        onPress={(u) => router.push(`/u/${u.username}`)}
        onToggleFollow={onToggleFollow}
      />
    ),
    [identity, pendingId, router, onToggleFollow],
  );

  if (list.notFound) {
    return <ScreenStatus kind="message" title="This profile doesn't exist." onBack={goBack} />;
  }
  if (list.isError && !list.profile) return <View className="flex-1 bg-page dark:bg-page-dark">
    <StatusBar style="light" /><ProfileTopBar title={TITLE[kind]} onBack={goBack} />
    <RequestState error={list.error} queryKey={list.queryKey} onRetry={list.refetch} />
  </View>;

  const total = kind === 'followers' ? list.profile?.stats.followerCount : list.profile?.stats.followingCount;

  return (
    <View className="flex-1 bg-page dark:bg-page-dark">
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View
        style={{ paddingTop: insets.top }}
        className="border-b border-hairline bg-page dark:border-hairline-dark dark:bg-page-dark"
      >
        <View className="h-14 w-full max-w-[640px] flex-row items-center self-center px-2">
          <Pressable
            onPress={goBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="min-h-11 min-w-11 h-10 w-10 items-center justify-center active:opacity-60"
          >
            <Text style={{ color: colors.text, fontSize: 30, lineHeight: 34 }}>‹</Text>
          </Pressable>
          <Text
            accessibilityRole="header"
            className="flex-1 text-center text-[17px] font-bold text-primary dark:text-primary-dark"
          >
            {TITLE[kind]}
          </Text>
          <Text
            style={{ fontVariant: ['tabular-nums'] }}
            className="w-12 pr-2 text-right text-[13px] text-muted dark:text-muted-dark"
          >
            {total !== undefined ? formatCount(total) : ''}
          </Text>
        </View>
      </View>

      <View className="w-full max-w-[640px] flex-1 self-center">
        <LazyFlatList
          queryKey={list.queryKey}
          isFetching={list.isFetching}
          data={list.users}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          isLoading={list.isLoading}
          isError={list.isError}
          isFetchNextPageError={list.isFetchNextPageError}
          error={list.error}
          hasNextPage={Boolean(list.hasNextPage)}
          isFetchingNextPage={list.isFetchingNextPage}
          fetchNextPage={list.fetchNextPage}
          refetch={list.refetch}
          skeletonVariant="user"
          skeletonCount={8}
          bottomPadding={insets.bottom + 16}
          initialNumToRender={12}
          empty={
            <View className="items-center px-8 py-12">
              <Text className="text-center text-[15px] leading-6 text-secondary dark:text-secondary-dark">
                {kind === 'followers'
                  ? `@${username} has no followers yet.`
                  : `@${username} isn't following anyone yet.`}
              </Text>
              <Pressable accessibilityRole="button" onPress={goBack} className="mt-4 min-h-11 min-w-11 justify-center px-4">
                <Text className="text-label font-semibold text-primary dark:text-primary-dark">Back to profile</Text>
              </Pressable>
            </View>
          }
        />
      </View>
    </View>
  );
}
