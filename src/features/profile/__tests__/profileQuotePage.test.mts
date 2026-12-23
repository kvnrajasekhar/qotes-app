import assert from 'node:assert/strict';
import test from 'node:test';
import { profileQuotePage } from '../lib/profileQuotePage.ts';
import type { FeedPage, QuoteItem } from '../../feed/public';

function quote(id: string, isRequote = false): QuoteItem {
  return { _id: id, text: 'A quote\nwith a second line', author: 'Writer', creator: { _id: 'user', username: 'writer' },
    category: '', tags: [], reactions: { insightful: 0, empowering: 0, resonant: 0, artistic: 0, clap: 0 },
    savesCount: 0, repostsCount: 0, createdAt: '2026-12-01T00:00:00Z', isRequote };
}
test('Posts excludes requotes, including requotes with commentary', async () => {
  const page: FeedPage = { quotes: [quote('post'), quote('requote', true)], pagination: { hasMore: false, cursor: null } };
  assert.deepEqual((await profileQuotePage(async () => page, false)).quotes.map(q => q._id), ['post']);
  assert.deepEqual((await profileQuotePage(async () => page, true)).quotes.map(q => q._id), ['requote']);
});
test('skips nonmatching pages without losing the next cursor', async () => {
  const calls: (string | undefined)[] = [];
  const page = await profileQuotePage(async (cursor) => {
    calls.push(cursor);
    return cursor ? { quotes: [quote('requote', true)], pagination: { hasMore: true, cursor: 'next' } }
      : { quotes: [quote('post')], pagination: { hasMore: true, cursor: 'cursor' } };
  }, true);
  assert.deepEqual(calls, [undefined, 'cursor']);
  assert.equal(page.pagination.cursor, 'next');
  assert.equal(page.quotes[0]._id, 'requote');
});
test('stops on exhausted pages and rejects cursor loops and network failures', async () => {
  assert.equal((await profileQuotePage(async () => ({ quotes: [], pagination: { hasMore: false, cursor: null } }), true)).quotes.length, 0);
  await assert.rejects(profileQuotePage(async () => ({ quotes: [], pagination: { hasMore: true, cursor: 'loop' } }), true), /Could not load/);
  await assert.rejects(profileQuotePage(async () => { throw new Error('Network failure'); }, false), /Network failure/);
});
