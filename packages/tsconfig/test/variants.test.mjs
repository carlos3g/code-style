// @ts-check
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { compile, compilers, pkgRoot, variants } from './helpers.mjs';

/**
 * Every variant is well-formed, extends `base.json`, and compiles a clean
 * fixture on every TypeScript version the peer range allows. Compiling — not
 * just parsing — catches a broken `extends` path or an incompatible option.
 */

for (const variant of variants) {
  describe(`${variant}.json`, () => {
    it('is well-formed', () => {
      const raw = JSON.parse(readFileSync(join(pkgRoot, `${variant}.json`), 'utf8'));
      assert.ok(raw.compilerOptions, 'must have compilerOptions');
      if (variant === 'base') {
        assert.equal(raw.compilerOptions.strict, true, 'base must set strict');
      } else {
        assert.equal(raw.extends, './base.json', 'must extend ./base.json');
      }
    });

    for (const { label, tscPath } of compilers) {
      it(`compiles a clean fixture on ${label}`, () => {
        const result = compile({ variant, tscPath, files: { 'probe.ts': 'export const ok: number = 1;\n' } });
        assert.ok(result.ok, result.output);
      });
    }
  });
}

describe('strictness through the extends chain', () => {
  it('rejects an implicit any', () => {
    const result = compile({ variant: 'base', files: { 'probe.ts': 'export const identity = (value) => value;\n' } });
    assert.equal(result.ok, false, 'fixture must not compile');
    assert.match(result.output, /implicitly has an/);
  });
});
