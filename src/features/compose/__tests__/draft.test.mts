import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeDraft, encodeDraft } from '../draft.ts';

test('draft persistence preserves Unicode, whitespace and line breaks and expires after seven days', () => {
  const draft = { text: '  Wisdom\n智慧 🌱\n  ', author: 'Author', category: null, tags: ['words'] };
  const encoded = encodeDraft(draft, 1000)!;
  assert.deepEqual(decodeDraft(encoded, 2000), draft);
  assert.equal(decodeDraft(encoded, 1000 + 7 * 86400000 + 1), null);
  assert.equal(decodeDraft(encoded, 999), null);
  assert.equal(encodeDraft({ text: '', author: '', category: null, tags: [] }), null);
});

test('invalid draft shapes cannot populate the composer', () => {
  assert.equal(decodeDraft(JSON.stringify({ savedAt: 1, text: 42 }), 2), null);
  assert.equal(decodeDraft(JSON.stringify({ savedAt: 1, text: 'hello', author: '', category: null, tags: [42] }), 2), null);
  assert.throws(() => decodeDraft('{broken'), SyntaxError);
});

test('unfinished tags survive draft recovery and older draft shapes remain compatible', () => {
  const old = { text: 'Keep this quote', author: '', category: null, tags: [] };
  assert.deepEqual(decodeDraft(encodeDraft(old, 1000)!, 1000), old);
  const current = { ...old, tagDraft: 'bad!' };
  assert.deepEqual(decodeDraft(encodeDraft(current, 1000)!, 1000), current);
  assert.equal(decodeDraft(JSON.stringify({ ...old, tagDraft: 123, savedAt: 1000 }), 1000), null);
  assert.ok(encodeDraft({ ...old, text: '', tagDraft: '#' }, 1000));
});
