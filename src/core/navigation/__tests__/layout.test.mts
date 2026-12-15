import assert from 'node:assert/strict';
import test from 'node:test';
import { shellLayout } from '../layout.ts';

test('shell uses the specified mobile, tablet and desktop breakpoints', () => {
  for (const width of [320, 390, 767]) assert.equal(shellLayout(width).wide, false);
  assert.deepEqual(shellLayout(768), { wide: true, navWidth: 72, aside: false, labels: false });
  assert.equal(shellLayout(1023).labels, false);
  assert.deepEqual(shellLayout(1024), { wide: true, navWidth: 240, aside: false, labels: true });
  assert.equal(shellLayout(1279).aside, false);
  for (const width of [1280, 1440]) assert.deepEqual(shellLayout(width), { wide: true, navWidth: 256, aside: true, labels: true });
  assert.equal(256 + 32 + 640 + 32 + 320, 1280);
});
