import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosError, AxiosHeaders, type AxiosRequestConfig } from 'axios';

import { ApiRequestError, createHttpClient, type TokenStorage } from '../httpClient.ts';

function createMemoryStorage(initial?: { accessToken?: string | null; refreshToken?: string | null }): TokenStorage & {
  clearedCount: number;
  savedHistory: Array<{ accessToken: string; refreshToken?: string }>;
} {
  let accessToken = initial?.accessToken ?? null;
  let refreshToken = initial?.refreshToken ?? null;
  const savedHistory: Array<{ accessToken: string; refreshToken?: string }> = [];

  return {
    clearedCount: 0,
    savedHistory,
    async getTokens() {
      return { accessToken, refreshToken };
    },
    async setTokens(nextAccess, nextRefresh) {
      accessToken = nextAccess;
      refreshToken = nextRefresh ?? null;
      savedHistory.push({ accessToken: nextAccess, refreshToken: nextRefresh });
    },
    async clear() {
      this.clearedCount += 1;
      accessToken = null;
      refreshToken = null;
    },
  };
}

function makeAxios401(config: AxiosRequestConfig, message = 'Unauthorized'): AxiosError {
  return new AxiosError(
    message,
    'ERR_BAD_REQUEST',
    config as never,
    null,
    {
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: config as never,
      data: { success: false, statusCode: 401, message },
    },
  );
}

test('rate-limit errors retain envelope and header retry deadlines for the UI', async () => {
  for (const useHeader of [false, true]) {
    const error = makeAxios401({});
    error.response!.status = 429;
    error.response!.data = { message: 'Slow down', ...(useHeader ? {} : { meta: { retryAfter: 12 } }) };
    if (useHeader) error.response!.headers['retry-after'] = '12';
    const http = createHttpClient({ axiosInstance: { request: async () => { throw error; } }, tokenStorage: createMemoryStorage(), isWeb: true, requestTimeoutMs: 10000 });
    const start = Date.now();
    await assert.rejects(http.apiRequest('/feed', { authenticated: false }), (failure: unknown) => {
      assert.ok(failure instanceof ApiRequestError);
      assert.equal(failure.status, 429);
      assert.ok(failure.retryAt! >= start + 12000 && failure.retryAt! <= Date.now() + 12000);
      return true;
    });
  }
});

test('field validation metadata survives HTTP conversion and malformed entries are discarded', async () => {
  const error = makeAxios401({});
  error.response!.status = 422;
  error.response!.data = { message: 'Check the form', errors: [
    { field: 'email', message: 'Enter a valid email.' }, { field: 'other', message: 'Form-level issue.' },
    null, { field: 'password', message: 123 }, { field: 123, message: 'Invalid field' },
  ] };
  const http = createHttpClient({ axiosInstance: { request: async () => { throw error; } }, tokenStorage: createMemoryStorage(), isWeb: true, requestTimeoutMs: 10000 });
  await assert.rejects(http.apiRequest('/auth/signup', { authenticated: false }), (failure: unknown) => {
    assert.ok(failure instanceof ApiRequestError);
    assert.deepEqual(failure.fieldErrors, [{ field: 'email', message: 'Enter a valid email.' }, { field: 'other', message: 'Form-level issue.' }]);
    return true;
  });
});

test('automatic and manual reads honor cooldowns without carrying them across credentials', async () => {
  const storage = createMemoryStorage({ accessToken: 'first-session' });
  const failure = makeAxios401({});
  failure.response!.status = 429;
  failure.response!.data = { meta: { retryAfter: 30 }, message: 'Wait' };
  let sent = 0;
  const http = createHttpClient({
    axiosInstance: { request: async () => { sent++; if (sent === 1) throw failure; return { status: 200, data: { data: 'fresh' } } as any; } },
    tokenStorage: storage, isWeb: false, requestTimeoutMs: 10000,
  });
  await assert.rejects(http.apiClient.get('/feed'), { status: 429 });
  await assert.rejects(http.apiClient.get('/feed'), { status: 429 });
  assert.equal(sent, 1);
  await storage.setTokens('second-session');
  assert.equal(await http.apiClient.get('/feed'), 'fresh');
  assert.equal(sent, 2);
});

