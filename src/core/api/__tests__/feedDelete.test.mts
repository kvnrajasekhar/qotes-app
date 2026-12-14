import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from '../../../shared/__tests__/loadSource.mts';
import { REACTION_TYPES, normalizeReactionType } from '../../../shared/constants/reactions.ts';

class ApiRequestError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
const quote = { _id: 'quote-a', text: 'Line one\n智慧 🌱\nLine three', author: 'Author', creator: { _id: 'me', username: 'writer' } };
function feed() {
  return loadSource('src/core/api/v1/feed.api.ts', {
    '../client': { ApiRequestError }, '../../../shared/constants/reactions': { normalizeReactionType },
    '../../../features/feed/types/feed.types': { REACTION_TYPES },
  });
}

test('feed parser preserves full Unicode text and fails malformed lists and cursors visibly', () => {
  const { mapPage } = feed();
  const page = mapPage({ quotes: [quote], pagination: { hasMore: true, nextCursor: 'opaque-cursor' } });
  assert.equal(page.quotes[0].text, quote.text);
  assert.equal(page.pagination.cursor, 'opaque-cursor');
  for (const payload of [{}, { quotes: [], pagination: {} }, { quotes: [null], pagination: { hasMore: false } },
    { quotes: [], pagination: { hasMore: true, cursor: '' } }, { quotes: [], pagination: { hasMore: false, cursor: 123 } }])
    assert.throws(() => mapPage(payload), /Invalid|Missing/);
  assert.equal(mapPage({ quotes: [], pagination: { hasMore: false } }).quotes.length, 0);
});

test('delete uses the documented endpoint; 404 succeeds, 403 and network errors propagate', async () => {
  const calls: Array<[string, unknown]> = [];
  let failure: Error | null = null;
  const api = loadSource('src/core/api/v1/quote.api.ts', {
    './feed.api': feed(), '../client': { ApiRequestError, apiRequest: async (path: string, options: unknown) => {
      calls.push([path, options]); if (failure) throw failure;
      return { _id: decodeURIComponent(path.split('/').pop()!) };
    } },
  }).quoteApiV1;
  await api.remove('quote/a');
  assert.equal(calls[0][0], '/quote/quote%2Fa');
  assert.equal((calls[0][1] as { method: string }).method, 'DELETE');
  failure = new ApiRequestError(404, 'Gone'); await api.remove('a');
  failure = new ApiRequestError(403, 'Not your quote'); await assert.rejects(api.remove('a'), /Not your quote/);
  failure = new Error('Offline'); await assert.rejects(api.remove('a'), /Offline/);
});
