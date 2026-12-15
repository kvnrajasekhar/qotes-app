import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { QueryClient } from '@tanstack/react-query';
import { loadSource } from '../../../shared/__tests__/loadSource.mts';
import type { FeedPage, QuoteItem } from '../types/feed.types.ts';

registerHooks({ resolve(name, context, next) { return next(name.endsWith('/hooks/quoteKeys') ? name + '.ts' : name, context); } });
const cache = await import('../utils/quoteCache.ts');
const identityKey = ['session', 'identity'];
const profileCache = loadSource('src/features/profile/utils/profileCache.ts', {
  '../../../shared/lib/session': { SESSION_IDENTITY_KEY: identityKey },
});

test('delete failure restores the card and count without losing a later successful post', async () => {
  const client = new QueryClient();
  const quote: QuoteItem = { _id: 'a', text: 'Words worth keeping', author: 'Author', creator: { _id: 'me', username: 'me' },
    category: '', tags: [], reactions: { insightful: 0, empowering: 0, resonant: 0, artistic: 0, clap: 0 },
    savesCount: 0, repostsCount: 0, createdAt: '2026-12-14' };
  client.setQueryData(identityKey, { userId: 'me', username: 'me' });
  const profileKey = ['profile', 'current', 'me'];
  client.setQueryData(profileKey, { _id: 'me', stats: { quoteCount: 1 } });
  client.setQueryData(['feed', 'global'], { pages: [{ quotes: [quote], pagination: { hasMore: false } }], pageParams: [undefined] });
  let removed = '', cleared = false;
  const source = loadSource('src/features/feed/hooks/useDeleteQuote.ts', {
    '@tanstack/react-query': { useQueryClient: () => client, useMutation: (options: unknown) => options },
    './useInfiniteFeed': { clearFeedSnapshot: () => { cleared = true; } },
    '../../../core/api/v1/quote.api': { quoteApiV1: { remove: async () => {} } },
    '../../../shared/stores/global-error-toast.store': { showGlobalErrorToast: () => {}, showGlobalNotice: () => {} },
    '../../profile/public': profileCache, '../utils/quoteCache': cache,
  });
  const mutation = source.useDeleteQuote((id: string) => { removed = id; });
  const context = await mutation.onMutate(quote);
  assert.equal(removed, 'a');
  assert.equal(client.getQueryData<{ pages: FeedPage[] }>(['feed', 'global'])!.pages[0].quotes.length, 0);
  assert.equal(client.getQueryData<{ stats: { quoteCount: number } }>(profileKey)!.stats.quoteCount, 0);
  profileCache.adjustOwnQuoteCount(client, 1);
  mutation.onError(new Error('Offline'), quote, context);
  mutation.onSettled(undefined, new Error('Offline'), quote, context);
  assert.equal(client.getQueryData<{ pages: FeedPage[] }>(['feed', 'global'])!.pages[0].quotes[0]._id, 'a');
  assert.equal(client.getQueryData<{ stats: { quoteCount: number } }>(profileKey)!.stats.quoteCount, 2);
  assert.equal(cleared, false);
  client.clear();
});
