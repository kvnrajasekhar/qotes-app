import { retryRead } from '../../../core/api/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { ApiRequestError } from '../../../core/api/client';
import { userApiV1 } from '../../../core/api/v1/user.api';
import type { UserProfile, ViewerProfile } from '../types/profile.types';
import { profileKeys } from './profileKeys';
import { useCurrentIdentity } from './useCurrentIdentity';

export function useUserProfile(username?: string) {
  const { identity } = useCurrentIdentity();

  const query = useQuery<UserProfile, ApiRequestError>({
    queryKey: profileKeys.user(username ?? ''),
    queryFn: ({ signal }) => userApiV1.getProfile(username as string, signal),
    enabled: Boolean(username),
    staleTime: 60_000,
    retry: retryRead,
  });

  const profile = useMemo<ViewerProfile | undefined>(() => {
    if (!query.data) return undefined;
    const isSelf =
      identity?.userId === query.data._id ||
      identity?.username.toLowerCase() === query.data.username.toLowerCase();
    return { ...query.data, isSelf: Boolean(isSelf) };
  }, [query.data, identity]);

  return {
    profile,
    queryKey: profileKeys.user(username ?? ''),
    isFetching: query.isFetching,
    isLoading: Boolean(username) && query.isPending,
    isError: query.isError,
    error: query.error,
    notFound: !username || query.error?.status === 404,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
  };
}

/** The signed-in user's own profile (username comes from the access token). */
export function useCurrentUserProfile() {
  const queryClient = useQueryClient();
  const identityState = useCurrentIdentity();
  const { identity } = identityState;
  const query = useQuery<UserProfile, ApiRequestError>({
    queryKey: profileKeys.current(identity?.userId ?? ''),
    queryFn: async ({ signal }) => {
      if (!identity) throw new ApiRequestError(401, 'You are signed out. Please log in again.');
      const profile = await userApiV1.getCurrentProfile(identity.username, signal);
      queryClient.setQueryData(profileKeys.user(profile.username), profile);
      return profile;
    },
    enabled: Boolean(identity),
    staleTime: 60_000,
    retry: retryRead,
  });

  const profile = useMemo<ViewerProfile | undefined>(
    () => query.data ? { ...query.data, isSelf: true } : undefined,
    [query.data],
  );

  return {
    profile,
    queryKey: profileKeys.current(identity?.userId ?? ''),
    isFetching: query.isFetching,
    isLoading: identityState.isLoading || (Boolean(identity) && query.isPending),
    isError: !profile && (identityState.error !== undefined || query.isError),
    error: identity ? query.error : identityState.error,
    refetch: identity ? query.refetch : identityState.refetch,
    signedOut:
      !identityState.isLoading &&
      (!identity || identityState.error?.status === 401 || query.error?.status === 401),
  };
}