test('concurrent 401s trigger a single POST /auth/refresh and retry each request once', async () => {
  const storage = createMemoryStorage({ accessToken: 'expired-access', refreshToken: 'native-refresh-1' });
  let refreshCalls = 0;
  const seenAuthHeaders: Record<string, string[]> = {};
  let refreshRequestConfig: AxiosRequestConfig | null = null;
  let sessionExpiredCalls = 0;

  const client = createHttpClient({
    isWeb: false,
    requestTimeoutMs: 5000,
    tokenStorage: storage,
    axiosInstance: {
      async request(config: AxiosRequestConfig) {
        const url = config.url ?? '';
        if (url === '/auth/refresh') {
          refreshCalls += 1;
          refreshRequestConfig = config;
          // Delay slightly so concurrent callers queue on the single-flight promise
          await new Promise((r) => setTimeout(r, 15));
          return {
            status: 200,
            data: {
              success: true,
              data: { accessToken: 'fresh-access', refreshToken: 'native-refresh-2' },
            },
          } as never;
        }

        const authHeader = (config.headers as Record<string, string>)?.Authorization ?? '';
        seenAuthHeaders[url] = [...(seenAuthHeaders[url] ?? []), authHeader];

        if (authHeader === 'Bearer expired-access') {
          throw makeAxios401(config);
        }
        return {
          status: 200,
          data: { success: true, data: { path: url } },
        } as never;
      },
    },
  });

  const refreshedTokens: string[] = [];
  client.registerAuthSessionCallbacks({
    onTokensRefreshed: (t) => refreshedTokens.push(t.accessToken),
    onSessionExpired: () => {
      sessionExpiredCalls += 1;
    },
  });

  const results = await Promise.all([
    client.apiClient.get<{ path: string }>('/feed/following'),
    client.apiClient.get<{ path: string }>('/user/profile/me'),
    client.apiClient.get<{ path: string }>('/collections'),
  ]);

  assert.deepEqual(results, [
    { path: '/feed/following' },
    { path: '/user/profile/me' },
    { path: '/collections' },
  ]);
  assert.equal(refreshCalls, 1);
  assert.equal(sessionExpiredCalls, 0);
  assert.deepEqual(refreshedTokens, ['fresh-access']);
  assert.deepEqual(await storage.getTokens(), {
    accessToken: 'fresh-access',
    refreshToken: 'native-refresh-2',
  });
  assert.equal(
    (refreshRequestConfig as AxiosRequestConfig | null)?.headers &&
      ((refreshRequestConfig as AxiosRequestConfig).headers as Record<string, string>)['x-refresh-token'],
    'native-refresh-1',
  );
  assert.deepEqual((refreshRequestConfig as AxiosRequestConfig | null)?.data, {
    refreshToken: 'native-refresh-1',
  });
  assert.deepEqual(seenAuthHeaders['/feed/following'], ['Bearer expired-access', 'Bearer fresh-access']);
  assert.deepEqual(seenAuthHeaders['/user/profile/me'], ['Bearer expired-access', 'Bearer fresh-access']);
  assert.deepEqual(seenAuthHeaders['/collections'], ['Bearer expired-access', 'Bearer fresh-access']);
});

test('second 401 after refresh retries only once and triggers terminal session expiry', async () => {
  const storage = createMemoryStorage({ accessToken: 'expired-access', refreshToken: 'refresh-1' });
  let protectedCalls = 0;
  let refreshCalls = 0;
  let sessionExpiredCalls = 0;

  const client = createHttpClient({
    isWeb: false,
    requestTimeoutMs: 5000,
    tokenStorage: storage,
    axiosInstance: {
      async request(config: AxiosRequestConfig) {
        if (config.url === '/auth/refresh') {
          refreshCalls += 1;
          return {
            status: 200,
            data: { success: true, data: { accessToken: 'still-rejected-access' } },
          } as never;
        }
        protectedCalls += 1;
        throw makeAxios401(config, 'Token still rejected');
      },
    },
  });

  client.registerAuthSessionCallbacks({
    onSessionExpired: () => {
      sessionExpiredCalls += 1;
    },
  });

  await assert.rejects(
    () => client.apiClient.get('/user/profile/me'),
    (err: unknown) => err instanceof ApiRequestError && err.status === 401,
  );

  assert.equal(refreshCalls, 1);
  assert.equal(protectedCalls, 2);
  assert.equal(sessionExpiredCalls, 1);
  assert.equal(storage.clearedCount, 1);
  assert.deepEqual(await storage.getTokens(), { accessToken: null, refreshToken: null });
});

