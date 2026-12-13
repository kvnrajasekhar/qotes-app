import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { ApiRequestError } from '../httpClient.ts';

// Load the real API module with platform/network boundaries replaced for Node.
function followApi(apiRequest: (path: string, options: unknown) => Promise<unknown>) {
  const source = readFileSync(new URL('../v1/user.api.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const exports: Record<string, unknown> = {};
  runInNewContext(outputText, {
    exports,
    require(name: string) {
      if (name === 'react-native') return { Platform: { OS: 'web' } };
      if (name === '../../../features/feed/api/feedApi') return { mapPage: () => {} };
      if (name === '../client') return { apiRequest, ApiRequestError };
      throw new Error('Unexpected dependency: ' + name);
    },
  });
  return exports.userApiV1 as { setFollow(id: string, followed: boolean): Promise<{ followed: boolean }> };
}

test('the profile API sends an explicit follow/unfollow body on every request', async () => {
  const sent: unknown[] = [];
  const api = followApi(async (path, options) => {
    sent.push(JSON.parse(JSON.stringify({ path, options })));
    return { followed: (options as { body: { followed: boolean } }).body.followed };
  });
  for (const followed of [true, true, false, false]) {
    assert.equal((await api.setFollow('peer', followed)).followed, followed);
  }
  assert.deepEqual(sent, [true, true, false, false].map(followed => ({
    path: '/user/follow/peer', options: { method: 'POST', body: { followed } },
  })));
});

test('the profile API rejects a malformed follow response', async () => {
  const api = followApi(async () => ({}));
  await assert.rejects(api.setFollow('peer', true), (error: unknown) => error instanceof ApiRequestError && error.status === 502);
});
