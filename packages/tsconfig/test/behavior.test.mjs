// @ts-check
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { compile } from './helpers.mjs';

/**
 * Each documented option, proven by its effect on real code — not by its
 * presence in the JSON. The snapshot pins *what* the options are; these pin
 * *what they do*, so swapping an option for an "equivalent" one is caught.
 */

describe('base.json', () => {
  it('rejects switch fallthrough (noFallthroughCasesInSwitch)', () => {
    const result = compile({
      variant: 'base',
      files: {
        'probe.ts':
          'export const label = (n: number): string => {\n  let out = "";\n  switch (n) {\n    case 1:\n      out = "one";\n    case 2:\n      out = "two";\n      break;\n  }\n  return out;\n};\n',
      },
    });
    assert.equal(result.ok, false);
    assert.match(result.output, /TS7029/);
  });

  it('rejects re-exporting a type as a value (isolatedModules)', () => {
    const result = compile({
      variant: 'base',
      files: { 'types.ts': 'export type Id = string;\n', 'probe.ts': "export { Id } from './types';\n" },
    });
    assert.equal(result.ok, false);
    assert.match(result.output, /TS1205/);
  });

  it('treats every file as a module (moduleDetection: force)', () => {
    // Two script files declaring the same top-level name would clash globally.
    const result = compile({
      variant: 'base',
      files: { 'a.ts': 'const shared = 1;\nvoid shared;\n', 'b.ts': 'const shared = 2;\nvoid shared;\n' },
    });
    assert.ok(result.ok, result.output);
  });

  it('rejects unchecked null access (strictNullChecks via strict)', () => {
    const result = compile({
      variant: 'base',
      files: { 'probe.ts': 'export const size = (name: string | undefined): number => name.length;\n' },
    });
    assert.equal(result.ok, false);
    assert.match(result.output, /TS18048|TS2532/);
  });

  it('types an indexed access as possibly undefined (noUncheckedIndexedAccess)', () => {
    const result = compile({
      variant: 'base',
      files: { 'probe.ts': 'export const first = (names: string[]): string => names[0];\n' },
    });
    assert.equal(result.ok, false);
    assert.match(result.output, /TS2322/);
  });
});

describe('nestjs.json', () => {
  it('emits CommonJS with decorator metadata for dependency injection', () => {
    const result = compile({
      variant: 'nestjs',
      args: ['--outDir', 'out'],
      files: {
        'probe.ts':
          'const Injectable = (): ClassDecorator => () => {};\n\nexport class Dep {}\n\n@Injectable()\nexport class Service {\n  public constructor(private readonly dep: Dep) {}\n\n  public get(): Dep {\n    return this.dep;\n  }\n}\n',
      },
      inspect: (project) => readFileSync(project.path('out/probe.js'), 'utf8'),
    });
    assert.ok(result.ok, result.output);
    const emitted = String(result.inspected);
    assert.match(emitted, /exports\.Service/, 'CommonJS exports');
    assert.match(emitted, /__metadata\("design:paramtypes", \[Dep\]\)/, 'constructor param types for DI');
  });
});

describe('node.json', () => {
  it('enforces Node ESM resolution: relative imports need an extension (NodeNext)', () => {
    const result = compile({
      variant: 'node',
      files: {
        'package.json': '{ "type": "module" }\n',
        'util.ts': 'export const one = 1;\n',
        'probe.ts': "export { one } from './util';\n",
      },
    });
    assert.equal(result.ok, false);
    assert.match(result.output, /TS2835/);
  });
});

describe('vite-react.json', () => {
  it('allows importing .ts files by their extension (allowImportingTsExtensions)', () => {
    const result = compile({
      variant: 'vite-react',
      files: { 'util.ts': 'export const one = 1;\n', 'probe.ts': "export { one } from './util.ts';\n" },
    });
    assert.ok(result.ok, result.output);
  });

  it('rejects a side-effect import that resolves to nothing (noUncheckedSideEffectImports)', () => {
    const files = { 'probe.ts': "import './does-not-exist';\n" };
    // Without the option TypeScript silently accepts it — the contrast proves
    // the option is what makes the difference.
    assert.ok(compile({ variant: 'base', files }).ok, 'base accepts an unresolved side-effect import');
    const result = compile({ variant: 'vite-react', files });
    assert.equal(result.ok, false);
    assert.match(result.output, /Cannot find module '\.\/does-not-exist'/);
  });
});
