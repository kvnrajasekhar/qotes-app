import { retryRead } from '../../core/api/client';
import { type QueryKey, useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

export interface CursorPage<T> {
  items: T[];
  pagination: {
    cursor: string | null;
    hasMore: boolean;
  };
}

/**
 * Reusable cursor-paginated infinite query hook for existing and upcoming list sections
 * (feeds, bookmarks, notifications, search).
 */
export function useCursorPagination<T>(options: {
  queryKey: QueryKey;
  enabled?: boolean;
  fetchPage: (params: { cursor?: string; signal?: AbortSignal }) => Promise<CursorPage<T>>;
}) {
  const query = useInfiniteQuery({
    queryKey: options.queryKey,
    enabled: options.enabled ?? true,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => options.fetchPage({ cursor: pageParam, signal }),
    getNextPageParam: (last) => (last.pagination.hasMore ? (last.pagination.cursor ?? undefined) : undefined),
    retry: retryRead,
  });

  const items = useMemo<T[]>(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data?.pages],
  );

  return { ...query, items };
}
