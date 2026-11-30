// @ts-check
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { after, describe, it } from 'node:test';
import prettier from 'prettier';
import { tempProject } from '../../../test-utils/index.mjs';

/**
 * @carlos3g/prettier-config: the config exposes the documented options,
 * Prettier accepts and applies it (catching a typo'd option a JSON parse would
 * miss), and the README's extending example works as written.
 */

const pkgDir = fileURLToPath(new URL('..', import.meta.url));
const config = JSON.parse(readFileSync(new URL('../index.json', import.meta.url), 'utf8'));

describe('prettier-config', () => {
  it('exposes the documented options', () => {
    assert.deepEqual(config, { singleQuote: true, trailingComma: 'es5', printWidth: 120, tabWidth: 2 });
  });

  it('is accepted by prettier and applied', async () => {
    const formatted = await prettier.format('const greeting = "hi"', { ...config, parser: 'babel' });
    assert.equal(formatted, "const greeting = 'hi';\n");
  });

  describe('README extending example', () => {
    // Verbatim from the README: an ES module config importing this JSON
    // package. Node refuses the import without the `type: 'json'` attribute.
    const project = tempProject({
      prefix: 'prettier-config-test-',
      links: { '@carlos3g/prettier-config': pkgDir },
      files: {
        'prettier.config.mjs':
          "import base from '@carlos3g/prettier-config' with { type: 'json' };\n\nexport default { ...base, semi: false };\n",
      },
    });
    after(project.cleanup);

    it('resolves the base options plus local overrides', async () => {
      const resolved = await prettier.resolveConfig(project.path('probe.js'), {
        config: project.path('prettier.config.mjs'),
      });
      assert.equal(resolved?.singleQuote, true, 'base options come through');
      assert.equal(resolved?.semi, false, 'local overrides apply');
    });
  });
});
