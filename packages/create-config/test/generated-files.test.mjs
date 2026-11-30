// @ts-check
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { matchSnapshot } from '../../../test-utils/index.mjs';
import { fixtureProject, runCli } from './helpers.mjs';

/**
 * Contract snapshot: every file the CLI writes, byte for byte, for each stack —
 * plus the patched package.json. Refactoring the CLI must leave this untouched;
 * any change to what consumers get scaffolded shows up as a reviewable diff.
 *
 * Update after an intended change: `UPDATE_SNAPSHOTS=1 yarn test`.
 */

const snapshotPath = fileURLToPath(new URL('./__snapshots__/generated-files.json', import.meta.url));

const stacks = ['nest', 'react', 'next', 'expo', 'node'];

/** Every file under `dir` (relative path → contents), recursively. */
function readTree(/** @type {string} */ dir) {
  /** @type {Record<string, string>} */
  const tree = {};
  const walk = (/** @type {string} */ current) => {
    for (const entry of readdirSync(current)) {
      const path = join(current, entry);
      if (statSync(path).isDirectory()) {
        walk(path);
      } else {
        tree[relative(dir, path)] = readFileSync(path, 'utf8');
      }
    }
  };
  walk(dir);
  return tree;
}

describe('generated files per stack', () => {
  for (const stack of stacks) {
    it(stack, (t) => {
      const project = fixtureProject();
      t.after(project.cleanup);
      runCli(project.dir, ['--stack', stack]);
      matchSnapshot(snapshotPath, stack, readTree(project.dir));
    });
  }
});
