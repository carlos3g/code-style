// @ts-check
import { defineConfig } from 'eslint/config';
import base from './base.mjs';
import reactCore from './react-core.mjs';
import untypedFiles from './untyped-files.mjs';
import prettierPreset from './prettier.mjs';

/**
 * React preset (web). Self-contained — base + react + react-hooks +
 * tanstack-query + prettier.
 * For Next.js use the `next` preset; for React Native/Expo, the `expo` preset.
 */
export default defineConfig(base, reactCore, untypedFiles, prettierPreset);
