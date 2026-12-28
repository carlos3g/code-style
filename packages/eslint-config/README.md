# @carlos3g/eslint-config

Composable ESLint flat-config presets for TypeScript, NestJS, React, Next.js and Expo —
the linting half of [carlos3g's code style](https://github.com/carlos3g/code-style).

Install once, pick the preset that matches the stack.

```bash
yarn add -D @carlos3g/eslint-config eslint typescript
```

```js
// eslint.config.mjs — NestJS API
import nest from '@carlos3g/eslint-config/nest';
export default nest;
```

```js
// eslint.config.mjs — Expo / React Native
import expo from '@carlos3g/eslint-config/expo';
export default expo;
```

## Presets

Each preset is a flat-config array.

| Subpath                            | Use for                                                          |
| ---------------------------------- | ---------------------------------------------------------------- |
| `@carlos3g/eslint-config/base`     | Any TypeScript project — TS rules + sensible defaults            |
| `@carlos3g/eslint-config/nest`     | NestJS APIs — base + jest layer + Prettier                       |
| `@carlos3g/eslint-config/expo`     | Expo / React Native — base + react + tanstack-query + RTL + jest |
| `@carlos3g/eslint-config/react`    | React (web) — base + react + tanstack-query + RTL + vitest       |
| `@carlos3g/eslint-config/next`     | Next.js — react preset + Next `core-web-vitals` rules            |
| `@carlos3g/eslint-config/jest`     | Jest add-on for spec/e2e files                                   |
| `@carlos3g/eslint-config/vitest`   | Vitest add-on for test files                                     |
| `@carlos3g/eslint-config/prettier` | Prettier integration (always last when composing manually)       |

`base` is the foundation: `eslint:recommended` + typescript-eslint
`strictTypeChecked`. The `nest`, `react`, `next` and `expo` presets already include
`base` and Prettier — pick exactly one, never compose `base` + a stack preset
manually. `jest`, `vitest` and `prettier` are composable add-ons; `prettier` must always
come **last** so it can disable conflicting stylistic rules.

## Composing manually

```js
import { defineConfig } from 'eslint/config';
import { base, jest, prettier } from '@carlos3g/eslint-config';

export default defineConfig(
  base,
  jest,
  {
    rules: {/* project overrides */},
  },
  prettier
);
```

## Type information

Type-aware rules resolve each file through typescript-eslint's project service,
rooted at the directory ESLint runs from (`process.cwd()`). Run ESLint from the
project — or, in a monorepo, from each workspace — not from a parent directory.

Plain JS files (`*.js`, `*.mjs`, `*.cjs`) and root tool configs
(`*.config.ts`, e.g. `vite.config.ts`) are linted **without** type information,
since they usually sit outside the tsconfig `include`. If you add your own
override that enables a type-aware rule, scope it with
`files: ['**/*.{ts,tsx}']` and `ignores: ['*.config.ts']`.

## License

MIT © carlos3g
