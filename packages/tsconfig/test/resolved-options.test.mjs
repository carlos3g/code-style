// @ts-check
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { matchSnapshot } from '../../../test-utils/index.mjs';
import { compile, variants } from './helpers.mjs';

/**
 * Contract snapshot: the compiler options each variant resolves to once the
 * whole `extends` chain is applied (`tsc --showConfig`). Reorganizing the
 * variants — moving an option into base, splitting a file — must leave this
 * untouched; any effective change shows up as a reviewable diff.
 *
 * Update after an intended change: `UPDATE_SNAPSHOTS=1 yarn test`.
 */

const snapshotPath = fileURLToPath(new URL('./__snapshots__/resolved-options.json', import.meta.url));

describe('resolved compiler options', () => {
  for (const variant of variants) {
    it(variant, () => {
      const result = compile({ variant, args: ['--showConfig'], files: { 'probe.ts': 'export {};\n' } });
      assert.ok(result.ok, result.output);
      matchSnapshot(snapshotPath, variant, JSON.parse(result.output).compilerOptions);
    });
  }
});
