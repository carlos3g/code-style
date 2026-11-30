// @ts-check
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { ESLint } from 'eslint';
import { matchSnapshot, tempProject } from '../../../test-utils/index.mjs';
import { srcDir, stackPresets } from './helpers.mjs';

/**
 * Contract snapshot: the configuration each stack preset actually resolves to,
 * per kind of file. A refactor of the presets that keeps behavior identical
 * leaves this snapshot untouched; anything else — a rule switched on or off, an
 * option changed, a file newly ignored, a plugin upgrade changing a
 * recommended set — shows up as a reviewable diff.
 *
 * To stay readable, each preset stores one full baseline (a plain `.ts` source
 * file) and every other file kind only stores how it differs from it.
 *
 * Update after an intended change: `UPDATE_SNAPSHOTS=1 yarn test`.
 */

const snapshotPath = new URL('./__snapshots__/resolved-config.json', import.meta.url).pathname;

const BASELINE = 'src/module.ts';

/** File kinds whose config can legitimately differ from the baseline. */
const fileKinds = [
  'src/component.tsx',
  'src/script.js',
  'src/script.mjs',
  'vite.config.ts',
  'eslint.config.mjs',
  'src/feature.spec.ts',
  'src/feature.test.tsx',
  'src/__tests__/feature.ts',
  'test/helpers.ts',
  'test/setup.mjs',
  'src/feature.e2e-spec.ts',
  'src/app/screen.tsx',
  'app/page.tsx',
  'pages/index.tsx',
  'dist/index.js',
  '.next/server.js',
];

const SEVERITY = ['off', 'warn', 'error'];

/**
 * The parts of a resolved config that define behavior, in a stable,
 * serializable shape: enabled rules (severity + options), parser options and
 * settings. Plugin objects and globals lists are left out — rules already
 * capture what plugins contribute.
 *
 * @param {any} config
 */
function contractOf(config) {
  if (config === undefined) {
    return 'ignored';
  }
  /** @type {Record<string, unknown>} */
  const rules = {};
  for (const [id, entry] of Object.entries(config.rules ?? {})) {
    const [severity, ...options] = Array.isArray(entry) ? entry : [entry];
    const level = typeof severity === 'number' ? SEVERITY[severity] : severity;
    if (level !== 'off') {
      rules[id] = options.length > 0 ? [level, ...options] : level;
    }
  }
  const { tsconfigRootDir: _machineSpecific, ...parserOptions } = config.languageOptions?.parserOptions ?? {};
  return { rules, parserOptions, settings: config.settings ?? {} };
}

/** How `config` differs from `baseline`: rules added, changed or removed, other keys replaced. */
function diffFrom(/** @type {any} */ baseline, /** @type {any} */ config) {
  if (config === 'ignored') {
    return 'ignored';
  }
  const stringify = (/** @type {unknown} */ value) => JSON.stringify(value);
  /** @type {Record<string, unknown>} */
  const diff = {};
  /** @type {Record<string, unknown>} */
  const added = {};
  /** @type {Record<string, unknown>} */
  const changed = {};
  for (const [id, value] of Object.entries(config.rules)) {
    if (!(id in baseline.rules)) {
      added[id] = value;
    } else if (stringify(baseline.rules[id]) !== stringify(value)) {
      changed[id] = value;
    }
  }
  const removed = Object.keys(baseline.rules).filter((id) => !(id in config.rules));
  if (Object.keys(added).length > 0) diff.rulesAdded = added;
  if (Object.keys(changed).length > 0) diff.rulesChanged = changed;
  if (removed.length > 0) diff.rulesRemoved = removed.sort();
  for (const key of ['parserOptions', 'settings']) {
    if (stringify(baseline[key]) !== stringify(config[key])) {
      diff[key] = config[key];
    }
  }
  return Object.keys(diff).length > 0 ? diff : 'same as baseline';
}

describe('resolved config per preset and file kind', () => {
  // Resolving a config needs no files on disk — only a directory to resolve from.
  const project = tempProject({ prefix: 'eslint-config-resolved-' });
  after(project.cleanup);

  for (const preset of stackPresets) {
    it(preset, async () => {
      const eslint = new ESLint({ cwd: project.dir, overrideConfigFile: join(srcDir, `${preset}.mjs`) });
      const baseline = contractOf(await eslint.calculateConfigForFile(project.path(BASELINE)));
      /** @type {Record<string, unknown>} */
      const variations = {};
      for (const file of fileKinds) {
        variations[file] = diffFrom(baseline, contractOf(await eslint.calculateConfigForFile(project.path(file))));
      }
      matchSnapshot(snapshotPath, preset, { [BASELINE]: baseline, ...variations });
    });
  }
});
