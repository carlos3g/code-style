// @ts-check
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Smoke test for @carlos3g/create-config.
 *
 * Runs the CLI in throwaway directories and asserts it scaffolds the expected
 * files, wires package.json, respects existing files, and refuses to run
 * outside a project. It then lints and type-checks freshly scaffolded projects
 * against this monorepo's packages — a scaffold whose own `eslint .` or
 * `tsc --noEmit` fails is broken on arrival.
 */

const cliPath = fileURLToPath(new URL('../index.mjs', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const eslintBin = join(repoRoot, 'node_modules/eslint/bin/eslint.js');
const tscBin = join(repoRoot, 'node_modules/typescript/bin/tsc');

let failures = 0;
const fail = (message) => {
  failures += 1;
  console.error(`✗ ${message}`);
};
const pass = (message) => console.log(`✓ ${message}`);

/** Create a throwaway project dir, optionally with a package.json. */
const projectDir = (withPackageJson = true) => {
  const dir = mkdtempSync(join(tmpdir(), 'create-config-smoke-'));
  if (withPackageJson) {
    writeFileSync(join(dir, 'package.json'), `${JSON.stringify({ name: 'fixture', version: '1.0.0' }, null, 2)}\n`);
  }
  return dir;
};

const runCli = (dir, args) =>
  execFileSync(process.execPath, [cliPath, ...args], {
    cwd: dir,
    encoding: 'utf8',
    // Capture stderr instead of letting it inherit the parent's — keeps the
    // expected-failure case from printing alarming output.
    stdio: ['ignore', 'pipe', 'pipe'],
  });

// ── the bin `npm create @carlos3g/config` runs points at the CLI ──
// Yarn keeps a lone bin as a string while npm rewrites it to an object on
// publish, so accept either form and check what it resolves to.
try {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const bin = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin?.['create-config'];
  assert.equal(fileURLToPath(new URL(`../${String(bin)}`, import.meta.url)), cliPath, 'bin resolves to index.mjs');
  assert.ok(readFileSync(cliPath, 'utf8').startsWith('#!/usr/bin/env node'), 'bin has a node shebang');
  pass('package.json bin points at the CLI');
} catch (error) {
  fail(`bin: ${error.message}`);
}

// ── scaffolds a nest project end to end ──
{
  const dir = projectDir();
  try {
    runCli(dir, ['--stack', 'nest']);

    const expected = [
      'eslint.config.mjs',
      'tsconfig.json',
      '.editorconfig',
      '.nvmrc',
      '.commitlintrc.json',
      '.lintstagedrc.json',
      '.prettierignore',
      '.husky/pre-commit',
      '.husky/commit-msg',
      '.husky/pre-push',
    ];
    const missing = expected.filter((file) => !existsSync(join(dir, file)));
    assert.equal(missing.length, 0, `missing files: ${missing.join(', ')}`);

    const eslintConfig = readFileSync(join(dir, 'eslint.config.mjs'), 'utf8');
    assert.ok(eslintConfig.includes('@carlos3g/eslint-config/nest'), 'eslint config imports the nest preset');

    const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8'));
    assert.equal(tsconfig.extends, '@carlos3g/tsconfig/nestjs.json');
    assert.deepEqual(tsconfig.compilerOptions.paths, { '@app/*': ['./src/*'], '@test/*': ['./test/*'] });

    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    assert.equal(pkg.prettier, '@carlos3g/prettier-config');
    assert.equal(pkg.scripts.lint, 'eslint .');
    assert.equal(pkg.scripts.format, 'prettier --write .');
    assert.equal(pkg.scripts.typecheck, 'tsc --noEmit');
    assert.equal(pkg.scripts.prepare, 'husky');

    const prePush = readFileSync(join(dir, '.husky/pre-push'), 'utf8');
    assert.ok(prePush.includes('npm run typecheck'), 'pre-push runs the typecheck script');

    pass('scaffolds a nest project (files, tsconfig, package.json)');
  } catch (error) {
    fail(`nest scaffold: ${error.message}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ── expo uses the array `extends` so it stacks on top of Expo's base ──
{
  const dir = projectDir();
  try {
    runCli(dir, ['--stack', 'expo']);
    const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8'));
    assert.deepEqual(tsconfig.extends, ['expo/tsconfig.base', '@carlos3g/tsconfig/react-native.json']);
    assert.ok(tsconfig.include.includes('.expo/types/**/*.ts'), 'includes Expo Router typed routes');
    pass('expo scaffold uses the array extends');
  } catch (error) {
    fail(`expo scaffold: ${error.message}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ── refuses to run where there is no package.json ──
{
  const dir = projectDir(false);
  try {
    runCli(dir, ['--stack', 'nest']);
    fail('expected the CLI to fail without a package.json');
  } catch (error) {
    assert.ok(String(error.stderr ?? '').includes('No package.json'), 'reports the missing package.json');
    pass('refuses to run without a package.json');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ── keeps existing files unless --force ──
{
  const dir = projectDir();
  try {
    writeFileSync(join(dir, '.nvmrc'), 'custom\n');

    runCli(dir, ['--stack', 'node']);
    assert.equal(readFileSync(join(dir, '.nvmrc'), 'utf8'), 'custom\n', 'existing file is preserved');

    runCli(dir, ['--stack', 'node', '--force']);
    assert.equal(readFileSync(join(dir, '.nvmrc'), 'utf8'), 'lts/jod\n', '--force overwrites');

    pass('keeps existing files unless --force is passed');
  } catch (error) {
    fail(`force behavior: ${error.message}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ── scaffolded projects pass their own lint and typecheck ──
// Expo is left out: its tsconfig extends `expo/tsconfig.base`, which only an
// installed `expo` package provides.
// Sources are plain `.ts` — the fixtures have no `@types/react`, and what is
// under test is the tooling around the code (root configs, tsconfig, presets).
/** @type {Record<string, Record<string, string>>} */
const sources = {
  nest: { 'src/app.service.ts': "export class AppService {\n  public greet(): string {\n    return 'hi';\n  }\n}\n" },
  react: { 'src/main.ts': 'export const root = 1;\n', 'vite.config.ts': 'export default { plugins: [] };\n' },
  next: { 'src/lib/answer.ts': 'export const answer = 42;\n', 'next.config.ts': 'export default {};\n' },
  node: { 'src/index.ts': 'export const answer = 42;\n' },
};

for (const [stack, files] of Object.entries(sources)) {
  const dir = projectDir();
  try {
    runCli(dir, ['--stack', stack]);
    for (const [file, code] of Object.entries(files)) {
      mkdirSync(join(dir, file, '..'), { recursive: true });
      writeFileSync(join(dir, file), code);
    }
    // Stand in for `npm install`: link this monorepo's packages into the fixture.
    mkdirSync(join(dir, 'node_modules/@carlos3g'), { recursive: true });
    for (const name of ['eslint-config', 'tsconfig', 'prettier-config']) {
      symlinkSync(join(repoRoot, 'packages', name), join(dir, 'node_modules/@carlos3g', name), 'dir');
    }
    // eslint-plugin-react detects the React version from an installed `react`.
    mkdirSync(join(dir, 'node_modules/react'));
    writeFileSync(join(dir, 'node_modules/react/package.json'), '{ "name": "react", "version": "19.0.0" }\n');
    writeFileSync(join(dir, 'node_modules/react/index.js'), "module.exports = { version: '19.0.0' };\n");

    for (const [tool, args] of [
      ['eslint .', [eslintBin, '.']],
      ['tsc --noEmit', [tscBin, '--noEmit', '-p', 'tsconfig.json']],
    ]) {
      try {
        execFileSync(process.execPath, args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      } catch (error) {
        throw new Error(`${tool} failed:\n${String(error.stdout || '') + String(error.stderr || '')}`.trim());
      }
    }
    pass(`${stack} scaffold passes its own eslint and tsc`);
  } catch (error) {
    fail(`${stack} scaffold: ${error.message}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (failures > 0) {
  console.error(`\n${failures} smoke-test check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log('\nAll smoke-test checks passed.');
}
