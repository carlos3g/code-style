// @ts-check
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { tempProject } from '../../../test-utils/index.mjs';

export const srcDir = fileURLToPath(new URL('../src', import.meta.url));

/** Public presets — one subpath export each. */
export const presets = ['base', 'nest', 'expo', 'react', 'next', 'jest', 'prettier'];

/** Stack presets — the self-contained ones a consumer picks exactly one of. */
export const stackPresets = ['base', 'nest', 'react', 'next', 'expo'];

/**
 * File kinds whose resolved config can legitimately differ — tests, JS, root
 * tool configs, framework route dirs, build output.
 */
export const fileKinds = [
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

/**
 * Plugin versions that would otherwise be auto-detected from installed
 * packages — fixture projects have no `jest` or `react` package.
 */
export const detectedSettings = { react: { version: '18.0' }, jest: { version: 29 } };

/** A tsconfig that covers every fixture file, so type-aware rules can run. */
export const fixtureTsconfig = {
  compilerOptions: {
    strict: true,
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'bundler',
    jsx: 'react-jsx',
    lib: ['ES2022', 'DOM'],
    skipLibCheck: true,
    noEmit: true,
  },
  include: ['**/*.ts', '**/*.tsx'],
};

/**
 * A temp project to lint fixtures in. The type-checked presets need a real
 * `tsconfig.json` on disk, and fixtures with intentional violations must never
 * live in the repo. A `pages/` dir silences `@next/next/no-html-link-for-pages`,
 * which warns on every run when none exists.
 *
 * @param {{ tsconfig?: object, files?: Record<string, string> }} [options]
 */
export function lintProject({ tsconfig = fixtureTsconfig, files = {} } = {}) {
  return tempProject({
    prefix: 'eslint-config-test-',
    files: { 'tsconfig.json': JSON.stringify(tsconfig, null, 2), 'pages/.keep': '', ...files },
  });
}

/** An ESLint instance running `preset` (a src/*.mjs name) from `cwd`. */
export function eslintFor(/** @type {string} */ preset, /** @type {string} */ cwd) {
  return new ESLint({
    cwd,
    overrideConfigFile: join(srcDir, `${preset}.mjs`),
    overrideConfig: [{ settings: detectedSettings }],
  });
}

/**
 * Lint `files` (already written under `project`) with `preset` and return the
 * messages per file.
 *
 * @param {string} preset
 * @param {ReturnType<typeof lintProject>} project
 * @param {string[]} files
 */
export async function lint(preset, project, files) {
  const results = await eslintFor(preset, project.dir).lintFiles(files.map((file) => project.path(file)));
  return Object.fromEntries(results.map((result, index) => [files[index], result.messages]));
}

/** The rule IDs reported for one file. */
export const ruleIds = (/** @type {import('eslint').Linter.LintMessage[]} */ messages) =>
  new Set(messages.map((message) => message.ruleId));
