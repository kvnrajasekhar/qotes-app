import { type InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';

import type { ApiRequestError } from '../../../core/api/client';
import { userApiV1, type CollectionSummary } from '../../../core/api/v1/user.api';
import { isMockQuoteId } from '../../feed/data/mockQuotes';
import { quoteKeys } from '../../feed/hooks/quoteKeys';
import type { FeedPage, QuoteItem } from '../../feed/types/feed.types';
import {
  patchQuoteEverywhere,
  restoreQuoteCaches,
  seedQuoteDetail,
  snapshotQuoteCaches,
  type CacheSnapshot,
} from '../../feed/utils/quoteCache';
import { SAVED_QUOTES_KEY } from './useSavedQuotes';

export const DEFAULT_COLLECTION_KEY = ['collections', 'default'] as const;

export interface ToggleSaveVariables {
  quote: QuoteItem;
  nextSaved: boolean;
}

/** Pure: toggles `isSaved` and adjusts `savesCount` idempotently. */
export function withToggledSave(quote: QuoteItem, nextSaved: boolean): QuoteItem {
  const wasSaved = quote.isSaved === true;
  if (wasSaved === nextSaved) return quote;
  return {
    ...quote,
    isSaved: nextSaved,
    savesCount: Math.max(0, quote.savesCount + (nextSaved ? 1 : -1)),
  };
}

/**
 * Optimistic bookmark toggle across feed, quote detail, and saved-quotes caches.
 * 409 on add and 404 on remove are reconciled as idempotent success in userApiV1.
 */
export function useToggleSave() {
  const queryClient = useQueryClient();

  return useMutation<void, ApiRequestError, ToggleSaveVariables, { snapshots: CacheSnapshot[] }>({
    mutationFn: async ({ quote, nextSaved }) => {
      if (isMockQuoteId(quote._id)) return;
      const collection = await queryClient.fetchQuery<CollectionSummary>({
        queryKey: DEFAULT_COLLECTION_KEY,
        queryFn: ({ signal }) => userApiV1.getDefaultCollection(signal),
        staleTime: 1000 * 60 * 10,
      });
      if (nextSaved) {
        await userApiV1.addToBookmarks(collection._id, quote._id);
      } else {
        await userApiV1.removeFromBookmarks(collection._id, quote._id);
      }
    },
    onMutate: async ({ quote, nextSaved }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: quoteKeys.detail(quote._id) }),
        queryClient.cancelQueries({ queryKey: SAVED_QUOTES_KEY }),
      ]);
      seedQuoteDetail(queryClient, quote._id);
      const snapshots = snapshotQuoteCaches(queryClient);

      patchQuoteEverywhere(queryClient, quote._id, (q) => withToggledSave(q, nextSaved));

      if (!nextSaved) {
        queryClient.setQueriesData<InfiniteData<FeedPage>>({ queryKey: SAVED_QUOTES_KEY }, (old) =>
          old && Array.isArray(old.pages)
            ? {
                ...old,
                pages: old.pages.map((page) => ({
                  ...page,
                  quotes: page.quotes.filter((q) => q._id !== quote._id),
                })),
              }
            : old,
        );
      }

      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      if (context) restoreQuoteCaches(queryClient, context.snapshots);
    },
    onSettled: (_data, _err, { quote }) => {
      void queryClient.invalidateQueries({ queryKey: quoteKeys.detail(quote._id), refetchType: 'none' });
      void queryClient.invalidateQueries({ queryKey: SAVED_QUOTES_KEY });
    },
  });
}