test('terminal refresh 401 clears tokens and invokes session-expired handler', async () => {
  const storage = createMemoryStorage({ accessToken: 'expired-access', refreshToken: 'invalid-refresh' });
  let refreshCalls = 0;
  let sessionExpiredCalls = 0;

  const client = createHttpClient({
    isWeb: true,
    requestTimeoutMs: 5000,
    tokenStorage: storage,
    axiosInstance: {
      async request(config: AxiosRequestConfig) {
        if (config.url === '/auth/refresh') {
          refreshCalls += 1;
          assert.equal(config.withCredentials, true);
          throw makeAxios401(config, 'Invalid refresh token');
        }
        throw makeAxios401(config);
      },
    },
  });

  client.registerAuthSessionCallbacks({
    onSessionExpired: () => {
      sessionExpiredCalls += 1;
    },
  });

  await assert.rejects(
    () => client.apiClient.post('/quote', { text: 'hello world' }),
    (err: unknown) => err instanceof ApiRequestError && err.status === 401,
  );

  assert.equal(refreshCalls, 1);
  assert.equal(sessionExpiredCalls, 1);
  assert.equal(storage.clearedCount, 1);
});

test('expiry checkpoints run before credentials clear; cleanup still runs if recovery throws', async () => {
  for (const failure of [false, true]) {
    const storage = createMemoryStorage({ accessToken: 'expired-access', refreshToken: 'invalid-refresh' });
    let checkpointed = false;
    const client = createHttpClient({ isWeb: true, requestTimeoutMs: 5000, tokenStorage: storage,
      axiosInstance: { async request(config: AxiosRequestConfig) { throw makeAxios401(config); } } });
    client.registerAuthSessionCallbacks({ onBeforeSessionExpired: () => {
      assert.equal(storage.clearedCount, 0);
      checkpointed = true;
      if (failure) throw new Error('Recovery failed');
    }, onSessionExpired: async () => { assert.equal((await storage.getTokens()).accessToken, null); } });
    await assert.rejects(client.apiClient.get('/user/profile/me'));
    assert.equal(checkpointed, true);
    assert.equal((await storage.getTokens()).accessToken, null);
  }
});

test('unauthenticated endpoints (authenticated: false) do not trigger refresh on 401', async () => {
  const storage = createMemoryStorage({ accessToken: null, refreshToken: 'refresh-1' });
  let refreshCalls = 0;
  let sessionExpiredCalls = 0;

  const client = createHttpClient({
    isWeb: false,
    requestTimeoutMs: 5000,
    tokenStorage: storage,
    axiosInstance: {
      async request(config: AxiosRequestConfig) {
        if (config.url === '/auth/refresh') {
          refreshCalls += 1;
        }
        throw makeAxios401(config, 'Invalid credentials');
      },
    },
  });

  client.registerAuthSessionCallbacks({
    onSessionExpired: () => {
      sessionExpiredCalls += 1;
    },
  });

  await assert.rejects(
    () => client.apiClient.post('/auth/login', { identifier: 'u', password: 'p' }, undefined, false),
    (err: unknown) => err instanceof ApiRequestError && err.status === 401 && err.message === 'Invalid credentials',
  );

  assert.equal(refreshCalls, 0);
  assert.equal(sessionExpiredCalls, 0);
  assert.equal(storage.clearedCount, 0);
});

test('missing accessToken on authenticated endpoint refreshes once before sending request', async () => {
  const storage = createMemoryStorage({ accessToken: null, refreshToken: 'native-refresh' });
  let refreshCalls = 0;
  let sentAuth = '';

  const client = createHttpClient({
    isWeb: false,
    requestTimeoutMs: 5000,
    tokenStorage: storage,
    axiosInstance: {
      async request(config: AxiosRequestConfig) {
        if (config.url === '/auth/refresh') {
          refreshCalls += 1;
          return {
            status: 200,
            data: { success: true, data: { accessToken: 'bootstrapped-access' } },
          } as never;
        }
        sentAuth = ((config.headers as AxiosHeaders | Record<string, string>)?.Authorization as string) ?? '';
        return { status: 200, data: { success: true, data: { ok: true } } } as never;
      },
    },
  });

  const res = await client.apiClient.get<{ ok: boolean }>('/collections');
  assert.deepEqual(res, { ok: true });
  assert.equal(refreshCalls, 1);
  assert.equal(sentAuth, 'Bearer bootstrapped-access');
  assert.deepEqual(await storage.getTokens(), {
    accessToken: 'bootstrapped-access',
    refreshToken: 'native-refresh',
  });
});

