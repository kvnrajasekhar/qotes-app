import assert from 'node:assert/strict';
import test from 'node:test';
import { subscribeReducedMotion, type ReducedMotionSource } from '../reducedMotionSubscription.ts';

function setup() {
  let resolve!: (value: boolean) => void;
  let reject!: (reason: Error) => void;
  let listener!: (value: boolean) => void;
  let removed = false;
  const values: boolean[] = [];
  const initial = new Promise<boolean>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  const source: ReducedMotionSource = {
    isReduceMotionEnabled: () => initial,
    addEventListener: (_event, callback) => {
      listener = callback;
      return {
        remove: () => {
          removed = true;
        },
      };
    },
  };
  const dispose = subscribeReducedMotion(source, (value) => values.push(value));
  return {
    values,
    resolve,
    reject,
    event: (value: boolean) => listener(value),
    dispose,
    removed: () => removed,
  };
}

test('uses the initial setting and follows runtime preference changes', async () => {
  const state = setup();
  state.resolve(false);
  await Promise.resolve();
  state.event(true);
  state.event(false);
  assert.deepEqual(state.values, [false, true, false]);
  state.dispose();
  assert.equal(state.removed(), true);
});

test('a newer setting event wins over a stale initial response', async () => {
  const state = setup();
  state.event(true);
  state.resolve(false);
  await Promise.resolve();
  assert.deepEqual(state.values, [true]);
  state.dispose();
});

test('unmount cancels callbacks from both the pending read and subscription', async () => {
  const state = setup();
  state.dispose();
  state.resolve(false);
  state.event(false);
  await Promise.resolve();
  assert.deepEqual(state.values, []);
  assert.equal(state.removed(), true);
});

test('a failed preference read keeps motion disabled', async () => {
  const state = setup();
  state.reject(new Error('unavailable'));
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(state.values, [true]);
  state.dispose();
});
