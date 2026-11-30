// @ts-check
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { tempProject } from '../../../test-utils/index.mjs';

const require = createRequire(import.meta.url);

export const pkgRoot = fileURLToPath(new URL('..', import.meta.url));

export const variants = ['base', 'node', 'nestjs', 'react-native', 'next', 'vite-react'];

/**
 * Every variant must compile across the whole peer range: the floor (TS 5.6 —
 * `noUncheckedSideEffectImports` does not exist before it), the current TS 5,
 * and TS 6, which turns options TS 5 merely deprecates into errors.
 */
export const compilers = [
  { label: 'TS 5.6 (floor)', tscPath: require.resolve('typescript-min/bin/tsc') },
  { label: 'TS 5', tscPath: require.resolve('typescript/bin/tsc') },
  { label: 'TS 6', tscPath: require.resolve('typescript-6/bin/tsc') },
];

/** The compiler the repo is locked to — used for snapshots and behavior probes. */
export const mainTsc = compilers[1].tscPath;

/**
 * Run `tsc` on a temp project whose tsconfig extends `variant` and holds
 * `files`. Returns `{ ok, output, inspected }` and never throws on compiler
 * errors. `inspect(project)` runs before the temp dir is removed — use it to
 * read emitted files.
 *
 * @template T
 * @param {{ variant: string, files: Record<string, string>, tscPath?: string, args?: string[], compilerOptions?: object, inspect?: (project: ReturnType<typeof tempProject>) => T }} options
 */
export function compile({ variant, files, tscPath = mainTsc, args = ['--noEmit'], compilerOptions, inspect }) {
  const project = tempProject({
    prefix: 'tsconfig-test-',
    files: {
      ...files,
      'tsconfig.json': JSON.stringify({
        extends: `${pkgRoot}${variant}.json`,
        ...(compilerOptions ? { compilerOptions } : {}),
        include: Object.keys(files).filter((file) => /\.(ts|tsx|mts|cts)$/.test(file)),
      }),
    },
  });
  try {
    const output = execFileSync(process.execPath, [tscPath, ...args, '-p', project.path('tsconfig.json')], {
      encoding: 'utf8',
      cwd: project.dir,
    });
    return { ok: true, output, inspected: inspect?.(project) };
  } catch (error) {
    const { stdout, stderr, message } = /** @type {{ stdout?: string, stderr?: string, message: string }} */ (error);
    return { ok: false, output: String(stdout || stderr || message).trim(), inspected: inspect?.(project) };
  } finally {
    project.cleanup();
  }
}
