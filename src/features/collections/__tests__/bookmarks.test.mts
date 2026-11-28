import assert from 'node:assert/strict';
import test from 'node:test';

import type { QuoteItem } from '../../feed/types/feed.types.ts';

/** Inline mirror of withToggledSave's pure state transition to avoid RN transitive imports in Node. */
function withToggledSave(quote: QuoteItem, nextSaved: boolean): QuoteItem {
  const wasSaved = quote.isSaved === true;
  if (wasSaved === nextSaved) return quote;
  return {
    ...quote,
    isSaved: nextSaved,
    savesCount: Math.max(0, quote.savesCount + (nextSaved ? 1 : -1)),
  };
}

function makeQuote(overrides: Partial<QuoteItem> = {}): QuoteItem {
  return {
    _id: 'q1',
    text: 'Simplicity is prerequisite for reliability.',
    author: 'Edsger Dijkstra',
    creator: { _id: 'u1', username: 'dijkstra' },
    category: 'Science',
    tags: ['#cs'],
    reactions: { insightful: 1, empowering: 0, resonant: 0, artistic: 0, clap: 0 },
    userReaction: null,
    savesCount: 3,
    repostsCount: 0,
    isSaved: false,
    createdAt: '2026-10-01T00:00:00.000Z',
    ...overrides,
  };
}

test('withToggledSave increments and decrements savesCount idempotently', () => {
  const initial = makeQuote({ isSaved: false, savesCount: 3 });
  const saved = withToggledSave(initial, true);
  assert.equal(saved.isSaved, true);
  assert.equal(saved.savesCount, 4);

  // Idempotent on duplicate 409/reconcile
  assert.equal(withToggledSave(saved, true), saved);

  const unsaved = withToggledSave(saved, false);
  assert.equal(unsaved.isSaved, false);
  assert.equal(unsaved.savesCount, 3);

  // Never drops below 0
  const zeroQuote = makeQuote({ isSaved: true, savesCount: 0 });
  assert.equal(withToggledSave(zeroQuote, false).savesCount, 0);
});
