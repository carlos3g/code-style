// @ts-check
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { cliPath, fixtureProject, runCli } from './helpers.mjs';

/**
 * End-to-end CLI behavior: the files it scaffolds, how it wires package.json,
 * that it respects existing files, and that it refuses to run outside a project.
 */

describe('package.json bin', () => {
  // `npm create @carlos3g/config` runs this bin. Yarn keeps a lone bin as a
  // string while npm rewrites it to an object on publish, so accept either.
  it('points at the CLI, which has a node shebang', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    const bin = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin?.['create-config'];
    assert.equal(fileURLToPath(new URL(`../${String(bin)}`, import.meta.url)), cliPath);
    assert.ok(readFileSync(cliPath, 'utf8').startsWith('#!/usr/bin/env node'));
  });
});

describe('scaffolding', () => {
  it('writes every config file and wires package.json for nest', (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    runCli(project.dir, ['--stack', 'nest']);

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
    assert.deepEqual(
      expected.filter((file) => !existsSync(project.path(file))),
      [],
      'missing files'
    );

    assert.ok(readFileSync(project.path('eslint.config.mjs'), 'utf8').includes('@carlos3g/eslint-config/nest'));

    const tsconfig = JSON.parse(readFileSync(project.path('tsconfig.json'), 'utf8'));
    assert.equal(tsconfig.extends, '@carlos3g/tsconfig/nestjs.json');
    assert.deepEqual(tsconfig.compilerOptions.paths, { '@app/*': ['./src/*'], '@test/*': ['./test/*'] });

    const pkg = JSON.parse(readFileSync(project.path('package.json'), 'utf8'));
    assert.equal(pkg.prettier, '@carlos3g/prettier-config');
    assert.deepEqual(pkg.scripts, {
      lint: 'eslint .',
      format: 'prettier --write .',
      typecheck: 'tsc --noEmit',
      prepare: 'husky',
    });

    assert.ok(readFileSync(project.path('.husky/pre-push'), 'utf8').includes('npm run typecheck'));
  });

  it('stacks expo on top of Expo’s own base with an extends array', (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    runCli(project.dir, ['--stack', 'expo']);

    const tsconfig = JSON.parse(readFileSync(project.path('tsconfig.json'), 'utf8'));
    assert.deepEqual(tsconfig.extends, ['expo/tsconfig.base', '@carlos3g/tsconfig/react-native.json']);
    assert.ok(tsconfig.include.includes('.expo/types/**/*.ts'), 'includes Expo Router typed routes');
  });

  it('keeps existing files unless --force is passed', (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    writeFileSync(project.path('.nvmrc'), 'custom\n');

    runCli(project.dir, ['--stack', 'node']);
    assert.equal(readFileSync(project.path('.nvmrc'), 'utf8'), 'custom\n', 'existing file is preserved');

    runCli(project.dir, ['--stack', 'node', '--force']);
    assert.equal(readFileSync(project.path('.nvmrc'), 'utf8'), 'lts/krypton\n', '--force overwrites');
  });

  it('refuses to run without a package.json', (t) => {
    const project = fixtureProject({ withPackageJson: false });
    t.after(project.cleanup);
    assert.throws(
      () => runCli(project.dir, ['--stack', 'nest']),
      (/** @type {{ stderr?: string }} */ error) => String(error.stderr).includes('No package.json')
    );
  });
});
