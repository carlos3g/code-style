// @ts-check
import { defineConfig } from 'eslint/config';
import tanstackQuery from '@tanstack/eslint-plugin-query';
import testingLibrary from 'eslint-plugin-testing-library';
import base from './base.mjs';
import reactCore from './react-core.mjs';
import untypedFiles from './untyped-files.mjs';
import prettierPreset from './prettier.mjs';

/**
 * Expo / React Native preset. Self-contained — base + react + hooks +
 * tanstack-query + testing-library + Prettier.
 *
 * Files under `app/` or `src/app/` are exempt from `function-component-definition`
 * because Expo Router enforces default exports for screens.
 */
export default defineConfig(
  { ignores: ['node_modules/**', 'ios/**', 'android/**', '.expo/**', 'dist/**', 'eslint.config.mjs', '*.config.js'] },
  base,
  reactCore,
  tanstackQuery.configs['flat/recommended'],
  {
    files: ['{src/,}app/**/*.tsx'],
    rules: { 'react/function-component-definition': 'off' },
  },
  {
    files: ['**/__tests__/**/*.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'],
    extends: [testingLibrary.configs['flat/react']],
  },
  untypedFiles,
  prettierPreset
);
