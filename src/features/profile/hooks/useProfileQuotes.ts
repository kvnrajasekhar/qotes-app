import { retryRead } from '../../../core/api/client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { userApiV1 } from '../../../core/api/v1/user.api';
import type { QuoteItem } from '../../feed/public';
import type { ProfileTabKey } from '../types/profile.types';
import { profileKeys } from './profileKeys';
import { profileQuotePage } from '../lib/profileQuotePage';
import { useCurrentIdentity } from './useCurrentIdentity';
import { useAuth } from '../../auth';

const PAGE_SIZE = 20;

export function useProfileQuotes(userId: string, tab: ProfileTabKey) {
  const { token } = useAuth();
  const { identity, error: identityError } = useCurrentIdentity();
  const queryKey = [...profileKeys.quotes(userId), tab, token ? identity?.userId ?? 'pending' : 'guest'];
  const query = useInfiniteQuery({
    queryKey,
    enabled: Boolean(userId) && tab !== 'replies' && (!token || Boolean(identity)),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => {
      return profileQuotePage(
        (cursor) => userApiV1.getUserQuotes(userId, { cursor, limit: PAGE_SIZE, signal }),
        tab === 'requotes', pageParam,
      );
    },
    getNextPageParam: (last) => (last.pagination.hasMore ? (last.pagination.cursor ?? undefined) : undefined),
    retry: retryRead,
  });

  const quotes = useMemo<QuoteItem[]>(
    () => {
      const seen = new Set<string>();
      return (query.data?.pages.flatMap((page) => page.quotes) ?? []).filter((quote) => {
        if (seen.has(quote._id)) return false;
        seen.add(quote._id);
        return true;
      });
    },
    [query.data?.pages],
  );

  return { ...query, queryKey, quotes, error: query.error ?? (token ? identityError : null),
    isPending: query.isPending && !(token && identityError) };
}
