import { ProfileSkeleton } from '../components/ProfileSkeleton';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { safetyApiV1 } from '../../../core/api/v1/safety.api';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { ReportSheet, type ReportReason, type ReportTarget } from '../../../shared/components/ReportSheet';
import { buildLoginRoute, useAuth } from '../../auth';
import { removeUserQuotesFromCaches } from '../../feed';
import { FollowButton, type FollowState } from '../components/FollowButton';
import { ProfileContent } from '../components/ProfileContent';
import { ProfileHeader } from '../components/ProfileHeader';
import { ProfileTopBar } from '../components/ProfileTopBar';
import { ScreenStatus } from '../components/ScreenStatus';
import { profileKeys } from '../hooks/profileKeys';
import { useFollowToggle } from '../hooks/useFollowToggle';
import { useUserProfile } from '../hooks/useUserProfile';
import type { ProfileTabKey, UserProfile, ViewerProfile } from '../types/profile.types';

const PUBLIC_TABS: readonly ProfileTabKey[] = ['quotes'];

export type PublicUserProfileScreenProps = {
  username: string | undefined;
  onReport?: (profile: ViewerProfile) => void;
  onBlock?: (profile: ViewerProfile) => void;
};

function followStateOf(profile: ViewerProfile): FollowState {
  if (profile.isFollowing) return 'following';
  return profile.followsYou ? 'follow-back' : 'follow';
}

