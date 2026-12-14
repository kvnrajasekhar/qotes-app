import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSource } from './loadSource.mts';

test('native adapter uses MMKV v4 creation/removal and the same persistent instance on reload', () => {
  const disk = new Map<string, string>();
  let created = 0;
  const mocks = { 'react-native': { Platform: { OS: 'android' } }, 'expo-secure-store': {},
    'react-native-mmkv': { createMMKV: ({ id }: { id: string }) => {
      assert.equal(id, 'qotes-feed-cache'); created++;
      return { getString: (key: string) => disk.get(key), set: (key: string, value: string) => disk.set(key, value),
        remove: (key: string) => disk.delete(key), clearAll: () => disk.clear() };
    } } };
  const first = loadSource('src/shared/lib/storage.ts', mocks, { __DEV__: false });
  first.feedStorage.set('snapshot', 'persisted');
  const second = loadSource('src/shared/lib/storage.ts', mocks, { __DEV__: false });
  assert.equal(second.feedStorage.getString('snapshot'), 'persisted');
  second.feedStorage.delete('snapshot');
  assert.equal(first.feedStorage.getString('snapshot'), undefined);
  assert.equal(created, 2);
});

test('native production initialization failures cannot silently use volatile memory', () => {
  assert.throws(() => loadSource('src/shared/lib/storage.ts', {
    'react-native': { Platform: { OS: 'android' } }, 'expo-secure-store': {},
    'react-native-mmkv': { createMMKV: () => { throw new Error('native module unavailable'); } },
  }, { __DEV__: false }), /could not initialize persistent storage/);
});
