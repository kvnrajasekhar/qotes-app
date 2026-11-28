import assert from 'node:assert/strict';
import test from 'node:test';

import { REACTION_TYPES, normalizeReactionType } from '../../shared/constants/reactions.ts';

test('REACTION_TYPES preserves canonical order and vocabulary', () => {
  assert.deepEqual(REACTION_TYPES, ['insightful', 'empowering', 'resonant', 'artistic', 'clap']);
});

test('normalizeReactionType maps canonical and legacy keys cleanly', () => {
  assert.equal(normalizeReactionType('insightful'), 'insightful');
  assert.equal(normalizeReactionType('enlightening'), 'insightful');
  assert.equal(normalizeReactionType('EMPOWERING'), 'empowering');
  assert.equal(normalizeReactionType('inspired'), 'empowering');
  assert.equal(normalizeReactionType('resonant'), 'resonant');
  assert.equal(normalizeReactionType('artistic'), 'artistic');
  assert.equal(normalizeReactionType('clap'), 'clap');
  assert.equal(normalizeReactionType('unknown'), null);
  assert.equal(normalizeReactionType(null), null);
});
