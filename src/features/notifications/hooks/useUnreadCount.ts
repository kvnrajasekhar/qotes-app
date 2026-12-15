import { useQuery } from '@tanstack/react-query';
import { activityApi } from '../../../core/api/v1/activity.api';
import { useAuth } from '../../auth';
import { useCurrentIdentity } from '../../profile/public';
export function useUnreadCount(enabled = true): number {
  const { token } = useAuth();
  const { identity } = useCurrentIdentity();
  const query = useQuery({
    queryKey: ['notifications', identity?.userId, 'unread-count'],
    queryFn: ({ signal }) => activityApi.unread(signal),
    enabled: enabled && Boolean(token && identity),
    refetchInterval: 30_000,
    staleTime: 15_000,
    retry: false,
  });
  return token ? (query.data ?? 0) : 0;
}
