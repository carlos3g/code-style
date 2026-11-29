// @ts-check
import tseslint from 'typescript-eslint';

/**
 * Internal building block — not a public subpath.
 *
 * Plain JS files and root tool configs (`vite.config.ts`, `eslint.config.mjs`…)
 * usually sit outside the tsconfig `include`, so the project service cannot
 * type them. Lint them without type information instead of failing to parse.
 *
 * Every preset applies this **after** its own rules: a later block that turns a
 * type-aware rule back on would otherwise crash on these files.
 *
 * @type {import('eslint').Linter.Config}
 */
export default {
  files: ['**/*.{js,mjs,cjs,jsx}', '*.config.{ts,mts,cts}'],
  ...tseslint.configs.disableTypeChecked,
};
