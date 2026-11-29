// @ts-check
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';

/**
 * Smoke test for @carlos3g/prettier-config.
 *
 * Asserts the config exposes the documented options and that Prettier actually
 * accepts it and produces the expected output — catching a typo'd option name
 * or value that a plain JSON parse would miss.
 */

const config = JSON.parse(readFileSync(new URL('../index.json', import.meta.url), 'utf8'));

let failures = 0;
const fail = (message) => {
  failures += 1;
  console.error(`✗ ${message}`);
};
const pass = (message) => console.log(`✓ ${message}`);

try {
  assert.equal(config.singleQuote, true);
  assert.equal(config.trailingComma, 'es5');
  assert.equal(config.printWidth, 120);
  assert.equal(config.tabWidth, 2);
  pass('config exposes the documented options');
} catch (error) {
  fail(`config options: ${error.message}`);
}

try {
  const formatted = await prettier.format('const greeting = "hi"', { ...config, parser: 'babel' });
  assert.equal(formatted, "const greeting = 'hi';\n");
  pass('prettier accepts the config and applies it');
} catch (error) {
  fail(`prettier format: ${error.message}`);
}

// The README's "Extending it" example, verbatim: an ES module config that
// imports this JSON package. Without the `type: 'json'` attribute Node refuses
// the import, so the documented snippet must keep working as written.
{
  const dir = mkdtempSync(join(tmpdir(), 'prettier-config-smoke-'));
  try {
    mkdirSync(join(dir, 'node_modules/@carlos3g'), { recursive: true });
    symlinkSync(
      fileURLToPath(new URL('..', import.meta.url)),
      join(dir, 'node_modules/@carlos3g/prettier-config'),
      'dir'
    );
    writeFileSync(
      join(dir, 'prettier.config.mjs'),
      "import base from '@carlos3g/prettier-config' with { type: 'json' };\n\nexport default { ...base, semi: false };\n"
    );
    const resolved = await prettier.resolveConfig(join(dir, 'probe.js'), { config: join(dir, 'prettier.config.mjs') });
    assert.equal(resolved?.singleQuote, true, 'base options come through');
    assert.equal(resolved?.semi, false, 'local overrides apply');
    pass('the README extending example resolves');
  } catch (error) {
    fail(`README extending example: ${error.message}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (failures > 0) {
  console.error(`\n${failures} smoke-test check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log('\nAll smoke-test checks passed.');
}
