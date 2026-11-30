// @ts-check
import jest from 'eslint-plugin-jest';

const TEST_FILES = ['**/*.{spec,test}.{ts,tsx}', '**/*.e2e-spec.ts', 'test/**/*', '**/__tests__/**/*'];

/**
 * Jest add-on for spec/test/e2e files. Composable — spread alongside a stack preset.
 */
export default [
  {
    files: TEST_FILES,
    ...jest.configs['flat/recommended'],
    ...jest.configs['flat/style'],
    rules: {
      ...jest.configs['flat/recommended'].rules,
      ...jest.configs['flat/style'].rules,
      // supertest's `request(app).get('/').expect(200)` is an assertion — the
      // NestJS e2e idiom — not a test without one.
      'jest/expect-expect': ['warn', { assertFunctionNames: ['expect', 'request.**.expect'] }],
    },
  },
  {
    // `jest/unbound-method` needs type information, which only TS files have —
    // on a JS test file (e.g. `test/setup.mjs`) it would crash the whole run.
    files: TEST_FILES,
    ignores: ['**/*.{js,mjs,cjs,jsx}'],
    rules: {
      '@typescript-eslint/unbound-method': 'off',
      'jest/unbound-method': 'error',
      // A test double of a contract (`jest.Mocked<QuoteRepositoryContract>`) is a
      // structural object literal by definition. The rule guards `instanceof` and
      // private members in production code, where it stays on.
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
    },
  },
];
