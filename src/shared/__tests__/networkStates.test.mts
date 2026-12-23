import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { MutationCache, QueryClient, QueryObserver, onlineManager } from '@tanstack/react-query';
import { ApiRequestError, createHttpClient, retryRead } from '../../core/api/httpClient.ts';
import { loadSource } from './loadSource.mts';

test('connectivity ignores stale reads, unknown results and events after cleanup', async () => {
  let listener: (state: unknown) => void;
  let active: (state: string) => void;
  let resolve: (state: unknown) => void;
  let removed = 0;
  const { observeConnectivity, applyNetworkState } = loadSource('src/core/network/connectivity.ts', {
    '@tanstack/react-query': { onlineManager },
    'expo-network': {
      getNetworkStateAsync: () => new Promise((done) => { resolve = done; }),
      addNetworkStateListener: (fn: typeof listener) => { listener = fn; return { remove: () => removed++ }; },
    },
    'react-native': { AppState: { addEventListener: (_: string, fn: typeof active) => { active = fn; return { remove: () => removed++ }; } } },
  });
  const stop = observeConnectivity();
  try {
    listener!({ isConnected: false });
    resolve!({ isConnected: true });
    await new Promise((done) => setTimeout(done, 0));
    assert.equal(onlineManager.isOnline(), false);
    applyNetworkState({});
    assert.equal(onlineManager.isOnline(), false);
    active!('active');
    resolve!({ isConnected: true, isInternetReachable: true });
    await new Promise((done) => setTimeout(done, 0));
    assert.equal(onlineManager.isOnline(), true);
    active!('active');
    stop();
    resolve!({ isConnected: false });
    listener!({ isConnected: false });
    await new Promise((done) => setTimeout(done, 0));
    assert.equal(onlineManager.isOnline(), true);
    assert.equal(removed, 2);
  } finally { onlineManager.setOnline(true); }
});

function productionClient() {
  return loadSource('src/core/queryClient.ts', {
    '@tanstack/react-query': { MutationCache, QueryClient, onlineManager },
    './api/httpClient': { ApiRequestError, retryRead },
    '../shared/stores/global-error-toast.store': { showGlobalErrorToast: () => {} },
  }).createQueryClient() as QueryClient;
}

test('offline mutations fail before optimistic handlers and never submit on reconnect', async () => {
  const client = productionClient();
  client.mount();
  let optimistic = 0, sent = 0;
  onlineManager.setOnline(false);
  try {
    const mutation = client.getMutationCache().build(client, {
      mutationFn: async () => { sent++; }, onMutate: () => { optimistic++; },
    });
    await assert.rejects(mutation.execute(undefined), /offline/);
    assert.equal(optimistic, 0);
    assert.equal(sent, 0);
    assert.equal(mutation.state.isPaused, false);
    onlineManager.setOnline(true);
    await new Promise((done) => setTimeout(done, 10));
    assert.equal(sent, 0);
  } finally { onlineManager.setOnline(true); client.unmount(); client.clear(); }
});

test('offline reads retain cached data and revalidate after reconnect', async () => {
  const client = productionClient();
  client.mount();
  onlineManager.setOnline(false);
  const key = ['feed', 'offline-regression'];
  const cached = { text: 'Keep these words visible' };
  client.setQueryData(key, cached);
  let sent = 0;
  const observer = new QueryObserver(client, { queryKey: key, staleTime: 0, queryFn: async () => { sent++; return { text: 'Fresh words' }; } });
  const unsubscribe = observer.subscribe(() => {});
  try {
    assert.equal(observer.getCurrentResult().fetchStatus, 'paused');
    assert.equal(observer.getCurrentResult().data, cached);
    assert.equal(sent, 0);
    onlineManager.setOnline(true);
    await new Promise((done) => setTimeout(done, 10));
    assert.equal(sent, 1);
    assert.equal(observer.getCurrentResult().data?.text, 'Fresh words');
  } finally { unsubscribe(); onlineManager.setOnline(true); client.unmount(); client.clear(); }
});

