import { retryRead } from '../../../core/api/client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { userApiV1 } from '../../../core/api/v1/user.api';
import type { QuoteItem } from '../../feed/public';

export const SAVED_QUOTES_KEY = ['saved-quotes'] as const;
const PAGE_SIZE = 20;

export function useSavedQuotes(enabled = true) {
  const query = useInfiniteQuery({
    queryKey: SAVED_QUOTES_KEY,
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      userApiV1.getSavedQuotes({ cursor: pageParam, limit: PAGE_SIZE, signal }),
    getNextPageParam: (last) => (last.pagination.hasMore ? (last.pagination.cursor ?? undefined) : undefined),
    retry: retryRead,
  });

  const quotes = useMemo<QuoteItem[]>(
    () => query.data?.pages.flatMap((page) => page.quotes) ?? [],
    [query.data?.pages],
  );

  return { ...query, queryKey: SAVED_QUOTES_KEY, quotes };
}
