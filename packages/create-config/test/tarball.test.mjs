// @ts-check
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { entryPoints, matchSnapshot, packedFiles } from '../../../test-utils/index.mjs';

/**
 * Contract snapshot: the exact file list of the published tarball. Catches a
 * new module left out of `package.json#files` (consumers would get a broken
 * import) and dev-only files leaking into the package.
 */

const pkgDir = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const snapshotPath = fileURLToPath(new URL('./__snapshots__/tarball.json', import.meta.url));

describe('published tarball', () => {
  const files = packedFiles(pkgDir);

  it('ships exactly the expected files', () => {
    matchSnapshot(snapshotPath, 'files', files);
  });

  it('ships every entry point the manifest declares (main, bin, exports)', () => {
    assert.deepEqual(
      entryPoints(manifest).filter((entry) => !files.includes(entry)),
      []
    );
  });
});
