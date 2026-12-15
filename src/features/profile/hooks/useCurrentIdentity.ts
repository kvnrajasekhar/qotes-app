import { useQuery } from '@tanstack/react-query';

import { ApiRequestError } from '../../../core/api/client';
import { authStorage } from '../../../shared/lib/storage';
import { SESSION_IDENTITY_KEY, readSessionIdentity, type SessionIdentity } from '../../../shared/lib/session';

function readIdentity(token: string): SessionIdentity {
  const identity = readSessionIdentity(token);
  if (!identity) throw new ApiRequestError(401, 'Your session is invalid. Please sign in again.');
  return identity;
}

export function useCurrentIdentity() {
  const query = useQuery<SessionIdentity | null, ApiRequestError>({
    queryKey: SESSION_IDENTITY_KEY,
    queryFn: async () => {
      const { accessToken } = await authStorage.getTokens();
      if (!accessToken) return null;
      // Token claims identify the session; current profile data is fetched separately via /user/profile/me.
      return readIdentity(accessToken);
    },
    staleTime: 60_000,
    retryOnMount: false,
    retry: (failures, error) => error.status !== 401 && failures < 1,
  });

  return {
    identity: query.data ?? null,
    isLoading: query.isLoading || query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}
