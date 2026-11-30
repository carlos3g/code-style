// @ts-check
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import lint from '@commitlint/lint';
import load from '@commitlint/load';

/**
 * What the README says the config enforces, proven by linting real messages
 * through commitlint itself — loading this package exactly as a consumer's
 * `.commitlintrc.json` would.
 */

const require = createRequire(import.meta.url);
const pkgDir = fileURLToPath(new URL('..', import.meta.url));

const loaded = load(require('../index.js'), { cwd: pkgDir });

/** Lint `message`; resolves to the names of the rules it breaks. */
async function broken(/** @type {string} */ message) {
  const { rules, parserPreset } = await loaded;
  const result = await lint(
    message,
    rules,
    parserPreset?.parserOpts ? { parserOpts: /** @type {object} */ (parserPreset.parserOpts) } : {}
  );
  return result.errors.map((error) => error.name).sort();
}

describe('accepted messages', () => {
  const accepted = [
    'feat: add quote sharing',
    'fix(eslint-config): keep jest/unbound-method off js test files',
    'docs: explain the release flow',
    'chore!: drop node 18',
    'refactor(create-config): split the cli logic from the binary\n\nThe body explains why.',
  ];
  for (const message of accepted) {
    it(JSON.stringify(message.split('\n')[0]), async () => {
      assert.deepEqual(await broken(message), []);
    });
  }
});

describe('rejected messages', () => {
  const rejected = /** @type {[string, string, string][]} */ ([
    ['an unknown type', 'wip: add quote sharing', 'type-enum'],
    ['an uppercase type', 'Feat: add quote sharing', 'type-case'],
    ['a sentence-case subject', 'feat: Add quote sharing', 'subject-case'],
    ['an upper-case subject', 'feat: ADD QUOTE SHARING', 'subject-case'],
    ['a trailing period', 'feat: add quote sharing.', 'subject-full-stop'],
    ['no type at all', 'add quote sharing', 'type-empty'],
    ['a header over 100 characters', `feat: ${'a'.repeat(100)}`, 'header-max-length'],
    ['a body line over 100 characters', `feat: add quote sharing\n\n${'word '.repeat(25)}`, 'body-max-line-length'],
  ]);
  for (const [what, message, rule] of rejected) {
    it(`${what} → ${rule}`, async () => {
      assert.ok((await broken(message)).includes(rule), `expected ${rule} for ${JSON.stringify(message)}`);
    });
  }
});
