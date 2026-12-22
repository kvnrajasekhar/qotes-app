import { retryRead } from '../../../core/api/client';
import { useMemo } from 'react';
import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';

import { feedStorage } from '../../../shared/lib/storage';
import { readSessionIdentity } from '../../../shared/lib/session';
import { useAuth } from '../../auth';
import { fetchFeed, mapPage } from '../api/feedApi';
import type { FeedCategory, FeedPage, FeedType, QuoteItem } from '../types/feed.types';

export const FEED_PAGE_SIZE = 10;
const SNAPSHOT_KEY = 'last_global_feed_snapshot';
const SNAPSHOT_VERSION = 2;

export const feedKeys = {
  list: (type: FeedType, category: FeedCategory, limit: number, viewer: string) => ['feed', type, category, limit, viewer] as const,
};

export interface UseInfiniteFeedOptions {
  type?: FeedType;
  category?: FeedCategory;
  limit?: number;
}

/* ----------------------- MMKV snapshot (sync, global feed only) ----------------------- */

function readSnapshot(viewer: string): FeedPage | null {
  try {
    const raw = feedStorage.getString(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { v?: number; viewer?: string; page?: FeedPage };
    if (parsed.v !== SNAPSHOT_VERSION || parsed.viewer !== viewer || !parsed.page || !Array.isArray(parsed.page.quotes)) return null;
    const page = mapPage(parsed.page);
    return page.quotes.length > 0 ? page : null;
  } catch {
    return null; // corrupt snapshot: behave like a cold cache
  }
}

function writeSnapshot(page: FeedPage, viewer: string): void {
  try {
    if (page.quotes.length === 0) { feedStorage.delete(SNAPSHOT_KEY); return; }
    feedStorage.set(SNAPSHOT_KEY, JSON.stringify({ v: SNAPSHOT_VERSION, viewer, page }));
  } catch {
    // Disk cache is best-effort.
  }
}

/** Call on sign-out so the next user never paints the previous user's feed. */
export function clearFeedSnapshot(): void {
  feedStorage.delete(SNAPSHOT_KEY);
}

/* ------------------------------ helpers ------------------------------ */

const matchesCategory = (quote: QuoteItem, category: FeedCategory) =>
  category === 'All' ||
  quote.category.toLowerCase() === category.toLowerCase() ||
  // a requote inherits the category of the quote it embeds
  quote.parent?.category.toLowerCase() === category.toLowerCase();

function flattenUnique(pages: FeedPage[] | undefined, category: FeedCategory): QuoteItem[] {
  if (!pages) return [];
  const seen = new Set<string>();
  const out: QuoteItem[] = [];
  for (const page of pages) {
    for (const quote of page.quotes) {
      if (seen.has(quote._id) || !matchesCategory(quote, category)) continue;
      seen.add(quote._id);
      out.push(quote);
    }
  }
  return out;
}

/* -------------------------------- hook -------------------------------- */

/**
 * Paginated feed. `useInfiniteFeed({ type: 'following' })`, `{ type: 'discover', category }`, or the
 * legacy shorthand `useInfiniteFeed('Philosophy')` for the global feed.
 */
export function useInfiniteFeed(input: UseInfiniteFeedOptions | FeedCategory = {}) {
  const { token } = useAuth();
  const viewer = token ? readSessionIdentity(token)?.userId ?? 'pending' : 'guest';
  const options: UseInfiniteFeedOptions = typeof input === 'string' ? { category: input } : input;
  const type = options.type ?? 'global';
  const category = options.category ?? 'All';
  const limit = options.limit ?? FEED_PAGE_SIZE;

  const useSnapshot = type === 'global' && category === 'All';
  const snapshot = useMemo(() => (useSnapshot ? readSnapshot(viewer) : null), [useSnapshot, viewer]);

  const queryKey = feedKeys.list(type, category, limit, viewer);
  const query = useInfiniteQuery({
    queryKey,
    enabled: type === 'global' || Boolean(token),
    queryFn: async ({ pageParam, signal }) => {
      const page = await fetchFeed({ type, cursor: pageParam, limit, category, signal });
      if (!pageParam && useSnapshot) writeSnapshot(page, viewer);
      return page;
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.pagination.hasMore ? (last.pagination.cursor ?? undefined) : undefined),
    initialData: snapshot
      ? ({ pages: [snapshot], pageParams: [undefined] } satisfies InfiniteData<FeedPage, string | undefined>)
      : undefined,
    // Hydrated data paints instantly AND revalidates on mount.
    initialDataUpdatedAt: 0,
    // Retry transient reads once; permanent failures show actionable recovery immediately.
    retry: retryRead,
  });

  const quotes = useMemo(() => flattenUnique(query.data?.pages, category), [query.data?.pages, category]);

  return {
    quotes,
    queryKey,
    isFetching: query.isFetching,
    fetchNextPage: query.fetchNextPage,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    refetch: query.refetch,
    isRefetching: query.isRefetching && !query.isFetchingNextPage,
    isLoading: query.isPending,
    isError: query.isError,
    isFetchNextPageError: query.isFetchNextPageError,
    error: query.error,
  };
}
