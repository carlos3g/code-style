// @ts-check
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';

/**
 * @carlos3g/create-config — scaffold a project onto carlos3g's code style.
 *
 * Writes the config files, wires package.json, and prints the install command.
 * Zero runtime dependencies: it only consumes the @carlos3g/* config packages
 * once the consumer installs them.
 *
 * The logic lives here with its I/O injected (`Io`), so it can be tested
 * without spawning processes; `index.mjs` is the thin binary around `run`.
 */

/**
 * @typedef {{
 *   cwd: string,
 *   env: Record<string, string | undefined>,
 *   stdin: NodeJS.ReadableStream & { isTTY?: boolean },
 *   stdout: NodeJS.WritableStream,
 * }} Io
 */

/** @typedef {{ eslintPreset: string, tsconfig: Record<string, unknown>, label: string }} Stack */

/** `@/*` → `src/*`, the frontend alias from the code-style README. */
const FRONTEND_PATHS = { '@/*': ['./src/*'] };

/** @type {Record<string, Stack>} */
export const STACKS = {
  nest: {
    eslintPreset: 'nest',
    tsconfig: {
      extends: '@carlos3g/tsconfig/nestjs.json',
      compilerOptions: { outDir: 'dist', paths: { '@app/*': ['./src/*'], '@test/*': ['./test/*'] } },
      include: ['src', 'test'],
    },
    label: 'NestJS API',
  },
  react: {
    eslintPreset: 'react',
    tsconfig: {
      extends: '@carlos3g/tsconfig/vite-react.json',
      compilerOptions: { paths: FRONTEND_PATHS },
      include: ['src'],
    },
    label: 'React (web)',
  },
  next: {
    eslintPreset: 'next',
    tsconfig: {
      extends: '@carlos3g/tsconfig/next.json',
      compilerOptions: { paths: FRONTEND_PATHS },
      // Next generates `next-env.d.ts` and route types under `.next/types`.
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    },
    label: 'Next.js',
  },
  expo: {
    eslintPreset: 'expo',
    tsconfig: {
      extends: ['expo/tsconfig.base', '@carlos3g/tsconfig/react-native.json'],
      compilerOptions: { paths: FRONTEND_PATHS },
      // Expo Router's typed routes live in `.expo/types` and `expo-env.d.ts`.
      include: ['src', '.expo/types/**/*.ts', 'expo-env.d.ts'],
    },
    label: 'Expo / React Native',
  },
  node: {
    eslintPreset: 'base',
    tsconfig: { extends: '@carlos3g/tsconfig/node.json', compilerOptions: { outDir: 'dist' }, include: ['src'] },
    label: 'Plain Node / TypeScript',
  },
};

/**
 * What the printed command installs. ESLint and TypeScript carry a range: their
 * latest majors are ahead of the peer ranges of `@carlos3g/eslint-config` and
 * `@carlos3g/tsconfig`, and an unpinned install breaks lint on arrival.
 */
export const DEV_DEPENDENCIES = [
  '@carlos3g/eslint-config',
  '@carlos3g/tsconfig',
  '@carlos3g/prettier-config',
  '@carlos3g/commitlint-config',
  '@commitlint/cli',
  'eslint@^9.22.0',
  'husky',
  'lint-staged',
  'prettier',
  'typescript@~6.0.0',
];

const EDITORCONFIG = `root = true

[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true

[*.{js,mjs,cjs,ts,tsx,json,yml,yaml}]
indent_style = space
indent_size = 2
`;

/** Full gate before code leaves the machine; test suites run only if the project has them. */
const PRE_PUSH = 'npm run lint && npm run typecheck && npm run --if-present test && npm run --if-present test:e2e\n';

