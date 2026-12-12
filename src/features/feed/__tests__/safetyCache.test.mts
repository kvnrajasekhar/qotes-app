import assert from 'node:assert/strict';
import test from 'node:test';

import type { FeedPage, QuoteItem } from '../types/feed.types.ts';

import { registerHooks } from 'node:module';
import { QueryClient } from '@tanstack/react-query';
registerHooks({ resolve(specifier, context, next) { return next(specifier.endsWith('/hooks/quoteKeys') ? specifier + '.ts' : specifier, context); } });
const { filterBlockedUserFromPages, removeUserQuotesFromCaches } = await import('../utils/quoteCache.ts');

function quote(id: string, creatorId: string, parent?: QuoteItem): QuoteItem {
  return {
    _id: id,
    text: `Quote ${id}`,
    author: 'Author',
    creator: { _id: creatorId, username: `user_${creatorId}` },
    category: 'Philosophy',
    tags: [],
    reactions: { insightful: 0, empowering: 0, resonant: 0, artistic: 0, clap: 0 },
    userReaction: null,
    savesCount: 0,
    repostsCount: 0,
    isSaved: false,
    createdAt: '2026-10-01T00:00:00.000Z',
    ...(parent ? { isRequote: true, parentQuoteId: parent._id, parent } : {}),
  };
}

test('filterBlockedUserFromPages removes direct quotes and requotes of blocked user', () => {
  const blockedQuote = quote('q-blocked', 'u-bad');
  const requoteOfBlocked = quote('q-echo', 'u-good', blockedQuote);
  const cleanQuote = quote('q-clean', 'u-good');

  const pages: FeedPage[] = [
    {
      quotes: [blockedQuote, requoteOfBlocked, cleanQuote],
      pagination: { cursor: 'c1', hasMore: false },
    },
  ];

  const filtered = filterBlockedUserFromPages(pages, 'u-bad');
  assert.deepEqual(
    filtered[0].quotes.map((q) => q._id),
    ['q-clean'],
  );
});

test('blocking clears detail data and filtered list data while preserving unrelated quotes', () => {
  const client = new QueryClient();
  const blocked = quote('blocked', 'u-bad');
  const allowed = quote('allowed', 'u-good');
  client.setQueryData(['quote', 'blocked'], blocked);
  client.setQueryData(['quote', 'allowed'], allowed);
  client.setQueryData(['feed', 'global'], { pages: [{ quotes: [blocked, allowed], pagination: { hasMore: false, cursor: null } }], pageParams: [undefined] });
  removeUserQuotesFromCaches(client, 'u-bad');
  assert.equal(client.getQueryData(['quote', 'blocked']), undefined);
  assert.deepEqual(client.getQueryData(['quote', 'allowed']), allowed);
  const data = client.getQueryData<{ pages: FeedPage[] }>(['feed', 'global']);
  assert.deepEqual(data?.pages[0].quotes.map(row => row._id), ['allowed']);
  client.clear();
});
