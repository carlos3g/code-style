// @ts-check
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

/**
 * @carlos3g/commitlint-config is a thin re-export, so what it can get wrong is
 * the shape of the config and whether the config it points at is a declared,
 * installed dependency.
 */

const require = createRequire(import.meta.url);

describe('commitlint-config', () => {
  it('extends @commitlint/config-conventional', () => {
    const config = require('../index.js');
    assert.ok(Array.isArray(config.extends), 'extends must be an array');
    assert.ok(config.extends.includes('@commitlint/config-conventional'));
  });

  it('has @commitlint/config-conventional installed with its rules', async () => {
    const module = await import('@commitlint/config-conventional');
    const conventional = module.default ?? module;
    assert.equal(typeof conventional.rules, 'object');
    assert.ok('type-enum' in conventional.rules);
  });
});
