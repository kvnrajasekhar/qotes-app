import { RequestState } from '../../../shared/components/RequestState';
import { ActivitySkeleton } from '../components/ActivitySkeleton';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { activityApi } from '../../../core/api/v1/activity.api';
import { activityDestination, type ActivityItem } from '../../../core/api/v1/activity.contract';
import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { useAuth } from '../../auth';
import { useCurrentIdentity } from '../../profile/public';

export function ActivityScreen() {
  const { colors } = useThemeColors('app');
  const router = useRouter();
  const client = useQueryClient();
  const { token } = useAuth();
  const { identity } = useCurrentIdentity();
  const query = useInfiniteQuery({
    queryKey: ['notifications', identity?.userId, 'list'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => activityApi.list(pageParam, signal),
    getNextPageParam: (last) => (last.pagination.hasMore ? (last.pagination.cursor ?? undefined) : undefined),
    enabled: Boolean(token && identity),
    refetchInterval: 30_000,
  });
  const mutation = useMutation({
    mutationFn: async (action: { kind: 'read' | 'remove' | 'all'; item?: ActivityItem }) => {
      if (action.kind === 'all') await activityApi.readAll();
      else if (action.item) {
        if (action.kind === 'remove') await activityApi.remove(action.item._id);
        else {
          await activityApi.read(action.item._id);
          const path = activityDestination(action.item);
          if (path) router.push(path as Href);
        }
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['notifications', identity?.userId] }),
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="w-full max-w-2xl flex-1 self-center">
        <View className="flex-row items-center justify-between px-4 py-2">
          <Text accessibilityRole="header" style={{ color: colors.text }} className="text-xl font-bold">
            Activity
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={mutation.isPending || !items.length}
            onPress={() => mutation.mutate({ kind: 'all' })}
            className="min-h-11 min-w-11 min-h-11 justify-center px-4"
          >
            <Text style={{ color: colors.text }}>Mark all read</Text>
          </Pressable>
        </View>
        {mutation.error && (
          <Text accessibilityRole="alert" style={{ color: colors.danger }} className="px-4 py-2">
            {mutation.error.message}
          </Text>
        )}
        <FlatList
          accessibilityState={{ busy: query.isFetching }}
          data={items}
          keyExtractor={(item) => item._id}
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => void query.refetch()}
          ListHeaderComponent={items.length > 0 ? <RequestState hasContent fetching={query.isFetching} error={query.error} queryKey={['notifications', identity?.userId, 'list']}
            onRetry={() => query.isFetchNextPageError ? query.fetchNextPage() : query.refetch()} /> : undefined}
          ListEmptyComponent={<RequestState pending={query.isPending} fetching={query.isFetching} error={query.error} queryKey={['notifications', identity?.userId, 'list']} onRetry={query.refetch}>
            {query.isPending ? <ActivitySkeleton /> : <View className="px-4 py-6">
              <Text className="text-body-ui text-secondary dark:text-secondary-dark">You're all caught up. Reactions, comments, follows and requotes will appear here.</Text>
              <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)')} className="mt-4 min-h-11 min-w-11 justify-center"><Text className="text-label font-semibold text-primary dark:text-primary-dark">Browse feed</Text></Pressable>
            </View>}
          </RequestState>}
          renderItem={({ item }) => (
            <View className="flex-row items-center border-b border-hairline px-4 py-4 dark:border-hairline-dark">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={(item.isRead ? '' : 'Unread. ') + item.message}
                disabled={mutation.isPending}
                onPress={() => mutation.mutate({ kind: 'read', item })}
                className="min-h-11 min-w-11 min-h-11 flex-1 flex-row items-center gap-4"
                style={{ borderLeftWidth: item.isRead ? 0 : 3, borderLeftColor: colors.text, paddingLeft: 8 }}
              >
                <MonogramAvatar
                  username={item.sender?.username ?? 'Qotes'}
                  avatarUrl={item.sender?.avatarUrl}
                />
                <View className="flex-1">
                  <Text style={{ color: colors.text, fontWeight: item.isRead ? '400' : '600' }}>
                    {item.sender ? '@' + item.sender.username + ' · ' : ''}
                    {item.message.replace(/^Someone /, '')}
                  </Text>
                  <Text style={{ color: colors.textMuted }} className="mt-1 text-xs">
                    {new Date(item.createdAt).toLocaleString()}
                    {!item.isRead ? ' · Unread' : ''}
                  </Text>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss notification"
                disabled={mutation.isPending}
                onPress={() => mutation.mutate({ kind: 'remove', item })}
                className="min-h-11 min-w-11 items-center justify-center px-2"
              >
                <Text style={{ color: colors.textMuted }}>Dismiss</Text>
              </Pressable>
            </View>
          )}
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <ActivitySkeleton count={1} />
            ) : query.hasNextPage && !query.isError ? (
              <Pressable
                accessibilityRole="button"
                disabled={query.isFetchingNextPage}
                onPress={() => void query.fetchNextPage()}
                className="min-h-11 min-w-11 min-h-11 items-center justify-center py-4"
              >
                <Text style={{ color: colors.text }}>Load more activity</Text>
              </Pressable>
            ) : undefined
          }
        />
      </View>
    </SafeAreaView>
  );
}
