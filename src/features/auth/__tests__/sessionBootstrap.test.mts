import assert from 'node:assert/strict';
import test from 'node:test';

import { isJwtExpired, restoreSessionOnBoot } from '../lib/sessionBootstrap.ts';

function makeJwt(expSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: 'user-1', exp: expSeconds })).toString('base64url');
  return `${header}.${payload}.sig`;
}

test('restoreSessionOnBoot returns valid non-expired accessToken without refreshing', async () => {
  const validToken = makeJwt(2000);
  let refreshCalls = 0;

  const restored = await restoreSessionOnBoot({
    getTokens: async () => ({ accessToken: validToken, refreshToken: 'r1' }),
    refreshTokens: async () => {
      refreshCalls += 1;
      return { accessToken: 'new-token' };
    },
    clearTokens: async () => undefined,
    isWeb: false,
    nowSeconds: () => 1000,
  });

  assert.equal(restored, validToken);
  assert.equal(refreshCalls, 0);
});

test('restoreSessionOnBoot refreshes on native when accessToken is missing but refreshToken exists', async () => {
  let refreshCalls = 0;

  const restored = await restoreSessionOnBoot({
    getTokens: async () => ({ accessToken: null, refreshToken: 'r1' }),
    refreshTokens: async () => {
      refreshCalls += 1;
      return { accessToken: 'fresh-access', refreshToken: 'r2' };
    },
    clearTokens: async () => undefined,
    isWeb: false,
  });

  assert.equal(restored, 'fresh-access');
  assert.equal(refreshCalls, 1);
});

test('restoreSessionOnBoot refreshes when stored JWT is expired', async () => {
  const expiredToken = makeJwt(900);
  assert.equal(isJwtExpired(expiredToken, 1000), true);

  let refreshCalls = 0;
  const restored = await restoreSessionOnBoot({
    getTokens: async () => ({ accessToken: expiredToken, refreshToken: 'r1' }),
    refreshTokens: async () => {
      refreshCalls += 1;
      return { accessToken: 'fresh-access' };
    },
    clearTokens: async () => undefined,
    isWeb: false,
    nowSeconds: () => 1000,
  });

  assert.equal(restored, 'fresh-access');
  assert.equal(refreshCalls, 1);
});

test('restoreSessionOnBoot clears tokens and returns null when boot refresh returns 401', async () => {
  let cleared = 0;

  const restored = await restoreSessionOnBoot({
    getTokens: async () => ({ accessToken: null, refreshToken: 'bad-refresh' }),
    refreshTokens: async () => {
      throw Object.assign(new Error('Unauthorized'), { status: 401 });
    },
    clearTokens: async () => {
      cleared += 1;
    },
    isWeb: false,
  });

  assert.equal(restored, null);
  assert.equal(cleared, 1);
});

test('restoreSessionOnBoot attempts cookie refresh on web when accessToken is absent', async () => {
  let refreshCalls = 0;

  const restored = await restoreSessionOnBoot({
    getTokens: async () => ({ accessToken: null, refreshToken: null }),
    refreshTokens: async () => {
      refreshCalls += 1;
      return { accessToken: 'cookie-restored-access' };
    },
    clearTokens: async () => undefined,
    isWeb: true,
  });

  assert.equal(restored, 'cookie-restored-access');
  assert.equal(refreshCalls, 1);
});
