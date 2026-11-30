// @ts-check
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import prettier from 'prettier';

/**
 * Each option proven at its boundary — where a different value would format
 * differently — so a typo'd value, or one swapped for a near neighbor
 * (`es5` vs `all`), fails here even though the JSON still parses.
 */

const config = JSON.parse(readFileSync(new URL('../index.json', import.meta.url), 'utf8'));
const format = (/** @type {string} */ source, parser = 'typescript') => prettier.format(source, { ...config, parser });

describe('printWidth: 120', () => {
  /** A call whose single-line form is exactly `width` characters wide. */
  const callOfWidth = (/** @type {number} */ width) => {
    const prefix = 'call(';
    const suffix = ');';
    const args = 'x'.repeat(width - prefix.length - suffix.length - 4);
    return `${prefix}aa, ${args}${suffix}`;
  };

  it('keeps a 120-column line on one line', async () => {
    const line = callOfWidth(120);
    assert.equal(line.length, 120);
    assert.equal(await format(line), `${line}\n`);
  });

  it('breaks a 121-column line', async () => {
    const line = callOfWidth(121);
    assert.equal(line.length, 121);
    assert.notEqual(await format(line), `${line}\n`);
  });
});

describe('trailingComma: es5', () => {
  const long = (/** @type {string} */ name) => `${name}${'x'.repeat(60)}`;

  it('adds trailing commas to multi-line objects and arrays', async () => {
    const formatted = await format(
      `const o = { ${long('a')}: 1, ${long('b')}: 2 };\nconst a = [${long('c')}, ${long('d')}];\n`
    );
    assert.ok(formatted.includes(`  ${long('b')}: 2,\n};`), 'object');
    assert.ok(formatted.includes(`  ${long('d')},\n];`), 'array');
  });

  it('does not add one after multi-line function parameters (that would be `all`)', async () => {
    const formatted = await format(`function f(${long('a')}: string, ${long('b')}: string) {}\n`);
    assert.match(formatted, /: string\n\) \{\}/);
  });
});

describe('singleQuote and tabWidth: 2', () => {
  it('prefers single quotes but keeps double quotes that avoid escaping', async () => {
    assert.equal(await format(`const a = "hi";\nconst b = "it's";\n`), `const a = 'hi';\nconst b = "it's";\n`);
  });

  it('indents with two spaces', async () => {
    assert.equal(await format('if (a) {\nreturn 1;\n}\n'), 'if (a) {\n  return 1;\n}\n');
  });
});
