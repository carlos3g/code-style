// @ts-check
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { ESLint } from 'eslint';
import eslintConfigPrettier from 'eslint-config-prettier';
import { builtinRules } from 'eslint/use-at-your-own-risk';
import { tempProject } from '../../../test-utils/index.mjs';
import { fileKinds, presets, srcDir, stackPresets } from './helpers.mjs';

/**
 * The architecture rules from AGENTS.md, as tests — so they hold without
 * anyone having to remember them. Each one is checked against every stack
 * preset and every file kind, not against a hand-picked example.
 */

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

/** Building blocks shared by presets — deliberately not public subpaths. */
const INTERNAL_MODULES = ['react-core', 'untyped-files'];

/** Presets that bundle the Prettier integration (`base` is the bare foundation). */
const PRETTIER_PRESETS = stackPresets.filter((preset) => preset !== 'base');

const isOn = (/** @type {unknown} */ entry) => {
  const severity = Array.isArray(entry) ? entry[0] : entry;
  return severity !== 0 && severity !== 'off';
};

/** A rule's `meta`, looked up in core or in the plugin the resolved config registers. */
function ruleMeta(/** @type {any} */ config, /** @type {string} */ id) {
  const slash = id.lastIndexOf('/');
  if (slash === -1) {
    return builtinRules.get(id)?.meta;
  }
  return config.plugins?.[id.slice(0, slash)]?.rules?.[id.slice(slash + 1)]?.meta;
}

describe('resolved-config invariants', () => {
  const project = tempProject({ prefix: 'eslint-config-invariants-' });
  after(project.cleanup);

  for (const preset of stackPresets) {
    describe(preset, async () => {
      const eslint = new ESLint({ cwd: project.dir, overrideConfigFile: join(srcDir, `${preset}.mjs`) });
      /** @type {[string, any][]} */
      const resolved = [];
      for (const file of ['src/module.ts', ...fileKinds]) {
        const config = await eslint.calculateConfigForFile(project.path(file));
        if (config !== undefined) {
          resolved.push([file, config]);
        }
      }
      const enabled = (/** @type {any} */ config) =>
        Object.entries(config.rules ?? {})
          .filter(([, entry]) => isOn(entry))
          .map(([id]) => id);

      it('every enabled rule exists and is not deprecated', () => {
        for (const [file, config] of resolved) {
          const ids = enabled(config);
          assert.deepEqual(
            ids.filter((id) => !ruleMeta(config, id)),
            [],
            `${file}: unknown rules`
          );
          assert.deepEqual(
            ids.filter((id) => ruleMeta(config, id)?.deprecated),
            [],
            `${file}: deprecated rules`
          );
        }
      });

      it('no type-aware rule reaches a file linted without type information', () => {
        // Such a rule does not just misbehave — it crashes the whole ESLint run.
        for (const [file, config] of resolved) {
          if (config.languageOptions?.parserOptions?.projectService !== false) {
            continue;
          }
          assert.deepEqual(
            enabled(config).filter((id) => ruleMeta(config, id)?.docs?.requiresTypeChecking),
            [],
            `${file} is untyped but gets type-aware rules`
          );
        }
      });

      if (PRETTIER_PRESETS.includes(preset)) {
        it('prettier comes last: no rule it disables is re-enabled, and prettier/prettier runs', () => {
          const disabledByPrettier = Object.keys(eslintConfigPrettier.rules ?? {});
          for (const [file, config] of resolved) {
            assert.deepEqual(
              disabledByPrettier.filter((id) => isOn(config.rules?.[id])),
              [],
              `${file}: rules that conflict with Prettier`
            );
            assert.ok(isOn(config.rules?.['prettier/prettier']), `${file}: prettier/prettier is off`);
          }
        });
      }
    });
  }
});

describe('package surface', () => {
  const modules = readdirSync(srcDir)
    .filter((file) => file.endsWith('.mjs'))
    .map((file) => file.replace(/\.mjs$/, ''));

  it('every module is either a public preset, internal, or the index barrel', () => {
    assert.deepEqual(
      modules.filter((name) => ![...presets, ...INTERNAL_MODULES, 'index'].includes(name)),
      []
    );
  });

  it('every public preset has a subpath export pointing at its module', () => {
    for (const name of presets) {
      assert.equal(manifest.exports[`./${name}`], `./src/${name}.mjs`, `./${name}`);
    }
  });

  it('internal modules are neither exported nor re-exported', () => {
    const exported = Object.values(manifest.exports);
    const index = readFileSync(join(srcDir, 'index.mjs'), 'utf8');
    for (const name of INTERNAL_MODULES) {
      assert.ok(!exported.includes(`./src/${name}.mjs`), `${name} is exported`);
      assert.ok(!index.includes(`./${name}.mjs`), `${name} is re-exported from index`);
    }
  });

  it('every bare import is a dependency or peer dependency — never a devDependency', () => {
    // Consumers only get `dependencies` (and provide peers); a plugin that is
    // only in devDependencies works here and breaks every consumer.
    const declared = new Set([
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.peerDependencies ?? {}),
    ]);
    const undeclared = new Set();
    for (const name of modules) {
      const source = readFileSync(join(srcDir, `${name}.mjs`), 'utf8');
      for (const [, specifier] of source.matchAll(/\bfrom\s+'([^']+)'/g)) {
        if (specifier.startsWith('.') || specifier.startsWith('node:')) {
          continue;
        }
        const parts = specifier.split('/');
        const pkg = specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
        if (!declared.has(pkg)) {
          undeclared.add(`${pkg} (in ${name}.mjs)`);
        }
      }
    }
    assert.deepEqual([...undeclared], []);
  });
});
