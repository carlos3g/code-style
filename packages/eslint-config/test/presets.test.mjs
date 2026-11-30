// @ts-check
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, it } from 'node:test';
import { presets, srcDir } from './helpers.mjs';

/**
 * Every preset module imports and evaluates — proving imports resolve and each
 * `defineConfig(...)` call runs — and the barrel re-exports all of them.
 */

describe('preset modules', () => {
  for (const name of presets) {
    it(`${name}.mjs exports a non-empty config array`, async () => {
      const mod = await import(pathToFileURL(join(srcDir, `${name}.mjs`)).href);
      assert.ok(Array.isArray(mod.default), 'default export must be an array');
      assert.ok(mod.default.length > 0, 'config array must not be empty');
    });
  }

  it('index.mjs re-exports every preset', async () => {
    const index = await import(pathToFileURL(join(srcDir, 'index.mjs')).href);
    assert.deepEqual(
      presets.filter((name) => !index[name]),
      []
    );
  });
});
