import { showGlobalErrorToast } from '../../../shared/stores/global-error-toast.store';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ApiRequestError } from '../../../core/api/client';
import { reactionApiV1, type ReactionAction } from '../../../core/api/v1/reaction.api';
import { isMockQuoteId } from '../../feed/public-data';
import { quoteKeys } from '../../feed/public-data';
import type { QuoteItem, ReactionType } from '../../feed/public-data';
import {
  beginQuoteChange,
  type QuoteCacheChange,
} from '../../feed/public-data';

export interface ToggleReactionVariables {
  quoteId: string;
  type: ReactionType;
  /** The viewer's reaction before this tap (from the quote on screen). */
  current: ReactionType | null;
}

/** Pure: moves the viewer's single reaction to `type` (or clears it if it's already `type`). */
export function withToggledReaction(quote: QuoteItem, type: ReactionType): QuoteItem {
  const previous = quote.userReaction ?? null;
  const reactions = { ...quote.reactions };
  if (previous) reactions[previous] = Math.max(0, reactions[previous] - 1);
  const next = previous === type ? null : type;
  if (next) reactions[next] = reactions[next] + 1;
  return { ...quote, reactions, userReaction: next };
}

function actionFor({ current, type }: ToggleReactionVariables): ReactionAction {
  if (!current) return 'add';
  return current === type ? 'remove' : 'update';
}

/**
 * Optimistic reaction toggle. Counters change in every cache that shows the quote before the
 * request settles; a failure restores the previous state.
 */
export function useReactionToggle() {
  const queryClient = useQueryClient();

  return useMutation<void, ApiRequestError, ToggleReactionVariables, QuoteCacheChange>({
    mutationFn: async (vars) => {
      if (isMockQuoteId(vars.quoteId)) return; // dev sample data: local only
      await reactionApiV1.toggle(vars.quoteId, { type: vars.type, action: actionFor(vars) });
    },
    onMutate: async ({ quoteId, type }) => {
      return beginQuoteChange(queryClient, quoteId, ['reactions', 'userReaction'], (q) => withToggledReaction(q, type));
    },
    onError: (error, _vars, context) => { context?.rollback(); showGlobalErrorToast(error.message); },
    onSettled: (_data, _err, { quoteId }, context) => {
      context?.release();
      // Server counts are written behind (Redis -> Kafka -> Mongo): mark stale but don't refetch now,
      // or the optimistic numbers would briefly snap back.
      void queryClient.invalidateQueries({ queryKey: quoteKeys.detail(quoteId), refetchType: 'none' });
    },
  });
}
