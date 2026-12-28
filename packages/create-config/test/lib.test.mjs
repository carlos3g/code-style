// @ts-check
import assert from 'node:assert/strict';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { describe, it } from 'node:test';
import semver from 'semver';
import { repoRoot, writeFiles } from '../../../test-utils/index.mjs';
import {
  DEV_DEPENDENCIES,
  HELP,
  PACKAGE_MANAGERS,
  STACKS,
  configFiles,
  detectPackageManager,
  patchPackageJson,
  promptStack,
  readStackArg,
  run,
  writeFile,
} from '../lib.mjs';
import { fixtureProject } from './helpers.mjs';

/**
 * Unit tests for the CLI's logic, with I/O injected — no processes spawned.
 * `cli.test.mjs` and the snapshots cover the binary end to end.
 */

/** In-memory I/O for `run`/`promptStack`. `answer` is typed into a fake TTY. */
function fakeIo(/** @type {string} */ cwd, { tty = false, answer = '', env = {} } = {}) {
  const stdin = /** @type {PassThrough & { isTTY?: boolean }} */ (new PassThrough());
  stdin.isTTY = tty;
  if (answer) {
    // readline reads lazily; feed the answer once it has asked.
    setImmediate(() => stdin.write(`${answer}\n`));
  }
  const stdout = new PassThrough();
  let printed = '';
  stdout.on('data', (chunk) => {
    printed += String(chunk);
  });
  return { io: { cwd, env, stdin, stdout }, printed: () => printed };
}

describe('readStackArg', () => {
  const cases = /** @type {[string[], string | undefined][]} */ ([
    [['--stack', 'nest'], 'nest'],
    [['-s', 'expo'], 'expo'],
    [['--stack=react'], 'react'],
    [['node'], 'node'],
    [['--verbose', 'next'], 'next'],
    [['--stack'], undefined],
    [[], undefined],
  ]);
  for (const [args, expected] of cases) {
    it(`${JSON.stringify(args)} → ${String(expected)}`, () => {
      assert.equal(readStackArg(args), expected);
    });
  }
});

describe('detectPackageManager', () => {
  const { npm, yarn, pnpm } = PACKAGE_MANAGERS;
  const npmAgent = 'npm/11.0.0 node/v22.0.0';
  const cases = /** @type {[string, Record<string, string>, string | undefined, typeof npm][]} */ ([
    ['yarn user agent', {}, 'yarn/4.7.0 npm/? node/v22.0.0', yarn],
    ['pnpm user agent', {}, 'pnpm/9.0.0 npm/? node/v22.0.0', pnpm],
    ['npm user agent', {}, npmAgent, npm],
    ['unknown user agent', {}, 'bun/1.1.0', npm],
    ['no user agent', {}, undefined, npm],
    ['yarn.lock, run through `npm create`', { 'yarn.lock': '' }, npmAgent, yarn],
    [
      'packageManager field over a lockfile',
      { 'package-lock.json': '', 'package.json': '{ "packageManager": "yarn@4.19.0" }' },
      npmAgent,
      yarn,
    ],
  ]);
  for (const [label, files, agent, expected] of cases) {
    it(label, (t) => {
      const project = fixtureProject();
      t.after(project.cleanup);
      writeFiles(project.dir, files);
      assert.equal(detectPackageManager({ cwd: project.dir, env: { npm_config_user_agent: agent } }), expected);
    });
  }
});

describe('promptStack', () => {
  it('refuses to ask when stdin is not a terminal', async () => {
    const { io } = fakeIo('.', { tty: false });
    await assert.rejects(promptStack(io), /not running interactively — pass --stack <nest\|react\|next\|expo\|node>/);
  });

  it('accepts the number of a listed stack', async () => {
    const { io, printed } = fakeIo('.', { tty: true, answer: '2' });
    assert.equal(await promptStack(io), Object.keys(STACKS)[1]);
    for (const [key, { label }] of Object.entries(STACKS)) {
      assert.ok(printed().includes(`${key} — ${label}`), `lists ${key}`);
    }
  });

  it('accepts a stack name typed out', async () => {
    const { io } = fakeIo('.', { tty: true, answer: ' expo ' });
    assert.equal(await promptStack(io), 'expo');
  });
});

