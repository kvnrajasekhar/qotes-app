import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

const { PNG } = createRequire(import.meta.url)('pngjs');
const images = new URL('../../../assets/images/', import.meta.url);

test('launcher glyphs are centered and adaptive layers have transparent edges', () => {
  for (const name of ['android-icon-foreground.png', 'android-icon-monochrome.png', 'icon.png']) {
    const image: { width: number; height: number; data: Uint8Array } = PNG.sync.read(readFileSync(new URL(name, images)));
    assert.equal(image.width, 1024);
    assert.equal(image.height, 1024);
    let left = image.width, top = image.height, right = -1, bottom = -1;
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
      const i = (y * image.width + x) * 4;
      if (image.data[i + 3] > 24 && image.data[i] > 24) {
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    assert.ok(right > left && bottom > top, `${name}: missing glyph`);
    assert.ok(Math.abs((left + right) / 2 - 511.5) <= 1, `${name}: horizontal alignment`);
    assert.ok(Math.abs((top + bottom) / 2 - 511.5) <= 1, `${name}: vertical alignment`);
    if (name !== 'icon.png') {
      assert.ok(bottom - top <= 352 && right - left <= 352, `${name}: keep adaptive-icon padding`);
      for (const index of [0, image.width - 1, (image.height - 1) * image.width, image.width * image.height - 1]) {
        assert.equal(image.data[index * 4 + 3], 0, `${name}: corners must be transparent`);
      }
    }
  }
  assert.deepEqual(readFileSync(new URL('android-icon-foreground.png', images)), readFileSync(new URL('android-icon-monochrome.png', images)));
});
