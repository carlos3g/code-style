// @ts-check
import { mkdirSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { repoRoot, writeFiles } from '../../../test-utils/index.mjs';
import { eslintBin, fixtureProject, runCli, runNode, tscBin } from './helpers.mjs';

/**
 * A scaffold whose own `eslint .` or `tsc --noEmit` fails is broken on
 * arrival. Lint and type-check freshly scaffolded projects against this
 * monorepo's packages.
 *
 * Expo's tsconfig extends `expo/tsconfig.base`, so its fixture links the `expo`
 * that `examples/expo-app` installs. Sources are plain `.ts` — the fixtures
 * have no `@types/react`, and what is under test is the tooling around the
 * code (root configs, tsconfig, presets).
 */

const expoDir = dirname(createRequire(join(repoRoot, 'examples/expo-app/package.json')).resolve('expo/package.json'));

/** @type {Record<string, Record<string, string>>} */
const sources = {
  nest: { 'src/app.service.ts': "export class AppService {\n  public greet(): string {\n    return 'hi';\n  }\n}\n" },
  react: { 'src/main.ts': 'export const root = 1;\n', 'vite.config.ts': 'export default { plugins: [] };\n' },
  next: { 'src/lib/answer.ts': 'export const answer = 42;\n', 'next.config.ts': 'export default {};\n' },
  expo: { 'src/lib/answer.ts': 'export const answer = 42;\n' },
  node: { 'src/index.ts': 'export const answer = 42;\n' },
};

describe('scaffolded projects pass their own lint and typecheck', () => {
  for (const [stack, files] of Object.entries(sources)) {
    it(stack, (t) => {
      const project = fixtureProject({ link: ['eslint-config', 'tsconfig', 'prettier-config'] });
      t.after(project.cleanup);
      if (stack === 'expo') {
        mkdirSync(project.path('node_modules'), { recursive: true });
        symlinkSync(expoDir, project.path('node_modules/expo'), 'dir');
      }
      runCli(project.dir, ['--stack', stack]);

      writeFiles(project.dir, {
        ...files,
        // eslint-plugin-react detects the React version from an installed `react`.
        'node_modules/react/package.json': '{ "name": "react", "version": "19.0.0" }\n',
        'node_modules/react/index.js': "module.exports = { version: '19.0.0' };\n",
      });

      for (const [tool, args] of [
        ['eslint .', [eslintBin, '.']],
        ['tsc --noEmit', [tscBin, '--noEmit', '-p', 'tsconfig.json']],
      ]) {
        try {
          runNode(project.dir, args);
        } catch (error) {
          const { stdout = '', stderr = '' } = /** @type {{ stdout?: string, stderr?: string }} */ (error);
          throw new Error(`${tool} failed:\n${stdout}${stderr}`.trim());
        }
      }
    });
  }
});
