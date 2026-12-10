import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

// Node's test runner needs the extension that Metro resolves for the app.
registerHooks({
  resolve(specifier, context, next) {
    return next(specifier.endsWith('/response.contract') ? specifier + '.ts' : specifier, context);
  },
});
const { parseComment, parseComments, commentIntent } = await import('../v1/comments.contract.ts');
const { searchEnvelope, parseSearchPerson, parseSearchTag } = await import('../v1/search.contract.ts');
const original = {
  _id: 'c1',
  quote: 'q1',
  author: { _id: 'u1', username: 'writer', email: 'private@example.com' },
  text: 'Words\nwith a line break',
  parentComment: null,
  repliesCount: 0,
  createdAt: '2026-12-07T12:00:00Z',
  isDeleted: false,
};

test('comments preserve Unicode/line breaks and expose only public identity fields', () => {
  const comment = parseComment({ ...original, text: 'తెలుగు\nA second line' });
  assert.equal(comment.text, 'తెలుగు\nA second line');
  assert.equal('email' in comment.author, false);
});
test('deleted comments render tombstones regardless of retained text', () => {
  assert.equal(parseComment({ ...original, isDeleted: true }).text, null);
});
test('malformed comments and pagination fail instead of rendering empty success', () => {
  assert.throws(() => parseComment({ ...original, author: null }));
  assert.throws(() => parseComment({ ...original, repliesCount: -1 }));
  assert.throws(() =>
    parseComments({
      comments: [],
      pagination: { hasMore: true, cursor: null },
    }),
  );
  assert.throws(() => parseComments({}));
  assert.deepEqual(
    parseComments({
      comments: [original],
      pagination: { hasMore: false, cursor: null },
    }).pagination,
    { hasMore: false, cursor: null },
  );
});
test('a retried comment intent retains its key, while changed text gets a new key', () => {
  const attempt = commentIntent(null, 'Hello');
  assert.equal(commentIntent(attempt, 'Hello'), attempt);
  assert.notEqual(commentIntent(attempt, 'Changed').key, attempt.key);
  assert.match(attempt.key, /^[!-~]{1,128}$/);
});
test('search rejects mismatched types and invalid pagination', () => {
  assert.throws(() =>
    searchEnvelope(
      {
        type: 'users',
        items: [],
        pagination: { cursor: null, hasMore: false },
      },
      'quotes',
    ),
  );
  assert.throws(() =>
    searchEnvelope({ type: 'quotes', items: [], pagination: { cursor: '', hasMore: true } }, 'quotes'),
  );
});
test('people results omit private fields and hashtag counts must be valid', () => {
  assert.deepEqual(
    parseSearchPerson({
      _id: 'u',
      username: 'writer',
      password: 'secret',
      email: 'private',
    }),
    { _id: 'u', username: 'writer' },
  );
  assert.throws(() => parseSearchPerson({ email: 'private' }));
  assert.throws(() => parseSearchTag({ tag: 'wisdom', usageCount: NaN }));
  assert.deepEqual(parseSearchTag({ tag: 'wisdom', usageCount: 2 }), {
    tag: 'wisdom',
    usageCount: 2,
  });
});
