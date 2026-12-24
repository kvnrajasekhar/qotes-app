import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export async function publishAndroidPreview(env = process.env, request = fetch) {
  const { GH_TOKEN: token, APK_PATH: path, ANDROID_BUILD_ID: buildId, BUILD_COMMIT_SHA: commit } = env;
  const repo = 'kvnrajasekhar/qotes-app';
  if (!token?.trim()) throw new Error('Set GH_TOKEN in the Expo preview environment with repository Contents: read and write access.');
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(buildId ?? '') || !/^[0-9a-f]{40}$/i.test(commit ?? '')) {
    throw new Error('Publishing requires the successful Android build ID and full commit SHA.');
  }
  if (!path?.endsWith('.apk')) throw new Error('The Android artifact must be an APK.');
  const apk = readFileSync(path);
  if (apk.length < 4 || apk.readUInt32LE(0) !== 0x04034b50) throw new Error('The Android artifact is not an APK/ZIP archive.');
  const tag = `android-preview-${buildId}`;
  const base = `https://api.github.com/repos/${repo}/releases`;
  async function api(url, method = 'GET', body, binary = false) {
    const response = await request(url, {
      method, redirect: 'error', signal: AbortSignal.timeout(600_000),
      headers: {
        Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body === undefined ? {} : { 'Content-Type': binary ? 'application/vnd.android.package-archive' : 'application/json' }),
      },
      body: body === undefined ? undefined : binary ? body : JSON.stringify(body),
    });
    if (method === 'GET' && response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub release ${method} failed (HTTP ${response.status}). Check repository access, GH_TOKEN permissions and release rules; retry after resolving the failure.`);
    return response.json();
  }
  let release = await api(`${base}/tags/${tag}`);
  if (!release) release = await api(base, 'POST', {
    tag_name: tag, target_commitish: commit, name: `Android preview ${buildId.slice(0, 8)}`,
    body: `Qotes Android preview\n\nCommit: ${commit}\nEAS build: ${buildId}\n\nDownload qotes.apk to install.`,
    draft: true, prerelease: true, make_latest: 'false',
  });
  if (!Number.isSafeInteger(release.id) || release.target_commitish !== commit || !Array.isArray(release.assets)) {
    throw new Error('Unexpected GitHub release identity; refusing to modify it.');
  }
  const existing = release.assets.find(asset => asset.name === 'qotes.apk');
  if (existing && (existing.state !== 'uploaded' || existing.size !== apk.length)) {
    throw new Error('Existing qotes.apk does not match the expected upload size/state; no asset was overwritten.');
  }
  if (!existing) {
    if (!release.draft) throw new Error('Existing published release has no qotes.apk; review it manually.');
    const asset = await api(`https://uploads.github.com/repos/${repo}/releases/${release.id}/assets?name=qotes.apk`, 'POST', apk, true);
    if (asset.name !== 'qotes.apk' || asset.state !== 'uploaded' || asset.size !== apk.length) {
      throw new Error('APK upload was not confirmed. The release remains a draft.');
    }
  }
  if (release.draft) await api(`${base}/${release.id}`, 'PATCH', { draft: false, prerelease: true, make_latest: 'false' });
  return `https://github.com/${repo}/releases/download/${tag}/qotes.apk`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  publishAndroidPreview().then(url => console.log(`Download qotes.apk: ${url}`)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
