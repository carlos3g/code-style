// @ts-check
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { lint, lintProject, ruleIds } from './helpers.mjs';

/**
 * Each preset flags what it promises to — and stays quiet where it promises
 * to. Every customization in the presets has a `wants` case (it fires) and,
 * where the point is an exemption, an `unwanted` case (it must not). Asserting
 * on rule IDs, not just that the config parses, catches typo'd rule names,
 * broken plugin wiring and strictness regressions.
 *
 * `clean` cases are idiomatic code that must produce **no message at all** —
 * the guard against false positives a refactor could introduce.
 *
 * @typedef {{ file: string, code: string, wants?: string[], unwanted?: string[], clean?: boolean, why?: string }} Case
 * @typedef {{ reactTypes?: boolean, cases: Case[] }} Suite
 */

/** Idiomatic TS every preset must accept without a single message. */
const CLEAN_TS = {
  file: 'clean/service.ts',
  clean: true,
  code: `import type { Readable } from 'node:stream';

export interface Quote {
  readonly id: number;
  readonly text: string;
}

export const MAX_QUOTES = 10;

export const firstQuote = async (quotes: readonly Quote[], _stream?: Readable): Promise<Quote | undefined> => {
  await Promise.resolve();
  return quotes.at(0);
};
`,
};