describe('run', () => {
  it('scaffolds from the interactive answer', async (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    const { io } = fakeIo(project.dir, { tty: true, answer: '1' });
    await run([], io);
    assert.ok(readFileSync(project.path('eslint.config.mjs'), 'utf8').includes(`/${STACKS.nest.eslintPreset}'`));
  });

  it('rejects an unknown stack, naming the valid ones', async (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    await assert.rejects(run(['--stack', 'django'], fakeIo(project.dir).io), {
      message: 'Unknown stack "django" — choose one of: nest, react, next, expo, node.',
    });
  });

  it('rejects an out-of-range menu number as an unknown stack', async (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    await assert.rejects(run([], fakeIo(project.dir, { tty: true, answer: '9' }).io), /Unknown stack "9"/);
  });

  it('takes --force anywhere in the arguments', async (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    writeFileSync(project.path('.nvmrc'), 'custom\n');
    await run(['-f', 'node'], fakeIo(project.dir).io);
    assert.equal(readFileSync(project.path('.nvmrc'), 'utf8'), 'lts/krypton\n');
  });

  it('prints help and touches nothing', async (t) => {
    const project = fixtureProject({ withPackageJson: false });
    t.after(project.cleanup);
    const { io, printed } = fakeIo(project.dir);
    await run(['--stack', 'nest', '-h'], io);
    assert.equal(printed(), `${HELP}\n`);
  });

  it('makes the husky hooks executable', async (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    await run(['--stack', 'node'], fakeIo(project.dir).io);
    for (const hook of ['pre-commit', 'commit-msg', 'pre-push']) {
      assert.equal(statSync(project.path(`.husky/${hook}`)).mode & 0o111, 0o111, `${hook} is executable`);
    }
  });

  it('is idempotent: a second run changes nothing', async (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    await run(['--stack', 'react'], fakeIo(project.dir).io);
    const before = Object.keys(configFiles(STACKS.react)).map((file) => readFileSync(project.path(file), 'utf8'));
    const pkgBefore = readFileSync(project.path('package.json'), 'utf8');

    const second = fakeIo(project.dir);
    await run(['--stack', 'react'], second.io);
    assert.deepEqual(
      Object.keys(configFiles(STACKS.react)).map((file) => readFileSync(project.path(file), 'utf8')),
      before
    );
    assert.equal(readFileSync(project.path('package.json'), 'utf8'), pkgBefore);
    assert.ok(!second.printed().includes('  write  '), 'nothing written on the second run');
  });
});

describe('git hooks', () => {
  it('wires husky to postinstall on Yarn, which never runs prepare', async (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    writeFileSync(project.path('yarn.lock'), '');
    const { io, printed } = fakeIo(project.dir);
    await run(['node'], io);
    const { scripts } = JSON.parse(readFileSync(project.path('package.json'), 'utf8'));
    assert.equal(scripts.postinstall, 'husky');
    assert.equal(scripts.prepare, undefined);
    assert.match(printed(), /yarn husky/);
  });

  it('says so when an existing install script leaves the hooks out', async (t) => {
    const project = fixtureProject();
    t.after(project.cleanup);
    writeFileSync(project.path('package.json'), '{ "scripts": { "prepare": "prisma generate" } }');
    const { io, printed } = fakeIo(project.dir);
    await run(['node'], io);
    assert.match(printed(), /Your "prepare" script was kept — add "husky" to it/);
  });
});

