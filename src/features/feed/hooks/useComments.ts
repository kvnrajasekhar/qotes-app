import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { commentsApi } from '../../../core/api/v1/comments.api';
import { useAuth } from '../../auth';
import { useCurrentIdentity } from '../../profile/public';

export function useComments(quoteId: string | undefined, enabled: boolean, parentId?: string) {
  const { token } = useAuth();
  const { identity, error: identityError } = useCurrentIdentity();
  const viewer = token ? (identity?.userId ?? 'pending') : 'guest';
  const query = useInfiniteQuery({
    queryKey: ['comments', quoteId, viewer, parentId ?? 'root'],
    enabled: enabled && Boolean(quoteId) && (!token || Boolean(identity)),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => commentsApi.list(quoteId!, { parentId, cursor: pageParam, signal }),
    getNextPageParam: (last) => (last.pagination.hasMore ? (last.pagination.cursor ?? undefined) : undefined),
    retry: false,
  });
  const seen = new Set<string>();
  const comments = (query.data?.pages ?? [])
    .flatMap((page) => page.comments)
    .filter((comment) => {
      if (seen.has(comment._id)) return false;
      seen.add(comment._id);
      return true;
    });
  return {
    ...query,
    queryKey: ['comments', quoteId, viewer, parentId ?? 'root'] as const,
    comments,
    error: query.error ?? (token ? identityError : null),
    isPending: query.isPending && !(token && identityError),
  };
}

type CommentChange =
  | { kind: 'create'; text: string; key: string; parentId?: string }
  | { kind: 'edit'; id: string; text: string }
  | { kind: 'delete'; id: string };

export function useCommentMutation(quoteId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: CommentChange) => {
      if (change.kind === 'create')
        return commentsApi.create(quoteId, change.text, change.key, change.parentId);
      if (change.kind === 'edit') return commentsApi.edit(change.id, change.text);
      return commentsApi.remove(change.id);
    },
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['comments', quoteId] }),
        client.invalidateQueries({ queryKey: ['comments', 'by-user'] }),
        client.invalidateQueries({ queryKey: ['quote', quoteId] }),
        client.invalidateQueries({ queryKey: ['feed'] }),
        client.invalidateQueries({ queryKey: ['search', 'quotes'] }),
        client.invalidateQueries({ queryKey: ['notifications'] }),
      ]);
    },
  });
}
