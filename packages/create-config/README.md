# @carlos3g/create-config

Scaffold a project onto [carlos3g's code style](https://github.com/carlos3g/code-style)
in one command — ESLint, Prettier, TypeScript, commitlint, EditorConfig and
husky git hooks, all wired to the `@carlos3g/*` config packages.

```bash
npm create @carlos3g/config
```

It prompts for the stack, then writes the config and prints the install command.
Non-interactive:

```bash
npm create @carlos3g/config -- --stack nest
```

## Stacks

| Stack   | ESLint preset | TypeScript base                            |
| ------- | ------------- | ------------------------------------------ |
| `nest`  | `nest`        | `@carlos3g/tsconfig/nestjs.json`           |
| `react` | `react`       | `@carlos3g/tsconfig/vite-react.json`       |
| `next`  | `next`        | `@carlos3g/tsconfig/next.json`             |
| `expo`  | `expo`        | `expo/tsconfig.base` + `react-native.json` |
| `node`  | `base`        | `@carlos3g/tsconfig/node.json`             |

## What it does

- Writes `eslint.config.mjs`, `tsconfig.json`, `.editorconfig`, `.nvmrc`,
  `.commitlintrc.json`, `.lintstagedrc.json`, `.prettierignore` and the husky
  hooks: `pre-commit` (lint-staged), `commit-msg` (commitlint) and `pre-push`
  (lint + typecheck + `test` / `test:e2e` when those scripts exist).
- The `tsconfig.json` carries the stack's path aliases (`@app/*` + `@test/*` for
  NestJS, `@/*` for frontends) and, for Expo and Next, their generated types.
- Adds the `prettier` key and `lint` / `format` / `typecheck` scripts to
  `package.json`, plus the install script that enables husky: `postinstall` on
  Yarn (which never runs `prepare`), `prepare` elsewhere. Nothing already there is
  clobbered.
- Prints the dev-dependency install command for your package manager, with ESLint
  and TypeScript pinned to the majors the `@carlos3g/*` packages support, and the
  command that enables the git hooks. The package manager comes from the
  `packageManager` field, then the lockfile, then the command you ran.

Existing files are kept untouched unless you pass `--force`.

## Options

```
-s, --stack <name>   Pick the stack without the prompt (nest|react|next|expo|node).
-f, --force          Overwrite config files that already exist.
-h, --help           Show help.
```

## License

MIT © carlos3g
