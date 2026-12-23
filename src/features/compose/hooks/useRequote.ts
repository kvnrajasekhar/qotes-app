import { showGlobalErrorToast, showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ApiRequestError } from '../../../core/api/client';
import { quoteApiV1 } from '../../../core/api/v1/quote.api';
import { isMockQuoteId } from '../../feed/public-data';
import { quoteKeys } from '../../feed/public-data';
import type { QuoteItem } from '../../feed/public-data';
import {
  beginQuoteChange,
  type QuoteCacheChange,
} from '../../feed/public-data';

export interface RequoteVariables {
  parent: QuoteItem;
  /** Omit for "requote to profile"; provide for "requote with commentary". */
  commentary?: string;
}

/** Optimistic requote: the counter ticks up and the quote is marked as requoted before the request settles. */
export function useRequote() {
  const queryClient = useQueryClient();

  return useMutation<void, ApiRequestError, RequoteVariables, QuoteCacheChange>({
    mutationFn: async ({ parent, commentary }) => {
      if (isMockQuoteId(parent._id)) return; // dev sample data: local only
      await quoteApiV1.requote(parent._id, commentary);
    },
    onMutate: async ({ parent }) => {
      return beginQuoteChange(queryClient, parent._id, ['repostsCount', 'viewerRequoted'], (q) => ({
        ...q, repostsCount: q.repostsCount + 1, viewerRequoted: true,
      }));
    },
    onError: (error, _vars, context) => { context?.rollback(); showGlobalErrorToast(error.message); },
    onSettled: (_data, _err, _vars, context) => { context?.release(); },
    onSuccess: (_data, { commentary }) => {
      showGlobalNotice(commentary ? 'Commentary posted. Open your profile to read it.' : 'Requoted to your profile.');
      // The new requote should appear in feeds and on the viewer's profile.
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
