// @ts-check
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { lint, lintProject, stackPresets } from './helpers.mjs';

/**
 * Scaffolded projects type-check only `src/` (`include: ['src']`), so root tool
 * configs like `eslint.config.mjs` and `vite.config.ts` sit outside every
 * tsconfig. The presets must lint them untyped instead of failing to parse —
 * and no type-aware rule may reach them, or ESLint crashes the whole run
 * (`test/setup.mjs` once hit `jest/unbound-method` in the nest preset).
 */

const files = {
  'eslint.config.mjs': "import config from './preset.mjs';\n\nexport default config;\n",
  'vite.config.ts': 'export default { plugins: [] };\n',
  'test/setup.mjs': 'export const setup = () => {};\n',
  'src/app.ts': 'export const app = 1;\n',
};

describe('files outside the tsconfig lint without parse errors or crashes', () => {
  const project = lintProject({
    tsconfig: { compilerOptions: { strict: true, jsx: 'react-jsx', skipLibCheck: true }, include: ['src'] },
    files,
  });
  after(project.cleanup);

  for (const preset of stackPresets) {
    it(preset, async () => {
      const results = await lint(preset, project, Object.keys(files));
      const fatal = Object.entries(results).flatMap(([file, messages]) =>
        messages.filter((message) => message.fatal).map((message) => `${file}: ${message.message}`)
      );
      assert.deepEqual(fatal, []);
    });
  }
});