/** @type {Record<string, Suite>} */
const suites = {
  base: {
    cases: [
      CLEAN_TS,
      {
        file: 'weak-typing.ts',
        code: 'const value: any = 1;\nexport const leak: {} = value;\n',
        wants: ['@typescript-eslint/no-explicit-any', '@typescript-eslint/no-empty-object-type'],
      },
      {
        file: 'floating.ts',
        why: 'strictTypeChecked: type-aware rules are live',
        code: 'const run = async (): Promise<void> => {};\nrun();\n',
        wants: ['@typescript-eslint/no-floating-promises'],
      },
      {
        file: 'type-import.ts',
        code: "import { Quote } from './quote';\n\nexport const first = (quotes: Quote[]): Quote | undefined => quotes[0];\n",
        wants: ['@typescript-eslint/consistent-type-imports'],
      },
      {
        file: 'unused.ts',
        code: 'const leftover = 1;\nexport const used = 2;\n',
        wants: ['@typescript-eslint/no-unused-vars'],
      },
      {
        file: 'unused-underscore.ts',
        why: 'a leading underscore marks an intentionally unused binding',
        code: 'export const handler = (_event: string, _context: number): number => 1;\nconst [_skipped, kept] = [1, 2];\nexport { kept };\n',
        unwanted: ['@typescript-eslint/no-unused-vars'],
      },
      {
        file: 'param-property.ts',
        why: 'a constructor that only declares parameter properties is dependency injection, not useless',
        code: 'export class Greeter {\n  public constructor(private readonly name: string) {}\n\n  public greet(): string {\n    return this.name;\n  }\n}\n',
        unwanted: ['no-useless-constructor', '@typescript-eslint/no-useless-constructor'],
      },
      {
        file: 'script.js',
        why: 'JS gets the core rules TypeScript would otherwise cover',
        code: 'export const value = missingGlobal;\n',
        wants: ['no-undef'],
      },
    ],
  },
  nest: {
    cases: [
      CLEAN_TS,
      {
        file: 'service.ts',
        code: 'export class Service {\n  run() {\n    return 1;\n  }\n}\n',
        wants: ['@typescript-eslint/explicit-member-accessibility'],
      },
      {
        file: 'injected.ts',
        why: 'constructor injection with explicit accessibility is the NestJS idiom',
        code: 'export abstract class RepoContract {\n  public abstract find(): string;\n}\n\nexport class UseCase {\n  public constructor(private readonly repo: RepoContract) {}\n\n  public handle(): string {\n    return this.repo.find();\n  }\n}\n',
        unwanted: [
          'no-useless-constructor',
          '@typescript-eslint/no-useless-constructor',
          '@typescript-eslint/explicit-member-accessibility',
          '@typescript-eslint/no-extraneous-class',
        ],
      },
      { file: 'bare-class.ts', code: 'export class Bare {}\n', wants: ['@typescript-eslint/no-extraneous-class'] },
      {
        file: 'app.module.ts',
        why: 'NestJS modules are empty @Module()-decorated classes — allowWithDecorator must let them through',
        code: 'const wired = (_t: unknown, _c: unknown): void => {};\n\n@wired\nexport class AppModule {}\n',
        unwanted: ['@typescript-eslint/no-extraneous-class'],
      },
      {
        file: 'naming.ts',
        code: "export const snake_case = 1;\nexport const headers = { 'Content-Type': 'application/json' };\n",
        wants: ['@typescript-eslint/naming-convention'],
      },
      {
        file: 'quoted-keys.ts',
        why: 'keys that need quotes are dictated by an external protocol',
        code: "export const headers = { 'Content-Type': 'application/json' };\n",
        unwanted: ['@typescript-eslint/naming-convention'],
      },
      {
        file: 'prisma-compound-key.ts',
        why: 'Prisma derives compound keys from the field names',
        code: 'export const where = { quoteId_userId: { quoteId: 1, userId: 2 } };\n',
        unwanted: ['@typescript-eslint/naming-convention'],
      },
      {
        file: 'snake-case-key.ts',
        why: 'plain snake_case keys are still ours to name',
        code: 'export const where = { user_id: 1 };\n',
        wants: ['@typescript-eslint/naming-convention'],
      },
      {
        file: 'casing.ts',
        why: 'camelCase, PascalCase, UPPER_CASE and leading underscores are all allowed',
        code: 'export const MAX_RETRIES = 3;\nexport const retryPolicy = 1;\nexport class RetryPolicy {}\nexport const __internal = 2;\n',
        unwanted: ['@typescript-eslint/naming-convention'],
      },
      { file: 'flow.spec.ts', code: "xit('pending', () => {});\n", wants: ['jest/no-disabled-tests'] },
      { file: 'flow.test.ts', code: "xit('pending', () => {});\n", wants: ['jest/no-disabled-tests'] },
      { file: 'test/flow.e2e-spec.ts', code: "it.only('focused', () => {});\n", wants: ['jest/no-focused-tests'] },
      {
        file: 'not-a-test.ts',
        why: 'jest rules stay inside test files',
        code: "declare const xit: (name: string, fn: () => void) => void;\nxit('pending', () => {});\n",
        unwanted: ['jest/no-disabled-tests'],
      },
      {
        file: 'unbound.spec.ts',
        why: 'in tests, jest/unbound-method replaces the core rule and allows `expect(obj.method)`',
        code: 'class Service {\n  public run(): number {\n    return 1;\n  }\n}\nconst service = new Service();\nexpect(service.run).toBeDefined();\nexport const detached = service.run;\n',
        wants: ['jest/unbound-method'],
        unwanted: ['@typescript-eslint/unbound-method'],
      },
      {
        file: 'unbound.ts',
        code: 'class Service {\n  public run(): number {\n    return 1;\n  }\n}\nexport const detached = new Service().run;\n',
        wants: ['@typescript-eslint/unbound-method'],
      },
      {
        file: 'supertest.e2e-spec.ts',
        why: "supertest's .expect() is an assertion",
        code: "declare const request: (server: unknown) => { get: (path: string) => { expect: (status: number) => Promise<void> } };\n\nit('responds', async () => {\n  await request({}).get('/').expect(200);\n});\n",
        unwanted: ['jest/expect-expect'],
      },
      {
        file: 'no-assertion.spec.ts',
        code: "it('does nothing', () => {\n  const value = 1;\n  void value;\n});\n",
        wants: ['jest/expect-expect'],
      },
      {
        file: 'mock.spec.ts',
        why: 'a test double of a contract is a structural object literal',
        code: 'abstract class RepoContract {\n  public abstract find(): number;\n}\nclass UseCase {\n  public constructor(public readonly repo: RepoContract) {}\n}\nexport const subject = new UseCase({ find: () => 1 });\n',
        unwanted: ['@typescript-eslint/no-unsafe-class-instance-assignment'],
      },
      {
        file: 'fake-instance.ts',
        code: 'abstract class RepoContract {\n  public abstract find(): number;\n}\nclass UseCase {\n  public constructor(public readonly repo: RepoContract) {}\n}\nexport const subject = new UseCase({ find: () => 1 });\n',
        wants: ['@typescript-eslint/no-unsafe-class-instance-assignment'],
      },
      {
        file: 'misformatted.ts',
        code: 'export const answer = { value : 42 }\n',
        wants: ['prettier/prettier'],
      },
    ],
  },
  react: {
    reactTypes: true,
    cases: [
      CLEAN_TS,
      {
        file: 'clean/greeting.tsx',
        clean: true,
        code: `import { useState } from 'react';

export const Greeting = ({ name }: { name: string }) => {
  const [count, setCount] = useState(0);

  return (
    <button
      type="button"
      onClick={async () => {
        await Promise.resolve();
        setCount(count + 1);
      }}
    >
      {name} {count}
    </button>
  );
};
`,
      },
      {
        file: 'widget.tsx',
        code: 'export function Widget() {\n  return <div  />;\n}\n',
        wants: ['react/function-component-definition', 'prettier/prettier'],
      },
      {
        file: 'async-handler.tsx',
        why: 'an async handler passed as a JSX attribute is fine; elsewhere a misused promise is not',
        code: 'export const Save = () => <button type="button" onClick={async () => { await Promise.resolve(); }} />;\nexport const callback: () => void = async () => {};\n',
        wants: ['@typescript-eslint/no-misused-promises'],
      },
      {
        file: 'props.ts',
        why: 'an interface extending exactly one type is a named alias, not an empty object',
        code: 'interface BaseProps {\n  id: string;\n}\nexport interface ButtonProps extends BaseProps {}\nexport interface Empty {}\n',
        wants: ['@typescript-eslint/no-empty-object-type'],
      },
      {
        file: 'hooks.tsx',
        code: "import { useState } from 'react';\n\nexport const Counter = ({ on }: { on: boolean }) => {\n  if (on) {\n    useState(0);\n  }\n  return null;\n};\n",
        wants: ['react-hooks/rules-of-hooks'],
      },
      {
        file: 'use-todo.ts',
        why: 'every React stack gets the TanStack Query rules',
        code: "import { useQuery } from '@tanstack/react-query';\n\ndeclare function fetchTodo(id: number): Promise<string>;\n\nexport const useTodo = (id: number) => useQuery({ queryKey: ['todo'], queryFn: () => fetchTodo(id) });\n",
        wants: ['@tanstack/query/exhaustive-deps'],
      },
      {
        file: 'src/home.test.tsx',
        why: 'component tests get the testing-library rules',
        code: "import { render } from '@testing-library/react';\n\nexport const check = () => {\n  const { getByText } = render(<div />);\n  getByText('Home');\n};\n",
        wants: ['testing-library/prefer-screen-queries'],
      },
      {
        file: 'src/focused.test.ts',
        code: "import { expect, it } from 'vitest';\n\nit.only('focused', () => {\n  expect(1).toBe(1);\n});\n",
        wants: ['vitest/no-focused-tests'],
      },
      {
        file: 'src/unbound.test.ts',
        why: 'in tests, vitest/unbound-method replaces the core rule and allows `expect(obj.method)`',
        code: 'class Service {\n  public run(): number {\n    return 1;\n  }\n}\nconst service = new Service();\nexport const detached = service.run;\n',
        wants: ['vitest/unbound-method'],
        unwanted: ['@typescript-eslint/unbound-method'],
      },
      {
        file: 'src/mock.test.ts',
        why: 'a test double of a contract is a structural object literal',
        code: 'abstract class RepoContract {\n  public abstract find(): number;\n}\nclass UseCase {\n  public constructor(public readonly repo: RepoContract) {}\n}\nexport const subject = new UseCase({ find: () => 1 });\n',
        unwanted: ['@typescript-eslint/no-unsafe-class-instance-assignment'],
      },
      {
        file: 'src/not-a-test.ts',
        why: 'vitest rules stay inside test files',
        code: "import { it } from 'vitest';\n\nit.only('focused', () => {});\n",
        unwanted: ['vitest/no-focused-tests'],
      },
      {
        file: 'legacy.jsx',
        code: 'export const Legacy = () => <div />;\n',
        wants: ['react/jsx-filename-extension'],
      },
    ],
  },
  next: {
    reactTypes: true,
    cases: [
      CLEAN_TS,
      {
        file: 'use-todo.ts',
        why: 'every React stack gets the TanStack Query rules',
        code: "import { useQuery } from '@tanstack/react-query';\n\ndeclare function fetchTodo(id: number): Promise<string>;\n\nexport const useTodo = (id: number) => useQuery({ queryKey: ['todo'], queryFn: () => fetchTodo(id) });\n",
        wants: ['@tanstack/query/exhaustive-deps'],
      },
      {
        file: 'src/home.test.tsx',
        why: 'component tests get the testing-library rules',
        code: "import { render } from '@testing-library/react';\n\nexport const check = () => {\n  const { getByText } = render(<div />);\n  getByText('Home');\n};\n",
        wants: ['testing-library/prefer-screen-queries'],
      },
      {
        file: 'src/focused.test.ts',
        code: "import { expect, it } from 'vitest';\n\nit.only('focused', () => {\n  expect(1).toBe(1);\n});\n",
        wants: ['vitest/no-focused-tests'],
      },
      {
        file: 'avatar.tsx',
        code: 'export const Avatar = () => <img src="/me.png" alt="me" />;\n',
        wants: ['@next/next/no-img-element'],
      },
      {
        file: 'app/page.tsx',
        why: 'App Router pages must be default-exported functions',
        code: 'export default function Page() {\n  return <main />;\n}\n',
        unwanted: ['react/function-component-definition'],
      },
      {
        file: 'src/app/settings/page.tsx',
        why: 'the route exemption also applies under src/',
        code: 'export default function Settings() {\n  return <main />;\n}\n',
        unwanted: ['react/function-component-definition'],
      },
      {
        file: 'src/components/card.tsx',
        why: 'outside route directories, components are still arrow functions',
        code: 'export function Card() {\n  return <div />;\n}\n',
        wants: ['react/function-component-definition'],
      },
    ],
  },
  expo: {
    reactTypes: true,
    cases: [
      CLEAN_TS,
      {
        file: 'screen.tsx',
        code: 'export function Screen() {\n  return <div />;\n}\n',
        wants: ['react/function-component-definition'],
      },
      {
        file: 'src/app/index.tsx',
        why: 'Expo Router screens are default-exported functions',
        code: 'export default function Home() {\n  return <div />;\n}\n',
        unwanted: ['react/function-component-definition'],
      },
      {
        file: 'app/index.tsx',
        why: 'Expo Router also accepts a root app/ directory',
        code: 'export default function Home() {\n  return <div />;\n}\n',
        unwanted: ['react/function-component-definition'],
      },
      {
        file: 'use-todo.ts',
        code: "import { useQuery } from '@tanstack/react-query';\n\ndeclare function fetchTodo(id: number): Promise<string>;\n\nexport const useTodo = (id: number) => useQuery({ queryKey: ['todo'], queryFn: () => fetchTodo(id) });\n",
        wants: ['@tanstack/query/exhaustive-deps'],
      },
      {
        file: 'src/focused.test.ts',
        why: 'Expo tests run on Jest',
        code: "it.only('focused', () => {});\n",
        wants: ['jest/no-focused-tests'],
      },
      {
        file: 'src/__tests__/home.test.tsx',
        code: "import { render } from '@testing-library/react-native';\n\nexport const check = () => {\n  const { getByText } = render(<div />);\n  getByText('Home');\n};\n",
        wants: ['testing-library/prefer-screen-queries'],
      },
      {
        file: 'src/screens/home-helpers.tsx',
        why: 'testing-library rules stay inside test files',
        code: "import { render } from '@testing-library/react-native';\n\nexport const check = () => {\n  const { getByText } = render(<div />);\n  getByText('Home');\n};\n",
        unwanted: ['testing-library/prefer-screen-queries'],
      },
    ],
  },
};