/** Build the file map (relative path → contents) for a stack. */
export function configFiles(/** @type {Stack} */ stack) {
  const json = (/** @type {unknown} */ value) => `${JSON.stringify(value, null, 2)}\n`;

  return {
    'eslint.config.mjs': `// @ts-check\nimport config from '@carlos3g/eslint-config/${stack.eslintPreset}';\n\nexport default config;\n`,
    'tsconfig.json': json(stack.tsconfig),
    '.editorconfig': EDITORCONFIG,
    '.nvmrc': 'lts/krypton\n',
    '.commitlintrc.json': json({ extends: ['@carlos3g/commitlint-config'] }),
    '.lintstagedrc.json': json({
      '*.{js,mjs,cjs,ts,tsx}': ['prettier --write', 'eslint --fix'],
      '*.{json,md,yml,yaml}': ['prettier --write'],
    }),
    '.prettierignore': 'node_modules/\ndist/\nbuild/\ncoverage/\n.next/\n.expo/\n',
    '.husky/pre-commit': 'npx --no -- lint-staged\n',
    '.husky/commit-msg': 'npx --no -- commitlint --edit "$1"\n',
    '.husky/pre-push': PRE_PUSH,
  };
}

/** Read `--stack <name>` / `-s <name>` / the first positional argument. */
export function readStackArg(/** @type {string[]} */ args) {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--stack' || arg === '-s') {
      return args[i + 1];
    }
    if (arg.startsWith('--stack=')) {
      return arg.slice('--stack='.length);
    }
    if (!arg.startsWith('-')) {
      return arg;
    }
  }
  return undefined;
}

/**
 * `installScript` is the lifecycle script the package manager runs for the
 * project itself on a plain install: Yarn 2+ never runs `prepare` there.
 *
 * @typedef {{ add: string, exec: string, installScript: 'prepare' | 'postinstall', lockfile: string }} PackageManager
 */

/** @type {Record<'npm' | 'yarn' | 'pnpm', PackageManager>} */
export const PACKAGE_MANAGERS = {
  npm: { add: 'npm install -D', exec: 'npx', installScript: 'prepare', lockfile: 'package-lock.json' },
  yarn: { add: 'yarn add -D', exec: 'yarn', installScript: 'postinstall', lockfile: 'yarn.lock' },
  pnpm: { add: 'pnpm add -D', exec: 'pnpm exec', installScript: 'prepare', lockfile: 'pnpm-lock.yaml' },
};

/**
 * Which package manager the project uses. The project's own markers — the
 * `packageManager` field, then a lockfile — win over the user agent, because
 * `npm create` reports npm even inside a Yarn project.
 *
 * @param {Pick<Io, 'cwd' | 'env'>} io
 */
export function detectPackageManager({ cwd, env }) {
  /** @type {{ packageManager?: string }} */
  const { packageManager = '' } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
  const agent = env.npm_config_user_agent ?? '';
  const managers = Object.entries(PACKAGE_MANAGERS);
  const [, manager] =
    managers.find(([name]) => packageManager.startsWith(`${name}@`)) ??
    managers.find(([, { lockfile }]) => existsSync(join(cwd, lockfile))) ??
    managers.find(([name]) => agent.startsWith(`${name}/`)) ??
    managers[0];
  return manager;
}

/**
 * Ask which stack this is. Refuses when `stdin` is not a terminal — a CI job or
 * a pipe would otherwise hang on the question.
 *
 * @param {Pick<Io, 'stdin' | 'stdout'>} io
 */
export async function promptStack({ stdin, stdout }) {
  if (!stdin.isTTY) {
    throw new Error(`No stack given and not running interactively — pass --stack <${Object.keys(STACKS).join('|')}>.`);
  }

  const keys = Object.keys(STACKS);
  const print = (/** @type {string} */ line) => stdout.write(`${line}\n`);
  print('\nWhich stack is this project?\n');
  keys.forEach((key, index) => {
    print(`  ${index + 1}) ${key} — ${STACKS[key].label}`);
  });

  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const answer = (await rl.question(`\nSelect (1-${keys.length}): `)).trim();
    const byIndex = keys[Number.parseInt(answer, 10) - 1];
    return byIndex ?? answer;
  } finally {
    rl.close();
  }
}

