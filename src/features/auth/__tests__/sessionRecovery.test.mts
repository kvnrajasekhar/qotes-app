import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from '../../../shared/__tests__/loadSource.mts';
import { hookHarness } from '../../../shared/__tests__/hookHarness.mts';

test('session expiry checkpoints before identity removal and surfaces recovery failure for retry', async () => {
  const h = hookHarness(); const events: string[] = []; let saved = false;
  const { AuthProvider } = loadSource('src/features/auth/auth/AuthProvider.tsx', {
    react: h.react, 'react-native': { Platform: { OS: 'web' } },
    '@tanstack/react-query': { useQueryClient: () => ({ clear: () => events.push('queries cleared'), setQueryData() {} }) },
    '../lib/accountCache': { prepareAccountCache() {} },
    '../../../core/api/client': { registerAuthSessionCallbacks: () => () => {} },
    '../../../shared/lib/storage': { authStorage: { clear: async () => events.push('credentials cleared') } },
    '../../../shared/lib/session': { SESSION_IDENTITY_KEY: ['session', 'identity'] }, '../api/authApi': {},
    '../lib/sessionBootstrap': { restoreSessionOnBoot: async () => null },
    '../../../shared/lib/sessionRecovery': {
      checkpointSessionWork: () => { events.push('checkpoint'); return saved; },
      setSessionRecovering: (value: boolean) => events.push('recovering ' + value), clearRecoveryMemory() {},
    },
  });
  const render = () => h.render(() => AuthProvider({ children: null })).props.value;
  await render().expireSession();
  assert.deepEqual(events.slice(0, 4), ['checkpoint', 'recovering true', 'credentials cleared', 'queries cleared']);
  assert.equal(render().sessionExpired, true); assert.equal(render().recoverySaveFailed, true);
  saved = true; render().retryRecoverySave(); assert.equal(render().recoverySaveFailed, false);
  h.unmount();
});

test('session return locations retain edit context and exclude unrelated token/password parameters', () => {
  const { recoveryReturnTo, buildLoginRoute } = loadSource('src/features/auth/lib/returnTo.ts', {}, { URLSearchParams });
  const destination = recoveryReturnTo('/compose', { mode: 'edit', quoteId: 'quote-a', token: 'secret', password: 'secret' });
  assert.equal(destination, '/compose?mode=edit&quoteId=quote-a');
  assert.equal(decodeURIComponent(buildLoginRoute(destination)), '/auth/login?returnTo=/compose?mode=edit&quoteId=quote-a');
  assert.equal(recoveryReturnTo('/quote/a', { tab: 'comments', id: 'a' }), '/quote/a?tab=comments');
});
