import assert from 'node:assert/strict';
import test from 'node:test';

import { buildLoginRoute, navigateAfterLogin, resolveReturnTo } from '../lib/returnTo.ts';

test('buildLoginRoute encodes valid in-app returnTo paths', () => {
  assert.equal(
    buildLoginRoute('/quote/abc123'),
    '/auth/login?returnTo=%2Fquote%2Fabc123',
  );
  assert.equal(
    buildLoginRoute('/(tabs)/following'),
    '/auth/login?returnTo=%2F(tabs)%2Ffollowing',
  );
  assert.equal(buildLoginRoute('/auth/login'), '/auth/login');
  assert.equal(buildLoginRoute('https://evil.example'), '/auth/login');
  assert.equal(buildLoginRoute(undefined), '/auth/login');
});

test('resolveReturnTo allows safe relative routes and blocks open redirects or auth loops', () => {
  assert.equal(resolveReturnTo('/quote/abc123'), '/quote/abc123');
  assert.equal(resolveReturnTo('/(tabs)/following?filter=recent'), '/(tabs)/following?filter=recent');
  assert.equal(resolveReturnTo(['/settings']), '/settings');
  assert.equal(resolveReturnTo('https://evil.example'), '/(tabs)');
  assert.equal(resolveReturnTo('//evil.example'), '/(tabs)');
  assert.equal(resolveReturnTo('/auth'), '/(tabs)');
  assert.equal(resolveReturnTo('/auth/login?returnTo=/quote/1'), '/(tabs)');
  assert.equal(resolveReturnTo(undefined), '/(tabs)');
});

test('navigateAfterLogin replaces route with returnTo after successful sign-in', () => {
  const replaced: string[] = [];
  const fakeRouter = {
    replace: (href: never) => {
      replaced.push(href as string);
    },
  };

  const target = navigateAfterLogin(fakeRouter, '/quote/507f1f77bcf86cd799439011');
  assert.equal(target, '/quote/507f1f77bcf86cd799439011');
  assert.deepEqual(replaced, ['/quote/507f1f77bcf86cd799439011']);

  navigateAfterLogin(fakeRouter, 'https://evil.example');
  assert.deepEqual(replaced, ['/quote/507f1f77bcf86cd799439011', '/(tabs)']);
});
