import { clearFeedSnapshot } from './useInfiniteFeed';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { quoteApiV1 } from '../../../core/api/v1/quote.api';
import { showGlobalErrorToast, showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { adjustOwnQuoteCount } from '../../profile/public';
import type { QuoteItem } from '../types/feed.types';
import { beginQuoteChange, removeQuoteRows } from '../utils/quoteCache';

export function useDeleteQuote(onRemoved: (id: string) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (quote: QuoteItem) => quoteApiV1.remove(quote._id),
    onMutate: async (quote) => {
      const change = await beginQuoteChange(client, quote._id,
        ['reactions', 'userReaction', 'savesCount', 'isSaved', 'repostsCount', 'viewerRequoted'], (q) => q);
      await client.cancelQueries({ queryKey: ['profile'] });
      const restore = removeQuoteRows(client, quote._id);
      adjustOwnQuoteCount(client, -1);
      onRemoved(quote._id);
      return { change, restore };
    },
    onError: (error, _quote, context) => {
      if (context) { context.restore(); adjustOwnQuoteCount(client, 1); }
      showGlobalErrorToast(error instanceof Error ? error.message : 'Could not delete the quote. Please retry.');
    },
    onSuccess: (_data, quote) => {
      clearFeedSnapshot();
      showGlobalNotice('Quote deleted');
      client.removeQueries({ queryKey: ['quote', quote._id], exact: true });
      client.removeQueries({ queryKey: ['reaction-users', quote._id] });
      client.removeQueries({ queryKey: ['comments', quote._id] });
      for (const root of ['feed', 'profile', 'saved-quotes', 'search', 'collections'])
        void client.invalidateQueries({ queryKey: [root], refetchType: 'none' });
    },
    onSettled: (_data, _error, _quote, context) => context?.change.release(),
  });
}
