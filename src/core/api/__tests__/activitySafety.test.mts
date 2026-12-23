import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({
  resolve(specifier, context, next) {
    return next(specifier.endsWith('/response.contract') ? specifier + '.ts' : specifier, context);
  },
});
const { parseActivity, parseActivityPage, activityDestination } = await import('../v1/activity.contract.ts');
const { parseSafetyPage } = await import('../v1/safetySettings.contract.ts');
const base = {
  _id: 'n1',
  type: 'COMMENT_QUOTE',
  message: 'Someone commented',
  sender: { _id: 'u1', username: 'writer', password: 'private' },
  createdAt: '2026-12-11T10:00:00Z',
  isRead: false,
  referenceId: 'c1',
  referenceType: 'Comment',
  metadata: { quoteId: 'q1' },
};
test('Activity comment links resolve to their quote and strip private sender fields', () => {
  const item = parseActivity(base);
  assert.equal(activityDestination(item), '/quote/q1');
  assert.equal('password' in item.sender!, false);
  assert.equal(activityDestination(parseActivity({ ...base, referenceType: 'User' })), '/u/writer');
  assert.equal(
    activityDestination(parseActivity({ ...base, referenceType: 'Quote', referenceId: 'q2' })),
    '/quote/q2',
  );
});
test('missing senders and system notices remain readable without an invalid link', () => {
  const item = parseActivity({ ...base, sender: null, referenceType: 'System', metadata: {} });
  assert.equal(item.sender, null);
  assert.equal(activityDestination(item), null);
});

test('old requote notifications use current wording without rewriting other messages', () => {
  assert.equal(parseActivity({ ...base, type: 'REQUOTE_QUOTE', message: 'Someone echoed your quote' }).message, 'Someone requoted your quote');
  assert.equal(parseActivity({ ...base, type: 'REQUOTE_QUOTE', message: 'Echo echoed your quote' }).message, 'Echo requoted your quote');
  assert.equal(parseActivity({ ...base, message: 'Echo is my username' }).message, 'Echo is my username');
});
test('malformed Activity and page state are errors, not empty inboxes', () => {
  assert.throws(() => parseActivity({ ...base, isRead: 'false' }));
  assert.throws(() => parseActivity({ ...base, createdAt: 'yesterday' }));
  assert.throws(() => parseActivityPage({ notifications: [], pagination: { hasMore: true, cursor: null } }));
  assert.throws(() => parseActivityPage({}));
});
test('safety pages preserve owned preference IDs and public unblock targets', () => {
  const pagination = { hasMore: false, cursor: null };
  const blocks = parseSafetyPage({ blocks: [{ _id: 'b1', user: base.sender }], pagination }, 'blocks');
  assert.deepEqual(blocks.items, [{ id: 'b1', targetId: 'u1', label: '@writer' }]);
  const prefs = parseSafetyPage(
    { preferences: [{ _id: 'p1', type: 'TAG', targetId: '#peace' }], pagination },
    'preferences',
  );
  assert.equal(prefs.items[0].label, '#peace');
  assert.equal(prefs.items[0].id, 'p1');
  assert.throws(() =>
    parseSafetyPage(
      { preferences: [{ _id: 'p2', type: 'unknown', targetId: 'x' }], pagination },
      'preferences',
    ),
  );
});
