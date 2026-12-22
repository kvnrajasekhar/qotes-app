import { showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { patchQuoteEverywhere } from '../../feed/public';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ApiRequestError } from '../../../core/api/client';
import { quoteApiV1 } from '../../../core/api/v1/quote.api';
import type { QuoteItem } from '../../feed';
import type { ComposeQuoteInput } from '../types/compose.types';

type UpdateQuoteVariables = {
  quoteId: string;
  input: ComposeQuoteInput;
};

/** PATCH /quote/:id, then refresh every cached list that can show the edited quote. */
export function useUpdateQuote() {
  const queryClient = useQueryClient();

  return useMutation<QuoteItem, ApiRequestError, UpdateQuoteVariables>({
    mutationFn: ({ quoteId, input }) =>
      quoteApiV1.update(quoteId, {
        text: input.text.trim(),
        author: input.author.trim() || 'Anonymous',
        category: input.category ?? '',
        hashtags: input.tags,
      }),
    onSuccess: (updated, { quoteId }) => {
      showGlobalNotice('Quote updated. Your changes are saved.');
      patchQuoteEverywhere(queryClient, quoteId, (current) => ({ ...current,
        text: updated.text, author: updated.author, category: updated.category, tags: updated.tags,
      }));
      void queryClient.invalidateQueries({ queryKey: ['quote', quoteId] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: ['profile', 'quotes'] });
    },
  });
}
