import { useInfiniteQuery } from '@tanstack/react-query';
import { retryRead } from '../../../core/api/client';
import { commentsApi } from '../../../core/api/v1/comments.api';
import { useAuth } from '../../auth';
import { useCurrentIdentity } from './useCurrentIdentity';

export function useProfileReplies(userId: string, enabled: boolean) {
  const { token } = useAuth();
  const { identity, error: identityError } = useCurrentIdentity();
  const queryKey = ['comments', 'by-user', userId, token ? identity?.userId ?? 'pending' : 'guest'];
  const query = useInfiniteQuery({
    queryKey,
    enabled: enabled && Boolean(userId) && (!token || Boolean(identity)),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => commentsApi.byUser(userId, { cursor: pageParam, signal }),
    getNextPageParam: (last) => last.pagination.hasMore ? last.pagination.cursor ?? undefined : undefined,
    retry: retryRead,
  });
  const seen = new Set<string>();
  const comments = (query.data?.pages.flatMap((page) => page.comments) ?? []).filter((comment) => {
    if (seen.has(comment._id)) return false;
    seen.add(comment._id);
    return true;
  });
  return { ...query, queryKey, comments, error: query.error ?? (token ? identityError : null),
    isPending: query.isPending && !(token && identityError) };
}
