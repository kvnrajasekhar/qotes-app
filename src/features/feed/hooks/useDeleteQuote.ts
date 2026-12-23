import { clearFeedSnapshot } from './useInfiniteFeed';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { quoteApiV1 } from '../../../core/api/v1/quote.api';
import { showGlobalErrorToast, showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { adjustOwnQuoteCount } from '../../profile/public';
import type { QuoteItem } from '../types/feed.types';
import { beginQuoteChange, clearDeletedQuoteDetails, removeQuoteRows, type QuoteCacheChange } from '../utils/quoteCache';

export function useDeleteQuote(onRemoved: (id: string) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (quote: QuoteItem) => quoteApiV1.remove(quote._id),
    onMutate: async (quote) => {
      const change = await beginQuoteChange(client, quote._id,
        ['reactions', 'userReaction', 'savesCount', 'isSaved', 'repostsCount', 'viewerRequoted'], (q) => q);
      let parentChange: QuoteCacheChange | undefined;
      try {
        const parentId = quote.parentQuoteId ?? quote.parent?._id;
        if (quote.isRequote && parentId) parentChange = await beginQuoteChange(client, parentId,
          ['repostsCount', 'viewerRequoted'], (parent) => ({ ...parent, viewerRequoted: false,
            repostsCount: Math.max(0, parent.repostsCount - 1) }));
        await client.cancelQueries({ queryKey: ['profile'] });
        const restore = removeQuoteRows(client, quote._id);
        adjustOwnQuoteCount(client, -1);
        onRemoved(quote._id);
        return { change, parentChange, restore };
      } catch (error) {
        parentChange?.rollback(); parentChange?.release(); change.release(); throw error;
      }
    },
    onError: (error, _quote, context) => {
      if (context) { context.restore(); context.parentChange?.rollback(); adjustOwnQuoteCount(client, 1); }
      showGlobalErrorToast(error instanceof Error ? error.message : 'Could not delete the quote. Please retry.');
    },
    onSuccess: (_data, quote) => {
      let cleared = true;
      try { clearFeedSnapshot(); } catch { cleared = false; }
      showGlobalNotice(cleared ? 'Quote deleted' : 'Quote deleted. This device could not clear its offline cache.');
      clearDeletedQuoteDetails(client, quote._id);
      client.removeQueries({ queryKey: ['reaction-users', quote._id] });
      client.removeQueries({ queryKey: ['comments', quote._id] });
      void client.invalidateQueries({ queryKey: ['comments', 'by-user'] });
      for (const root of ['feed', 'profile', 'saved-quotes', 'search', 'collections'])
        void client.invalidateQueries({ queryKey: [root], refetchType: 'none' });
    },
    onSettled: (_data, _error, _quote, context) => { context?.change.release(); context?.parentChange?.release(); },
  });
}
