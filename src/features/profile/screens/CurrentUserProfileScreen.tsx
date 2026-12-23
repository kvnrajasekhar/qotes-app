import { StatusBar } from 'expo-status-bar';
import { RequestState } from '../../../shared/components/RequestState';
import { ProfileSkeleton } from '../components/ProfileSkeleton';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Platform, Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { useLogout } from '../../auth';
import { useAuth } from '../../auth';
import { clearPersistentCache } from '../../../shared/lib/storage';
import { ProfileContent } from '../components/ProfileContent';
import { ProfileHeader } from '../components/ProfileHeader';
import { ProfileTopBar } from '../components/ProfileTopBar';
import { ScreenStatus } from '../components/ScreenStatus';
import { useCurrentUserProfile } from '../hooks/useUserProfile';
import type { ProfileTabKey } from '../types/profile.types';

const OWN_TABS: readonly ProfileTabKey[] = ['posts', 'replies', 'requotes'];

/** V11: the signed-in user's profile (bottom-tab "Me"). */
export function CurrentUserProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { signOut } = useAuth();
  const { logout } = useLogout();
  const query = useCurrentUserProfile();
  const { profile, error, signedOut, refetch } = query;

  const confirmLogout = () => {
    const performLogout = () => void logout();
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('Log out of Qotes?')) performLogout();
      return;
    }
    Alert.alert('Log out of Qotes?', 'You will need to sign in again to access your account.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: performLogout },
    ]);
  };

  const goToAuth = async (mode: 'signin' | 'signup') => {
    try {
      await signOut();
    } catch (signOutError) {
      console.error('Could not clear the expired session before sign-in.', signOutError);
    }
    queryClient.clear();
    try {
      clearPersistentCache();
    } catch (cacheError) {
      console.error('Could not clear the persisted cache before sign-in.', cacheError);
    }
    const returnTo = params.tab === 'replies' || params.tab === 'requotes' ? `/profile?tab=${params.tab}` : '/profile';
    router.replace({ pathname: '/auth', params: { mode: mode === 'signup' ? 'signup' : 'signin', returnTo } });
  };

  if (signedOut) {
    return (
      <ScreenStatus
        kind="message"
        title="Your profile is waiting."
        message="Sign in or create an account to see your profile."
        retryLabel="Sign in"
        onRetry={() => void goToAuth('signin')}
        secondaryAction={{ label: 'Create account', onPress: () => void goToAuth('signup') }}
      />
    );
  }
  if (!profile) return <View className="flex-1 bg-page dark:bg-page-dark">
    <StatusBar style="light" />
    <ProfileTopBar title="Me" onMore={confirmLogout} />
    <RequestState pending={query.isLoading} fetching={query.isFetching} error={error} queryKey={query.queryKey} onRetry={refetch}>
      <ProfileSkeleton top={null} />
    </RequestState>
  </View>;

  return (
    <ProfileContent
      notice={<RequestState hasContent fetching={query.isFetching} error={error} queryKey={query.queryKey} onRetry={refetch} />}
      profile={profile}
      tabs={OWN_TABS}
      onRefreshProfile={refetch}
      top={<ProfileTopBar title={profile.displayName} onMore={confirmLogout} />}
      header={
        <ProfileHeader
          profile={profile}
          onPressFollowers={() => router.push(`/u/${profile.username}/followers`)}
          onPressFollowing={() => router.push(`/u/${profile.username}/following`)}
          action={
            <Pressable
              onPress={() => router.push('/settings/edit-profile')}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
              className="min-h-11 min-w-11 h-10 items-center justify-center rounded-full border border-neutral-900 px-6 active:opacity-70 dark:border-neutral-100"
            >
              <Text className="text-[14px] font-bold text-primary dark:text-primary-dark">
                Edit profile
              </Text>
            </Pressable>
          }
        />
      }
    />
  );
}
