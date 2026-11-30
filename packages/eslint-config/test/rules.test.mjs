// @ts-check
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { lint, lintProject, ruleIds } from './helpers.mjs';

/**
 * Each preset flags the rules it promises to — and stays quiet where it
 * promises to. Asserting on rule IDs (not just that the config parses) catches
 * typo'd rule names, broken plugin wiring and strictness regressions.
 *
 * @typedef {{ file: string, code: string, wants?: string[], unwanted?: string[], why?: string }} Case
 */

/** @type {Record<string, Case[]>} */
const suites = {
  base: [
    {
      file: 'weak-typing.ts',
      code: 'const value: any = 1;\nexport const leak: {} = value;\n',
      wants: ['@typescript-eslint/no-explicit-any', '@typescript-eslint/no-empty-object-type'],
    },
  ],
  nest: [
    {
      file: 'service.ts',
      code: 'export class Service {\n  run() {\n    return 1;\n  }\n}\n',
      wants: ['@typescript-eslint/explicit-member-accessibility'],
    },
    { file: 'flow.spec.ts', code: "xit('pending', () => {});\n", wants: ['jest/no-disabled-tests'] },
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
    { file: 'flow.test.ts', code: "xit('pending', () => {});\n", wants: ['jest/no-disabled-tests'] },
  ],
  react: [
    {
      file: 'widget.tsx',
      code: 'export function Widget() {\n  return <div  />;\n}\n',
      wants: ['react/function-component-definition', 'prettier/prettier'],
    },
  ],
  next: [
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
  ],
  expo: [
    {
      file: 'screen.tsx',
      code: 'export function Screen() {\n  return <div />;\n}\n',
      wants: ['react/function-component-definition'],
    },
  ],
};

for (const [preset, cases] of Object.entries(suites)) {
  describe(preset, () => {
    const project = lintProject({ files: Object.fromEntries(cases.map(({ file, code }) => [file, code])) });
    after(project.cleanup);
    /** @type {Promise<Record<string, import('eslint').Linter.LintMessage[]>>} */
    const linted = lint(
      preset,
      project,
      cases.map(({ file }) => file)
    );

    for (const { file, wants = [], unwanted = [], why } of cases) {
      const label = [...wants.map((rule) => `+${rule}`), ...unwanted.map((rule) => `-${rule}`)].join(', ');
      it(`${file}: ${label}${why ? ` (${why})` : ''}`, async () => {
        const messages = (await linted)[file];
        const fatal = messages.filter((message) => message.fatal);
        assert.deepEqual(fatal, [], 'fixture must parse');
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
