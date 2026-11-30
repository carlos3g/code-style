// @ts-check
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { pkgRoot, variants } from './helpers.mjs';

/** Every variant on disk is tested, exported by name and shipped. */

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const onDisk = readdirSync(pkgRoot)
  .filter((file) => file.endsWith('.json') && file !== 'package.json')
  .map((file) => file.replace(/\.json$/, ''))
  .sort();

describe('package surface', () => {
  it('the test suite covers every variant on disk', () => {
    assert.deepEqual([...variants].sort(), onDisk);
  });

  it('every variant is exported as `./<name>.json` and listed in `files`', () => {
    for (const variant of onDisk) {
      assert.equal(manifest.exports[`./${variant}.json`], `./${variant}.json`, `${variant} export`);
      assert.ok(manifest.files.includes(`${variant}.json`), `${variant} in files`);
    }
  });

  it('the bare import resolves to base.json', () => {
    assert.equal(manifest.exports['.'], './base.json');
  });
});