for (const [preset, { reactTypes = false, cases }] of Object.entries(suites)) {
  describe(preset, () => {
    const project = lintProject({ reactTypes, files: Object.fromEntries(cases.map(({ file, code }) => [file, code])) });
    after(project.cleanup);
    /** @type {Promise<Record<string, import('eslint').Linter.LintMessage[]>>} */
    const linted = lint(
      preset,
      project,
      cases.map(({ file }) => file)
    );

    for (const { file, wants = [], unwanted = [], clean = false, why } of cases) {
      const label = clean
        ? 'no messages'
        : [...wants.map((rule) => `+${rule}`), ...unwanted.map((rule) => `-${rule}`)].join(', ');
      it(`${file}: ${label}${why ? ` (${why})` : ''}`, async () => {
        const messages = (await linted)[file];
        assert.deepEqual(
          messages.filter((message) => message.fatal),
          [],
          'fixture must parse'
        );
        if (clean) {
          assert.deepEqual(
            messages.map((message) => `${String(message.ruleId)}: ${message.message}`),
            []
          );
          return;
        }
        const fired = ruleIds(messages);
        assert.deepEqual(
          wants.filter((rule) => !fired.has(rule)),
          [],
          'expected rules never fired'
        );
        assert.deepEqual(
          unwanted.filter((rule) => fired.has(rule)),
          [],
          'rules fired that should not have'
        );
      });
    }
  });
}
