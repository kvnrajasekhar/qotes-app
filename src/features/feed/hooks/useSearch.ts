import { useInfiniteQuery } from '@tanstack/react-query';
import { searchApi, type SearchType } from '../../../core/api/v1/search.api';
import { useAuth } from '../../auth';
import { useCurrentIdentity } from '../../profile/public';

export function useSearch(q: string, type: SearchType, enabled: boolean) {
  const { token } = useAuth();
  const { identity, error: identityError } = useCurrentIdentity();
  const viewer = token ? (identity?.userId ?? 'pending') : 'guest';
  const query = useInfiniteQuery({
    queryKey: ['search', type, q, viewer],
    enabled: enabled && Boolean(q) && (!token || Boolean(identity)),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => searchApi(q, type, pageParam, signal),
    getNextPageParam: (page) => (page.pagination.hasMore ? (page.pagination.cursor ?? undefined) : undefined),
    retry: false,
    staleTime: 0,
  });
  return {
    ...query,
    queryKey: ['search', type, q, viewer] as const,
    error: query.error ?? (token ? identityError : null),
    isPending: query.isPending && !(token && identityError),
  };
}
