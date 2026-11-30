// @ts-check
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repoRoot, tempProject } from '../../../test-utils/index.mjs';

export const cliPath = fileURLToPath(new URL('../index.mjs', import.meta.url));
export const eslintBin = join(repoRoot, 'node_modules/eslint/bin/eslint.js');
export const tscBin = join(repoRoot, 'node_modules/typescript/bin/tsc');

/**
 * A throwaway project dir, with a minimal package.json unless
 * `withPackageJson` is false. `link` names monorepo packages to symlink into
 * `node_modules/@carlos3g/` — standing in for `npm install`.
 */
export function fixtureProject({ withPackageJson = true, link = /** @type {string[]} */ ([]) } = {}) {
  return tempProject({
    prefix: 'create-config-test-',
    files: withPackageJson
      ? { 'package.json': `${JSON.stringify({ name: 'fixture', version: '1.0.0' }, null, 2)}\n` }
      : {},
    links: Object.fromEntries(link.map((name) => [`@carlos3g/${name}`, join(repoRoot, 'packages', name)])),
  });
}

/**
 * Run a node script in `cwd`, capturing output. Throws (with stdout/stderr) on
 * a non-zero exit. `npm_config_user_agent` is cleared so the printed install
 * command does not depend on which package manager runs the tests.
 */
export function runNode(
  /** @type {string} */ cwd,
  /** @type {string[]} */ args,
  /** @type {Record<string, string>} */ env = {}
) {
  return execFileSync(process.execPath, args, {
    cwd,
    env: { ...process.env, npm_config_user_agent: '', ...env },
    encoding: 'utf8',
    // Capture stderr instead of inheriting it — keeps expected failures quiet.
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** Run the CLI in `cwd`. */
export const runCli = (
  /** @type {string} */ cwd,
  /** @type {string[]} */ args,
  /** @type {Record<string, string>} */ env = {}
) => runNode(cwd, [cliPath, ...args], env);
