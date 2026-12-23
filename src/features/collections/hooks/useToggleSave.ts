import { showGlobalErrorToast } from '../../../shared/stores/global-error-toast.store';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ApiRequestError } from '../../../core/api/client';
import { userApiV1, type CollectionSummary } from '../../../core/api/v1/user.api';
import { isMockQuoteId } from '../../feed/public-data';
import { quoteKeys } from '../../feed/public-data';
import type { QuoteItem } from '../../feed/public-data';
import {
  beginQuoteChange,
  removeQuoteRows,
  type QuoteCacheChange,
} from '../../feed/public-data';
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

  return useMutation<void, ApiRequestError, ToggleSaveVariables, QuoteCacheChange>({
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
      const change = await beginQuoteChange(queryClient, quote._id, ['isSaved', 'savesCount'], (q) => withToggledSave(q, nextSaved));
      const restoreRows = nextSaved ? () => {} : removeQuoteRows(queryClient, quote._id, [SAVED_QUOTES_KEY]);
      return { release: change.release, rollback: () => { change.rollback(); restoreRows(); } };
    },
    onError: (error, _vars, context) => { context?.rollback(); showGlobalErrorToast(error.message); },
    onSettled: (_data, _err, { quote }, context) => {
      context?.release();
      void queryClient.invalidateQueries({ queryKey: quoteKeys.detail(quote._id), refetchType: 'none' });
      void queryClient.invalidateQueries({ queryKey: SAVED_QUOTES_KEY });
    },
  });
}
