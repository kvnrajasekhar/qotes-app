import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from '../../../shared/__tests__/loadSource.mts';
import { readSessionIdentity } from '../../../shared/lib/session.ts';

const token = (id: string) => 'header.' + Buffer.from(JSON.stringify({ userId: id, username: id })).toString('base64url') + '.signature';
test('same-account recovery retains drafts; switching accounts clears prior cached data first', () => {
  const disk = new Map([['qotes-session-user', 'alice'], ['qotes-create-draft-alice', 'private draft']]);
  let clears = 0;
  let memoryClears = 0;
  const { prepareAccountCache } = loadSource('src/features/auth/lib/accountCache.ts', {
    '../../../shared/lib/session': { readSessionIdentity },
    '../../../shared/lib/sessionRecovery': { clearRecoveryMemory: () => memoryClears++ },
    '../../../shared/lib/storage': {
      feedStorage: { getString: (key: string) => disk.get(key), set: (key: string, value: string) => disk.set(key, value) },
      clearPersistentCache: () => { clears++; disk.clear(); },
    },
  });
  prepareAccountCache(token('alice'));
  assert.equal(clears, 0); assert.equal(disk.get('qotes-create-draft-alice'), 'private draft');
  assert.equal(memoryClears, 0);
  prepareAccountCache(token('bob'));
  assert.equal(clears, 1); assert.equal(disk.has('qotes-create-draft-alice'), false);
  assert.equal(memoryClears, 1);
  assert.equal(disk.get('qotes-session-user'), 'bob');
  prepareAccountCache('invalid'); assert.equal(clears, 1);
});