/** V12: another user's profile. */
export function PublicUserProfileScreen({ username, onReport, onBlock }: PublicUserProfileScreenProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { token } = useAuth();
  const { profile, isLoading, isError, error, notFound, refetch } = useUserProfile(username);
  const toggle = useFollowToggle();

  const [blockTarget, setBlockTarget] = useState<ViewerProfile | null>(null);
  const [blockError, setBlockError] = useState<string | undefined>();
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [menuTarget, setMenuTarget] = useState<ViewerProfile | null>(null);

  const goBack = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);
  useEffect(() => {
    if (profile?.isSelf) router.replace('/profile');
  }, [profile?.isSelf, router]);

  const blockMutation = useMutation({
    mutationFn: async (target: ViewerProfile) => {
      if (target.isBlocked) {
        await safetyApiV1.unblockUser(target._id);
      } else {
        await safetyApiV1.blockUser(target._id);
      }
      return !target.isBlocked;
    },
    onSuccess: (nextBlocked, target) => {
      queryClient.setQueryData<UserProfile>(profileKeys.user(target.username), (old) =>
        old
          ? {
              ...old,
              isBlocked: nextBlocked,
              isFollowing: nextBlocked ? false : old.isFollowing,
            }
          : old,
      );
      if (nextBlocked) {
        removeUserQuotesFromCaches(queryClient, target._id);
      }
      for (const root of ['feed', 'safety', 'notifications', 'search', 'comments'])
        void queryClient.invalidateQueries({ queryKey: [root] });
      void queryClient.invalidateQueries({ queryKey: profileKeys.followLists });
      void queryClient.invalidateQueries({ queryKey: profileKeys.currentRoot });
      setBlockTarget(null);
      setBlockError(undefined);
    },
    onError: (err) => {
      setBlockError(err instanceof Error ? err.message : 'Could not update block status.');
    },
  });

  const handleReportSubmit = useCallback(
    async (reason?: ReportReason) => {
      if (!reportTarget) return;
      await safetyApiV1.reportContent({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        ...(reason ? { reason } : {}),
      });
    },
    [reportTarget],
  );

  const openMenu = useCallback(
    (target: ViewerProfile) => {
      setMenuTarget(target);
    },
    [],
  );

  const menuActions = menuTarget ? [
        {
          text: 'Report',
          onPress: () => {
            const target = menuTarget;
            setMenuTarget(null);
            if (onReport) {
              onReport(target);
              return;
            }
            setReportTarget({
              targetType: 'user',
              targetId: target._id,
              label: `@${target.username}`,
            });
          },
        },
        {
          text: menuTarget.isBlocked ? 'Unblock' : 'Block',
          onPress: () => {
            const target = menuTarget;
            setMenuTarget(null);
            if (onBlock) {
              onBlock(target);
              return;
            }
            if (!token) {
              router.push(buildLoginRoute(`/u/${target.username}`) as Href);
              return;
            }
            setBlockError(undefined);
            setBlockTarget(target);
          },
        },
        { text: 'Cancel', onPress: () => setMenuTarget(null) },
      ] : [];

  if (isLoading && !profile)
    return (
      <ProfileSkeleton
        top={<ProfileTopBar title={username ? `@${username}` : 'Profile'} onBack={goBack} />}
      />
    );
  if (notFound) {
    return (
      <ScreenStatus
        kind="message"
        title="This profile doesn't exist."
        message={`We couldn't find @${username}.`}
        onBack={goBack}
      />
    );
  }
  if (!profile) {
    return (
      <ScreenStatus
        kind="message"
        title="Couldn't load this profile."
        message={error?.message}
        onRetry={() => void refetch()}
        onBack={goBack}
      />
    );
  }

  const action = profile.isSelf ? (
    <Pressable
      onPress={() => router.push('/settings/edit-profile')}
      accessibilityRole="button"
      accessibilityLabel="Edit profile"
      className="min-h-11 min-w-11 h-10 items-center justify-center rounded-full border border-neutral-900 px-6 active:opacity-70 dark:border-neutral-100"
    >
      <Text className="text-[14px] font-bold text-neutral-900 dark:text-neutral-100">Edit profile</Text>
    </Pressable>
  ) : profile.isBlocked ? (
    <Pressable
      onPress={() => {
        setBlockError(undefined);
        setBlockTarget(profile);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Unblock @${profile.username}`}
      className="min-h-11 min-w-11 h-10 items-center justify-center rounded-full border border-neutral-400 px-6 active:opacity-70 dark:border-neutral-600"
    >
      <Text className="text-[14px] font-bold text-neutral-700 dark:text-neutral-300">Blocked</Text>
    </Pressable>
  ) : (
    <FollowButton
      state={followStateOf(profile)}
      accessibilityName={`@${profile.username}`}
      loading={toggle.isPending}
      onPress={() => toggle.mutate({ user: profile, follow: !profile.isFollowing })}
    />
  );

  return (
    <>
      <ProfileContent
        notice={isError && <View className="gap-2 bg-white px-4 py-3 dark:bg-black">
        <Text accessibilityRole="alert" className="text-sm text-neutral-700 dark:text-neutral-300">
          {error?.message ?? 'Could not refresh this profile.'} Showing the last loaded profile.
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Retry profile refresh"
          onPress={() => void refetch()} className="min-h-11 min-w-11 justify-center">
          <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Retry</Text>
        </Pressable>
        </View>}
        profile={profile}
        tabs={PUBLIC_TABS}
        onRefreshProfile={refetch}
        top={
          <ProfileTopBar
            title={profile.displayName}
            onBack={goBack}
            onMore={profile.isSelf ? undefined : () => openMenu(profile)}
          />
        }
        header={
          <ProfileHeader
            profile={profile}
            badge={!profile.isSelf && profile.followsYou ? 'Follows you' : undefined}
            action={action}
            onPressFollowers={() => router.push(`/u/${profile.username}/followers`)}
            onPressFollowing={() => router.push(`/u/${profile.username}/following`)}
          />
        }
      />
      <ConfirmDialog
        visible={blockTarget !== null}
        title={
          blockTarget?.isBlocked
            ? `Unblock @${blockTarget.username}?`
            : `Block @${blockTarget?.username ?? 'user'}?`
        }
        message={
          blockTarget?.isBlocked
            ? 'Their quotes will be able to appear in your feeds again.'
            : "You won't see their quotes in your feeds, and they won't be able to follow you."
        }
        confirmLabel={blockTarget?.isBlocked ? 'Unblock' : 'Block'}
        destructive={!blockTarget?.isBlocked}
        loading={blockMutation.isPending}
        errorMessage={blockError}
        onConfirm={() => blockTarget && blockMutation.mutate(blockTarget)}
        onCancel={() => {
          if (!blockMutation.isPending) {
            setBlockError(undefined);
            setBlockTarget(null);
          }
        }}
      />
      <BottomSheet visible={menuTarget !== null} onClose={() => setMenuTarget(null)} accessibilityLabel="Profile options">
        <View className="px-4 pb-4">
          {menuActions.map((action) => (
            <Pressable key={action.text} onPress={action.onPress} accessibilityRole="button" className="min-h-11 min-w-11 min-h-11 justify-center py-3">
              <Text className="text-base text-neutral-900 dark:text-neutral-100">{action.text}</Text>
            </Pressable>
          ))}
        </View>
      </BottomSheet>
      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmit={handleReportSubmit}
      />
    </>
  );
}
