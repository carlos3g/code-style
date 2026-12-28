// @ts-check
import { defineConfig } from 'eslint/config';
import base from './base.mjs';
import jestPreset from './jest.mjs';
import untypedFiles from './untyped-files.mjs';
import prettierPreset from './prettier.mjs';

/**
 * NestJS API preset. Self-contained — includes base, jest layer for spec files
 * and Prettier integration.
 */
export default defineConfig(
  { ignores: ['dist/**', 'node_modules/**', 'generated/**', 'eslint.config.mjs'] },
  base,
  {
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/explicit-member-accessibility': 'error',
      // NestJS modules are intentionally empty `@Module()`-decorated classes —
      // the decorator is the reason the class exists, so it is not extraneous.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'default',
          format: ['camelCase', 'PascalCase', 'UPPER_CASE'],
          leadingUnderscore: 'allowSingleOrDouble',
        },
        {
          // Keys that need quotes (`'Content-Type'`, `'x-api-key'`) are dictated by
          // an external protocol, not chosen by us — they cannot follow our casing.
          selector: ['objectLiteralProperty', 'typeProperty'],
          modifiers: ['requiresQuotes'],
          format: null,
        },
        {
          // Prisma derives compound keys from the field names:
          // `where: { quoteId_userId: { … } }`. Requiring an uppercase letter
          // keeps plain snake_case (`user_id`) an error.
          selector: 'objectLiteralProperty',
          filter: { regex: '^(?=.*[A-Z])[a-z][a-zA-Z0-9]*(_[a-z][a-zA-Z0-9]*)+$', match: true },
          format: null,
        },
      ],
    },
  },
  jestPreset,
  untypedFiles,
  prettierPreset
);
