// @ts-check
import { defineConfig } from 'eslint/config';
import nextPlugin from '@next/eslint-plugin-next';
import base from './base.mjs';
import reactCore from './react-core.mjs';
import vitestPreset from './vitest.mjs';
import untypedFiles from './untyped-files.mjs';
import prettierPreset from './prettier.mjs';

/**
 * Next.js preset. Self-contained — base + react + react-hooks + tanstack-query +
 * testing-library + vitest + the Next.js `core-web-vitals` rules + Prettier.
 *
 * Next's App Router requires default exports for `page`/`layout`/… files, which
 * `function-component-definition` would otherwise push towards arrow functions.
 */
export default defineConfig(
  { ignores: ['.next/**', 'out/**', 'next-env.d.ts'] },
  base,
  reactCore,
  nextPlugin.configs['core-web-vitals'],
  {
    files: ['{src/,}app/**/*.tsx', '{src/,}pages/**/*.tsx'],
    rules: { 'react/function-component-definition': 'off' },
  },
  vitestPreset,
  untypedFiles,
  prettierPreset
);
