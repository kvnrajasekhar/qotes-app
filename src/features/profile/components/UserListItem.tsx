import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import type { FollowListUser } from '../types/profile.types';
import { FollowButton, type FollowState } from './FollowButton';
import { UserAvatar } from './UserAvatar';

type UserListItemProps = {
  user: FollowListUser;
  /** True when this row is the signed-in user: no follow button is rendered. */
  isSelf: boolean;
  onPress: (user: FollowListUser) => void;
  onToggleFollow: (user: FollowListUser) => void;
  pending?: boolean;
};

function stateOf(user: FollowListUser): FollowState {
  if (user.isFollowing) return 'following';
  return user.followsYou ? 'follow-back' : 'follow';
}

function UserListItemBase({ user, isSelf, onPress, onToggleFollow, pending = false }: UserListItemProps) {
  return (
    <View className="w-full max-w-[640px] flex-row items-center gap-3 self-center border-b border-hairline px-4 py-3 dark:border-hairline-dark">
      <Pressable
        onPress={() => onPress(user)}
        accessibilityRole="button"
        accessibilityLabel={`View @${user.username}`}
        className="min-h-11 min-w-11 flex-1 flex-row items-center gap-3 active:opacity-70"
      >
        <UserAvatar username={user.username} displayName={user.displayName} avatarUrl={user.avatarUrl} size={44} />
        <View className="flex-1">
          <Text numberOfLines={1} className="text-[15px] font-bold text-primary dark:text-primary-dark">
            @{user.username}
          </Text>
          {user.displayName !== user.username ? (
            <Text numberOfLines={1} className="mt-1 text-[13px] text-muted dark:text-muted-dark">
              {user.displayName}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {isSelf ? null : (
        <FollowButton
          size="sm"
          state={stateOf(user)}
          loading={pending}
          accessibilityName={`@${user.username}`}
          onPress={() => onToggleFollow(user)}
        />
      )}
    </View>
  );
}

export const UserListItem = memo(UserListItemBase);