test('direct requests do not rotate credentials or send while known offline', async () => {
  let sent = 0, cleared = 0;
  const http = createHttpClient({
    axiosInstance: { request: async () => { sent++; throw new Error('Should not send'); } },
    tokenStorage: { getTokens: async () => ({ accessToken: null, refreshToken: 'keep' }), setTokens: async () => {}, clear: async () => { cleared++; } },
    isWeb: false, requestTimeoutMs: 10000, isOnline: () => false,
  });
  await assert.rejects(http.apiClient.post('/quote', { text: 'Keep my draft' }), /offline/);
  assert.equal(sent, 0);
  assert.equal(cleared, 0);
  assert.equal(retryRead(0, new ApiRequestError(429, 'Wait')), false);
  assert.equal(retryRead(0, new ApiRequestError(403, 'Denied')), false);
  assert.equal(retryRead(0, new ApiRequestError(503, 'Unavailable')), true);
  assert.equal(retryRead(1, new ApiRequestError(503, 'Unavailable')), false);
});

test('pausing a slow read aborts its signal and preserves the previous cache', async () => {
  const client = productionClient();
  const key = ['feed', 'cancel-regression'];
  client.setQueryData(key, 'Cached quote');
  let signal: AbortSignal | undefined;
  const request = client.fetchQuery({ queryKey: key, staleTime: 0, queryFn: (context) => {
    signal = context.signal;
    return new Promise<string>(() => {});
  } });
  try {
    await client.cancelQueries({ queryKey: key, exact: true });
    assert.equal(await request, 'Cached quote');
    assert.equal(signal?.aborted, true);
    assert.equal(client.getQueryData(key), 'Cached quote');
  } finally { client.clear(); }
});

test('offline boot can still resolve the identity from local credentials', async () => {
  const client = productionClient();
  let options: any;
  const identity = { userId: 'viewer', username: 'reader' };
  const { useCurrentIdentity } = loadSource('src/features/profile/hooks/useCurrentIdentity.ts', {
    '@tanstack/react-query': { useQuery: (value: unknown) => { options = value; return { data: null }; } },
    '../../../core/api/client': { ApiRequestError, retryRead },
    '../../../shared/lib/storage': { authStorage: { getTokens: async () => ({ accessToken: 'local-credential' }) } },
    '../../../shared/lib/session': { SESSION_IDENTITY_KEY: ['identity'], readSessionIdentity: () => identity },
  });
  useCurrentIdentity();
  onlineManager.setOnline(false);
  try {
    const result = await Promise.race([client.fetchQuery(options), new Promise((_, reject) => setTimeout(() => reject(new Error('Local identity was paused')), 100))]);
    assert.equal(result, identity);
  } finally { onlineManager.setOnline(true); client.clear(); }
});

