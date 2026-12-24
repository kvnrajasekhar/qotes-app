import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publishAndroidPreview } from '../publish-android-preview.mjs';

const buildId = '12345678-1234-1234-1234-123456789abc', commit = 'a'.repeat(40);
function setup(t, responses) {
  const dir = mkdtempSync(join(tmpdir(), 'qotes-release-')), path = join(dir, 'input.apk');
  writeFileSync(path, Buffer.from([0x50, 0x4b, 3, 4, 1]));
  t.after(() => { unlinkSync(path); rmdirSync(dir); });
  const calls = [];
  const request = async (url, options) => {
    calls.push({ url, ...options });
    assert(responses.length, 'Unexpected API request');
    const [status, body] = responses.shift();
    return new Response(JSON.stringify(body), { status });
  };
  return { calls, request, path, env: { GH_TOKEN: 'test-token', APK_PATH: path, ANDROID_BUILD_ID: buildId, BUILD_COMMIT_SHA: commit } };
}
const release = { id: 42, target_commitish: commit, draft: true, assets: [] };
const asset = { name: 'qotes.apk', state: 'uploaded', size: 5 };

test('creates a draft at the build commit, uploads unchanged APK bytes as qotes.apk, then publishes a prerelease', async t => {
  const s = setup(t, [[404, {}], [201, release], [201, asset], [200, {}]]);
  assert.equal(await publishAndroidPreview(s.env, s.request), `https://github.com/kvnrajasekhar/qotes-app/releases/download/android-preview-${buildId}/qotes.apk`);
  assert.deepEqual(s.calls.map(x => x.method), ['GET', 'POST', 'POST', 'PATCH']);
  const creation = JSON.parse(s.calls[1].body);
  assert.equal(creation.target_commitish, commit); assert.equal(creation.tag_name, `android-preview-${buildId}`);
  assert.equal(creation.draft, true); assert.equal(creation.prerelease, true); assert.equal(creation.make_latest, 'false');
  assert.match(s.calls[2].url, /^https:\/\/uploads.github.com\/repos\/kvnrajasekhar\/qotes-app\/releases\/42\/assets\?name=qotes.apk$/);
  assert.deepEqual(s.calls[2].body, Buffer.from([0x50, 0x4b, 3, 4, 1]));
  assert.equal(s.calls[2].headers['Content-Type'], 'application/vnd.android.package-archive');
  assert.equal(JSON.parse(s.calls[3].body).draft, false);
  for (const call of s.calls) assert.equal(call.redirect, 'error');
});
test('missing credentials or commit/build identity fails before publishing', async t => {
  const s = setup(t, []);
  for (const env of [{ ...s.env, GH_TOKEN: '' }, { ...s.env, BUILD_COMMIT_SHA: '' }, { ...s.env, ANDROID_BUILD_ID: 'wrong' }]) {
    await assert.rejects(publishAndroidPreview(env, s.request));
  }
  assert.equal(s.calls.length, 0);
});
test('invalid APK content fails without API calls', async t => {
  const s = setup(t, []); writeFileSync(s.path, 'not an APK');
  await assert.rejects(publishAndroidPreview(s.env, s.request), /not an APK/); assert.equal(s.calls.length, 0);
});
test('permission failure is actionable and does not expose the token or response body', async t => {
  const s = setup(t, [[403, { message: 'test-token' }]]);
  await assert.rejects(publishAndroidPreview(s.env, s.request), error => /HTTP 403/.test(error.message) && !error.message.includes('test-token'));
  assert.equal(s.calls.length, 1);
});
test('upload failure leaves the release unpublished', async t => {
  const s = setup(t, [[404, {}], [201, release], [500, {}]]);
  await assert.rejects(publishAndroidPreview(s.env, s.request), /HTTP 500/);
  assert(!s.calls.some(x => x.method === 'PATCH'));
});
test('retry resumes an uploaded draft without overwriting its asset', async t => {
  const s = setup(t, [[200, { ...release, assets: [asset] }], [200, {}]]);
  await publishAndroidPreview(s.env, s.request); assert.deepEqual(s.calls.map(x => x.method), ['GET', 'PATCH']);
});
test('retry of a completed release makes no writes', async t => {
  const s = setup(t, [[200, { ...release, draft: false, assets: [asset] }]]);
  await publishAndroidPreview(s.env, s.request); assert.equal(s.calls.length, 1);
});
test('conflicting release identity or asset fails without overwrite', async t => {
  for (const existing of [{ ...release, target_commitish: 'b'.repeat(40) }, { ...release, id: 'wrong' }, { ...release, assets: [{ ...asset, size: 6 }] }, { ...release, draft: false }]) {
    const s = setup(t, [[200, existing]]);
    await assert.rejects(publishAndroidPreview(s.env, s.request)); assert.equal(s.calls.length, 1);
  }
});
