// @ts-check
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { matchSnapshot, packedFiles } from '../../../test-utils/index.mjs';

/**
 * Contract snapshot: the exact file list of the published tarball. Catches a
 * new module left out of `package.json#files` (consumers would get a broken
 * import) and dev-only files leaking into the package.
 */

const snapshotPath = fileURLToPath(new URL('./__snapshots__/tarball.json', import.meta.url));

describe('published tarball', () => {
  it('ships exactly the expected files', () => {
    matchSnapshot(snapshotPath, 'files', packedFiles(fileURLToPath(new URL('..', import.meta.url))));
  });
});