test("comment idempotency key and payload survive a token refresh retry", async () => {
  const storage = createMemoryStorage({
    accessToken: "old-access",
    refreshToken: "refresh",
  });
  const sent: { key: unknown; body: unknown }[] = [];
  const client = createHttpClient({
    isWeb: false,
    requestTimeoutMs: 5000,
    tokenStorage: storage,
    axiosInstance: {
      async request(config: AxiosRequestConfig) {
        if (config.url === "/auth/refresh")
          return {
            status: 200,
            data: { data: { accessToken: "new-access" } },
          } as never;
        const headers = AxiosHeaders.from(config.headers);
        sent.push({ key: headers.get("Idempotency-Key"), body: config.data });
        if (sent.length === 1) throw makeAxios401(config);
        return { status: 201, data: { data: { _id: "comment" } } } as never;
      },
    },
  });
  await client.apiRequest("/quotes/q/comments", {
    method: "POST",
    body: { text: "Hello" },
    idempotencyKey: "same-intent",
  });
  assert.deepEqual(sent, [
    { key: "same-intent", body: { text: "Hello" } },
    { key: "same-intent", body: { text: "Hello" } },
  ]);
});

test('follow desired state survives a token refresh retry', async () => {
  const storage = createMemoryStorage({ accessToken: 'old', refreshToken: 'refresh' });
  const bodies: unknown[] = [];
  const client = createHttpClient({
    isWeb: false,
    requestTimeoutMs: 5000,
    tokenStorage: storage,
    axiosInstance: {
      async request(config: AxiosRequestConfig) {
        if (config.url === '/auth/refresh')
          return { status: 200, data: { data: { accessToken: 'new' } } } as never;
        bodies.push(config.data);
        if (bodies.length === 1) throw makeAxios401(config);
        return { status: 200, data: { data: { followed: true } } } as never;
      },
    },
  });
  await client.apiRequest('/user/follow/peer', { method: 'POST', body: { followed: true } });
  assert.deepEqual(bodies, [{ followed: true }, { followed: true }]);
});


for (const isWeb of [false, true]) {
  test(`${isWeb ? 'web' : 'native'} platform header survives login, refresh and authenticated retry`, async () => {
    const storage = createMemoryStorage({ accessToken: 'expired', refreshToken: 'refresh' });
    const seen: Array<{ path: string; platform: unknown }> = [];
    let protectedCalls = 0;
    const client = createHttpClient({
      isWeb,
      tokenStorage: storage,
      requestTimeoutMs: 5000,
      axiosInstance: {
        async request(config: AxiosRequestConfig) {
          seen.push({
            path: config.url ?? '',
            platform: AxiosHeaders.from(config.headers).get('X-Client-Platform'),
          });
          if (config.url === '/auth/login')
            return {
              status: 200,
              data: { data: { accessToken: 'login', refreshToken: 'refresh' } },
            } as never;
          if (config.url === '/auth/refresh')
            return { status: 200, data: { data: { accessToken: 'new', refreshToken: 'rotated' } } } as never;
          if (config.url === '/protected' && ++protectedCalls === 1) throw makeAxios401(config);
          return { status: 200, data: { data: {} } } as never;
        },
      },
    });
    await client.apiClient.post(
      '/auth/login',
      { identifier: 'fixture', password: 'fixture' },
      undefined,
      false,
    );
    await client.apiClient.get('/protected');
    await client.apiClient.post('/auth/logout', {});
    assert.deepEqual(
      seen,
      ['/auth/login', '/protected', '/auth/refresh', '/protected', '/auth/logout'].map((path) => ({
        path,
        platform: isWeb ? 'web' : 'native',
      })),
    );
    assert.equal(protectedCalls, 2);
  });
}
