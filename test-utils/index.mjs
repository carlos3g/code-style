// @ts-check
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Shared helpers for the packages' `node:test` suites. Lives outside
 * `packages/*` so it is never published; tests import it by relative path.
 */

/** Absolute path of the monorepo root. */
export const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/** Write `files` (relative path → contents) under `dir`, creating parent dirs. */
export function writeFiles(/** @type {string} */ dir, /** @type {Record<string, string>} */ files) {
  for (const [file, content] of Object.entries(files)) {
    const path = join(dir, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
}

/**
 * Create a throwaway directory with `files` in it. The type-checked presets
 * need a real `tsconfig.json` on disk, and fixtures with intentional
 * violations must never live in the repo — so every fixture project is a temp
 * dir. Call `cleanup()` (e.g. from `after`) when done.
 *
 * `links` maps `node_modules/<name>` to a monorepo package dir, standing in for
 * an install.
 *
 * @param {{ prefix?: string, files?: Record<string, string>, links?: Record<string, string> }} [options]
 */
export function tempProject({ prefix = 'code-style-test-', files = {}, links = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  writeFiles(dir, files);
  for (const [name, target] of Object.entries(links)) {
    const path = join(dir, 'node_modules', name);
    mkdirSync(dirname(path), { recursive: true });
    symlinkSync(target, path, 'dir');
  }
  return {
    dir,
    /** Absolute path of a file inside the project. */
    path: (/** @type {string} */ file) => join(dir, file),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

const updating = process.env.UPDATE_SNAPSHOTS === '1';
// Compatibility runs (floor versions, the canary) check that everything
// *works* on other dependency versions; byte-identical resolved config is only
// expected at the locked versions — e.g. newer ESLint cores list rules' default
// options explicitly.
const skipping = process.env.SNAPSHOTS === 'skip';
const inCi = process.env.CI === 'true' || process.env.CI === '1';

/** @type {Map<string, { stored: Record<string, unknown>, touched: Record<string, unknown> }>} */
const snapshotFiles = new Map();

process.on('exit', () => {
  if (!updating) {
    return;
  }
  // In update mode the file is rewritten from the keys this run touched, so
  // snapshots of cases that no longer exist are dropped.
  for (const [path, { touched }] of snapshotFiles) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(sortKeys(touched), null, 2)}\n`);
  }
});

/** Recursively sort object keys so snapshot files diff cleanly. */
function sortKeys(/** @type {unknown} */ value) {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys(/** @type {Record<string, unknown>} */ (value)[key])])
    );
  }
  return value;
}

/**
 * Assert `value` equals the snapshot stored under `key` in `snapshotPath`
 * (a JSON file). Snapshots record a package's *contract* — e.g. a preset's
 * resolved rules — so a refactor that changes behavior shows up as a diff.
 *
 * - `UPDATE_SNAPSHOTS=1` rewrites the file from this run's values.
 * - A missing key is written locally, but fails in CI: snapshots are reviewed
 *   and committed, never generated on the build machine.
 * - `SNAPSHOTS=skip` turns this into a no-op (compatibility runs).
 */
export function matchSnapshot(
  /** @type {string} */ snapshotPath,
  /** @type {string} */ key,
  /** @type {unknown} */ value
) {
  if (skipping) {
    return;
  }
  let entry = snapshotFiles.get(snapshotPath);
  if (!entry) {
    const stored = existsSync(snapshotPath) ? JSON.parse(readFileSync(snapshotPath, 'utf8')) : {};
    entry = { stored, touched: {} };
    snapshotFiles.set(snapshotPath, entry);
  }

  // Round-trip through JSON so the comparison sees exactly what the file holds.
  const actual = sortKeys(JSON.parse(JSON.stringify(value)));
  entry.touched[key] = actual;

  if (updating) {
    return;
  }
  if (!(key in entry.stored)) {
    if (inCi) {
      assert.fail(`Missing snapshot "${key}" in ${snapshotPath} — run with UPDATE_SNAPSHOTS=1 and commit it.`);
    }
    entry.stored[key] = actual;
    mkdirSync(dirname(snapshotPath), { recursive: true });
    writeFileSync(snapshotPath, `${JSON.stringify(sortKeys(entry.stored), null, 2)}\n`);
    return;
  }
  assert.deepStrictEqual(
    actual,
    entry.stored[key],
    `Snapshot "${key}" changed. If the change is intended, run with UPDATE_SNAPSHOTS=1 and commit the diff.`
  );
}

/**
 * The files `npm pack` would put in `pkgDir`'s tarball — i.e. what consumers
 * actually receive, as decided by `package.json#files` and npm's own rules.
 */
export function packedFiles(/** @type {string} */ pkgDir) {
  const output = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: pkgDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const [{ files }] = /** @type {{ files: { path: string }[] }[]} */ (JSON.parse(output));
  return files.map((file) => file.path).sort();
}

/**
 * Every file a manifest points consumers at — `main`, `bin` and each
 * `exports` target — normalized to a tarball-relative path.
 */
export function entryPoints(/** @type {Record<string, any>} */ manifest) {
  /** @type {string[]} */
  const targets = [];
  const collect = (/** @type {unknown} */ value) => {
    if (typeof value === 'string') {
      targets.push(value);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(collect);
    }
  };
  collect(manifest.main);
  collect(manifest.bin);
  collect(manifest.exports);
  return [...new Set(targets.map((target) => target.replace(/^\.\//, '')))].sort();
}
