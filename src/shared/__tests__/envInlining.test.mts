import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import { validatePublicEnv } from '../lib/envConfig.ts';

const require = createRequire(import.meta.url);
const { transformSync } = require('@babel/core');
const { expoInlineEnvVars } = require('babel-preset-expo/build/plugins/inline-env-vars');

test('release environment survives Expo compilation without a browser process.env', () => {
  const previous = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com';
  try {
    const source = readFileSync(new URL('../lib/env.ts', import.meta.url), 'utf8');
    const compiled = transformSync(source, {
      filename: 'env.ts',
      babelrc: false,
      configFile: false,
      caller: { name: 'metro', isDev: false },
      plugins: [expoInlineEnvVars, '@babel/plugin-transform-modules-commonjs', '@babel/plugin-transform-typescript'],
    });
    const exports: Record<string, unknown> = {};
    runInNewContext(compiled.code, {
      exports,
      __DEV__: false,
      process: { env: {} },
      require: (name: string) => name === 'react-native'
        ? { Platform: { select: () => 'localhost' } }
        : { validatePublicEnv },
    });
    assert.equal(exports.API_BASE_URL, 'https://api.example.com');
  } finally {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = previous;
  }
});