describe('patchPackageJson', () => {
  it('adds what is missing and keeps what the project already has', (t) => {
    const project = fixtureProject({ withPackageJson: false });
    t.after(project.cleanup);
    const original = { name: 'app', private: true, prettier: './custom.mjs', scripts: { lint: 'eslint src' } };
    writeFileSync(project.path('package.json'), JSON.stringify(original));

    assert.deepEqual(patchPackageJson(project.path('package.json'), 'prepare'), { changed: true, enablesHooks: true });
    const pkg = JSON.parse(readFileSync(project.path('package.json'), 'utf8'));
    assert.equal(pkg.name, 'app');
    assert.equal(pkg.private, true);
    assert.equal(pkg.prettier, './custom.mjs', 'an existing prettier key is kept');
    assert.deepEqual(pkg.scripts, {
      lint: 'eslint src',
      format: 'prettier --write .',
      typecheck: 'tsc --noEmit',
      prepare: 'husky',
    });
  });

  it('leaves the file byte-identical when nothing is missing', (t) => {
    const project = fixtureProject({ withPackageJson: false });
    t.after(project.cleanup);
    // Four-space indentation: a needless rewrite would reformat it.
    const content = JSON.stringify(
      { prettier: 'x', scripts: { lint: 'a', format: 'b', typecheck: 'c', prepare: 'd' } },
      null,
      4
    );
    writeFileSync(project.path('package.json'), content);
    assert.equal(patchPackageJson(project.path('package.json'), 'prepare').changed, false);
    assert.equal(readFileSync(project.path('package.json'), 'utf8'), content);
  });
});

describe('writeFile', () => {
  it('creates parent directories and keeps existing files unless forced', (t) => {
    const project = fixtureProject({ withPackageJson: false });
    t.after(project.cleanup);
    const path = project.path('deep/nested/file.txt');
    assert.equal(writeFile(path, 'one', false), true);
    assert.equal(writeFile(path, 'two', false), false);
    assert.equal(readFileSync(path, 'utf8'), 'one');
    assert.equal(writeFile(path, 'three', true), true);
    assert.equal(readFileSync(path, 'utf8'), 'three');
  });
});

describe('consistency with the packages it scaffolds onto', () => {
  const eslintExports = JSON.parse(readFileSync(join(repoRoot, 'packages/eslint-config/package.json'), 'utf8')).exports;
  const tsconfigExports = JSON.parse(readFileSync(join(repoRoot, 'packages/tsconfig/package.json'), 'utf8')).exports;

  for (const [key, stack] of Object.entries(STACKS)) {
    it(`${key}: the eslint preset and tsconfig variant it writes exist`, () => {
      assert.ok(`./${stack.eslintPreset}` in eslintExports, `@carlos3g/eslint-config/${stack.eslintPreset}`);
      const extendsList = /** @type {string[]} */ ([stack.tsconfig.extends].flat());
      const ours = extendsList.filter((entry) => entry.startsWith('@carlos3g/tsconfig/'));
      assert.equal(ours.length, 1, 'extends exactly one @carlos3g/tsconfig variant');
      assert.ok(`./${ours[0].slice('@carlos3g/tsconfig/'.length)}` in tsconfigExports, ours[0]);
    });
  }

  it('the printed install command covers every package the scaffold references', () => {
    const referenced = new Set(['eslint', 'prettier', 'typescript', 'husky', 'lint-staged', '@commitlint/cli']);
    for (const stack of Object.values(STACKS)) {
      for (const content of Object.values(configFiles(stack))) {
        for (const [name] of content.matchAll(/@carlos3g\/[a-z-]+/g)) {
          referenced.add(name);
        }
      }
    }
    assert.deepEqual(
      [...referenced].filter((name) => !DEV_DEPENDENCIES.some((spec) => spec === name || spec.startsWith(`${name}@`))),
      []
    );
  });

  it('the printed install command stays inside the peer ranges of our packages', () => {
    for (const name of ['eslint-config', 'prettier-config', 'tsconfig', 'commitlint-config']) {
      const manifest = JSON.parse(readFileSync(join(repoRoot, 'packages', name, 'package.json'), 'utf8'));
      for (const [peer, range] of Object.entries(manifest.peerDependencies ?? {})) {
        const spec = DEV_DEPENDENCIES.find((entry) => entry === peer || entry.startsWith(`${peer}@`));
        // Prettier is unpinned: its latest major is the one our range allows.
        if (peer === 'prettier') continue;
        const installed = spec?.slice(peer.length + 1) || '*';
        assert.ok(semver.subset(installed, range), `${peer}@${installed} is outside ${name}'s peer range ${range}`);
      }
    }
  });

  it('the help and the README list every stack', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    for (const key of Object.keys(STACKS)) {
      assert.match(HELP, new RegExp(`^  ${key} `, 'm'), `help lists ${key}`);
      assert.match(readme, new RegExp(`^\\| \`${key}\` `, 'm'), `README lists ${key}`);
    }
  });
});