function uiHarness() {
  let online = true, time = 10000, stateIndex = 0, effectIndex = 0;
  const states: any[] = [], effects: { deps: unknown[]; cleanup?: () => void }[] = [];
  const scheduled: (() => void)[] = [];
  const timers = new Map<number, { at: number; callback: () => void }>();
  let id = 0;
  const cancelled: unknown[] = [];
  const modules = loadSource('src/shared/components/RequestState.tsx', {
    react: { ...React,
      useState: (initial: any) => { const i = stateIndex++; if (!(i in states)) states[i] = typeof initial === 'function' ? initial() : initial; return [states[i], (value: any) => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useEffect: (fn: () => (() => void) | undefined, deps: unknown[]) => {
        const i = effectIndex++;
        if (effects[i] && deps.every((value, index) => Object.is(value, effects[i].deps[index]))) return;
        scheduled.push(() => { effects[i]?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; });
      },
    },
    'react-native': { View: 'View', Pressable: 'Pressable' }, './Typography': { Text: 'Text' },
    '../hooks/useOnline': { useOnline: () => online },
    '@tanstack/react-query': { useQueryClient: () => ({ cancelQueries: (filters: unknown) => { cancelled.push(filters); } }) },
    'expo-router': { useRouter: () => ({ canGoBack: () => false, replace: () => {} }) },
  }, {
    Date: { now: () => time },
    setTimeout: (callback: () => void, delay: number) => { const key = ++id; timers.set(key, { at: time + delay, callback }); return key; },
    clearTimeout: (key: number) => timers.delete(key),
  });
  return { ...modules, cancelled, timers,
    online: (value: boolean) => { online = value; },
    render: (component: (props: any) => any, props: any) => { stateIndex = 0; effectIndex = 0; const result = component(props); while (scheduled.length) scheduled.shift()!(); return result; },
    advance: (ms: number) => { const end = time + ms; while (true) { const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0]; if (!next || next[1].at > end) break; time = next[1].at; timers.delete(next[0]); next[1].callback(); } time = end; },
    cleanup: () => effects.forEach((effect) => effect.cleanup?.()),
  };
}
function nodes(element: any): any[] {
  if (!element || typeof element !== 'object') return [];
  return [element, ...React.Children.toArray(element.props?.children).flatMap(nodes)];
}
const text = (element: any) => nodes(element).flatMap((node) => React.Children.toArray(node.props.children).filter((value) => typeof value === 'string')).join(' ');

test('offline initial loads explain recovery; cached content gets a delayed persistent notice', () => {
  const h = uiHarness(); h.online(false);
  const initial = h.render(h.RequestState, { pending: true, children: 'skeleton' });
  assert.equal(initial.type, h.RequestError);
  assert.equal(initial.props.online, false);
  assert.equal(h.render(h.RequestState, { hasContent: true }).type, h.OfflineNotice);
  h.cleanup();
  const notice = uiHarness(); notice.online(false);
  assert.equal(notice.render(notice.OfflineNotice, {}), null);
  notice.advance(2000);
  assert.match(text(notice.render(notice.OfflineNotice, {})), /Loaded content and Copy still work/);
  notice.online(true);
  assert.equal(notice.render(notice.OfflineNotice, {}), null);
  notice.cleanup(); assert.equal(notice.timers.size, 0);
});

test('slow reads keep their skeleton without waiting panels, timers or cancellation', () => {
  const h = uiHarness(); let retried = 0;
  const props = { pending: true, fetching: true, queryKey: ['feed', 'one'], onRetry: () => retried++, children: 'skeleton' };
  assert.equal(text(h.render(h.RequestState, props)), 'skeleton');
  h.advance(18000);
  const slow = h.render(h.RequestState, props);
  assert.equal(text(slow), 'skeleton');
  assert.equal(nodes(slow).some((node) => node.type === 'Pressable'), false);
  assert.equal(h.cancelled.length, 0);
  assert.equal(retried, 0);
  assert.equal(text(h.render(h.RequestState, { ...props, pending: false, hasContent: true })), '');
  assert.equal(text(h.render(h.RequestState, { ...props, pending: false, fetching: false, children: 'results' })), 'results');
  const failed = h.render(h.RequestState, { ...props, pending: false, fetching: false, error: new Error('Failed') });
  assert.equal(failed.type, h.RequestError);
  failed.props.onRetry();
  assert.equal(retried, 1);
  h.cleanup(); assert.equal(h.timers.size, 0);
});

test('rate-limit recovery cannot submit before the supplied retry deadline', () => {
  const h = uiHarness(); let retried = 0;
  const props = { error: { status: 429, retryAt: 13000 }, onRetry: () => retried++ };
  const waiting = h.render(h.RequestError, props);
  const button = nodes(waiting).find((node) => node.type === 'Pressable');
  assert.equal(button.props.disabled, true);
  button.props.onPress(); assert.equal(retried, 0);
  for (let i = 0; i < 3; i++) { h.advance(1000); h.render(h.RequestError, props); }
  const ready = nodes(h.render(h.RequestError, props)).find((node) => node.type === 'Pressable');
  assert.equal(ready.props.disabled, false);
  ready.props.onPress(); assert.equal(retried, 1);
  h.cleanup();
});

test('failure copy distinguishes known server/permission failures without blaming connectivity', () => {
  const h = uiHarness();
  assert.match(h.requestFailure({ status: 503 }, true).message, /our side/);
  assert.equal(h.requestFailure({ status: 403 }, true).retry, false);
  assert.match(h.requestFailure({ status: 0 }, true).message, /connection or the service/);
});

test('pending writes retain a busy disabled button and spinner without an extra waiting panel', () => {
  const { PrimaryButton } = loadSource('src/features/auth/components/auth/PrimaryButton.tsx', {
    'react-native': { ActivityIndicator: 'ActivityIndicator', Pressable: 'Pressable' },
    '../../../../shared/components/Typography': { Text: 'Text' },
    '../../../../shared/hooks/useTheme': { useTheme: () => ({ colors: {} }) },
  });
  const pending = PrimaryButton({ label: 'Signing in…', loading: true, onPress() {} });
  assert.equal(pending.type, 'Pressable');
  assert.equal(pending.props.disabled, true);
  assert.equal(pending.props.accessibilityState.busy, true);
  assert.equal(nodes(pending).filter((node) => node.type === 'ActivityIndicator').length, 1);
  assert.equal(text(pending), 'Signing in…');
  const ready = PrimaryButton({ label: 'Sign in', loading: false, onPress() {} });
  assert.equal(ready.props.disabled, false);
});