/** Write a file, creating parent dirs. Existing files are kept unless `force`. */
export function writeFile(/** @type {string} */ path, /** @type {string} */ content, /** @type {boolean} */ force) {
  if (existsSync(path) && !force) {
    return false;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return true;
}

/**
 * Add the prettier key, the lint/format/typecheck scripts and the install
 * script that enables husky, without clobbering existing ones.
 *
 * @param {string} pkgPath
 * @param {PackageManager['installScript']} installScript
 */
export function patchPackageJson(pkgPath, installScript) {
  /** @type {{ scripts?: Record<string, string>, prettier?: unknown }} */
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  let changed = false;

  if (pkg.prettier === undefined) {
    pkg.prettier = '@carlos3g/prettier-config';
    changed = true;
  }

  const scripts = pkg.scripts ?? {};
  for (const [name, command] of Object.entries({
    lint: 'eslint .',
    format: 'prettier --write .',
    typecheck: 'tsc --noEmit',
    [installScript]: 'husky',
  })) {
    if (scripts[name] === undefined) {
      scripts[name] = command;
      changed = true;
    }
  }
  pkg.scripts = scripts;

  if (changed) {
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  }
  return { changed, enablesHooks: scripts[installScript].includes('husky') };
}

export const HELP = `create-config — scaffold a project onto carlos3g's code style.

Usage:
  npm create @carlos3g/config [-- --stack <name>]
  npx @carlos3g/create-config [--stack <name>] [--force]

Stacks:
  nest    NestJS API
  react   React (web)
  next    Next.js
  expo    Expo / React Native
  node    Plain Node / TypeScript

Options:
  -s, --stack <name>   Pick the stack without the interactive prompt.
  -f, --force          Overwrite config files that already exist.
  -h, --help           Show this help.`;

/**
 * Run the CLI with `args` (argv without node and the script). Resolves when
 * done; rejects with a user-facing message on any failure.
 *
 * @param {string[]} args
 * @param {Io} io
 */
export async function run(args, io) {
  const print = (/** @type {string} */ line) => io.stdout.write(`${line}\n`);
  if (args.includes('-h') || args.includes('--help')) {
    print(HELP);
    return;
  }

  const force = args.includes('-f') || args.includes('--force');
  const pkgPath = join(io.cwd, 'package.json');
  if (!existsSync(pkgPath)) {
    throw new Error('No package.json in the current directory — run this inside a project.');
  }

  const stackKey = readStackArg(args.filter((arg) => arg !== '-f' && arg !== '--force')) ?? (await promptStack(io));
  const stack = STACKS[stackKey];
  if (stack === undefined) {
    throw new Error(`Unknown stack "${stackKey}" — choose one of: ${Object.keys(STACKS).join(', ')}.`);
  }

  print(`\nScaffolding ${stack.label} config…\n`);
  for (const [relativePath, content] of Object.entries(configFiles(stack))) {
    const path = join(io.cwd, relativePath);
    if (writeFile(path, content, force)) {
      if (relativePath.startsWith('.husky/')) {
        chmodSync(path, 0o755);
      }
      print(`  write  ${relativePath}`);
    } else {
      print(`  skip   ${relativePath} (exists — pass --force to overwrite)`);
    }
  }

  const { add, exec, installScript } = detectPackageManager(io);
  const { changed, enablesHooks } = patchPackageJson(pkgPath, installScript);
  print(changed ? '  patch  package.json' : '  skip   package.json (already configured)');

  // Quoted: `^` and `~` are special characters in some shells.
  const packages = DEV_DEPENDENCIES.map((spec) => (/[~^]/.test(spec) ? `"${spec}"` : spec)).join(' ');
  print(`\n✓ Done. Next steps:\n`);
  print(`  1. Install the dev dependencies:\n`);
  print(`     ${add} ${packages}\n`);
  print(`  2. Enable the git hooks:\n`);
  print(`     ${exec} husky\n`);
  print(
    enablesHooks
      ? `     Fresh clones get them on install, through the "${installScript}" script.\n`
      : `     Your "${installScript}" script was kept — add "husky" to it so fresh clones get the hooks too.\n`
  );
}
