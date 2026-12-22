import { RequestState } from '../../../shared/components/RequestState';
import { useOnline } from '../../../shared/hooks/useOnline';
import { showGlobalErrorToast } from '../../../shared/stores/global-error-toast.store';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { ListSkeleton } from '../../../shared/components/ListSkeleton';
import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { FollowButton } from '../../profile/public';
import { useFollowToggle } from '../../profile/public';
import type { SuggestedWriter } from '../../profile/public';
import { useSuggestedWriters } from '../hooks/useSuggestedWriters';
import { formatCount } from '../utils/format';

/** "Suggested writers": avatar, @handle, follower count, inline Follow button. */
export function SuggestedWritersList() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useSuggestedWriters();
  const { writers } = query;
  const online = useOnline();
  const toggle = useFollowToggle();
  const [followState, setFollowState] = useState<Record<string, boolean>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);

  const isFollowing = (w: SuggestedWriter) => followState[w._id] ?? w.isFollowing;

  const onToggle = (writer: SuggestedWriter) => {
    if (!online) { showGlobalErrorToast("You're offline. Reconnect to follow writers."); return; }
    const next = !isFollowing(writer);
    setFollowState((s) => ({ ...s, [writer._id]: next }));

    // Dev sample writers are local-only.
    if (writer._id.startsWith('mock-')) return;

    setPendingId(writer._id);
    toggle.mutate(
      { user: writer, follow: next },
      {
        onSuccess: (result) => {
          setFollowState((s) => ({ ...s, [writer._id]: result.followed }));
          // New follows change what the Following feed should contain.
          void queryClient.invalidateQueries({ queryKey: ['feed'] });
        },
        onError: () => setFollowState((s) => ({ ...s, [writer._id]: !next })),
        onSettled: () => setPendingId(null),
      },
    );
  };


  return (
    <View>
      <Text accessibilityRole="header" className="mb-1 text-[18px] font-bold text-primary dark:text-primary-dark">
        Suggested writers
      </Text>
      <RequestState pending={query.isPending} fetching={query.isFetching} error={query.error} hasContent={writers.length > 0} queryKey={query.queryKey} onRetry={query.refetch}>
        {query.isPending ? <ListSkeleton variant="user" count={3} /> : <View>
          <Text className="text-body-ui text-secondary dark:text-secondary-dark">No writer suggestions right now.</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/discover')} className="min-h-11 min-w-11 justify-center py-2"><Text className="text-label font-semibold text-primary dark:text-primary-dark">Explore Discover</Text></Pressable>
        </View>}
      </RequestState>
      {writers.map((writer) => (
        <View
          key={writer._id}
          className="flex-row items-center gap-3 border-b border-hairline py-3 dark:border-hairline-dark"
        >
          <Pressable
            onPress={() => router.push(`/u/${writer.username}`)}
            accessibilityRole="button"
            accessibilityLabel={`View @${writer.username}`}
            className="min-h-11 min-w-11 flex-1 flex-row items-center gap-3 active:opacity-70"
          >
            <MonogramAvatar username={writer.username} displayName={writer.displayName} avatarUrl={writer.avatarUrl} size={48} />
            <View className="flex-1">
              <Text numberOfLines={1} className="text-[15px] font-bold text-primary dark:text-primary-dark">
                @{writer.username}
              </Text>
              <Text className="mt-1 text-[13px] text-muted dark:text-muted-dark">
                {formatCount(writer.followerCount)} followers
              </Text>
            </View>
          </Pressable>
          <FollowButton
            size="sm"
            state={isFollowing(writer) ? 'following' : 'follow'}
            loading={pendingId === writer._id}
            accessibilityName={`@${writer.username}`}
            onPress={() => onToggle(writer)}
          />
        </View>
      ))}
    </View>
  );
}
