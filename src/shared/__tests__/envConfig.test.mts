import assert from 'node:assert/strict';
import test from 'node:test';

import { validatePublicEnv } from '../lib/envConfig.ts';

test('validatePublicEnv allows localhost fallback in development', () => {
  const result = validatePublicEnv({}, { isDev: true, devHost: 'localhost' });
  assert.equal(result.apiBaseUrl, 'http://localhost:3030');
  assert.equal(result.socialShareUrl, 'https://qotes.com');
  assert.equal(result.enableImageGeneration, false);
  assert.equal(result.supportEmail, 'qotes.alerts@gmail.com');
});

test('validatePublicEnv fails fast in non-dev when EXPO_PUBLIC_API_URL is missing or not https://', () => {
  assert.throws(
    () => validatePublicEnv({}, { isDev: false, devHost: 'localhost' }),
    /EXPO_PUBLIC_API_URL is required/,
  );
  assert.throws(
    () => validatePublicEnv({ EXPO_PUBLIC_API_URL: 'http://api.qotes.com' }, { isDev: false, devHost: 'localhost' }),
    /must use https:\/\//,
  );
  assert.throws(
    () =>
      validatePublicEnv(
        {
          EXPO_PUBLIC_API_URL: 'https://qotes-server.onrender.com',
          EXPO_PUBLIC_SOCIAL_SHARE_URL: 'http://qotes.com',
        },
        { isDev: false, devHost: 'localhost' },
      ),
    /EXPO_PUBLIC_SOCIAL_SHARE_URL must use https:\/\//,
  );
});

test('validatePublicEnv accepts valid https production env', () => {
  const result = validatePublicEnv(
    {
      EXPO_PUBLIC_API_URL: 'https://qotes-server.onrender.com/',
      EXPO_PUBLIC_SOCIAL_SHARE_URL: 'https://qotes.com/',
      EXPO_PUBLIC_ENABLE_IMAGE_GENERATION: 'false',
    },
    { isDev: false, devHost: 'localhost' },
  );
  assert.equal(result.apiBaseUrl, 'https://qotes-server.onrender.com');
  assert.equal(result.socialShareUrl, 'https://qotes.com');
  assert.equal(result.enableImageGeneration, false);
});
