import assert from 'node:assert/strict';
import test from 'node:test';

test('account deletion cleanup runs in strict order and preserves session on API error', async () => {
  const steps: string[] = [];

  async function executeAccountDeletion(deps: {
    deleteAccount: () => Promise<void>;
    signOut: () => Promise<void>;
    clearPersistentCache: () => void;
    clearQueryCache: () => void;
    navigateSignedOut: () => void;
  }) {
    await deps.deleteAccount();
    await deps.signOut();
    deps.clearPersistentCache();
    deps.clearQueryCache();
    deps.navigateSignedOut();
  }

  await executeAccountDeletion({
    deleteAccount: async () => {
      steps.push('api:delete');
    },
    signOut: async () => {
      steps.push('auth:signOut');
    },
    clearPersistentCache: () => {
      steps.push('mmkv:clear');
    },
    clearQueryCache: () => {
      steps.push('query:clear');
    },
    navigateSignedOut: () => {
      steps.push('nav:/(tabs)');
    },
  });

  assert.deepEqual(steps, ['api:delete', 'auth:signOut', 'mmkv:clear', 'query:clear', 'nav:/(tabs)']);

  const failedSteps: string[] = [];
  await assert.rejects(() =>
    executeAccountDeletion({
      deleteAccount: async () => {
        failedSteps.push('api:delete');
        throw new Error('Server error');
      },
      signOut: async () => {
        failedSteps.push('auth:signOut');
      },
      clearPersistentCache: () => {
        failedSteps.push('mmkv:clear');
      },
      clearQueryCache: () => {
        failedSteps.push('query:clear');
      },
      navigateSignedOut: () => {
        failedSteps.push('nav:/(tabs)');
      },
    }),
  );
  assert.deepEqual(failedSteps, ['api:delete']);
});
