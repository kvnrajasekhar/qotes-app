import assert from 'node:assert/strict';
import test from 'node:test';

import type { FeedPage, QuoteItem } from '../types/feed.types.ts';

function filterBlockedUserFromPages(pages: FeedPage[], blockedUserId: string): FeedPage[] {
  return pages.map((page) => ({
    ...page,
    quotes: page.quotes.filter(
      (q) => q.creator._id !== blockedUserId && q.parent?.creator._id !== blockedUserId,
    ),
  }));
}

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
