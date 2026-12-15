import { Calendar } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { fonts } from '../../../shared/tokens/typography';
import { formatCount } from '../../feed/public';
import type { UserProfile } from '../types/profile.types';
import { UserAvatar } from './UserAvatar';

type ProfileHeaderProps = {
  profile: UserProfile;
  /** Right-aligned action: "Edit profile" or the follow button. */
  action: ReactNode;
  /** Shown next to the handle, e.g. "Follows you". */
  badge?: string;
  onPressFollowers: () => void;
  onPressFollowing: () => void;
};

function Metric({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  const { colors } = useThemeColors('app');
  const content = (
    <View className="flex-row items-baseline gap-1">
      <Text style={{ color: colors.text, fontVariant: ['tabular-nums'] }} className="text-[14px] font-bold">
        {formatCount(value)}
      </Text>
      <Text style={{ color: colors.textMuted }} className="text-[14px]">
        {label}
      </Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`${formatCount(value)} ${label}`}
      className="min-h-11 min-w-11 active:opacity-60"
    >
      {content}
    </Pressable>
  );
}

function formatJoined(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `Joined ${date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
}

export function ProfileHeader({ profile, action, badge, onPressFollowers, onPressFollowing }: ProfileHeaderProps) {
  const { colors } = useThemeColors('app');
  const joined = formatJoined(profile.joinedAt);

  return (
    <View>
<View className="px-4 py-6">
        <View className="flex-row flex-wrap items-center justify-between gap-4">
          <View className="rounded-full border-4 border-white bg-white dark:border-black dark:bg-black">
            <UserAvatar
              username={profile.username}
              displayName={profile.displayName}
              avatarUrl={profile.avatarUrl}
              size={72}
            />
          </View>
          <View className="pb-1">{action}</View>
        </View>

        <Text
          numberOfLines={2}
          style={{ fontFamily: fonts.serifBold, fontWeight: '700' }}
          className="mt-3 text-[24px] text-neutral-900 dark:text-neutral-100"
        >
          {profile.displayName}
        </Text>

        <View className="mt-1 flex-row items-center gap-2">
          <Text className="text-[14px] text-neutral-500 dark:text-neutral-400">@{profile.username}</Text>
          {badge ? (
            <View className="rounded-md bg-neutral-100 px-2 py-1 dark:bg-neutral-900">
              <Text className="text-[12px] font-semibold text-neutral-600 dark:text-neutral-400">{badge}</Text>
            </View>
          ) : null}
        </View>

        {profile.bio ? (
          <Text className="mt-3 text-[15px] leading-6 text-neutral-900 dark:text-neutral-100">{profile.bio}</Text>
        ) : null}

        {joined ? (
          <View className="mt-3 flex-row items-center gap-2">
            <Calendar size={14} color={colors.textMuted} />
            <Text className="text-[13px] text-neutral-500 dark:text-neutral-400">{joined}</Text>
          </View>
        ) : null}

        <View className="mt-3 flex-row flex-wrap items-center gap-x-4 gap-y-1">
          <Metric value={profile.stats.quoteCount} label="Quotes" />
          <Metric value={profile.stats.followerCount} label="Followers" onPress={onPressFollowers} />
          <Metric value={profile.stats.followingCount} label="Following" onPress={onPressFollowing} />
        </View>
      </View>
    </View>
  );
}
