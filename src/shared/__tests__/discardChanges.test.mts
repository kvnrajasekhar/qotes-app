import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { loadSource } from './loadSource.mts';

function harness(recovering = false) {
  const state: any[] = [];
  let cursor = 0;
  let blocked: ((value: { repeat: () => void }) => void) | undefined;
  let discarded = 0, disabled = 0;
  const source = loadSource('src/shared/hooks/useDiscardChanges.tsx', {
    react: { ...React, useState: (initial: unknown) => {
      const index = cursor++; if (!(index in state)) state[index] = initial;
      return [state[index], (next: unknown) => { state[index] = typeof next === 'function' ? next(state[index]) : next; }];
    }, useRef: (value: unknown) => { const i = cursor++; return state[i] ??= { current: value }; } },
    'expo-router': { usePreventRemove: (_enabled: boolean, callback: typeof blocked) => { blocked = callback; return () => disabled++; } },
    '../components/ConfirmDialog': { ConfirmDialog: () => null },
    '../lib/sessionRecovery': { isSessionRecovering: () => recovering },
  });
  return { render(dirty = true, busy = false, save?: () => boolean) { cursor = 0; return source.useDiscardChanges(dirty, busy, () => discarded++, save); },
    back(repeat: () => void) { blocked?.({ repeat }); }, get discarded() { return discarded; }, get disabled() { return disabled; } };
}

test('dirty Cancel and native/browser back use confirmation, preserve edits on cancel, and resume only on discard', () => {
  const h = harness(); let left = 0;
  h.render().cancel(() => left++);
  assert.equal(left, 0);
  h.render().dialog.props.onCancel();
  assert.equal(h.discarded, 0);
  h.render(); h.back(() => left++);
  h.render().dialog.props.onConfirm();
  assert.equal(left, 1); assert.equal(h.discarded, 1); assert.equal(h.disabled, 1);
});

test('session recovery navigation does not ask the user to discard checkpointed work', () => {
  const h = harness(true); let resumed = 0;
  h.render(); h.back(() => resumed++);
  assert.equal(resumed, 1); assert.equal(h.discarded, 0);
  assert.equal(h.render().dialog.props.visible, false);
});

test('a pending submission cannot be cancelled; successful completion can leave safely', () => {
  const h = harness(); let left = 0;
  h.render(true, true).cancel(() => left++);
  assert.equal(left, 0);
  assert.equal(h.render(true, true).dialog.props.visible, false);
  h.render().finish(() => left++);
  assert.equal(left, 1); assert.equal(h.discarded, 0);
});

test('Save draft leaves only after persistence succeeds and does not discard content', () => {
  const h = harness(); let left = 0;
  h.render(true, false, () => false).cancel(() => left++);
  h.render(true, false, () => false).dialog.props.onAlternative();
  assert.equal(left, 0);
  h.render(true, false, () => true).dialog.props.onAlternative();
  assert.equal(left, 1); assert.equal(h.discarded, 0);
});
