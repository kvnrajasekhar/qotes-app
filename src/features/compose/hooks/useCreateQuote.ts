import { showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ApiRequestError } from '../../../core/api/client';
import { quoteApiV1 } from '../../../core/api/v1/quote.api';
import { adjustOwnQuoteCount } from '../../profile/public';
import type { QuoteItem } from '../../feed/public';
import type { ComposeQuoteInput } from '../types/compose.types';

/** POST /quote, then refresh every list that could now contain the new quote. */
export function useCreateQuote() {
  const queryClient = useQueryClient();

  return useMutation<QuoteItem, ApiRequestError, ComposeQuoteInput>({
    mutationFn: ({ text, author, category, tags }) =>
      quoteApiV1.create({
        text: text.trim(),
        author: author.trim() || 'Anonymous',
        category: category ?? undefined,
        hashtags: tags,
      }),
    onSuccess: () => {
      showGlobalNotice('Quote posted. Open your profile to see your quotes.');
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      adjustOwnQuoteCount(queryClient, 1);
      void queryClient.invalidateQueries({ queryKey: ['profile', 'quotes'] });
    },
  });
}
