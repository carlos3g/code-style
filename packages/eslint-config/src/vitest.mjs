// @ts-check
import vitest from '@vitest/eslint-plugin';

const TEST_FILES = ['**/*.{spec,test}.{ts,tsx}', '**/__tests__/**/*'];

/**
 * Vitest add-on for web test files. Composable — spread alongside a stack
 * preset. `react` and `next` already include it; `nest` and `expo` run on Jest.
 */
export default [
  {
    files: TEST_FILES,
    ...vitest.configs.recommended,
  },
  {
    // Same reasons as in the jest layer: `unbound-method` needs type
    // information, and a test double of a contract is an object literal.
    files: TEST_FILES,
    ignores: ['**/*.{js,mjs,cjs,jsx}'],
    rules: {
      '@typescript-eslint/unbound-method': 'off',
      'vitest/unbound-method': 'error',
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
    },
  },
];
